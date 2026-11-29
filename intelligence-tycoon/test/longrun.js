// Long-horizon stability: passive world and an automated active company, with invariant checks.
const IT = require('./load')();
function invariants(S) {
  const bad = [];
  (function walk(o, p, d) { if (d > 9 || !o || typeof o !== 'object') return; for (const k in o) { const v = o[k]; if (typeof v === 'number' && !isFinite(v)) bad.push('NaN/Inf: ' + p + '.' + k); else if (v && typeof v === 'object') walk(v, p + '.' + k, d + 1); } })(S, 'S', 0);
  const seen = {};
  S.systems.forEach(s => { if (s.assign.startsWith('job:') && !S.jobs.some(j => 'job:' + j.id === s.assign)) bad.push('Wees-toewijzing ' + s.id + ' ' + s.assign); });
  S.jobs.forEach(j => (j.status === 'running' ? j.cfg.systems : []).forEach(id => { if (seen[id]) bad.push('Dubbele toewijzing ' + id); seen[id] = 1; const s = S.systems.find(x => x.id === id); if (s && s.assign !== 'job:' + j.id) bad.push('Job zonder hardware ' + id); }));
  S.chips.products.forEach(p => { if (p.stock < 0 || p.salvage < 0) bad.push('Negatieve chipvoorraad'); });
  S.datasets.forEach(d => { if (!(d.tokens > 0)) bad.push('Dataset zonder tokens'); });
  Object.values(S.platform.users).forEach(u => Object.values(u).forEach(n => { if (n < 0) bad.push('Negatieve gebruikers'); }));
  IT.D.segments.forEach(sg => { const tam = IT.segTAM(S, sg); let tot = 0; S.comps.forEach(c => { for (const k in c.users) if (k.startsWith(sg.id + ':')) tot += c.users[k]; }); Object.values(S.platform.users).forEach(u => tot += u[sg.id] || 0); if (tot > tam * 1.25 + 1000) bad.push('Gebruikers > markt in ' + sg.id + ': ' + IT.fmtNum(tot) + ' / ' + IT.fmtNum(tam)); });
  if (Math.abs(S.cash) > 1e18) bad.push('Economische explosie: kas ' + S.cash);
  return bad;
}
function passive(years, seed) {
  const S = IT.newGame({ name: 'Passief', seed }); S.flags.noBankrupt = true; const t0 = Date.now(); let issues = [];
  for (let y = 0; y < years; y++) { IT.advance(S, 365); const b = invariants(S); if (b.length) { issues = b.slice(0, 5); break; } }
  const fr = S.comps.filter(c => !c.dead && c.model).map(c => IT.perceived(S, c.model));
  return { years, ms: Date.now() - t0, date: IT.fmtDate(S.day), cash: IT.eur(S.cash), alive: S.comps.filter(c => !c.dead).length, comps: S.comps.length, frontier: S.world.frontierQ.toFixed(2), gens: Math.max(...Object.values(S.bench.gen)), futureGpus: S.hw.future.length, issues };
}
function active(years, seed) {
  const S = IT.newGame({ name: 'Actief', seed, debug: true });
  S.flags.tutorial = -1; S.cash = 2e7; IT.applyTech(S, IT.D.research.find(r => r.id === 'arch_lstm'), 1);
  ['research', 'buyGpu', 'extRent', 'repair', 'resumeDiverged', 'price', 'marketing', 'assignIdle'].forEach(t => { const r = IT.addAuto(S, t); if (t === 'research') r.p.min = 3; if (t === 'buyGpu') r.p.maxMonth = 5e6; if (t === 'assignIdle') r.on = false; if (t === 'marketing') r.p.pct = 0.05; });
  IT.bulkHire(S, 'res', 0); S.buildings.push({ id: 'hq1', type: 'lab', loc: 'nl', name: 'Lab', rent: 30000 });
  const t0 = Date.now(); let issues = [], lastTrain = -9999, log = [];
  for (let m = 0; m < years * 12; m++) {
    IT.advance(S, 30);
    if (S.flags.gameOver) { log.push('gameover ' + S.flags.gameOver.why); S.flags.continueAfter = true; S.cash = Math.max(S.cash, 1e6); }
    // hire steadily within budget
    if (m % 6 === 0 && S.cash > 1e6) { IT.bulkHire(S, 'res', 5); IT.bulkHire(S, 'ml', 2); IT.bulkHire(S, 'sw', 3); IT.bulkHire(S, 'mgr', 1); if (IT.staffCount(S) + 40 > IT.officeCap(S)) IT.rentBuilding(S, 'large', 'nl'); }
    // yearly: buy hardware, train flagship, release, platform
    if (S.day - lastTrain > 365 && !S.jobs.length) {
      lastTrain = S.day;
      const tpl = IT.templates(S); const t = tpl[tpl.length - 1];
      let b = S.buildings.find(x => IT.validateBuild(S, t.spec, x.id).ok);
      if (!b && IT.has(S, 'dc_build') && S.cash > 5e7) { const r = IT.buildDC(S, 20, IT.has(S, 'cool_liquid') ? 'liquid' : 'air', 'no', true); if (r.ok) IT.advance(S, 200); b = S.buildings.find(x => IT.validateBuild(S, t.spec, x.id).ok); }
      const ids = []; if (b) for (let i = 0; i < 16; i++) { const r = IT.buildSystem(S, t.spec, b.id); if (!r.ok) break; ids.push(r.sys.id); }
      IT.advance(S, 60);
      S.dataMarket.slice().sort((a, c) => c.tokens * c.q - a.tokens * a.q).slice(0, 4).forEach(o => { if (S.cash > o.price * 3) IT.buyDataset(S, o); });
      const free = S.systems.filter(s => (s.assign === 'idle' || s.assign === 'infer') && IT.sysGpu(S, s) && IT.sysUsable(S, s));
      free.forEach(s => s.assign = 'idle');
      const d = IT.defaultDesign(S); const scale = Math.min(6, 1 + Math.floor(m / 24)); d.layers = Math.min(96, 6 * scale); d.hidden = Math.min(12288, 256 * Math.pow(2, Math.min(5, scale))); d.heads = Math.max(1, d.hidden / 128); d.name = 'Bot'; d.version = String(m);
      if (d.arch === 'lstm' || d.arch === 'rnn') { d.layers = 3; d.hidden = 1024; d.ctx = 256; }
      const tr = IT.defaultTrain(S); tr.datasets = S.datasets.filter(x => x.dom !== 'instruct' && x.dom !== 'pref').map(x => x.id); tr.systems = free.map(s => s.id); tr.accum = 16; tr.ckptAct = IT.has(S, 'ckpt_act'); tr.par = { tp: IT.has(S, 'par_tensor') ? Math.min(8, free[0] ? free[0].spec.ngpu : 1) : 1, pp: 1, ep: 1, zero: IT.has(S, 'par_zero') };
      tr.lr = IT.lrOpt(IT.designStats(S, d).active, tr.opt); tr.batch = Math.round(IT.batchOpt(IT.designStats(S, d).active)); tr.epochs = 1; tr.budget = Math.max(1e5, S.cash * 0.3);
      let e = IT.estimateTraining(S, d, tr);
      while (!e.ok && d.layers > 2) { d.layers = Math.max(2, Math.floor(d.layers / 2)); d.hidden = Math.max(128, d.hidden / 2); d.heads = Math.max(1, d.hidden / 128); e = IT.estimateTraining(S, d, tr); }
      if (e.ok && e.days < 200) { IT.startTraining(S, d, tr); log.push(IT.yearOf(S.day) + ' train ' + IT.fmtParams(e.params) + ' ' + IT.fmtDays(e.days)); }
    }
    S.models.filter(x => x.status === 'ready' && x.name === 'Bot').forEach(x => {
      if (IT.arch(x.arch).gen) { IT.releaseModel(S, x, 'staged', S.cash * 0.01); if (!S.platform.founded) IT.foundPlatform(S, 'BotChat'); if (!S.platform.api.launched) IT.launchApi(S); }
      S.systems.forEach(s => { if (s.assign === 'idle' && IT.sysGpu(S, s)) s.assign = 'infer'; });
    });
    // retire old models occasionally to exercise migration
    const rel = S.models.filter(x => x.status === 'released'); if (rel.length > 4) IT.retireModel(S, rel[0]);
    const b = invariants(S); if (b.length) { issues = b.slice(0, 6); log.push('invariant op ' + IT.fmtDate(S.day)); break; }
  }
  const hh = S.fin.hist[S.fin.hist.length-1] || {revCat:{}}; return { revCat: Object.fromEntries(Object.entries(hh.revCat).map(([k,v])=>[k,IT.eur(v)])), apiPrice: S.platform.api.prices, years, ms: Date.now() - t0, date: IT.fmtDate(S.day), cash: IT.eur(S.cash), val: IT.eur(IT.valuation(S)), revMonth: IT.eur(S.fin.revRun), staff: IT.staffCount(S), systems: S.systems.length, models: S.models.length, users: IT.fmtNum(S.platform.stats ? S.platform.stats.users : 0), tech: Object.keys(S.tech.has).length + '/' + IT.D.research.length, phase: IT.phases[S.stats.phase || 0].name, issues, log: log.slice(-4) };
}
const mode = process.argv[2] || 'all';
if (mode === 'all' || mode === 'passive') for (const y of [10, 50, 100, 500]) console.log('PASSIEF', JSON.stringify(passive(y, 100 + y)));
if (mode === 'all' || mode === 'active') for (const y of [10, 50, 100]) console.log('ACTIEF', JSON.stringify(active(y, 200 + y)));
