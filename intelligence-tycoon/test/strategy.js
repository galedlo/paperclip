// Honest scripted players (no debug money) to test early/mid-game balance on different difficulties and strategies.
const IT = require('./load')();
function player(diff, seed, style, years) {
  const S = IT.newGame({ name: style, seed, diff }); S.flags.tutorial = -1;
  const order = ['arch_lstm', 'opt_adam', 'par_data', 'data_dedupe', 'sched_cosine', 'pt_sft', 'data_annot', 'arch_attn', 'act_gelu', 'hw_cluster', 'sw_framework', 'prec_fp16', 'ckpt_act', 'arch_transformer', 'opt_adamw', 'data_filter', 'pt_distill', 'pt_quant', 'arch_decoder', 'dc_build', 'par_tensor', 'par_zero', 'prec_bf16', 'pos_rope', 'act_swiglu', 'scaling_laws', 'f_tools', 'router', 'attn_mqa', 'attn_gqa', 'sw_engine', 'pt_dpo', 'f_files', 'cloud_platform', 'sw_dcos', 'pt_rl', 'levels'];
  const log = []; let lastTrain = -999, ver = 1;
  for (let m = 0; m < years * 12 && !S.flags.gameOver; m++) {
    for (let w = 0; w < 4; w++) {
      IT.advance(S, 7);
      // research: keep 1-2 projects
      if (S.projects.filter(p => p.kind === 'research').length < 1 + (IT.staffPower(S, 'res') > 2)) { const n = order.find(id => !S.tech.has[id] && !S.projects.some(p => p.ref === id) && IT.startResearch(S, id).ok); }
      // contracts: deliver what we can, accept feasible ones
      S.contracts.active.filter(o => !o.running && o.kind !== 'consult').forEach(o => { const el = IT.contractEligible(S, o); if (el.length) IT.deliverContract(S, o, o.kind === 'compute' ? el.map(x => x.id) : [el[0].id]); });
      S.contracts.offers.slice().forEach(o => {
        const el = IT.contractEligible(S, o);
        if ((o.kind === 'model' || o.kind === 'optimize' || o.kind === 'enterprise') && el.length) { if (IT.acceptContract(S, o).ok) IT.deliverContract(S, o, [el[0].id]); }
        else if (o.kind === 'consult' && S.cash < 4000 && S.founder.task !== 'consult') IT.acceptContract(S, o);
        else if (o.kind === 'data' && el.length) { if (IT.acceptContract(S, o).ok) IT.deliverContract(S, o, [el[0].id]); }
      });
      S.models.filter(x => x.status === 'failed' || x.status === 'cancelled').forEach(x => { S.models = S.models.filter(y => y !== x); });
    }
    // train a new model every ~4 months with all idle GPU systems
    if (S.day - lastTrain > 120 && !S.jobs.length) {
      const sys = S.systems.filter(s => s.assign === 'idle' && IT.sysGpu(S, s) && IT.sysUsable(S, s));
      if (sys.length) {
        // buy affordable data
        const off = S.dataMarket.filter(o => o.license === 'once' && o.price < S.cash * 0.25 && o.q > 0.45).sort((a, b) => b.tokens * b.q / b.price - a.tokens * a.q / a.price)[0]; if (off) IT.buyDataset(S, off);
        const d = IT.defaultDesign(S); d.name = style; d.version = String(ver);
        const t = IT.defaultTrain(S); t.datasets = S.datasets.filter(x => x.dom !== 'instruct' && x.dom !== 'pref').map(x => x.id); t.systems = sys.map(s => s.id); t.ckptEvery = 5;
        const vram = Math.min(...sys.map(s => IT.sysGpu(S, s).vram));
        let best = null;
        for (const L of [2, 3, 4, 6, 8, 12, 16, 24, 32]) for (const H of [256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096]) {
          if (d.arch === 'lstm' || d.arch === 'rnn' || d.arch === 'gru') { if (L > 4) continue; d.ctx = 256; } else d.ctx = 2048;
          d.layers = L; d.hidden = H; d.heads = Math.max(1, H / 64);
          const st = IT.designStats(S, d); t.lr = IT.lrOpt(st.active, t.opt); t.batch = Math.round(Math.min(IT.batchOpt(st.active), vram * 4000)); t.accum = Math.max(1, Math.round(IT.batchOpt(st.active) / t.batch));
          t.epochs = 1; const e = IT.estimateTraining(S, d, t);
          for (const ep of [1, 2, 3, 4]) { t.epochs = ep; const e2 = IT.estimateTraining(S, d, t); if (e2.ok && e2.days < 60 && e2.cost < S.cash * 0.3 && (!best || e2.predCap > best.cap)) best = { cap: e2.predCap, d: JSON.parse(JSON.stringify(d)), t: JSON.parse(JSON.stringify(t)), e: e2 }; }
        }
        if (best) { const r = IT.startTraining(S, best.d, best.t); if (r.ok) { ver++; lastTrain = S.day; log.push(IT.fmtDate(S.day) + ' train ' + IT.fmtParams(best.e.params) + ' ' + best.d.arch + ' cap ' + best.cap.toFixed(2)); } }
      }
    }
    // release generative models once decent, found platform & API in the chat era
    S.models.filter(x => x.status === 'ready').forEach(x => { if (IT.arch(x.arch).gen && style !== 'contracts') IT.releaseModel(S, x, 'beta', 0); });
    if (style === 'platform' && !S.platform.founded && S.cash > 30000 && IT.foundPlatform(S, 'P').ok) { S.platform.tiers.forEach(t => t.assign.mode = 'best'); log.push(IT.fmtDate(S.day) + ' platform'); }
    if (style === 'platform' && S.platform.founded && !S.platform.api.launched && S.cash > 20000) IT.launchApi(S);
    if (S.platform.founded) { S.platform.marketing = Math.max(0, Math.min(S.fin.revRun * 0.15 / 30, S.cash / 300)); S.systems.forEach(s => { if (s.assign === 'idle' && IT.sysGpu(S, s) && S.jobs.length === 0 && (S.platform.util || 0) > 0.6) s.assign = 'infer'; }); S.platform.extRent = true; S.platform.extMax = Math.max(50, S.fin.revRun / 60); }
    // hardware: buy best template when cash allows
    const tp = IT.templates(S); const tt = tp[Math.min(tp.length - 1, S.cash > 2e5 ? 2 : S.cash > 2e4 ? 1 : 0)];
    if (tt) { const b = S.buildings.find(x => IT.validateBuild(S, tt.spec, x.id).ok); const v = b && IT.validateBuild(S, tt.spec, b.id); if (v && S.cash > v.cost * 3) IT.buildSystem(S, tt.spec, b.id); else if (!b && S.cash > 40000 && S.buildings.length < 3) IT.rentBuilding(S, S.cash > 2e5 ? 'large' : 'small', 'nl'); }
    // staff: hire when profitable
    if (S.fin.profitRun > 6000 && S.candidates.length && S.cash > 30000) { const c = S.candidates.find(c => ['res', 'ml', 'sw', 'data'].includes(c.role)); if (c && IT.staffCount(S) < IT.officeCap(S)) IT.hire(S, c, c.ask * 1.05); }
    if (S.founder.task === 'consult' && !S.contracts.active.some(o => o.kind === 'consult')) S.founder.task = 'research';
  }
  const h = S.fin.hist.slice(-12);
  const hc = {}; h.forEach(x => { for (const k in x.revCat) hc[k] = (hc[k] || 0) + x.revCat[k]; }); return { rev: Object.fromEntries(Object.entries(hc).map(([k, v]) => [k, IT.eur(v)])), diff, style, end: IT.fmtDate(S.day), over: S.flags.gameOver ? S.flags.gameOver.why : '', cash: IT.eur(S.cash), revYr: IT.eur(IT.sum(h, x => x.rev)), profitYr: IT.eur(IT.sum(h, x => x.profit)), val: IT.eur(IT.valuation(S)), staff: IT.staffCount(S), systems: S.systems.length, done: S.contracts.done, failed: S.contracts.failed, tech: Object.keys(S.tech.has).length, users: IT.fmtNum(S.platform.stats ? S.platform.stats.users : 0), phase: IT.phases[S.stats.phase || 0].name, bestScore: (Math.max(0, ...S.models.filter(m => m.skills).map(m => IT.modelOverall(S, m)))).toFixed(1), log: log.slice(-3) };
}
const years = +process.argv[2] || 6;
for (const [diff, style] of [['normal', 'contracts'], ['normal', 'platform'], ['casual', 'platform'], ['hardcore', 'platform']]) console.log(JSON.stringify(player(diff, 77, style, years)));
