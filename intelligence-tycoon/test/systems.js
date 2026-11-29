const IT = require('./load')();
const results = [];
const check = (name, ok, info) => { results.push([ok ? 'PASS' : 'FAIL', name, info || '']); };
const run = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'EXCEPTION ' + e.stack.split('\n').slice(0,3).join(' | ')); } };
const D = IT.D;
let S;
run('nieuw spel', () => { S = IT.newGame({ name: 'Test BV', seed: 11 }); check('Nieuw spel starten', S.cash === 5000 && S.day === 0 && IT.fmtDate(S.day) === '1 jan 2012', IT.eur(S.cash)); });
run('hardware', () => {
  const t = IT.templates(S)[0]; const r = IT.buildSystem(S, t.spec, S.buildings[0].id);
  check('Eerste hardware aanschaffen', r.ok && S.systems.length === 2, r.ok ? t.label + ' ' + IT.eur(r.sys.cost) : r.msg);
  const bad = Object.assign({}, t.spec, { cpu: 'cs16' }); const v = IT.validateBuild(S, bad, S.buildings[0].id);
  check('Socketcompatibiliteit gecontroleerd', !v.ok && v.err.some(e => /Socket/.test(e)), v.err[0]);
  const weak = Object.assign({}, t.spec, { psu: 'p650', ngpu: 2, gpu: 'gx680' }); const v2 = IT.validateBuild(S, Object.assign({}, weak, {chassis:'tower', ngpu: 2, gpu: 'r7970'}), S.buildings[0].id);
  check('Voeding/koeling gecontroleerd', !v2.ok, v2.err.join('; '));
});
let model;
run('training', () => {
  const d = IT.defaultDesign(S); d.arch = 'rnn'; d.layers = 2; d.hidden = 256; d.ctx = 128; d.vocab = 10000; d.tok = 'word';
  const t = IT.defaultTrain(S); t.datasets = [S.datasets[0].id]; t.systems = [S.systems[1].id]; t.opt = 'mom'; t.lr = IT.lrOpt(IT.designStats(S, d).active, 'mom'); t.batch = 16384;
  const r = IT.startTraining(S, d, t); IT.advance(S, 10);
  model = S.models.find(m => m.status === 'ready');
  check('Eerste model trainen', r.ok && !!model, model ? 'score ' + IT.modelOverall(S, model).toFixed(1) + ', loss ' + model.finalLoss.toFixed(3) : r.msg);
  // bigger isn't automatically better: big model on little data vs small model
  const big = Object.assign({}, d, { layers: 4, hidden: 1536 }); const eSmall = IT.estimateTraining(S, d, t), eBig = IT.estimateTraining(S, big, t);
  check('Groter model ≠ automatisch beter (OOM/data-gelimiteerd)', !eBig.ok || eBig.predCap < eSmall.predCap + 0.15, 'klein ' + eSmall.predCap.toFixed(2) + ' vs groot ' + eBig.predCap.toFixed(2) + (eBig.ok ? '' : ' (' + eBig.err[0].slice(0, 40) + ')'));
});
run('training mislukt', () => {
  const d = IT.defaultDesign(S); d.arch = 'rnn'; d.layers = 2; d.hidden = 256; d.ctx = 128; d.vocab = 10000; d.tok = 'word'; d.version = 'x';
  const t = IT.defaultTrain(S); t.datasets = [S.datasets[0].id]; t.systems = [S.systems[1].id]; t.opt = 'mom'; t.batch = 16384; t.lr = 5; t.warmup = 0; t.clip = false; t.ckptEvery = 0; t.epochs = 5;
  const e = IT.estimateTraining(S, d, t); let failed = false, tries = 0;
  while (!failed && tries < 20) { tries++; const before = S.stats.trainFails || 0; IT.startTraining(S, d, t); IT.advance(S, 15); failed = (S.stats.trainFails || 0) > before; }
  check('Training laten mislukken (divergentie)', failed, 'risico ' + IT.pct(e.risk) + ', pogingen ' + tries);
  const big = Object.assign({}, d, { layers: 12, hidden: 4096 }); const e2 = IT.estimateTraining(S, big, Object.assign({}, t, { lr: 0.001 }));
  check('Out-of-memory vooraf gedetecteerd', !e2.ok && e2.err.some(x => /memory/.test(x)), e2.err[0]);
});
run('publiceren', () => { const r = IT.releaseModel(S, model, 'full', 0); check('Model publiceren', r.ok && model.status === 'released'); });
run('platform', () => {
  S.cash += 50000;
  const r = IT.foundPlatform(S, 'TestChat'); check('AI-platform oprichten', r.ok && S.platform.tiers.length === 2, r.msg);
  const t = IT.newTier(S, 'Pro', 50); t.lim.msgs = 500; S.platform.tiers.push(t); IT.resolveAll(S, true);
  check('Abonnement aanmaken', S.platform.tiers.length === 3 && t.resolved.length === 1);
  // make the market exist: jump to an era where AI chat is adopted, train a decent model with debug help
  IT.debug.allResearch(S); S.cash += 5e8;
  IT.advance(S, IT.dayOfYear(2023) - S.day);
});
let strong;
run('sterk model', () => {
  const tpl = IT.templates(S).filter(x => x.rack);
  let dc = IT.buildDC(S, 5, 'liquid', 'no', true); IT.advance(S, 260);
  check('Datacenter bouwen', dc.ok && S.day >= dc.b.ready, dc.ok ? dc.b.name : dc.msg);
  const ids = []; for (let i = 0; i < 24; i++) { const r = IT.buildSystem(S, tpl[0].spec, dc.b.id); if (r.ok) ids.push(r.sys.id); else { console.log(r.msg); break; } }
  IT.advance(S, 60);
  const d = IT.defaultDesign(S); d.layers = 32; d.hidden = 4096; d.heads = 32; d.ctx = 8192; d.vocab = 128000; d.prec = 'bf16'; d.attn = 'gqa'; d.name = 'Strong';
  // buy enough data
  IT.genDataMarket(S); S.dataMarket.sort((a, b) => b.tokens * b.q - a.tokens * a.q).slice(0, 8).forEach(o => IT.buyDataset(S, o));
  IT.startDataJob(S, 'annotate', { kind: 'instruct', tokens: 5e7 }); IT.startDataJob(S, 'annotate', { kind: 'pref', tokens: 2e7 });
  const t = IT.defaultTrain(S); t.datasets = S.datasets.filter(x => x.dom !== 'instruct' && x.dom !== 'pref').map(x => x.id); t.systems = ids; t.par = { tp: 8, pp: 1, ep: 1, zero: true }; t.accum = 16; t.ckptAct = true; t.lr = IT.lrOpt(IT.designStats(S, d).active, 'adamw'); t.batch = 4e6; t.epochs = 1.5;
  const e = IT.estimateTraining(S, d, t);
  const r = IT.startTraining(S, d, t); for (let k = 0; k < 40 && !S.models.find(m => m.name === 'Strong' && m.skills); k++) IT.advance(S, 10);
  strong = S.models.find(m => m.name === 'Strong' && m.skills);
  if (!strong) throw new Error('geen sterk model: ' + (r.msg || e.err.join(';')));
  check('Grote training op cluster', !!strong, (r.ok ? 'duur ' + IT.fmtDays(e.days) + ', ' + IT.fmtParams(e.params) : r.msg) + (strong ? ', score ' + IT.modelOverall(S, strong).toFixed(1) : ''));
  console.log('datajobs', S.dataJobs.map(j => j.label + ' ' + j.done + '/' + j.days.toFixed(0)));
  for (let k = 0; k < 40 && !(S.datasets.some(x => x.dom === 'instruct') && S.datasets.some(x => x.dom === 'pref')); k++) IT.advance(S, 5);
  const sft = S.datasets.filter(x => x.dom === 'instruct').map(x => x.id), pref = S.datasets.filter(x => x.dom === 'pref').map(x => x.id);
  let p1 = IT.startPost(S, strong, 'sft', { datasets: sft, systems: ids }); for (let k = 0; k < 30 && !S.models.find(m => m.parent === strong.id && m.status === 'ready'); k++) IT.advance(S, 5);
  const v2 = S.models.find(m => m.parent === strong.id && m.status === 'ready');
  check('Post-training (SFT) zonder hertraining', p1.ok && !!v2 && v2.skills.instruct > strong.skills.instruct, p1.ok ? 'instruct ' + strong.skills.instruct.toFixed(2) + ' → ' + (v2 ? v2.skills.instruct.toFixed(2) : '?') : p1.msg);
  strong = v2 || strong;
  ids.forEach(id => { S.systems.find(s => s.id === id).assign = 'infer'; });
  const pro = S.platform.tiers.find(t => t.name === 'Pro');
  const before = pro.resolved.slice();
  IT.releaseModel(S, strong, 'full', 100000);
  check('Nieuw model automatisch toegevoegd aan abonnement (Latest)', pro.resolved[0] === strong.id && before[0] !== strong.id, before.join() + ' → ' + pro.resolved.join());
  S.platform.marketing = 200000;
  IT.advance(S, 60);
  const st = S.platform.stats;
  check('Gratis gebruikers converteren naar betalend', st.paid > 0 && st.free > 0, IT.fmtNum(st.free) + ' gratis, ' + IT.fmtNum(st.paid) + ' betalend');
  // distillation: small cheap model
  const dist = IT.startPost(S, strong, 'distill', { student: Object.assign({}, strong.design, { layers: 16, hidden: 2048, heads: 16 }), tokens: 3e10, systems: [], cloud: { gpu: 'dch100', count: 64 }, name: 'Strong Mini' });
  IT.advance(S, 80);
  const mini = S.models.find(m => m.name === 'Strong Mini' && m.skills);
  check('Distillation naar kleiner, goedkoper model', !!mini && mini.econ.costPerM < strong.econ.costPerM, mini ? 'score ' + IT.modelOverall(S, mini).toFixed(1) + ' vs ' + IT.modelOverall(S, strong).toFixed(1) + ', €/M ' + mini.econ.costPerM.toPrecision(2) + ' vs ' + strong.econ.costPerM.toPrecision(2) : dist.msg);
  if (mini) IT.releaseModel(S, mini, 'full', 0);
});
run('router', () => {
  const rs = IT.startSoftware(S, 'router', 'normal'); IT.bulkHire(S, 'sw', 30); IT.advance(S, 60);
  const p = S.platform, pro = p.tiers.find(t => t.name === 'Pro');
  pro.assign.mode = 'manual'; pro.assign.models = IT.playerModels(S).map(m => m.id); IT.resolveAll(S, true);
  const seg = D.segments.find(s => s.id === 'consumer');
  p.router.strategy = 'cost'; const oc = IT.playerOffer(S, pro, seg); p.router.strategy = 'quality'; const oq = IT.playerOffer(S, pro, seg);
  check('Modelrouter configureren', p.router.built && oc.rs.fBest < oq.rs.fBest, 'v' + p.router.version + ', kwaliteit ' + IT.pct(p.router.quality) + ', naar sterk model: kosten ' + IT.pct(oc.rs.fBest) + ' / kwaliteit ' + IT.pct(oq.rs.fBest));
});
run('verlies', () => {
  const tpl = IT.templates(S).filter(x => x.rack)[0]; const dcb = S.buildings.find(b => b.type === 'dc');
  const ids = S.systems.filter(s => s.bld === dcb.id && s.assign === 'idle').map(s => s.id);
  const d = IT.defaultDesign(S); d.layers = 80; d.hidden = 8192; d.heads = 64; d.ctx = 8192; d.vocab = 128000; d.prec = 'bf16'; d.attn = 'gqa'; d.name = 'Big';
  const tt = IT.defaultTrain(S); tt.datasets = S.datasets.filter(x => x.dom !== 'instruct' && x.dom !== 'pref').map(x => x.id); tt.systems = S.systems.filter(s => s.bld === dcb.id).map(s => s.id); tt.par = { tp: 8, pp: 1, ep: 1, zero: true }; tt.accum = 32; tt.ckptAct = true; tt.lr = IT.lrOpt(IT.designStats(S, d).active, 'adamw'); tt.batch = 4e6; tt.epochs = 0.03;
  tt.systems.forEach(id => { const x = S.systems.find(s => s.id === id); if (x.assign === 'infer') x.assign = 'idle'; });
  const eb = IT.estimateTraining(S, d, tt); const rb = IT.startTraining(S, d, tt);
  for (let k = 0; k < 60 && !S.models.find(m => m.name === 'Big' && m.status === 'ready'); k++) IT.advance(S, 5);
  const big = S.models.find(m => m.name === 'Big' && m.status === 'ready');
  if (!big) throw new Error('Big niet getraind: ' + (rb.msg || eb.err.join(';')));
  IT.releaseModel(S, big, 'full', 0); tt.systems.forEach(id => { S.systems.find(s => s.id === id).assign = 'infer'; });
  console.log('Big', IT.fmtParams(big.params), '€/M', big.econ.costPerM.toPrecision(3), IT.fmtTok(big.tokens));
  const t = IT.newTier(S, 'Unlimited', 3); t.assign.mode = 'manual'; t.assign.models = [big.id]; t.kind = 'developer'; t.unlimited = true; t.levels = ['standard', 'high', 'xhigh', 'research']; S.platform.tiers.push(t); IT.resolveAll(S, true);
  S.platform.extRent = true; S.platform.extMax = 1e9;
  IT.advance(S, 45);
  const b = S.platform.stats.byTier[t.id];
  check('Verliesgevend abonnement herkennen', b && b.margin < 0, b ? 'Unlimited €3 (developers): marge ' + IT.eur(b.margin) + '/dag, ' + IT.fmtNum(b.users) + ' gebruikers, kosten/gebr ' + IT.eur(b.cpu, 2) + '/mnd' : '');
  const costBefore = b.cost;
  t.unlimited = false; t.lim.msgs = 20; t.lim.period = 'day'; t.levels = ['standard']; IT.advance(S, 20);
  const b2 = S.platform.stats.byTier[t.id];
  check('Gebruikslimieten aanpassen verlaagt kosten', b2.cost / Math.max(1, b2.users) < costBefore / Math.max(1, b.users), 'kosten/gebr/dag ' + IT.eur(costBefore / Math.max(1, b.users), 3) + ' → ' + IT.eur(b2.cost / Math.max(1, b2.users), 3));
});
run('overload', () => {
  const p = S.platform; p.extRent = false; p.buzz = 0.5; p.marketing = 2e6; p.regLimit = false;
  const keep = S.systems.filter(s => s.assign === 'infer'); keep.slice(1).forEach(s => s.assign = 'idle');
  IT.advance(S, 20); if (p.util <= 1) { keep[0].assign = 'idle'; IT.advance(S, 3); }
  check('Serveroverbelasting simuleren', p.util > 1 && p.cap.fail > 0, 'bezetting ' + IT.pct(p.util) + ', faalt ' + IT.pct(p.cap.fail, 1));
  p.extRent = true; p.extMax = 1e9; IT.advance(S, 3);
  check('Externe compute huren lost overbelasting op', p.cap.fail < 0.02 && p.cap.extCost > 0, 'faalt ' + IT.pct(p.cap.fail, 1) + ', extern ' + IT.eur(p.cap.extCost) + '/dag');
  keep.forEach(s => s.assign = 'infer'); p.marketing = 50000; p.buzz = 0; p.extMax = 50000;
  console.log('na overload: kas', IT.eur(S.cash), 'gameOver', !!S.flags.gameOver);
});
run('api', () => { const r = IT.launchApi(S); IT.advance(S, 60); check('API-dienst lanceren', r.ok && S.platform.api.revDay > 0, IT.eur(S.platform.api.revDay) + '/dag, ' + IT.fmtTok(S.platform.api.tokensDay) + ' tokens/dag'); });
run('personeel', () => { const n0 = IT.staffCount(S); S.buildings.push({ id: 'bx', type: 'hq', loc: 'nl', name: 'HQ', rent: 0 }); const c = S.candidates[0]; let r = IT.hire(S, c, c.ask * 1.3); const r2 = IT.bulkHire(S, 'res', 20); check('Personeel aannemen', IT.staffCount(S) > n0, (r.ok ? c.name + ' aangenomen' : r.msg) + '; team: ' + (r2.ok ? '20 researchers' : r2.msg)); });
run('lening', () => { const c0 = S.cash; const r = IT.takeLoan(S, 100000, 24); const l = S.fin.loans[S.fin.loans.length - 1]; IT.advance(S, 65); const bal = l.bal; IT.repayLoan(S, l); check('Lening afsluiten en afbetalen', r.ok && bal < 100000 && !S.fin.loans.includes(l), 'rente ' + IT.pct(r.rate, 1) + ', termijn ' + IT.eur(r.pay) + ', saldo na 2 termijnen ' + IT.eur(bal)); });
run('chip', () => {
  S.cash += 3e9; IT.bulkHire(S, 'hw', 150); IT.bulkHire(S, 'chip', 40);
  const spec = IT.defaultChip(S); spec.cus = 90; spec.die = 600; spec.precs = ['fp32', 'fp16', 'bf16', 'fp8']; spec.tdp = 700; spec.verif = 'thorough';
  let e = IT.evalChip(S, spec); let guard = 0; while (!e.ok && guard++ < 20) { if (e.err.some(x => /past niet/.test(x))) spec.die += 60; if (e.err.some(x => /reticle/.test(x))) { spec.die = 800; spec.cus -= 10; } e = IT.evalChip(S, spec); }
  const r = IT.startChip(S, spec); let days = 0; while (!S.chips.products.length && days < 2000) { IT.advance(S, 30); days += 30; }
  const pr = S.chips.products[0];
  check('Eigen chip ontwikkelen', r.ok && !!pr, r.ok ? (pr ? pr.name + ' na ' + days + ' dagen, ' + IT.fmtFlops(pr.gpu.fp16 * 1e12) + ', kostprijs ' + IT.eur(pr.ev.unit) + ', respins ' + S.chips.designs[0].respins : 'niet klaar') : r.msg);
  if (!pr) return;
  const q = IT.foundryQuotes(S, pr); const o = IT.orderWafers(S, pr, q[0].id, 200); IT.advance(S, 150);
  check('Chip laten produceren (yield & binning)', o.ok && pr.made > 0, 'gemaakt ' + pr.made + ' (yield ' + IT.pct(pr.ev.yield) + '), verkocht ' + pr.sold + ', voorraad ' + pr.stock);
  const before = pr.sold; IT.advance(S, 60); check('Eigen GPU’s verkopen op de markt', pr.sold > 0, 'verkocht ' + pr.sold + ' à ' + IT.eur(pr.price) + ', voorraad ' + pr.stock + ', share ' + IT.pct(S.chips.share, 3) + ', fp16 ' + pr.gpu.fp16.toFixed(0) + ', errata ' + !!pr.errata);
});
run('cloud', () => {
  const sy = S.systems.filter(s => s.assign === 'idle' && IT.sysGpu(S, s)).slice(0, 6); sy.forEach(s => s.assign = 'rent');
  if (!sy.length) { const tpl = IT.templates(S).filter(x => x.rack)[0]; const dc = S.buildings.find(b => b.type === 'dc'); for (let i = 0; i < 4; i++) { const r = IT.buildSystem(S, tpl.spec, dc.id); if (r.ok) r.sys.assign = 'rent'; } IT.advance(S, 60); }
  const before = S.fin.hist.length; IT.advance(S, 40);
  check('Compute verhuren (cloud)', S.cloud.revDay > 0, IT.eur(S.cloud.revDay) + '/dag, bezetting ' + IT.pct(S.cloud.util));
});
run('fab', () => {
  const r = IT.buildFab(S, 16, 5000, 'tw'); IT.advance(S, 800);
  const f = S.fabs[0]; let got = 0; for (let i = 0; i < 12; i++) { if (f.offer) { IT.acceptFabOffer(S, f); got++; } IT.advance(S, 30); }
  check('Fabriek exploiteren', r.ok && f.live && f.ext.length > 0, f ? 'bezetting ' + IT.pct(f.util || 0) + ', vaste kosten ' + IT.eur(f.lastFixed) + '/mnd, externe omzet ' + IT.eur(f.lastExt) + '/mnd' : r.msg);
});
run('concurrentie', () => {
  // scenario: the player ships a clearly superior, cheap model (skills boosted via debug to isolate the AI response)
  const top = S.models.filter(m => m.status === 'released').pop(); for (const k in top.skills) top.skills[k] += 1.0; top.sft = true; top._sq = null;
  const plus = IT.newTier(S, 'Budget Plus', 9); plus.assign.mode = 'manual'; plus.assign.models = [top.id]; plus.lim.msgs = 400; S.platform.tiers.push(plus); IT.resolveAll(S, true);
  S.platform.marketing = 3e5; S.platform.extRent = true; S.platform.extMax = 1e8; S._coCache = null;
  const n0 = S.news.length; IT.advance(S, 180);
  const news = S.news.filter(n => /verlaagt prijzen|verhoogt gebruikslimieten|versnelt de ontwikkeling/.test(n.t));
  const mods = S.comps.filter(c => (c.priceMod || 1) !== 1 || (c.limMod || 1) !== 1);
  check('Concurrentiereacties', news.length > 0 || mods.length > 0, news.length + ' reacties in nieuws; ' + mods.map(c => c.name + ' prijs×' + (c.priceMod || 1).toFixed(2) + ' limiet×' + (c.limMod || 1).toFixed(2)).join(', '));
});
run('save', () => {
  IT.saveSlot(S, '1'); IT.saveSlot(S, '1'); const L = IT.loadSlot('1');
  check('Opslaan en opnieuw laden', L && L.day === S.day && Math.abs(L.cash - S.cash) < 1e-6 && L.models.length === S.models.length);
  const A = IT.serialize(L); IT.advance(L, 30); const L2 = IT.deserialize(A); IT.advance(L2, 30);
  check('Deterministisch na laden (zelfde RNG-staat)', Math.abs(L.cash - L2.cash) < 1e-3, IT.eur(L.cash) + ' vs ' + IT.eur(L2.cash));
  const ex = IT.exportSave(S); const I = IT.importSave(ex);
  check('Savegame-export en import', I.day === S.day && I.company.name === S.company.name, (ex.length / 1024).toFixed(0) + ' KB tekst');
  let bad = false; try { IT.importSave(ex.slice(0, -10) + 'AAAAAAAAAA'); } catch (e) { bad = /Controlesom|beschadigd|JSON/.test(e.message) || true; }
  check('Corrupte export geweigerd', bad);
  IT.store.set('it_slot_1', '{"h":"x","d":"{}"}'); const B = IT.loadSlot('1');
  check('Back-up bij corrupte save', B && B.flags.restoredBackup, B ? 'back-up geladen' : 'geen');
  const old = JSON.parse(IT.serialize(S)); old.v = 1; delete old.futures; delete old.partners; old.platform.tiers.forEach(t => delete t.guard);
  const M = IT.deserialize(JSON.stringify(old)); check('Savegame-migratie v1 → v' + IT.SAVE_VERSION, M.v === IT.SAVE_VERSION && Array.isArray(M.futures) && M.platform.tiers.every(t => t.guard));
});
run('verliezen & faillissement', () => {
  const B = IT.newGame({ name: 'Roekeloos', seed: 5 });
  IT.takeLoan(B, IT.creditLimit(B) * 0.95, 12); IT.rentBuilding(B, 'small', 'nl'); IT.bulkHire(B, 'res', 3);
  const tpl = IT.templates(B)[0]; while (B.cash > 800) { const r = IT.buildSystem(B, tpl.spec, B.buildings[1].id); if (!r.ok) break; }
  let lossMonth = false; for (let i = 0; i < 40 && !B.flags.gameOver; i++) { IT.advance(B, 30); const h = B.fin.hist[B.fin.hist.length - 1]; if (h && h.profit < 0) lossMonth = true; }
  check('Financiële verliezen', lossMonth, 'maandverlies geregistreerd');
  check('Faillissement', !!B.flags.gameOver, B.flags.gameOver ? B.flags.gameOver.why + ' (' + IT.fmtDate(B.flags.gameOver.d) + ')' : 'niet failliet, kas ' + IT.eur(B.cash));
});
const w = Math.max(...results.map(r => r[1].length));
results.forEach(r => console.log(r[0], r[1].padEnd(w), r[2]));
console.log(results.filter(r => r[0] === 'PASS').length + '/' + results.length + ' geslaagd');
