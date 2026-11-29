/* AI engine: model design, training simulation (scaling laws), post-training, benchmarks, arena, chat simulation */
(function () {
  var D = IT.D;
  var E0 = 1.69, A0 = 406.4, B0 = 410.7, ALPHA = 0.34, BETA = 0.28;

  IT.has = function (S, tech) { return !tech || !!S.tech.has[tech]; };
  IT.arch = function (id) { return D.archs.find(function (a) { return a.id === id; }); };
  IT.archAvail = function (S, a) { return a.tech ? IT.has(S, a.tech) : true; };
  IT.optAvail = function (S, o) { return !o.tech || IT.has(S, o.tech); };

  // ---------- design -> structural numbers ----------
  IT.designStats = function (S, d) {
    var a = IT.arch(d.arch) || D.archs[0];
    var L = Math.max(1, d.layers | 0), H = Math.max(16, d.hidden | 0), V = Math.max(64, d.vocab | 0);
    var E = a.moe ? Math.max(2, d.experts | 0) : 1, k = a.moe ? IT.clamp(d.topk | 0, 1, E) : 1;
    var att = a.id === 'ssm' ? 3 * H * H : 4 * H * H;
    var ffn = (d.act === 'swiglu' ? 12 : 8) * H * H;
    var rec = (a.id === 'lstm' || a.id === 'gru' || a.id === 'rnn') ? (a.id === 'rnn' ? 2 : a.id === 'gru' ? 6 : 8) * H * H : 0;
    var perLayer, perLayerActive;
    if (rec) { perLayer = perLayerActive = rec + 2 * H * H; }
    else if (a.id === 'mlp' || a.id === 'cnn') { perLayer = perLayerActive = (a.id === 'cnn' ? 9 : 1) * H * H; }
    else { perLayer = att + ffn * E; perLayerActive = att + ffn * k; }
    var emb = V * H;
    var params = L * perLayer + emb, active = L * perLayerActive + emb;
    var attn = D.attn[d.attn] || D.attn.mha;
    var ctx = Math.max(16, d.ctx | 0);
    var isAtt = ['enc', 'encdec', 'dec', 'moe', 'hybrid'].indexOf(a.id) >= 0;
    var ctxTerm = isAtt ? 12 * L * ctx * H * attn.ctxCost * (a.linearCtx ? 0.25 : 1) : 0;
    var fpt = 6 * active + ctxTerm; // training FLOPs per token
    var head = H / Math.max(1, d.heads | 0);
    // shape quality: aspect ratio and head dimension
    var ratio = H / L, shapeQ = 1;
    if (ratio < 24) shapeQ *= 1 - Math.min(0.25, (24 - ratio) / 24 * 0.25);
    if (ratio > 260) shapeQ *= 1 - Math.min(0.2, Math.log(ratio / 260) * 0.12);
    if (isAtt) { if (head < 32) shapeQ *= 0.94; else if (head > 256) shapeQ *= 0.95; if (H % (d.heads | 0)) shapeQ *= 0.9; }
    var tok = D.tokenizers[d.tok] || D.tokenizers.char;
    var vocabQ = 1 - Math.min(0.12, Math.abs(Math.log10(V / tok.vocabIdeal)) * 0.08);
    var designQ = (attn.q || 1) * ((D.posenc[d.pos] || D.posenc.learned).q) * ((D.acts[d.act] || D.acts.relu).q) * shapeQ * vocabQ;
    var kv = isAtt ? 2 * L * H * (attn.kv || 1) * 2 : (a.id === 'ssm' || a.id === 'hybrid' ? H * 16 : H * 4);
    var ctxEff = Math.min(ctx, Math.round(ctx * 1));
    return { arch: a, params: params, active: active, fpt: fpt, designQ: designQ, shapeQ: shapeQ, head: head, kvPerTok: kv, ctx: ctxEff, isAtt: isAtt,
      ctxCost: 1 + (isAtt ? (2 * L * Math.min(ctx, 8192) / 2 * H * attn.ctxCost * (a.linearCtx ? 0.25 : 1)) / (2 * active) : 0) };
  };

  // ---------- datasets mix ----------
  IT.dataMix = function (S, ids) {
    var ds = ids.map(function (id) { return S.datasets.find(function (x) { return x.id === id; }); }).filter(Boolean);
    var tot = IT.sum(ds, function (x) { return x.tokens; }) || 0;
    var mix = {}, q = 0, div = 0, con = 0, rel = 0;
    D.domains.forEach(function (k) { mix[k] = 0; });
    ds.forEach(function (x) {
      var w = tot ? x.tokens / tot : 0;
      mix[x.dom] = (mix[x.dom] || 0) + w;
      if (x.dom2) { mix[x.dom2] += w * 0.3; mix[x.dom] -= w * 0.3; }
      q += w * x.q; div += w * x.div; con += w * x.con; rel += w * x.rel;
    });
    // diversity bonus for combining several domains
    var doms = Object.keys(mix).filter(function (k) { return mix[k] > 0.03; }).length;
    return { tokens: tot, mix: mix, q: q, div: Math.min(1, div + doms * 0.02), con: con, rel: rel, n: ds.length, ds: ds };
  };

  // ---------- training estimate ----------
  IT.lrOpt = function (N, opt) { return 0.003 * Math.pow(Math.max(1e5, N) / 1e8, -0.28) * (opt === 'sgd' || opt === 'mom' ? 15 : 1); };
  IT.batchOpt = function (N) { return IT.clamp(5e5 * Math.pow(Math.max(1e5, N) / 1e9, 0.3), 8192, 8e7); };

  IT.jobHardware = function (S, t) {
    var sys = (t.systems || []).map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(Boolean);
    var cloud = t.cloud && t.cloud.count > 0 ? { g: IT.gpu(S, t.cloud.gpu), n: t.cloud.count | 0 } : null;
    if (cloud && !cloud.g) cloud = null;
    return { sys: sys, cloud: cloud };
  };

  IT.estimateTraining = function (S, d, t, opts) {
    opts = opts || {};
    var st = IT.designStats(S, d), a = st.arch, warn = [], err = [];
    var prec = D.precisions[d.prec] || D.precisions.fp32;
    var opt = D.optimizers[t.opt] || D.optimizers.sgd;
    var hw = IT.jobHardware(S, t);
    var gpus = [];
    hw.sys.forEach(function (s) { var g = IT.sysGpu(S, s); for (var i = 0; i < (g ? s.spec.ngpu : 0); i++) gpus.push({ g: g, s: s }); });
    if (hw.cloud) for (var ci = 0; ci < hw.cloud.n; ci++) gpus.push({ g: hw.cloud.g, cloud: true });
    var nG = gpus.length;
    var mix = opts.mix || IT.dataMix(S, t.datasets || []);
    var unique = opts.unique != null ? opts.unique : mix.tokens;
    var epochs = Math.max(0.05, +t.epochs || 1);
    var tokens = unique * epochs;
    if (!opts.post) {
      if (!t.datasets || !t.datasets.length) err.push('Selecteer minimaal één dataset.');
      if (!IT.archAvail(S, a)) err.push(a.name + ' is nog niet onderzocht.');
      // modality checks
      (d.mods || ['text']).forEach(function (m) { if (a.mods.indexOf(m) < 0) err.push(a.name + ' ondersteunt modaliteit "' + m + '" niet.'); });
      if ((d.mods || []).indexOf('image') >= 0 && !(mix.mix.image > 0.02)) warn.push('Vision-modaliteit zonder beelddata levert slechte vision-scores.');
    }
    if (nG === 0) err.push('Wijs hardware toe (eigen systemen of cloud-GPU’s).');
    var minVram = nG ? Math.min.apply(null, gpus.map(function (x) { return x.g.vram; })) : 1;
    // parallelism
    var par = t.par || {};
    var tp = Math.max(1, par.tp | 0), pp = Math.max(1, par.pp | 0), ep = Math.max(1, par.ep | 0);
    if (tp > 1 && !IT.has(S, 'par_tensor')) { err.push('Tensor parallelism is nog niet onderzocht.'); }
    if (pp > 1 && !IT.has(S, 'par_pipeline')) { err.push('Pipeline parallelism is nog niet onderzocht.'); }
    if (par.zero && !IT.has(S, 'par_zero')) { err.push('Sharded optimizer (ZeRO) is nog niet onderzocht.'); }
    if (ep > 1 && !IT.has(S, 'par_expert')) { err.push('Expert parallelism is nog niet onderzocht.'); }
    if (nG > 1 && !IT.has(S, 'par_data')) err.push('Onderzoek eerst data parallelism om meerdere GPU’s te gebruiken.');
    if (t.ckptAct && !IT.has(S, 'ckpt_act')) err.push('Activation checkpointing is nog niet onderzocht.');
    if (prec.tech && !IT.has(S, prec.tech)) err.push(prec.name + ' training is nog niet onderzocht.');
    if (prec.hw && gpus.some(function (x) { return !IT.precSupported(x.g, d.prec); })) warn.push('Niet alle GPU’s ondersteunen ' + prec.name + ' natively: geëmuleerd, veel trager.');
    if (tp * pp > Math.max(1, nG)) err.push('TP×PP (' + tp * pp + ') is groter dan het aantal GPU’s (' + nG + ').');
    var maxNode = hw.sys.length ? Math.max.apply(null, hw.sys.map(function (s) { return s.spec.ngpu; })) : (hw.cloud ? 8 : 1);
    if (tp > maxNode) warn.push('Tensor parallelism over nodes heen: zeer veel communicatie-overhead.');
    var dp = Math.max(1, Math.floor(nG / (tp * pp)));
    var accum = Math.max(1, t.accum | 0);
    var batch = Math.max(256, +t.batch || 65536);
    var micro = batch / (accum * dp);
    // memory per GPU
    var mixed = !!t.mixed && d.prec !== 'fp32';
    var wB = prec.bytes, master = mixed ? 4 : 0, gB = prec.bytes, oB = opt.state;
    var shard = tp * pp;
    var expertShare = a.moe ? (st.params - st.active) / st.params : 0;
    var paramsPerGpu = st.params / shard * (a.moe && ep > 1 ? (1 - expertShare + expertShare / ep) : 1);
    var stateB = master + gB + oB;
    var zeroDiv = par.zero ? dp : 1;
    var offload = !!t.offload;
    var memStates = paramsPerGpu * (wB + (offload ? gB : stateB / zeroDiv));
    var act = micro * d.layers / pp * d.hidden * (t.ckptAct ? 2 : 16) * Math.max(2, prec.bytes) / tp * (st.isAtt && d.attn === 'mha' ? Math.max(1, d.ctx / 4096) : 1);
    var memGpu = (memStates + act) / 1e9 + Math.min(0.8, 0.15 + minVram * 0.02);
    var fits = memGpu <= minVram * 0.94;
    if (!fits && nG) err.push('Out of memory: ' + memGpu.toFixed(1) + ' GB per GPU nodig, ' + minVram + ' GB beschikbaar. Verklein het model/batch of gebruik sharding, checkpointing of offloading.');
    if (offload) {
      var ramNeed = st.params * stateB / 1e9;
      var ramHave = IT.sum(hw.sys, function (s) { return s.spec.ram; }) + (hw.cloud ? hw.cloud.n * 128 : 0);
      if (ramNeed > ramHave) err.push('CPU-offloading vereist ' + IT.fmtNum(ramNeed) + ' GB systeem-RAM (' + IT.fmtNum(ramHave) + ' GB aanwezig).');
    }
    // throughput
    var peak = IT.sum(hw.sys, function (s) { return IT.sysUsable(S, s) ? IT.sysFlops(S, s, d.prec) : 0; });
    if (hw.cloud) peak += IT.flopsAt(hw.cloud.g, d.prec) * 1e12 * hw.cloud.n * 0.92;
    var utilF = Math.min(1, Math.pow(Math.max(1, micro) / 4096, 0.25));
    var tpLink = hw.sys.length && hw.sys[0].link !== 'pcie' ? 0.03 : 0.22;
    var tpPen = tp > 1 ? 1 / (1 + tpLink * (tp - 1) * (tp > maxNode ? 4 : 1)) : 1;
    var bubble = pp > 1 ? 1 - (pp - 1) / (accum + pp - 1) : 1;
    var comm = (par.zero ? 1.5 : 1) * (a.moe ? (ep > 1 ? 1.2 : 1.6) : 1);
    var nodes = hw.sys.slice(); if (hw.cloud) for (var k = 0; k < Math.ceil(hw.cloud.n / 8); k++) nodes.push({ spec: { nic: IT.yearOf(S.day) >= 2021 ? 'n400' : 'n100' } });
    var inter = IT.interScale(S, nodes, comm);
    var moePen = a.moe && ep <= 1 && nG > 1 ? 0.75 : 1;
    var staffF = 1 + Math.min(0.2, IT.staffPower(S, 'ml') * 0.004 + IT.staffPower(S, 'hpc') * 0.004) + S.founder.sk.ai * 0.002;
    var mfu = a.mfu * utilF * tpPen * bubble * (t.ckptAct ? 0.75 : 1) * (offload ? 0.55 : 1) * inter * moePen * (S.tech.mult.trainEff || 1) * staffF;
    if (prec.hw && gpus.some(function (x) { return !IT.precSupported(x.g, d.prec); })) mfu *= 0.35;
    mfu = Math.min(0.72, mfu);
    var tps = peak * mfu / st.fpt;
    var timeScale = 1.5 * S.diff.train;
    var days = tps > 0 ? tokens / tps / 86400 / timeScale : Infinity;
    // costs (energy of own systems + cloud rental)
    var watts = IT.sum(hw.sys, function (s) { return s.watts; });
    var bld = hw.sys[0] ? S.buildings.find(function (b) { return b.id === hw.sys[0].bld; }) : S.buildings[0];
    var ePrice = bld ? IT.energyPrice(S, bld) * IT.bCaps(S, bld).pue : 0.2;
    var partnerCloud = S.partners.some(function (p) { return p.kind === 'cloud' && S.day < p.until; });
    var cloudDay = hw.cloud ? IT.rentPrice(S, hw.cloud.g) * 24 * Math.max(0, hw.cloud.n - IT.futuresGpus(S)) * (partnerCloud ? 0.75 : 1) : 0;
    var costDay = watts * 24 / 1000 * ePrice + cloudDay;
    // quality factors
    var lrO = IT.lrOpt(st.active, t.opt);
    var dev = Math.log10(Math.max(1e-7, +t.lr || 1e-3) / lrO);
    var lrF = Math.exp(-0.9 * dev * dev);
    var bO = IT.batchOpt(st.active);
    var bdev = Math.log2(batch / bO);
    var batchF = Math.exp(-0.035 * bdev * bdev);
    var warm = +t.warmup || 0;
    var warmF = warm < 0.004 ? 0.985 : warm > 0.12 ? 0.985 : 1;
    var wd = +t.wd || 0, wdF = 1 - Math.min(0.08, Math.abs(wd - 0.1) * 0.25) * (t.opt === 'adamw' ? 1 : 0.5);
    var drop = +t.dropout || 0;
    var sched = D.schedulers[t.sched] || D.schedulers.const;
    var tok = D.tokenizers[d.tok] || D.tokenizers.char;
    var dataQF = (0.35 + 0.8 * mix.q) * (0.82 + 0.22 * mix.div);
    var mixPrecQ = mixed || d.prec === 'fp32' ? 1 : 0.97;
    var repEff = epochs <= 1 ? epochs : 1 + 4 * (1 - Math.exp(-(epochs - 1) / 4));
    var dEff = unique * repEff * dataQF * tok.eff * opt.q * sched.q * lrF * batchF * warmF * wdF * (1 - drop * (epochs <= 1.5 ? 0.35 : 0.1)) * prec.q * mixPrecQ * (S.tech.mult.dataEff || 1);
    var nFactor = st.designQ * (S.tech.mult.paramEff || 1) * (S.archGen ? 1 + 0.08 * S.archGen : 1);
    var nEffDense = st.arch.moe ? st.active * Math.pow(st.params / st.active, 0.55) : st.active;
    // overfitting when repeating data many times on a big model
    var gap = epochs > 3 ? 0.012 * (epochs - 3) * Math.pow(Math.max(1, nEffDense / Math.max(1, unique)), 0.25) * (1 - Math.min(0.8, drop * 3)) * (wd < 0.01 ? 1.4 : 1) : 0;
    // divergence risk
    var risk = Math.max(0, dev - 0.35) * 1.1 + prec.risk * (mixed ? 0.5 : 1.5) + (d.prec === 'fp16' && !IT.has(S, 'prec_fp16') ? 0.2 : 0);
    if (warm < 0.004) risk *= 1.6;
    if (t.clip) risk *= 0.45;
    if (st.params > 1e10 && !t.clip) risk += 0.08;
    risk = IT.clamp(risk * S.diff.fail, 0, 0.95);
    var famCaps = {};
    ['lang', 'vis', 'aud'].forEach(function (fam) {
      var ne = nEffDense * (a.eff[fam] || 0.01) * nFactor;
      var L = E0 + A0 / Math.pow(Math.max(10, ne), ALPHA) + B0 / Math.pow(Math.max(1e3, dEff), BETA) + gap;
      famCaps[fam] = Math.log10(1 / (L - E0));
    });
    var lossAt = function (f) {
      var ne = nEffDense * (a.eff.lang || 0.01) * nFactor;
      return E0 + A0 / Math.pow(Math.max(10, ne), ALPHA) + B0 / Math.pow(Math.max(1e3, dEff * Math.max(0.002, f)), BETA);
    };
    if (dev > 0.6) warn.push('Learning rate wijkt sterk af van het geschatte optimum (' + lrO.toExponential(1) + ').');
    if (Math.abs(bdev) > 3) warn.push('Batchgrootte ver van optimum (~' + IT.fmtTok(bO) + ' tokens).');
    if (epochs > 4) warn.push('Meer dan 4 epochs: risico op overfitting.');
    if (risk > 0.25) warn.push('Hoog risico op divergentie (' + IT.pct(risk) + ').');
    if (d.ctx > 4096 * (D.posenc[d.pos] || D.posenc.learned).ext * (a.seq + 0.2) * 2) warn.push('Positional encoding/architectuur schaalt slecht naar deze contextlengte.');
    if (days > 365) warn.push('Training duurt langer dan een jaar met deze hardware.');
    return {
      err: err, warn: warn, ok: err.length === 0, st: st, params: st.params, active: st.active, tokens: tokens, unique: unique, flops: st.fpt * tokens,
      memGpu: memGpu, minVram: minVram, fits: fits, nG: nG, dp: dp, tp: tp, pp: pp, mfu: mfu, peak: peak, tps: tps, days: days, costDay: costDay, cost: costDay * (isFinite(days) ? days : 0),
      risk: risk, lrOpt: lrO, batchOpt: bO, famCaps: famCaps, lossAt: lossAt, gap: gap, mix: mix, watts: watts, dEff: dEff, cloudDay: cloudDay, timeScale: timeScale,
      predCap: famCaps.lang
    };
  };

  // ---------- skills & benchmarks ----------
  var catDiffOff = { agentcode: 0.25, math: 0.12, reason: 0.12, science: 0.05, longctx: 0.05, multimodal: 0.1, tool: 0.08, halluc: 0, safety: -0.15, instruct: -0.05, lang: -0.1, general: 0, reliab: 0.05, code: 0.05, vision: 0, audio: 0 };
  var genCats = ['code', 'agentcode', 'math', 'reason', 'tool', 'instruct', 'longctx'];
  IT.computeSkills = function (S, m, est, mix) {
    var a = IT.arch(m.arch), sk = {};
    var dom = function (k) { var f = mix.mix[k] || 0, r = D.refMix[k] || 0.01; return IT.clamp(0.22 * Math.log2((f + 0.01) / (r + 0.01)), -0.5, 0.45); };
    D.benchCats.forEach(function (c) {
      var base = est.famCaps[c.fam];
      if (c.mod && (m.mods || []).indexOf(c.mod) < 0) { sk[c.id] = -9; return; }
      var db = 0, wt = 0; for (var k in c.dom) { db += c.dom[k] * dom(k); wt += c.dom[k]; }
      var s = base + (wt ? db / wt : 0);
      if (!a.gen && genCats.indexOf(c.id) >= 0) s -= 0.6;
      if (c.id === 'longctx') s += IT.clamp(Math.log2(m.ctx / 4096) * 0.1 * (a.seq + 0.2) * Math.min(2, (D.posenc[m.design.pos] || D.posenc.learned).ext / 2), -0.8, 0.6);
      if (c.id === 'instruct') s -= 0.45;
      if (c.id === 'safety') s -= 0.3;
      if (c.id === 'halluc' || c.id === 'reliab') s += (mix.q - 0.6) * 0.7 + (mix.rel - 0.6) * 0.4 - mix.con * 0.5 - 0.12;
      if (c.id === 'agentcode' && !(mix.mix.agent > 0.01 || mix.mix.tool > 0.01)) s -= 0.25;
      sk[c.id] = s;
    });
    return sk;
  };
  IT.benchGen = function (S, cat) { return S.bench.gen[cat] || 0; };
  IT.benchDiff = function (S, cat, gen) {
    var g = gen == null ? IT.benchGen(S, cat) : gen;
    var base = g < D.benchGenDiff.length ? D.benchGenDiff[g] : D.benchGenDiff[D.benchGenDiff.length - 1] + 0.25 * (g - D.benchGenDiff.length + 1);
    return base + (catDiffOff[cat] || 0);
  };
  IT.benchGenName = function (g) { return g < D.benchGenName.length ? D.benchGenName[g] : 'Horizon-' + (g - D.benchGenName.length + 2); };
  IT.scoreFor = function (S, skill, cat, gen, contam) {
    if (skill <= -8) return null;
    return 100 * IT.sigmoid(7 * (skill + (contam || 0) * 0.35 - IT.benchDiff(S, cat, gen)));
  };
  IT.modelSkill = function (S, m, cat, levelId) {
    var s = m.skills[cat]; if (s == null) return -9;
    var lv = levelId ? D.levels.find(function (l) { return l.id === levelId; }) : null;
    if (lv && (!lv.reason || m.reason)) s += lv.skill * (['reason', 'math', 'code', 'agentcode', 'science'].indexOf(cat) >= 0 ? 1.3 : 0.5);
    return s;
  };
  IT.modelScores = function (S, m, contamOn) {
    var out = {};
    D.benchCats.forEach(function (c) { out[c.id] = IT.scoreFor(S, m.skills[c.id], c.id, null, contamOn === false ? 0 : m.contam); });
    return out;
  };
  IT.modelOverall = function (S, m) { // headline score (avg of core benchmarks, current generation)
    var cats = ['general', 'lang', 'code', 'math', 'reason', 'science', 'instruct', 'halluc'];
    return IT.sum(cats, function (c) { return IT.scoreFor(S, m.skills[c], c, null, m.contam) || 0; }) / cats.length;
  };
  IT.modelCap = function (m) { return m.skills.general; };

  // reference inference economics
  IT.modelInferBytes = function (m) { var q = D.quants[m.quant || 'none']; return q && q.bytes ? q.bytes : Math.min(2, (D.precisions[m.design.prec] || D.precisions.fp16).bytes); };
  IT.refInferGpu = function (S) {
    var gs = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g) && !g.own; });
    return IT.maxBy(gs, function (g) { return (IT.flopsAt(g, 'fp16') + g.bw * 0.2) / IT.gpuPrice(S, g); }) || D.gpus[0];
  };
  IT.modelEcon = function (S, m) {
    var g = IT.refInferGpu(S);
    var bytes = IT.modelInferBytes(m);
    var n = Math.max(1, Math.ceil(m.params * bytes * 1.25 / (g.vram * 1e9)));
    var comp = IT.flopsAt(g, bytes <= 1 ? 'fp8' : 'fp16') * 1e12 * n * 0.38 / (2 * m.active * (m.ctxCost || 1));
    var mem = g.bw * 1e9 * n * 0.75 / (m.active * bytes) * 64;
    var tps = Math.min(comp, mem) * (S.tech.mult.inferEff || 1) * (m.speedMul || 1);
    var perHour = IT.rentPrice(S, g) * n;
    var costPerM = perHour / 3600 / Math.max(1e-9, tps) * 1e6;
    var single = g.bw * 1e9 * n * 0.6 / (m.active * bytes) * (m.speedMul || 1); // single-stream tokens/s
    return { gpu: g, n: n, tps: tps, costPerM: costPerM, speed: Math.min(single, 400 * (m.speedMul || 1)), energyPerM: g.w * n / 1000 / (tps * 3600 / 1e6) };
  };

  // ---------- start training ----------
  IT.defaultDesign = function (S) {
    var y = IT.yearOf(S.day);
    var arch = IT.has(S, 'arch_decoder') ? 'dec' : IT.has(S, 'arch_transformer') ? 'encdec' : IT.has(S, 'arch_lstm') ? 'lstm' : 'rnn';
    return { name: S.company.series || 'Model', version: '1', arch: arch, layers: arch === 'lstm' || arch === 'rnn' ? 2 : 12, hidden: arch === 'lstm' || arch === 'rnn' ? 512 : 768, heads: 12, ctx: arch === 'lstm' || arch === 'rnn' ? 256 : 2048, vocab: IT.has(S, 'tok_bpe') ? 50000 : 20000, experts: 8, topk: 2, attn: 'mha', pos: IT.has(S, 'pos_rope') ? 'rope' : 'learned', act: IT.has(S, 'act_swiglu') ? 'swiglu' : IT.has(S, 'act_gelu') ? 'gelu' : 'tanh', prec: y >= 2020 && IT.has(S, 'prec_bf16') ? 'bf16' : 'fp32', tok: IT.has(S, 'tok_bpe') ? 'bpe' : 'word', mods: ['text'], quant: 'none' };
  };
  IT.defaultTrain = function (S) {
    return { datasets: [], epochs: 1, batch: 65536, accum: 1, lr: 0.002, sched: IT.has(S, 'sched_cosine') ? 'cosine' : 'step', warmup: 0.02, opt: IT.has(S, 'opt_adamw') ? 'adamw' : IT.has(S, 'opt_adam') ? 'adam' : 'mom', wd: 0.1, clip: true, dropout: 0, mixed: true, ckptAct: false, ckptEvery: 5, par: { tp: 1, pp: 1, ep: 1, zero: false }, offload: false, systems: [], cloud: { gpu: '', count: 0 } };
  };
  IT.systemsFree = function (S, ids) { return ids.every(function (id) { var s = S.systems.find(function (x) { return x.id === id; }); return s && s.assign === 'idle'; }); };

  IT.startTraining = function (S, d, t, opts) {
    var est = IT.estimateTraining(S, d, t);
    if (!est.ok) return { ok: false, msg: est.err[0] };
    if (!IT.systemsFree(S, t.systems || [])) {
      if (!(opts && opts.queue)) return { ok: false, msg: 'Niet alle gekozen systemen zijn vrij. Gebruik de wachtrij.' };
    }
    var m = {
      id: IT.uid(S, 'm'), owner: 'player', name: d.name, version: d.version || '1', arch: d.arch, design: JSON.parse(JSON.stringify(d)),
      params: est.params, active: est.active, ctx: d.ctx, mods: (d.mods || ['text']).slice(), status: 'training', created: S.day,
      quant: d.quant || 'none', kvPerTok: est.st.kvPerTok, ctxCost: est.st.ctxCost, speedMul: 1, reason: false, sft: false, pref: false,
      imageGen: !!est.st.arch.imageGen, trainCfg: { par: JSON.parse(JSON.stringify(t.par || {})), accum: t.accum, ckptAct: t.ckptAct, mixed: t.mixed, opt: t.opt, batch: t.batch, lr: t.lr, sched: t.sched, clip: t.clip, ckptEvery: t.ckptEvery, offload: t.offload }, contam: est.mix.con, dataQ: est.mix.q, mixSnap: est.mix.mix, tokens: est.tokens, series: d.name, post: [], stable: true
    };
    var job = {
      id: IT.uid(S, 'j'), kind: 'pretrain', model: m.id, cfg: JSON.parse(JSON.stringify(t)), design: m.design, done: 0, total: est.flops, status: 'queued',
      ckpt: 0, ckptDay: S.day, cost: 0, loss: [], est: null, started: null, divergeAt: IT.chance(S, est.risk) ? IT.rrange(S, 0.05, 0.92) : null, budget: (opts && opts.budget) || 0
    };
    S.models.push(m); S.jobs.push(job);
    IT.tryStartJob(S, job);
    IT.founderXp(S, 'ai', 3);
    return { ok: true, model: m, job: job, queued: job.status === 'queued' };
  };
  IT.tryStartJob = function (S, job) {
    if (job.status !== 'queued') return false;
    var ids = job.cfg.systems || [];
    if (!IT.systemsFree(S, ids)) return false;
    if (ids.some(function (id) { var s = S.systems.find(function (x) { return x.id === id; }); return !s || !IT.sysUsable(S, s); })) return false;
    ids.forEach(function (id) { S.systems.find(function (x) { return x.id === id; }).assign = 'job:' + job.id; });
    job.status = 'running'; job.started = job.started || S.day;
    var m = S.models.find(function (x) { return x.id === job.model; });
    IT.news(S, 'Training gestart: ' + (m ? m.name + ' v' + m.version : job.kind) + '.', 'info');
    return true;
  };
  IT.releaseJobHw = function (S, job) { S.systems.forEach(function (s) { if (s.assign === 'job:' + job.id) s.assign = 'idle'; }); };
  IT.pauseJob = function (S, job) { if (job.status === 'running') { job.status = 'paused'; IT.releaseJobHw(S, job); } };
  IT.resumeJob = function (S, job, newLr) {
    if (job.status !== 'paused' && job.status !== 'failed_ckpt') return { ok: false, msg: 'Job is niet gepauzeerd.' };
    if (newLr) { job.cfg.lr = newLr; job.divergeAt = null; var e = IT.jobEstimate(S, job); if (IT.chance(S, e.risk)) job.divergeAt = Math.min(0.99, job.done / job.total + IT.rrange(S, 0.02, 0.5)); }
    job.status = 'queued';
    if (!IT.tryStartJob(S, job)) return { ok: true, msg: 'In de wachtrij tot hardware vrij is.' };
    return { ok: true };
  };
  IT.cancelJob = function (S, job) {
    IT.releaseJobHw(S, job);
    S.jobs = S.jobs.filter(function (j) { return j !== job; });
    var m = S.models.find(function (x) { return x.id === job.model; });
    if (m && m.status === 'training') { m.status = 'cancelled'; S.models = S.models.filter(function (x) { return x !== m; }); }
    if (job.kind === 'data') { var ds = S.datasets.find(function (x) { return x.id === job.ds; }); if (ds) ds.busy = false; }
  };
  IT.jobEstimate = function (S, job) {
    if (job.kind === 'pretrain') return IT.estimateTraining(S, job.design, job.cfg);
    return IT.estimateTraining(S, job.design, job.cfg, { post: true, unique: job.tokens, mix: job.mix || { tokens: job.tokens, mix: {}, q: 0.7, div: 0.7, con: 0, rel: 0.7 } });
  };

  IT.tickJobs = function (S) {
    S.jobs.forEach(function (job) { if (job.status === 'queued') IT.tryStartJob(S, job); });
    S.jobs.slice().forEach(function (job) {
      if (job.status !== 'running') return;
      var est = IT.jobEstimate(S, job);
      job.est = { tps: est.tps, mfu: est.mfu, memGpu: est.memGpu, minVram: est.minVram, costDay: est.costDay, peak: est.peak, watts: est.watts, days: est.days };
      var hw = IT.jobHardware(S, job.cfg);
      // hardware failure / outage roll back to checkpoint
      var hit = hw.sys.find(function (s) { return s.broken || s.outage; });
      if (hit) {
        var reason = hit.outage ? 'stroomuitval' : 'hardwaredefect';
        hw.sys.forEach(function (s) { s.outage = false; });
        if (job.cfg.ckptEvery > 0) {
          var lost = job.done - job.ckpt; job.done = job.ckpt;
          IT.news(S, 'Training ' + IT.jobLabel(S, job) + ' onderbroken door ' + reason + '. Teruggezet naar checkpoint (' + IT.pct(lost / job.total) + ' verloren).', 'bad');
          if (hit.broken) { job.status = 'paused'; IT.releaseJobHw(S, job); job.autoResume = true; }
        } else {
          IT.failJob(S, job, 'Training mislukt door ' + reason + ' — geen checkpoints, alle voortgang verloren.');
        }
        return;
      }
      if (!est.fits) { IT.failJob(S, job, 'Out of memory: ' + est.memGpu.toFixed(1) + ' GB nodig per GPU.'); return; }
      if (est.tps <= 0) return;
      var perDay = est.tps * 86400 * est.timeScale * est.st.fpt;
      job.done = Math.min(job.total, job.done + perDay);
      var f = job.done / job.total;
      if (est.cloudDay) { IT.spend(S, 'cloudRent', est.cloudDay); }
      job.cost += est.costDay;
      if (job.budget && job.cost > job.budget) { IT.pauseJob(S, job); IT.news(S, IT.jobLabel(S, job) + ' gepauzeerd: budget van ' + IT.eur(job.budget) + ' bereikt.', 'warn'); return; }
      if (job.cfg.ckptEvery > 0 && S.day - job.ckptDay >= job.cfg.ckptEvery) { job.ckpt = job.done; job.ckptDay = S.day; IT.spend(S, 'storage', Math.max(1, job.design ? IT.designStats(S, job.design).params * 16 / 1e12 * 25 : 5)); }
      if (job.kind === 'pretrain') {
        var lt = est.lossAt(f), lv = lt + est.gap * f + 0.02 * Math.exp(-f * 3);
        if (!job.loss.length || f - job.loss[job.loss.length - 1].f > 0.012 || f >= 1) { job.loss.push({ f: f, t: +lt.toFixed(4), v: +lv.toFixed(4) }); if (job.loss.length > 90) job.loss.splice(1, 1); }
        if (job.divergeAt != null && f >= job.divergeAt) {
          job.divergeAt = null;
          job.loss.push({ f: f, t: 9.9, v: 9.9 });
          if (job.cfg.ckptEvery > 0) {
            job.done = job.ckpt; job.status = 'failed_ckpt'; IT.releaseJobHw(S, job);
            IT.news(S, 'Loss divergeerde (NaN) bij ' + IT.jobLabel(S, job) + '. Hervat vanaf checkpoint met een lagere learning rate.', 'bad');
          } else IT.failJob(S, job, 'Loss divergeerde (NaN) en er waren geen checkpoints.');
          S.stats.trainFails = (S.stats.trainFails || 0) + 1;
          return;
        }
      }
      if (job.done >= job.total) IT.finishJob(S, job, est);
    });
    // auto-resume jobs paused for broken hardware once repaired
    S.jobs.forEach(function (job) {
      if (job.status === 'paused' && job.autoResume) {
        var hw = IT.jobHardware(S, job.cfg);
        if (hw.sys.every(function (s) { return IT.sysUsable(S, s) && s.assign === 'idle'; })) { job.autoResume = false; job.status = 'queued'; IT.tryStartJob(S, job); }
      }
    });
  };
  IT.jobLabel = function (S, job) { var m = S.models.find(function (x) { return x.id === job.model; }); return m ? m.name + ' v' + m.version : (job.label || job.kind); };
  IT.failJob = function (S, job, msg) {
    IT.releaseJobHw(S, job);
    S.jobs = S.jobs.filter(function (j) { return j !== job; });
    var m = S.models.find(function (x) { return x.id === job.model; });
    if (m && m.status === 'training') m.status = 'failed';
    m && (m.failMsg = msg);
    S.stats.trainFails = (S.stats.trainFails || 0) + 1;
    IT.news(S, msg + ' (' + IT.jobLabel(S, job) + ')', 'bad');
    S.rep.innovation = Math.max(0, S.rep.innovation - 0.2);
  };
  IT.finishJob = function (S, job, est) {
    IT.releaseJobHw(S, job);
    S.jobs = S.jobs.filter(function (j) { return j !== job; });
    if (job.kind === 'data') { IT.finishDataJob(S, job); return; }
    var m = S.models.find(function (x) { return x.id === job.model; });
    if (!m) return;
    if (job.kind === 'pretrain') {
      m.skills = IT.computeSkills(S, m, est, est.mix);
      m.finalLoss = est.lossAt(1); m.valLoss = m.finalLoss + est.gap;
      m.tokens = est.tokens; m.trainCost = job.cost; m.trainFlops = job.total;
    } else IT.applyPost(S, job, m);
    m.status = 'ready'; m.ready = S.day;
    m.econ = IT.modelEcon(S, m);
    S.stats.modelsTrained = (S.stats.modelsTrained || 0) + 1;
    IT.founderXp(S, 'ai', 6 + Math.log10(1 + job.total / 1e15));
    IT.founderXp(S, 'res', 2);
    IT.news(S, 'Model klaar: ' + m.name + ' v' + m.version + ' — score ' + IT.modelOverall(S, m).toFixed(1) + ' (' + IT.fmtParams(m.params) + ' params).', 'good');
    IT.milestone(S, 'firstmodel', 'Eerste model getraind: ' + m.name);
    if (IT.onModelReady) IT.onModelReady(S, m);
  };

  // ---------- post-training ----------
  IT.postKinds = [
    { id: 'sft', name: 'Supervised fine-tuning', tech: 'pt_sft', data: 'instruct', frac: 0.02, desc: 'Leert instructies volgen. Vereist instructiedata.' },
    { id: 'lora', name: 'LoRA (domeinadapter)', tech: 'pt_lora', data: 'any', frac: 0.004, desc: 'Goedkope specialisatie op één domein.' },
    { id: 'qlora', name: 'QLoRA', tech: 'pt_qlora', data: 'any', frac: 0.003, mem: 0.35, desc: 'LoRA met 4-bit basismodel: veel minder geheugen.' },
    { id: 'dpo', name: 'Preference optimization', tech: 'pt_dpo', data: 'pref', frac: 0.01, desc: 'Betere voorkeuren, veiligheid en arena-score.' },
    { id: 'rl', name: 'Reasoning RL', tech: 'pt_rl', frac: 0.12, desc: 'Reasoningmodel: sterk in wiskunde, code en redeneren. Vereist SFT.' },
    { id: 'cpt', name: 'Knowledge transfer (doorgezette pretraining)', tech: null, data: 'any', frac: 0, desc: 'Extra data toevoegen zonder opnieuw te trainen.' },
    { id: 'distill', name: 'Distillation naar kleiner model', tech: 'pt_distill', frac: 0, desc: 'Nieuw klein model leert van dit model.' },
    { id: 'prune', name: 'Pruning', tech: 'pt_prune', frac: 0.003, desc: 'Verwijdert parameters: goedkoper, iets zwakker.' },
    { id: 'quant', name: 'Quantization', tech: 'pt_quant', frac: 0.0005, desc: 'INT8/INT4 inferentie: sneller en goedkoper.' },
    { id: 'merge', name: 'Model merging', tech: 'pt_merge', frac: 0.0005, desc: 'Combineer twee varianten met dezelfde basis.' },
    { id: 'specdec', name: 'Speculative decoding', tech: 'pt_specdec', frac: 0.001, desc: 'Gebruik een klein draft-model voor ~1,9× snelheid.' },
    { id: 'inferopt', name: 'Inferentie-optimalisatie', tech: 'pt_inferopt', frac: 0.0005, desc: 'Kernels en batching: ~1,25× snelheid.' }
  ];
  IT.startPost = function (S, m, kind, o) {
    o = o || {};
    var k = IT.postKinds.find(function (x) { return x.id === kind; });
    if (!k) return { ok: false, msg: 'Onbekend' };
    if (k.tech && !IT.has(S, k.tech)) return { ok: false, msg: k.name + ' is nog niet onderzocht.' };
    if (m.status !== 'ready' && m.status !== 'released' && m.status !== 'retired') return { ok: false, msg: 'Model is niet beschikbaar.' };
    if (kind === 'rl' && !m.sft) return { ok: false, msg: 'Reasoning RL vereist eerst SFT.' };
    if ((kind === 'quant' || kind === 'inferopt') && m.post.indexOf(kind) >= 0) return { ok: false, msg: 'Al toegepast.' };
    var nd = JSON.parse(JSON.stringify(m.design));
    var tokens, mix = null, flops, newParams = m.params, newActive = m.active;
    var dsIds = o.datasets || [];
    if (k.data) {
      mix = IT.dataMix(S, dsIds);
      if (!mix.tokens && kind !== 'quant') return { ok: false, msg: 'Kies data voor deze stap.' };
      if (k.data === 'instruct' && !(mix.mix.instruct > 0.3)) return { ok: false, msg: 'SFT vereist instructiedata (minstens 30%).' };
      if (k.data === 'pref' && !(mix.mix.pref > 0.3)) return { ok: false, msg: 'Preference optimization vereist voorkeursdata.' };
    }
    if (kind === 'distill') {
      var sd = o.student; if (!sd) return { ok: false, msg: 'Geef een studentontwerp op.' };
      var sst = IT.designStats(S, sd);
      if (sst.params >= m.params * 0.8) return { ok: false, msg: 'Student moet duidelijk kleiner zijn dan de teacher.' };
      tokens = Math.max(1e8, +o.tokens || sst.params * 20);
      flops = sst.fpt * tokens + 2 * m.active * tokens; // student training + teacher inference
      nd = JSON.parse(JSON.stringify(sd)); newParams = sst.params; newActive = sst.active;
    } else if (kind === 'cpt') {
      tokens = mix.tokens * Math.max(0.1, +o.epochs || 1); flops = IT.designStats(S, m.design).fpt * tokens;
    } else if (kind === 'rl') {
      tokens = Math.max(1e7, m.tokens * 0.06); flops = IT.designStats(S, m.design).fpt * tokens * 2;
    } else {
      tokens = mix && mix.tokens ? Math.min(mix.tokens, m.tokens * 0.1) : m.tokens * k.frac;
      flops = Math.max(1e12, (kind === 'lora' || kind === 'qlora' ? 2 * m.active : IT.designStats(S, m.design).fpt) * tokens * (kind === 'quant' || kind === 'inferopt' || kind === 'merge' || kind === 'prune' || kind === 'specdec' ? 0.05 : 1));
    }
    if (kind === 'merge') {
      var other = S.models.find(function (x) { return x.id === o.other; });
      if (!other || other === m) return { ok: false, msg: 'Kies een tweede model.' };
      if (other.arch !== m.arch || Math.abs(other.params - m.params) / m.params > 0.02) return { ok: false, msg: 'Merging vereist dezelfde architectuur en grootte.' };
    }
    if (kind === 'specdec') {
      var draft = S.models.find(function (x) { return x.id === o.other; });
      if (!draft || draft.params > m.params * 0.25) return { ok: false, msg: 'Kies een draft-model van maximaal 25% van de grootte.' };
    }
    var cfg = Object.assign(IT.defaultTrain(S), JSON.parse(JSON.stringify(o.cfg || (kind !== 'distill' && m.trainCfg) || {})));
    cfg.systems = o.systems || cfg.systems || []; cfg.cloud = o.cloud || cfg.cloud; cfg.epochs = 1; cfg.datasets = dsIds;
    if (kind === 'qlora' || kind === 'lora') { cfg.offload = false; }
    var nm = {
      id: IT.uid(S, 'm'), owner: 'player', name: kind === 'distill' ? (o.name || m.name + ' Mini') : m.name, version: kind === 'distill' ? '1' : IT.bumpVersion(S, m),
      arch: nd.arch, design: nd, params: newParams, active: newActive, ctx: nd.ctx, mods: (nd.mods || m.mods).slice(), status: 'training', created: S.day,
      quant: kind === 'quant' ? (o.quant || 'int8') : m.quant, kvPerTok: m.kvPerTok, ctxCost: m.ctxCost, speedMul: m.speedMul, reason: m.reason, sft: m.sft, pref: m.pref,
      imageGen: m.imageGen, contam: m.contam, dataQ: m.dataQ, mixSnap: m.mixSnap, tokens: m.tokens, series: m.series, post: m.post.concat([kind]), parent: m.id, trainCfg: m.trainCfg, skills: JSON.parse(JSON.stringify(m.skills)), stable: kind !== 'rl' || !!o.stable
    };
    if (kind === 'distill') { var s2 = IT.designStats(S, nd); nm.kvPerTok = s2.kvPerTok; nm.ctxCost = s2.ctxCost; nm.post = ['distill']; nm.speedMul = 1; nm.quant = 'none'; }
    var job = { id: IT.uid(S, 'j'), kind: kind, model: nm.id, src: m.id, opts: JSON.parse(JSON.stringify(o)), cfg: cfg, design: kind === 'qlora' ? Object.assign({}, nd, { prec: 'fp16' }) : nd, tokens: tokens, mix: mix, done: 0, total: flops, status: 'queued', ckpt: 0, ckptDay: S.day, cost: 0, loss: [] };
    var est = IT.jobEstimate(S, job);
    if (kind === 'qlora') est.memGpu *= 0.35;
    if (!est.ok && !(kind === 'qlora' && est.err.length === 1 && /memory/.test(est.err[0]))) return { ok: false, msg: est.err[0] };
    S.models.push(nm); S.jobs.push(job);
    IT.tryStartJob(S, job);
    return { ok: true, model: nm, job: job, est: est };
  };
  IT.bumpVersion = function (S, m) {
    var base = String(m.version).split('.')[0];
    var same = S.models.filter(function (x) { return x.name === m.name && String(x.version).split('.')[0] === base; }).length;
    return base + '.' + same;
  };
  IT.applyPost = function (S, job, m) {
    var o = job.opts || {}, sk = m.skills, src = S.models.find(function (x) { return x.id === job.src; });
    var add = function (cats, v) { cats.forEach(function (c) { if (sk[c] > -8) sk[c] += v; }); };
    var mix = job.mix;
    switch (job.kind) {
      case 'sft': m.sft = true; add(['instruct'], 0.45 + (mix ? (mix.q - 0.6) * 0.2 : 0)); add(['general', 'lang', 'tool'], 0.04); add(['safety'], 0.12); break;
      case 'lora': case 'qlora':
        var gain = job.kind === 'qlora' ? 0.85 : 1;
        D.benchCats.forEach(function (c) { var w = 0; for (var k in c.dom) w += c.dom[k] * (mix.mix[k] || 0); if (w > 0.15) sk[c.id] += 0.14 * gain * Math.min(1, w); });
        add(['general'], -0.02); m.lora = true; break;
      case 'dpo': m.pref = true; add(['safety'], 0.32); add(['halluc', 'reliab'], 0.08); add(['instruct'], 0.06); m.arenaBonus = (m.arenaBonus || 0) + 0.06; break;
      case 'rl':
        m.reason = true; add(['reason', 'math'], 0.26); add(['code', 'agentcode'], 0.2); add(['science', 'general', 'tool'], 0.08);
        if (IT.chance(S, m.pref ? 0.1 : 0.3)) { add(['halluc'], -0.07); IT.news(S, 'Reward hacking gedetecteerd bij ' + m.name + ': meer hallucinaties.', 'warn'); }
        break;
      case 'cpt':
        var ne = IT.estimateTraining(S, m.design, Object.assign({}, job.cfg, { datasets: job.opts.datasets || [], epochs: 1 }), { post: true, mix: mix, unique: m.tokens + job.tokens });
        var fresh = IT.computeSkills(S, m, ne, mix);
        D.benchCats.forEach(function (c) { if (sk[c.id] > -8 && fresh[c.id] > -8) sk[c.id] = Math.max(sk[c.id] - 0.02, sk[c.id] + (fresh[c.id] - sk[c.id]) * 0.5); });
        m.tokens += job.tokens; m.contam = (m.contam + mix.con) / 2; break;
      case 'distill':
        var est = IT.estimateTraining(S, m.design, Object.assign({}, job.cfg, { epochs: 1 }), { post: true, unique: job.tokens, mix: { tokens: job.tokens, mix: src.mixSnap || {}, q: 0.85, div: 0.7, con: src.contam * 0.5, rel: 0.85 } });
        var own = IT.computeSkills(S, m, est, { mix: src.mixSnap || {}, q: 0.85, rel: 0.85, con: 0 });
        D.benchCats.forEach(function (c) {
          var t = src.skills[c.id], s = own[c.id];
          if (t <= -8 || s <= -8) { sk[c.id] = s; return; }
          sk[c.id] = Math.min(t - 0.03, s + 0.6 * Math.max(0, t - s));
        });
        m.reason = src.reason && m.active > 1e9; m.sft = src.sft; m.pref = src.pref; m.mixSnap = src.mixSnap; m.contam = src.contam * 0.5; m.tokens = job.tokens; break;
      case 'prune':
        var x = IT.clamp(+o.frac || 0.2, 0.05, 0.6);
        m.params *= 1 - x; m.active *= 1 - x; add(D.benchCats.map(function (c) { return c.id; }), -(0.05 * x + 0.5 * x * x)); m.kvPerTok *= 1 - x * 0.5; break;
      case 'quant': var q = D.quants[m.quant]; m.speedMul *= 1; add(D.benchCats.map(function (c) { return c.id; }), Math.log10(q.q) * 4); break;
      case 'merge':
        var ot = S.models.find(function (x) { return x.id === o.other; });
        if (ot) D.benchCats.forEach(function (c) { if (sk[c.id] > -8) sk[c.id] = Math.max(sk[c.id], ot.skills[c.id]) - 0.015 + 0.02; });
        m.reason = m.reason || (ot && ot.reason); break;
      case 'specdec': m.speedMul *= 1.9; break;
      case 'inferopt': m.speedMul *= 1.25; break;
    }
  };

  // ---------- benchmark generations & leaderboards ----------
  IT.allReleasedModels = function (S) {
    var out = S.models.filter(function (m) { return m.status === 'released'; }).map(function (m) { return { owner: S.company.name, m: m, player: true }; });
    S.comps.forEach(function (c) { if (!c.dead && c.model) out.push({ owner: c.name, m: c.model, comp: c }); (c.oldModels || []).forEach(function (om) { out.push({ owner: c.name, m: om, comp: c, legacy: true }); }); });
    return out;
  };
  IT.tickBenchmarks = function (S) {
    var all = IT.allReleasedModels(S);
    D.benchCats.forEach(function (c) {
      var best = null, bs = -1;
      all.forEach(function (x) { var sc = IT.scoreFor(S, x.m.skills[c.id], c.id, null, x.m.contam); if (sc != null && sc > bs) { bs = sc; best = x; } });
      var rec = S.bench.rec[c.id];
      if (best && (!rec || rec.gen !== IT.benchGen(S, c.id) || bs > rec.score + 0.05)) {
        if (rec && rec.gen === IT.benchGen(S, c.id) && bs > rec.score + 2) IT.news(S, best.m.name + ' (' + best.owner + ') breekt het ' + c.name + '-record: ' + bs.toFixed(1) + '.', best.player ? 'good' : 'info');
        S.bench.rec[c.id] = { gen: IT.benchGen(S, c.id), score: bs, model: best.m.name + ' v' + best.m.version, owner: best.owner, d: S.day };
        if (best.player) { S.rep.innovation = Math.min(100, S.rep.innovation + 0.3); }
      }
      if (bs >= 92) {
        S.bench.gen[c.id] = IT.benchGen(S, c.id) + 1;
        S.bench.hist.push({ d: S.day, cat: c.id, gen: S.bench.gen[c.id] });
        IT.news(S, 'Nieuwe benchmarkgeneratie: ' + c.name + ' ' + IT.benchGenName(S.bench.gen[c.id]) + ' (oude benchmark verzadigd).', 'info');
      }
    });
  };

  // ---------- Model Arena (Elo) ----------
  IT.perceived = function (S, m) {
    var s = (m.skills.general + m.skills.lang + (m.skills.instruct > -8 ? m.skills.instruct : m.skills.general - 0.4) + m.skills.code * 0.6 + m.skills.halluc * 0.6) / 4.2;
    return s + (m.arenaBonus || 0) + (m.pref ? 0.04 : 0) - (m.sft ? 0 : 0.25);
  };
  IT.tickArena = function (S) {
    var all = IT.allReleasedModels(S).filter(function (x) { return !x.legacy; });
    if (all.length < 2) return;
    all.forEach(function (x) { if (x.m.elo == null) x.m.elo = 1000 + Math.round(IT.perceived(S, x.m) * 200); });
    for (var i = 0; i < 6; i++) {
      var a = IT.pick(S, all), b = IT.pick(S, all); if (a === b) continue;
      var pa = IT.sigmoid((IT.perceived(S, a.m) - IT.perceived(S, b.m)) * 6 + IT.gauss(S) * 0.5);
      var win = IT.rnd(S) < pa ? 1 : 0;
      var ea = 1 / (1 + Math.pow(10, (b.m.elo - a.m.elo) / 400));
      a.m.elo += 16 * (win - ea); b.m.elo -= 16 * (win - ea);
    }
  };

  // ---------- simulated chat ----------
  var chatCats = [
    { cat: 'code', re: /code|python|javascript|functie|function|bug|programm|sql|script|api/i },
    { cat: 'math', re: /\d+\s*[\+\-\*x×\/]\s*\d+|wiskunde|bereken|integraal|vergelijking|som|wortel|math/i },
    { cat: 'reason', re: /waarom|puzzel|logica|redeneer|als .* dan|raadsel|strategie/i },
    { cat: 'science', re: /natuurkunde|biologie|chemie|atoom|dna|planeet|quantum|wetenschap|cel/i },
    { cat: 'vision', re: /afbeelding|foto|plaatje|image/i },
    { cat: 'lang', re: /vertaal|translate|gedicht|samenvat|schrijf|tekst|brief|e-mail/i }
  ];
  IT.chatReply = function (S, m, prompt, levelId) {
    var a = IT.arch(m.arch);
    if (!a.gen) return { q: 0, text: '[' + a.name + '-modellen genereren geen tekst. Uitvoer: klasse #' + (Math.abs(IT.hashNum(prompt)) % 10) + ' (confidence ' + (50 + Math.abs(IT.hashNum(prompt + m.id)) % 49) + '%)]', cat: 'n.v.t.' };
    var cat = 'general';
    for (var i = 0; i < chatCats.length; i++) if (chatCats[i].re.test(prompt)) { cat = chatCats[i].cat; break; }
    var skill = IT.modelSkill(S, m, cat, levelId);
    if (skill <= -8) return { q: 0, text: 'Ik kan geen ' + (cat === 'vision' ? 'afbeeldingen' : 'deze invoer') + ' verwerken met dit model.', cat: cat };
    var diff = -0.6 + Math.min(1.6, prompt.length / 120) * 0.45 + (/(bewijs|optimaliseer|complex|uitgebreid|stap voor stap)/i.test(prompt) ? 0.35 : 0);
    var seed = IT.hashNum(prompt + m.id + (levelId || ''));
    var noise = ((seed % 1000) / 1000 - 0.5) * 0.25;
    var q = IT.sigmoid(5 * (skill + noise - diff));
    var tier = q < 0.15 ? 0 : q < 0.4 ? 1 : q < 0.7 ? 2 : q < 0.9 ? 3 : 4;
    if (!m.sft && tier > 2) tier = 2;
    var mm = prompt.match(/(-?\d+(?:\.\d+)?)\s*([\+\-\*x×\/])\s*(-?\d+(?:\.\d+)?)/);
    var text;
    if (mm) {
      var x = +mm[1], y = +mm[3], op = mm[2], r = op === '+' ? x + y : op === '-' ? x - y : op === '/' ? (y ? x / y : NaN) : x * y;
      var digits = String(Math.round(Math.abs(r))).length;
      var pOk = IT.sigmoid(5 * (IT.modelSkill(S, m, 'math', levelId) - (-0.7 + digits * 0.12)));
      var ok = (seed % 997) / 997 < pOk;
      var ans = ok ? +r.toFixed(4) : Math.round(r * (1 + ((seed % 7) - 3) / 41) + (seed % 13) - 6);
      text = tier <= 0 ? mm[1] + ' ' + mm[1] + ' ' + op + ' ' + op + ' = = ...' : (tier >= 3 ? 'Stap voor stap: ' + x + ' ' + op + ' ' + y + ' = ' + ans + '.' : 'Het antwoord is ' + ans + '.');
      return { q: ok ? Math.max(q, 0.6) : Math.min(q, 0.3), text: text, cat: 'math', correct: ok, truth: r };
    }
    var T = IT.chatTemplates[cat] || IT.chatTemplates.general;
    text = T[tier].replace(/\{p\}/g, prompt.slice(0, 60)).replace(/\{m\}/g, m.name);
    if (tier >= 2 && m.reason && levelId && levelId !== 'instant' && levelId !== 'standard') text = '💭 (redeneerde ' + (2 + seed % 40) + ' s)\n' + text;
    if (tier <= 2 && skill - IT.modelSkill(S, m, 'halluc') > 0.1 && seed % 3 === 0) text += ' (Bron: Journal of Applied Facts, 2009.)';
    return { q: q, text: text, cat: cat, tier: tier };
  };
  IT.hashNum = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  IT.chatTemplates = {
    general: ['de de de het is is van een een een ...', 'Dat is een vraag. Het antwoord is dat het afhangt van de vraag over {p}.', 'Goede vraag. In het kort: er zijn meerdere factoren, maar de belangrijkste zijn context en doel. Ik kan het verder uitwerken als je wilt.', 'Hier is een helder overzicht: (1) de kern van je vraag, (2) de belangrijkste afwegingen, (3) een concreet advies met voorbeelden. Zal ik dieper ingaan op een van de punten?', 'Kort antwoord, daarna nuance. Ik heb je vraag in drie delen opgesplitst, elk onderbouwd met redenering, tegenargumenten en een aanbeveling die past bij jouw situatie. Waar ik onzeker ben, geef ik dat expliciet aan.'],
    code: ['def def def ( ( : return return', 'def oplossing():\n    # TODO\n    return None', 'def oplossing(data):\n    resultaat = []\n    for x in data:\n        resultaat.append(x)\n    return resultaat\n# Werkt voor het basisgeval.', 'def oplossing(data: list[int]) -> list[int]:\n    """Sorteert en dedupliceert in O(n log n)."""\n    return sorted(set(data))\n\n# Inclusief tests:\nassert oplossing([3,1,3]) == [1,3]', 'Ik heb de codebase-structuur afgeleid, een implementatie geschreven met typehints, edge cases afgevangen (lege invoer, None, overflow), unit tests toegevoegd en de complexiteit geanalyseerd: O(n log n) tijd, O(n) geheugen. Wil je dat ik ook een benchmark en documentatie toevoeg?'],
    math: ['= = 2 2 + + x', 'Het antwoord is ongeveer 42.', 'We stellen de vergelijking op en lossen stap voor stap op; de uitkomst lijkt x = 3, maar controleer de laatste stap.', 'Stap 1: herschrijf de vergelijking. Stap 2: isoleer de variabele. Stap 3: controleer door terug te substitueren. Uitkomst: x = 3 (geverifieerd).', 'Formeel bewijs in vier stappen met inductie, inclusief randgevallen en een alternatieve meetkundige interpretatie. Conclusie geverifieerd door substitutie en een numerieke check.'],
    reason: ['omdat omdat dus dus', 'Omdat het zo is.', 'Als A geldt, volgt B; maar ik heb niet alle aannames gecontroleerd.', 'Ik heb de premissen expliciet gemaakt, twee alternatieve verklaringen getoetst en kom tot de conclusie dat optie B het meest consistent is.', 'Volledige analyse: premissen, verborgen aannames, tegenvoorbeelden, en een beslisboom. Optie B wint, tenzij de tweede aanname faalt — dan wordt C beter. Zekerheid: hoog.'],
    science: ['atoom atoom cel cel planeet', 'Wetenschap zegt dat dit door energie komt.', 'Dit wordt verklaard door een bekend mechanisme, al zijn er details die ik niet zeker weet.', 'Het mechanisme werkt in drie stappen, onderbouwd met de relevante wetten en een rekenvoorbeeld met eenheden.', 'Uitleg op meerdere niveaus (intuïtief, kwantitatief, onderzoeksgrens), inclusief open vragen in het vakgebied en hoe je het experimenteel zou toetsen.'],
    vision: ['pixel pixel kat kat', 'Ik zie een afbeelding.', 'De afbeelding toont waarschijnlijk een object op een achtergrond.', 'De afbeelding toont een persoon bij een bureau met een laptop; de tekst op het scherm is grotendeels leesbaar.', 'Gedetailleerde beschrijving met objecten, posities, leesbare tekst, en een inschatting van context en intentie.'],
    lang: ['het het tekst tekst schrijf', 'Hier is een tekst over {p}.', 'Hier is een eerste versie. De toon is neutraal; ik kan hem formeler of speelser maken.', 'Hier is een verzorgde tekst met een duidelijke opbouw, passende toon en een sterke afsluiting.', 'Drie varianten in verschillende stijlen, met uitleg over keuzes in woordgebruik, ritme en doelgroep, plus een vertaling.']
  };
})();
