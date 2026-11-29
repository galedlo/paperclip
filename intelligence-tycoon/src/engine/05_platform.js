/* Platform engine: tiers & subscriptions, model assignment, router, intelligence levels, user behavior, capacity, API */
(function () {
  var D = IT.D;
  var TOK_PER_MSG = 1800;
  var periodMul = { hour: 7, '5h': 3, day: 1, week: 1 / 4.5, month: 1 / 22 };
  IT.periods = { hour: 'per uur', '5h': 'per 5 uur', day: 'per dag', week: 'per week', month: 'per maand' };
  IT.assignModes = { manual: 'Handmatig', latest: 'Nieuwste model', best: 'Best presterend', value: 'Beste prijs/kwaliteit', prev: 'Vorige generatie', early: 'Early access', rules: 'Eigen regels' };
  IT.tierKinds = { consumer: 'Consument', student: 'Student', family: 'Familie', team: 'Team (per gebruiker)', enterprise: 'Enterprise (per seat)', developer: 'Developer' };
  var kindSegs = { consumer: null, student: ['student'], family: ['casual', 'consumer', 'student'], team: ['smb', 'dev', 'power'], enterprise: ['ent', 'smb'], developer: ['dev', 'agent', 'power', 'research'] };
  var hardShare = { casual: 0.12, student: 0.35, consumer: 0.2, dev: 0.55, power: 0.6, research: 0.6, smb: 0.3, ent: 0.4, agent: 0.75 };

  IT.newTier = function (S, name, price) {
    return { id: IT.uid(S, 't'), name: name || 'Plus', price: price == null ? 20 : price, yearlyDisc: 0.15, trial: 0, kind: 'consumer', active: true,
      assign: { mode: 'latest', models: [], series: '', rules: { minCode: 0, maxCost: 0, minCtx: 0, stableOnly: true, needVision: false, maxAge: 0, capacity: false } },
      guard: { on: false, maxInc: 0.5 },
      lim: { msgs: 100, period: 'day', tokens: 0, reason: 0, agent: 0, ctx: 0, files: 10, images: 10, voice: false }, unlimited: false,
      priority: 1, conc: 2, experimental: false, feats: ['chat'], support: 0, privacy: false, overage: 0, ads: false, levels: ['standard'], seatMin: 1, resolved: [], prevResolved: [] };
  };
  IT.foundPlatform = function (S, name) {
    var p = S.platform;
    if (p.founded) return { ok: false, msg: 'Platform bestaat al.' };
    if (!S.models.some(function (m) { return m.status === 'released' && IT.arch(m.arch).gen; })) return { ok: false, msg: 'Publiceer eerst een generatief model.' };
    var cost = 3000;
    if (S.cash < cost) return { ok: false, msg: 'Oprichting kost ' + IT.eur(cost) + '.' };
    IT.spend(S, 'software', cost);
    p.founded = true; p.name = name || (S.company.name + ' Chat'); p.foundedDay = S.day; p.feats.chat = true;
    var free = IT.newTier(S, 'Free', 0); free.lim.msgs = 15; free.assign.mode = 'value'; free.priority = 0;
    var plus = IT.newTier(S, 'Plus', 20);
    p.tiers = [free, plus];
    IT.resolveAll(S, true);
    IT.milestone(S, 'platform', 'AI-platform ' + p.name + ' opgericht');
    return { ok: true };
  };

  // ---------- model sets ----------
  IT.playerModels = function (S, includeBeta) {
    return S.models.filter(function (m) { return m.status === 'released' && IT.arch(m.arch).gen && (includeBeta || m.rel.stage !== 'alpha' && m.rel.stage !== 'closed'); });
  };
  IT.isStable = function (m) { return m.stable !== false && m.rel && ['full', 'staged', 'open', 'early'].indexOf(m.rel.stage) >= 0; };
  IT.segQ = function (S, m, seg, levels, hardOnly) {
    var key = seg.id + (levels ? levels.join(',') : '') + (hardOnly ? 'h' : '');
    var win = S.day >> 4;
    if (!m._sq || m._sqw !== win || m._sqs !== m.skills) { m._sq = {}; m._sqw = win; m._sqs = m.skills; }
    if (m._sq[key] != null) return m._sq[key];
    return (m._sq[key] = IT.segQraw(S, m, seg, levels, hardOnly));
  };
  IT.segQraw = function (S, m, seg, levels, hardOnly) {
    var w = 0, s = 0, best = null;
    if (levels && levels.length) best = levels.reduce(function (b, id) { var l = D.levels.find(function (x) { return x.id === id; }); return (!l.reason || m.reason) && (!b || l.skill > b.skill) ? l : b; }, null);
    for (var c in seg.tasks) {
      var sk = m.skills[c]; if (sk == null || sk <= -8) sk = m.skills.general - 0.8;
      if (best && hardOnly) sk = IT.modelSkill(S, m, c, best.id); else if (best && best.skill > 0) sk += best.skill * 0.35;
      s += seg.tasks[c] * sk; w += seg.tasks[c];
    }
    return s / w - (m.sft ? 0 : 0.35) + (m.pref ? 0.03 : 0) - (m.legacyPen || 0);
  };
  IT.tierSegs = function (t) { return kindSegs[t.kind] || D.segments.map(function (s) { return s.id; }); };
  IT.resolveTier = function (S, t) {
    var a = t.assign, all = IT.playerModels(S, t.experimental || a.mode === 'early');
    if (a.series) all = all.filter(function (m) { return m.series === a.series; });
    var stable = all.filter(IT.isStable);
    var pool = a.rules.stableOnly && a.mode !== 'early' ? stable : all;
    var segs = IT.tierSegs(t).map(function (id) { return D.segments.find(function (s) { return s.id === id; }); });
    var qOf = function (m) { return IT.sum(segs, function (sg) { return IT.segQ(S, m, sg, t.levels); }) / segs.length; };
    var cost = function (m) { return (m.econ || IT.modelEcon(S, m)).costPerM; };
    var pick = [];
    switch (a.mode) {
      case 'manual': pick = a.models.map(function (id) { return S.models.find(function (m) { return m.id === id && m.status === 'released'; }); }).filter(Boolean); break;
      case 'latest': var l = IT.maxBy(pool, function (m) { return m.rel.day * 10 + (m.created || 0) * 0.001; }); pick = l ? [l] : []; break;
      case 'best': var b = IT.maxBy(pool, qOf); pick = b ? [b] : []; break;
      case 'value': var v = IT.maxBy(pool, function (m) { return qOf(m) - 0.12 * Math.log10(Math.max(0.001, cost(m))); }); pick = v ? [v] : []; break;
      case 'prev':
        var srt = pool.slice().sort(function (x, y) { return qOf(y) - qOf(x); });
        pick = srt.length > 1 ? [srt[1]] : srt.slice(0, 1); break;
      case 'early': var eb = IT.maxBy(all, qOf); pick = eb ? [eb] : []; var es = all.filter(function (m) { return !IT.isStable(m); }); pick = pick.concat(es.filter(function (m) { return pick.indexOf(m) < 0; })); break;
      case 'rules':
        var r = a.rules;
        var ok = pool.filter(function (m) {
          if (r.minCode && (IT.scoreFor(S, m.skills.code, 'code') || 0) < r.minCode) return false;
          if (r.maxCost && cost(m) > r.maxCost) return false;
          if (r.minCtx && m.ctx < r.minCtx) return false;
          if (r.needVision && m.mods.indexOf('image') < 0) return false;
          if (r.maxAge && S.day - m.rel.day > r.maxAge) return false;
          if (r.capacity && IT.modelCapacity(S, m) <= 0 && !S.platform.extRent) return false;
          return true;
        });
        var rb = IT.maxBy(ok, qOf); pick = rb ? [rb] : []; break;
    }
    // manual pins are kept alongside automatic modes
    if (a.mode !== 'manual') a.models.forEach(function (id) { var m = S.models.find(function (x) { return x.id === id && x.status === 'released'; }); if (m && pick.indexOf(m) < 0) pick.push(m); });
    return pick.map(function (m) { return m.id; });
  };
  IT.resolveAll = function (S, force, reason) {
    var p = S.platform; if (!p.founded) return [];
    var changes = [];
    p.tiers.forEach(function (t) {
      var nr = IT.resolveTier(S, t);
      if (nr.join() === t.resolved.join()) return;
      if (!force && t.guard.on && t.resolved.length) {
        var pv = IT.previewAssign(S, t, nr);
        if (pv.costInc > t.guard.maxInc) { t.pending = { ids: nr, d: S.day, why: 'Kosten +' + IT.pct(pv.costInc) }; IT.news(S, 'Automatische update van ' + t.name + ' uitgesteld: verwachte computekosten +' + IT.pct(pv.costInc) + '.', 'warn'); return; }
      }
      t.prevResolved = t.resolved; t.resolved = nr; t.pending = null;
      changes.push(t);
      if (!force) IT.news(S, 'Abonnement ' + t.name + ' gebruikt nu: ' + nr.map(function (id) { var m = S.models.find(function (x) { return x.id === id; }); return m ? m.name + ' v' + m.version : '?'; }).join(', ') + (reason ? ' (' + reason + ')' : '') + '.', 'info');
    });
    return changes;
  };
  IT.applyPending = function (S, t) { if (t.pending) { t.prevResolved = t.resolved; t.resolved = t.pending.ids; t.pending = null; } };
  IT.rollbackTier = function (S, t) { if (t.prevResolved && t.prevResolved.length) { var c = t.resolved; t.resolved = t.prevResolved; t.prevResolved = c; t.assign.mode = 'manual'; t.assign.models = t.resolved.slice(); return true; } return false; };

  // ---------- per tier computations ----------
  IT.tierLimitDaily = function (t) {
    if (t.unlimited) return Infinity;
    var L = Infinity;
    if (t.lim.msgs > 0) L = Math.min(L, t.lim.msgs * TOK_PER_MSG * (periodMul[t.lim.period] || 1));
    if (t.lim.tokens > 0) L = Math.min(L, t.lim.tokens * (periodMul[t.lim.period] || 1));
    return L;
  };
  IT.levelMult = function (S, t, seg) {
    var h = hardShare[seg.id];
    var lv = (t.levels || ['standard']).map(function (id) { return D.levels.find(function (l) { return l.id === id; }); }).filter(Boolean);
    if (!lv.length) return { tok: 1, skill: 0 };
    var top = lv.reduce(function (b, l) { return l.tok > b.tok ? l : b; }, lv[0]);
    var low = lv.reduce(function (b, l) { return l.tok < b.tok ? l : b; }, lv[0]);
    if (IT.has(S, 'autolevel') && S.platform.autoLevel) return { tok: (1 - h) * low.tok + h * top.tok, skill: top.skill * h, top: top };
    // without automatic selection, heavy users pick the highest level for everything
    var heavy = ['power', 'agent', 'research', 'dev'].indexOf(seg.id) >= 0 ? 0.7 : 0.25;
    return { tok: (1 - heavy) * low.tok + heavy * top.tok, skill: top.skill * Math.max(h, heavy) * 0.9, top: top };
  };
  // router: which share of traffic goes to the strongest model
  IT.routeSplit = function (S, t, seg, models) {
    var p = S.platform, r = p.router;
    if (!models.length) return null;
    var best = IT.maxBy(models, function (m) { return IT.segQ(S, m, seg, t.levels); });
    var cheap = IT.maxBy(models, function (m) { return -(m.econ || IT.modelEcon(S, m)).costPerM; });
    if (!r.built || models.length < 2 || best === cheap) return { best: best, cheap: cheap, fBest: 1, loss: 0 };
    var h = hardShare[seg.id];
    var k = { quality: 1.6, balanced: 1.15, cost: 0.75, speed: 0.8, load: (p.util || 0) > 0.9 ? 0.7 : 1.2, tier: t.price >= 50 ? 1.6 : t.price > 0 ? 1.1 : 0.7, customer: ['ent', 'research', 'power'].indexOf(seg.id) >= 0 ? 1.6 : 0.9 }[r.strategy] || 1.15;
    if (t.price === 0 && r.freeCheap && (p.util || 0) > 0.85) k *= 0.6;
    var fBest = IT.clamp(h * k * (2 - r.quality), 0.02, 1);
    var missHard = Math.max(0, h - fBest * r.quality) / Math.max(0.01, h);
    var loss = IT.clamp(missHard * h * 0.9 + (1 - r.quality) * 0.25, 0, 1);
    return { best: best, cheap: cheap, fBest: fBest, loss: loss };
  };
  IT.featureScore = function (S, feats, seg, m) {
    var s = 0;
    for (var f in seg.feat) {
      var has = feats.indexOf(f) >= 0 && S.platform.feats[f];
      var def = D.features.find(function (x) { return x.id === f; });
      if (has && def) {
        if (def.needsReason && !(m && m.reason)) has = false;
        if (def.needsMod && !(m && m.mods.indexOf(def.needsMod) >= 0)) has = false;
        if (def.needsImageGen && !S.models.some(function (x) { return x.imageGen && x.status === 'released'; })) has = false;
      }
      s += seg.feat[f] * (has ? 0.32 : -0.08 * (S.world.featNorm[f] || 0));
    }
    return s;
  };
  IT.segExpect = function (S, seg) { return S.world.frontierQ * 0.82 + seg.exp - 0.12; };
  // Utility of an offer for a segment. Shared by player tiers and competitors (same rules).
  IT.offerU = function (S, o, seg) {
    if (o.segs && o.segs.indexOf(seg.id) < 0) return -99;
    var dq = o.q - IT.segExpect(S, seg);
    var u = 3.2 * dq + (dq < -0.3 ? 4 * (dq + 0.3) : 0); // clearly outdated models lose users fast
    u += 1.4 * Math.log(Math.max(0.05, o.limSat));
    u += o.feat;
    u -= 3 * o.fail + o.lat;
    u += o.rep;
    var eff = o.price * (o.kind === 'family' ? 0.45 : 1) * (1 - 0.25 * (o.yearlyDisc || 0));
    u -= seg.el * 1.25 * Math.pow(eff / (seg.wtp * IT.infl(S)), 0.85);
    if (o.price === 0) u += 0.35;
    if (o.ads) u -= seg.id === 'casual' ? 0.15 : 0.45;
    if (o.trial) u += Math.min(0.2, o.trial / 70);
    if (seg.privacy && !o.privacy) u -= 2.2 * seg.privacy;
    if (o.experimental && (seg.id === 'power' || seg.id === 'research')) u += 0.12;
    if (o.priority && (seg.id === 'power' || seg.id === 'dev' || seg.id === 'agent' || seg.ent)) u += 0.08 * o.priority * ((S.platform.util || 0) > 0.8 ? 2 : 0.5);
    if (o.support) u += (seg.ent || seg.id === 'smb' ? 0.2 : 0.04) * o.support;
    if (o.open) u += 0.1;
    return u;
  };
  IT.playerOffer = function (S, t, seg, overrides) {
    if (overrides) t = Object.assign({}, t, overrides, { lim: Object.assign({}, t.lim, overrides.lim || {}) });
    var models = t.resolved.map(function (id) { return S.models.find(function (m) { return m.id === id; }); }).filter(Boolean);
    if (!models.length) return null;
    var rs = IT.routeSplit(S, t, seg, models);
    var lm = IT.levelMult(S, t, seg);
    var qBest = IT.segQ(S, rs.best, seg, t.levels);
    var qCheap = IT.segQ(S, rs.cheap, seg, t.levels);
    var q = qBest - rs.loss * Math.max(0, qBest - qCheap);
    // adverse selection: unlimited plans attract the heaviest users of each segment
    var use = seg.use * IT.useMul(S, seg) * lm.tok * (t.unlimited ? 1 + 0.6 * seg.sig : 1);
    var L = IT.tierLimitDaily(t);
    var limSat = isFinite(L) ? IT.lnCappedMean(use, seg.sig, L) / use : 1;
    if (t.overage > 0 && isFinite(L)) limSat = limSat + (1 - limSat) * 0.6;
    var ctxPen = t.lim.ctx > 0 && t.lim.ctx < 32000 && (seg.id === 'research' || seg.id === 'power' || seg.id === 'dev') ? 0.25 : 0;
    var fail = t.price === 0 ? (S.platform.failFree || 0) : (S.platform.failPaid || 0);
    return {
      q: q, limSat: limSat, feat: IT.featureScore(S, t.feats, seg, rs.best) - ctxPen, fail: fail, lat: (S.platform.latPen || 0) * (t.priority >= 2 ? 0.4 : 1),
      rep: (S.rep.quality + S.rep.satisfaction + S.rep.reliability - 150) / 120 + (S.rep.openSource - 50) / 400, price: t.price, kind: t.kind, yearlyDisc: t.yearlyDisc, trial: t.trial, ads: t.ads,
      privacy: t.privacy, experimental: t.experimental, priority: t.priority, support: t.support, segs: kindSegs[t.kind], use: use, L: L, rs: rs, lm: lm, models: models
    };
  };
  IT.compOffers = function (S, seg) {
    // cached for a few days per segment; competitor tiers/models change monthly
    var w = S.day >> 2, C = S._coCache;
    if (!C || C.w !== w) C = S._coCache = { w: w, d: {} };
    var hit = C.d[seg.id];
    if (hit) { hit.forEach(function (x) { x.o.fail = x.comp.fail || 0; }); return hit; }
    return (C.d[seg.id] = IT.compOffersRaw(S, seg));
  };
  IT.compOffersRaw = function (S, seg) {
    var out = [];
    S.comps.forEach(function (c) {
      if (c.dead || !c.model || c.sectors.indexOf('ai') < 0 || !c.tiers) return;
      c.tiers.forEach(function (ct) {
        var q = IT.segQ(S, c.model, seg, ct.levels);
        var use = seg.use * IT.useMul(S, seg) * (ct.levels && ct.levels.length > 1 ? 2 : 1);
        var lim = ct.lim === Infinity ? 1 : IT.lnCappedMean(use, seg.sig, ct.lim) / use;
        out.push({ comp: c, ct: ct, o: { q: ct.cheap && c.cheapModel ? IT.segQ(S, c.cheapModel, seg) : q, limSat: lim, feat: IT.featureScore(S, ct.feats || [], seg, c.model), fail: c.fail || 0, lat: 0, rep: (c.rep - 50) / 60, price: ct.price, kind: ct.kind || 'consumer', yearlyDisc: 0.15, trial: 0, ads: !!ct.ads, privacy: !!ct.privacy, priority: ct.priority || 0, support: ct.support || 0, segs: kindSegs[ct.kind || 'consumer'], open: c.open > 0.6 } });
      });
    });
    return out;
  };

  IT.infl = function (S) { return Math.pow(1.02, Math.max(0, IT.yearFrac(S.day) - 2020)); };
  IT.useMul = function (S, seg) { return (S.world.useMul && S.world.useMul[seg.id]) || 1; };
  IT.segTAM = function (S, seg) {
    var a = S.world.adopt[seg.id] || 0;
    var growth = Math.min(3, 1 + 0.015 * Math.max(0, IT.yearFrac(S.day) - 2025)); // population & new use cases
    return seg.tam * a * growth * S.diff.demand * (S.world.econ || 1);
  };

  // ---------- main daily tick ----------
  IT.tickPlatform = function (S) {
    var p = S.platform;
    IT.tickCompMarket(S);
    var founded = p.founded;
    var tiers = founded ? p.tiers.filter(function (t) { return t.active && t.resolved.length; }) : [];
    var stats = { rev: 0, cost: 0, users: 0, paid: 0, free: 0, signups: 0, cancels: 0, tokens: 0, bySeg: {}, byTier: {} };
    var demand = {}; // model id -> tokens/day
    tiers.forEach(function (t) { p.users[t.id] = p.users[t.id] || {}; stats.byTier[t.id] = { users: 0, rev: 0, cost: 0, tokens: 0, signups: 0, cancels: 0, overage: 0, ads: 0, sat: 0, util: 0, segs: {} }; });
    D.segments.forEach(function (seg) {
      var tam = IT.segTAM(S, seg);
      var aw = p.aware[seg.id] || 0;
      var offers = [], ex = [];
      tiers.forEach(function (t) { var o = IT.playerOffer(S, t, seg); if (o) offers.push({ t: t, o: o, u: IT.offerU(S, o, seg) }); });
      var comps = IT.compOffers(S, seg).map(function (c) { return { c: c, u: IT.offerU(S, c.o, seg) }; });
      var u0 = 0.6;
      var denomAll = Math.exp(u0) + IT.sum(offers, function (x) { return Math.exp(x.u); }) + IT.sum(comps, function (x) { return Math.exp(x.u); });
      offers.forEach(function (x) {
        var share = Math.exp(x.u) / denomAll;
        var target = tam * aw * share;
        var cur = p.users[x.t.id][seg.id] || 0;
        var gap = target - cur, flow;
        if (gap > 0) {
          var rate = 0.035 * (p.regLimit ? 0.15 : 1);
          flow = gap * rate; if (p.regCap) flow = Math.min(flow, p.regCap / D.segments.length / Math.max(1, tiers.length));
          stats.signups += flow; stats.byTier[x.t.id].signups += flow;
        } else {
          flow = gap * 0.02 * S.diff.churn; stats.cancels -= flow; stats.byTier[x.t.id].cancels -= flow;
        }
        // base churn of dissatisfied paid users
        if (x.t.price > 0) { var bc = cur * 0.0006 * S.diff.churn * (1 + 3 * Math.max(0, 0.55 - (p.sat[x.t.id] || 0.6))); flow -= bc; stats.cancels += bc; stats.byTier[x.t.id].cancels += bc; }
        var nu = Math.max(0, cur + flow);
        p.users[x.t.id][seg.id] = nu;
        var bt = stats.byTier[x.t.id];
        bt.users += nu; bt.segs[seg.id] = nu;
        // usage
        var used = (isFinite(x.o.L) ? IT.lnCappedMean(x.o.use, seg.sig, x.o.L) : x.o.use);
        var over = 0;
        if (x.t.overage > 0 && isFinite(x.o.L)) { over = (x.o.use - used) * 0.35; bt.overage += nu * over / 1e6 * x.t.overage; }
        var toks = nu * (used + over) * (seg.ent || seg.id === 'smb' ? 0.7 : 0.55); // active-day factor
        bt.tokens += toks;
        var rs = x.o.rs;
        demand[rs.best.id] = (demand[rs.best.id] || 0) + toks * rs.fBest;
        if (rs.cheap !== rs.best) demand[rs.cheap.id] = (demand[rs.cheap.id] || 0) + toks * (1 - rs.fBest);
        bt.costEst = (bt.costEst || 0) + toks / 1e6 * ((rs.best.econ || IT.modelEcon(S, rs.best)).costPerM * rs.fBest + (rs.cheap.econ || IT.modelEcon(S, rs.cheap)).costPerM * (1 - rs.fBest));
        bt.qSum = (bt.qSum || 0) + nu * (x.o.q - IT.segExpect(S, seg)); bt.limSum = (bt.limSum || 0) + nu * x.o.limSat;
        stats.bySeg[seg.id] = (stats.bySeg[seg.id] || 0) + nu;
      });
      // competitor users in this segment
      var denomComps = Math.exp(u0) + IT.sum(comps, function (y) { return Math.exp(y.u); });
      comps.forEach(function (x) {
        var c = x.c.comp;
        var share = aw * Math.exp(x.u) / denomAll + (1 - aw) * Math.exp(x.u) / denomComps;
        var key = x.c.ct.name;
        c.users[seg.id + ':' + key] = IT.lerp(c.users[seg.id + ':' + key] || 0, tam * share, 0.03);
      });
      // awareness: marketing, word of mouth, decay
      var mkt = p.marketing * (p.mktSeg && p.mktSeg[seg.id] != null ? p.mktSeg[seg.id] : 1 / D.segments.length) * (1 + IT.staffPower(S, 'mkt') * 0.03);
      var mine = stats.bySeg[seg.id] || 0;
      var wom = tam > 0 ? 0.03 * Math.min(1, mine / Math.max(1, tam)) * (2 * (p.satAvg || 0.6) - 0.8) : 0;
      var mEff = tam > 0 ? 0.02 * (1 - Math.exp(-mkt / Math.max(50, tam * 0.00025))) : 0;
      p.aware[seg.id] = IT.clamp(aw + (1 - aw) * (mEff + Math.max(0, wom) + (p.buzz || 0)) - aw * (0.0012 - Math.min(0, wom)), 0, 0.98);
    });
    p.buzz = (p.buzz || 0) * 0.93;
    // ---------- API demand ----------
    var api = IT.tickApi(S, demand);
    if (!founded) {
      if (api.tokens > 0) { var c0 = IT.capacityCheck(S, demand); p.util = c0.util; p.cap = c0; p.failPaid = c0.fail; if (c0.extCost) IT.spend(S, 'cloudRent', c0.extCost); }
      else p.util = 0;
      return;
    }
    // ---------- capacity ----------
    var cap = IT.capacityCheck(S, demand);
    p.util = cap.util; p.cap = cap;
    var failTot = cap.fail;
    var freeTok = IT.sum(tiers.filter(function (t) { return t.price === 0; }), function (t) { return stats.byTier[t.id].tokens; });
    var allTok = IT.sum(tiers, function (t) { return stats.byTier[t.id].tokens; }) + api.tokens;
    if (p.freeThrottle && freeTok > 0) { p.failFree = Math.min(1, failTot * allTok / freeTok); p.failPaid = Math.max(0, (failTot * allTok - freeTok * p.failFree) / Math.max(1, allTok - freeTok)); }
    else { p.failFree = failTot; p.failPaid = failTot; }
    p.latPen = Math.min(1.2, Math.max(0, cap.util - 0.75) * 0.8);
    p.ttft = 0.25 * (1 + 4 * Math.max(0, Math.min(3, cap.util) - 0.7)) / Math.max(0.3, S.tech.mult.inferEff || 1);
    // ---------- revenue & costs ----------
    var satW = 0, satN = 0;
    tiers.forEach(function (t) {
      var bt = stats.byTier[t.id];
      var trialFrac = t.trial ? Math.min(0.6, bt.signups * t.trial / Math.max(1, bt.users)) : 0;
      var annual = 0.25 * (t.yearlyDisc > 0 ? 1 : 0);
      var price = t.price * (1 - annual * t.yearlyDisc);
      var rev = bt.users * price / 30 * (1 - trialFrac) + bt.overage;
      if (t.ads && t.price === 0) { bt.ads = bt.users * 0.0045 * (S.world.econ || 1); rev += bt.ads; }
      bt.rev = rev;
      var support = bt.users * [0, 0.25, 1.2][t.support | 0] / 30 * (t.price > 0 ? 1 : 0.1);
      bt.cost = (bt.costEst || 0) + support + rev * 0.03;
      bt.margin = rev - bt.cost;
      bt.arpu = bt.users ? rev * 30 / bt.users : 0;
      bt.cpu = bt.users ? bt.cost * 30 / bt.users : 0;
      var fail = t.price === 0 ? p.failFree : p.failPaid;
      var sat = IT.clamp(0.55 + 0.6 * (bt.users ? bt.qSum / bt.users : 0) + 0.45 * ((bt.users ? bt.limSum / bt.users : 1) - 0.8) - fail * 2 - (t.ads ? 0.05 : 0) - p.latPen * 0.2, 0, 1);
      p.sat[t.id] = IT.lerp(p.sat[t.id] == null ? sat : p.sat[t.id], sat, 0.08);
      bt.sat = p.sat[t.id];
      if (bt.users > 0 && bt.users > 2 * (bt.prevUsers || 0)) bt.ltv = bt.arpu > 0 ? bt.arpu * Math.min(60, 1 / Math.max(0.01, bt.cancels * 30 / Math.max(1, bt.users))) : 0;
      bt.ltv = bt.arpu > 0 ? (bt.arpu - bt.cpu) / Math.max(0.01, bt.cancels * 30 / Math.max(1, bt.users) + 0.015) : 0;
      stats.rev += rev; stats.cost += bt.cost; stats.users += bt.users; stats.tokens += bt.tokens;
      if (t.price > 0) stats.paid += bt.users; else stats.free += bt.users;
      satW += p.sat[t.id] * bt.users; satN += bt.users;
      IT.earn(S, t.price > 0 ? 'subs' : 'ads', rev);
      IT.spend(S, 'support', support + rev * 0.03);
    });
    p.satAvg = satN ? satW / satN : 0.6;
    stats.cac = stats.signups > 0 ? p.marketing / stats.signups : 0;
    // feature upkeep scales with size
    var upkeep = 0;
    for (var f in p.feats) if (p.feats[f]) { var def = D.features.find(function (x) { return x.id === f; }); if (def) upkeep += def.upkeep / 30 * (1 + Math.sqrt(stats.users / 1e5)); }
    if (p.router.built) upkeep += 60 * (1 + Math.sqrt(stats.users / 1e5));
    IT.spend(S, 'software', upkeep);
    IT.spend(S, 'marketing', p.marketing);
    if (cap.extCost) IT.spend(S, 'cloudRent', cap.extCost);
    stats.upkeep = upkeep; stats.extCost = cap.extCost; stats.api = api;
    // reputation drift
    var sAvg = p.satAvg;
    S.rep.satisfaction = IT.lerp(S.rep.satisfaction, sAvg * 100, satN > 1000 ? 0.01 : 0.002);
    S.rep.reliability = IT.lerp(S.rep.reliability, 100 * (1 - Math.min(1, failTot * 4)), satN > 1000 ? 0.008 : 0.001);
    if (failTot > 0.08 && IT.chance(S, 0.08)) IT.news(S, p.name + ' kampt met capaciteitsproblemen: ' + IT.pct(failTot) + ' van de verzoeken faalt.', 'bad');
    p.stats = stats;
    p.histTick = (p.histTick || 0) + 1;
    if (p.histTick % 7 === 0) { p.hist.push({ d: S.day, users: Math.round(stats.users), paid: Math.round(stats.paid), rev: stats.rev, cost: stats.cost, util: cap.util }); if (p.hist.length > 260) p.hist.shift(); }
    stats.byTier && tiers.forEach(function (t) { stats.byTier[t.id].prevUsers = stats.byTier[t.id].users; });
    IT.tickAB(S);
  };

  // ---------- capacity ----------
  IT.modelCapacity = function (S, m) { return IT.sum(S.systems.filter(function (s) { return s.assign === 'infer'; }), function (s) { return IT.sysInferTps(S, s, m); }); };
  IT.capacityCheck = function (S, demand) {
    var util = 0, extCost = 0, fail = 0, perModel = {}, totTok = 0, unserved = 0;
    var peak = 1.9 * (S.world.peakMul || 1);
    for (var id in demand) {
      var m = S.models.find(function (x) { return x.id === id; }); if (!m) continue;
      var dTps = demand[id] / 86400 * peak;
      var cap = IT.modelCapacity(S, m);
      perModel[id] = { demand: dTps, cap: cap, tokens: demand[id] };
      totTok += demand[id];
      util += cap > 0 ? dTps / cap : (dTps > 0 ? 99 : 0);
    }
    var p = S.platform;
    if (util > 1) {
      var over = 1 - 1 / util;
      // external compute rental
      var cover = 0;
      if (p.extRent) {
        var need = 0;
        for (var mid in perModel) {
          var pm = perModel[mid], mm = S.models.find(function (x) { return x.id === mid; });
          var e = mm.econ || IT.modelEcon(S, mm);
          need += pm.tokens * over * 0.45 / 1e6 * e.costPerM * 1.35;
        }
        var maxDay = p.extMax || Infinity;
        cover = need > 0 ? Math.min(1, maxDay / need) : 1;
        extCost = need * cover;
      }
      fail = over * 0.4 * (1 - cover);
      unserved = totTok * fail;
    }
    return { util: util, fail: IT.clamp(fail, 0, 0.95), extCost: extCost, perModel: perModel, unserved: unserved, tokens: totTok };
  };

  // ---------- API ----------
  IT.apiTAM = function (S) { // € per day spent on model APIs worldwide
    var a = S.world.adopt.dev || 0, y = IT.yearFrac(S.day);
    return (6e4 + 2.8e7 * a * a) * IT.grow(S, 1.3, 2025, 10) * (S.world.econ || 1) * S.diff.demand * (1 + (S.world.apiBoom || 0));
  };
  IT.apiRefPrice = function (S) { return Math.max(0.05, S.world.apiRef || 5); };
  IT.tickApi = function (S, demand) {
    var a = S.platform.api, res = { tokens: 0, rev: 0 };
    var seg = D.segments.find(function (s) { return s.id === 'dev'; });
    var tam = IT.apiTAM(S);
    var ref = IT.apiRefPrice(S);
    var offers = [];
    S.comps.forEach(function (c) { if (!c.dead && c.model && c.sectors.indexOf('api') >= 0 && c.apiPrice) offers.push({ c: c, q: IT.segQ(S, c.model, seg), price: c.apiPrice, rel: 1 - (c.fail || 0), open: c.open > 0.6 }); });
    var mine = null;
    if (a.launched && a.models.length) {
      var ms = a.models.map(function (id) { return S.models.find(function (m) { return m.id === id && m.status === 'released'; }); }).filter(Boolean);
      if (ms.length) {
        var best = IT.maxBy(ms, function (m) { return IT.segQ(S, m, seg); });
        var blend = a.prices.in * 0.7 + a.prices.out * 0.3;
        mine = { q: IT.segQ(S, best, seg), price: blend, rel: 1 - (S.platform.failPaid || 0), m: best, ms: ms };
      }
    }
    // price utility saturates (dirt-cheap junk is still junk); weak models are penalised harder
    var U = function (o) { var dq = o.q - IT.segExpect(S, seg); return 3 * dq + (dq < -0.25 ? 5 * (dq + 0.25) : 0) - 1.4 * Math.log(Math.max(ref / 6, o.price) / ref) - 4 * (1 - o.rel) + (o.open ? 0.2 : 0); };
    var den = Math.exp(1.2) + IT.sum(offers, function (o) { return Math.exp(U(o)); }) + (mine ? Math.exp(U(mine) + (a.rate - 1) * 0.15 - (a.prepaid ? 0.25 : 0) + (S.rep.openSource - 50) / 200 + (a.sla ? 0.15 : 0)) * (a.aware || 0.1) : 0);
    offers.forEach(function (o) { o.c.apiShare = Math.exp(U(o)) / den; o.c.apiRev = tam * o.c.apiShare; });
    if (!mine) { a.share = 0; return res; }
    var share = Math.exp(U(mine) + (a.rate - 1) * 0.15 - (a.prepaid ? 0.25 : 0) + (S.rep.openSource - 50) / 200 + (a.sla ? 0.15 : 0)) * (a.aware || 0.1) / den;
    var dqN = mine.q - IT.segExpect(S, seg);
    var niche = mine.price <= ref * 0.6 ? 0.0012 * IT.sigmoid(3 * (dqN + 1.2)) * (1 + (a.aware || 0)) : 0;
    share = Math.max(share, niche);
    a.share = IT.lerp(a.share || 0, share, 0.05);
    var spend = tam * a.share * (1 + (a.viral || 0));
    // developers spend a share of their budget; cheaper tokens mean more volume, not more euros
    var tokens = spend / Math.max(0.0005, mine.price) * 1e6;
    var abuse = (IT.has(S, 'abuse_ml') ? 0.01 : 0.05) / (1 + IT.staffPower(S, 'sec') * 0.1);
    var bad = a.prepaid ? 0.002 : 0.025;
    var rev = tokens / 1e6 * mine.price * (1 - abuse - bad) + (a.batchShare || 0) * 0;
    var tok = tokens * (1 + abuse);
    demand[mine.m.id] = (demand[mine.m.id] || 0) + tok;
    IT.earn(S, 'api', rev);
    a.aware = IT.clamp((a.aware || 0.05) + 0.002 * (1 + IT.staffPower(S, 'sales') * 0.05) + (a.viral ? 0.003 : 0) - 0.0005, 0, 1);
    if (a.viral) { a.viral *= 0.95; if (a.viral < 0.05) a.viral = 0; }
    a.devs = Math.round(tokens / 4e6) + 1;
    a.tokensDay = tok; a.revDay = rev; a.abuse = abuse;
    res.tokens = tok; res.rev = rev;
    return res;
  };
  IT.launchApi = function (S) {
    var a = S.platform.api;
    if (a.launched) return { ok: false, msg: 'API is al gelanceerd.' };
    if (!S.models.some(function (m) { return m.status === 'released' && IT.arch(m.arch).gen; })) return { ok: false, msg: 'Publiceer eerst een generatief model.' };
    var cost = 1500; if (S.cash < cost) return { ok: false, msg: 'API-lancering kost ' + IT.eur(cost) + '.' };
    IT.spend(S, 'software', cost);
    a.launched = true; a.aware = 0.05;
    var best = IT.maxBy(IT.playerModels(S), function (m) { return IT.modelOverall(S, m); });
    a.models = best ? [best.id] : [];
    var e = best ? (best.econ || IT.modelEcon(S, best)) : { costPerM: 1 };
    a.prices.in = +(Math.max(0.01, e.costPerM * 2.5)).toFixed(3); a.prices.out = +(a.prices.in * 4).toFixed(3);
    IT.milestone(S, 'api', 'API-platform gelanceerd');
    return { ok: true };
  };

  // ---------- assignment preview (shown before model updates) ----------
  IT.previewAssign = function (S, t, ids) {
    var fake = Object.assign({}, t, { resolved: ids });
    var before = 0, after = 0, uB = 0, uA = 0, qB = 0, qA = 0, extraTok = 0;
    D.segments.forEach(function (seg) {
      var n = (S.platform.users[t.id] || {})[seg.id] || 0;
      var oB = IT.playerOffer(S, t, seg), oA = IT.playerOffer(S, fake, seg);
      if (!oA) return;
      var cost = function (o) { if (!o) return 0; return (o.rs.best.econ || IT.modelEcon(S, o.rs.best)).costPerM * o.rs.fBest + (o.rs.cheap.econ || IT.modelEcon(S, o.rs.cheap)).costPerM * (1 - o.rs.fBest); };
      var use = oA.use * 0.6 * n;
      before += use / 1e6 * cost(oB); after += use / 1e6 * cost(oA);
      if (oB) { uB += IT.offerU(S, oB, seg) * n; qB += oB.q * n; }
      uA += IT.offerU(S, oA, seg) * n; qA += oA.q * n;
      extraTok += use * ((oA.lm.tok / (oB ? oB.lm.tok : 1)) - 1);
    });
    var n = IT.sum(Object.values(S.platform.users[t.id] || {})) || 1;
    var du = (uA - uB) / n;
    var newModel = ids.map(function (id) { return S.models.find(function (m) { return m.id === id; }); })[0];
    var capNeed = newModel ? after / Math.max(0.001, (newModel.econ || IT.modelEcon(S, newModel)).costPerM) * 1e6 / 86400 * 1.9 : 0;
    return { costBefore: before, costAfter: after, costInc: before > 0 ? after / before - 1 : (after > 0 ? 1 : 0), satChange: (qA - qB) / n * 0.6, userChange: du, newSubs: Math.max(0, du) * n * 0.6, cancels: Math.max(0, -du) * n * 0.4, profitChange: -(after - before) * 30 + Math.max(0, du) * n * 0.3 * t.price, capNeedTps: capNeed, energyCost: (after - before) * 0.35 };
  };

  // ---------- A/B tests ----------
  IT.startAB = function (S, t, field, value, days) {
    if (S.platform.ab.some(function (x) { return x.tier === t.id && !x.result; })) return { ok: false, msg: 'Er loopt al een test voor dit abonnement.' };
    var cost = 500 + (IT.sum(Object.values(S.platform.users[t.id] || {})) || 0) * 0.002;
    IT.spend(S, 'marketing', cost);
    S.platform.ab.push({ id: IT.uid(S, 'ab'), tier: t.id, field: field, value: +value, days: days || 14, start: S.day, base: field === 'price' ? t.price : t.lim.msgs });
    return { ok: true };
  };
  IT.tickAB = function (S) {
    S.platform.ab.forEach(function (ab) {
      if (ab.result || S.day - ab.start < ab.days) return;
      var t = S.platform.tiers.find(function (x) { return x.id === ab.tier; }); if (!t) { ab.result = { err: true }; return; }
      var ov = ab.field === 'price' ? { price: ab.value } : { lim: { msgs: ab.value } };
      var res = { a: { users: 0, rev: 0, cost: 0 }, b: { users: 0, rev: 0, cost: 0 } };
      var sample = IT.sum(Object.values(S.platform.users[t.id] || {})) || 0;
      var noise = 1 / Math.sqrt(Math.max(30, sample * 0.05));
      D.segments.forEach(function (seg) {
        var oa = IT.playerOffer(S, t, seg), ob = IT.playerOffer(S, t, seg, ov); if (!oa || !ob) return;
        var tam = IT.segTAM(S, seg) * (S.platform.aware[seg.id] || 0);
        var ua = Math.exp(IT.offerU(S, oa, seg)), ub = Math.exp(IT.offerU(S, ob, seg));
        var den = Math.exp(0.6) + ua + ub;
        var na = tam * ua / den * 2, nb = tam * ub / den * 2;
        res.a.users += na; res.b.users += nb;
        res.a.rev += na * t.price; res.b.rev += nb * (ov.price != null ? ov.price : t.price);
        var useA = isFinite(oa.L) ? IT.lnCappedMean(oa.use, seg.sig, oa.L) : oa.use, useB = isFinite(ob.L) ? IT.lnCappedMean(ob.use, seg.sig, ob.L) : ob.use;
        var c = (oa.rs.best.econ || IT.modelEcon(S, oa.rs.best)).costPerM;
        res.a.cost += na * useA * 30 * 0.6 / 1e6 * c; res.b.cost += nb * useB * 30 * 0.6 / 1e6 * c;
      });
      ['a', 'b'].forEach(function (k) { var f = 1 + IT.gauss(S) * noise; res[k].users *= f; res[k].rev *= f; res[k].cost *= f; res[k].profit = res[k].rev - res[k].cost; });
      res.conf = Math.max(0, Math.min(0.99, 1 - noise * 3));
      ab.result = res;
      IT.news(S, 'A/B-test voor ' + t.name + ' afgerond: variant ' + (res.b.profit > res.a.profit ? 'B' : 'A') + ' is winstgevender (betrouwbaarheid ' + IT.pct(res.conf) + ').', 'info');
    });
  };

  // ---------- releases ----------
  IT.releaseStages = { alpha: 'Private alpha', closed: 'Closed beta', beta: 'Public beta', early: 'Early access', full: 'Volledige release', staged: 'Gefaseerde rollout', open: 'Open-source release' };
  IT.releaseModel = function (S, m, stage, mkt) {
    if (m.status !== 'ready' && m.status !== 'released') return { ok: false, msg: 'Model is niet klaar.' };
    mkt = Math.max(0, +mkt || 0);
    if (S.cash < mkt) return { ok: false, msg: 'Onvoldoende saldo voor marketing.' };
    var first = m.status === 'ready';
    var prevStage = m.rel ? m.rel.stage : null;
    if (first) { m.rel = { stage: stage, day: S.day, tested: 0 }; m.status = 'released'; }
    else { m.rel.stage = stage; if (['full', 'staged', 'open'].indexOf(stage) >= 0 && ['alpha', 'closed', 'beta', 'early'].indexOf(prevStage) >= 0) m.rel.day = S.day; }
    if (mkt) IT.spend(S, 'marketing', mkt);
    m.econ = IT.modelEcon(S, m);
    var lead = IT.perceived(S, m) - (S.world.frontierQ || 0);
    var public_ = ['beta', 'early', 'full', 'staged', 'open'].indexOf(stage) >= 0;
    if (public_) {
      var hype = IT.clamp(0.002 + lead * 0.05 + Math.log10(1 + mkt / 1000) * 0.004 + S.rep.innovation / 4000, 0, 0.12);
      S.platform.buzz = (S.platform.buzz || 0) + hype;
      if (S.platform.api.launched) S.platform.api.aware = Math.min(1, (S.platform.api.aware || 0) + hype * 2);
      S.rep.innovation = IT.clamp(S.rep.innovation + lead * 15 + 0.5, 0, 100);
      S.rep.quality = IT.lerp(S.rep.quality, IT.clamp(50 + lead * 160, 0, 100), 0.35);
      // rushed releases: bugs and incidents
      var tested = m.rel.tested || 0;
      var bugRisk = (stage === 'full' || stage === 'open' ? 0.35 : stage === 'staged' ? 0.18 : 0.12) * Math.exp(-tested / 25) * S.diff.fail / (1 + IT.staffPower(S, 'sw') * 0.02);
      if (IT.chance(S, bugRisk)) {
        m.bugs = true; S.rep.quality = Math.max(0, S.rep.quality - 6); S.rep.reliability = Math.max(0, S.rep.reliability - 4);
        IT.news(S, 'Slechte reviews voor ' + m.name + ': onverwachte bugs na een overhaaste release.', 'bad');
        m.legacyPen = 0.05;
      }
      if (lead > 0.08 && stage !== 'alpha') {
        S.platform.buzz += 0.04;
        IT.news(S, m.name + ' gaat viraal! Gebruikers stromen toe.', 'good');
        S.flags.viral = S.day;
        S.platform.api.viral = (S.platform.api.viral || 0) + 0.8;
      }
      IT.news(S, S.company.name + ' publiceert ' + m.name + ' v' + m.version + ' (' + IT.releaseStages[stage] + ').', 'good');
    }
    if (stage === 'open') {
      S.rep.openSource = Math.min(100, S.rep.openSource + 8 + lead * 20);
      S.world.openFrontier = Math.max(S.world.openFrontier || -1, IT.perceived(S, m));
      m.open = true;
    }
    IT.milestone(S, 'release', 'Eerste model gepubliceerd: ' + m.name);
    IT.resolveAll(S, false, 'nieuwe release');
    if (S.platform.api.launched && S.platform.api.autoAdd && IT.isStable(m)) { if (S.platform.api.models.indexOf(m.id) < 0) S.platform.api.models.push(m.id); }
    return { ok: true };
  };
  IT.retireModel = function (S, m, legacy) {
    if (legacy) { m.legacy = true; m.legacyPen = 0.03; return { ok: true }; }
    m.status = 'retired';
    // automatic migration: tiers that used it move to the best stable remaining model
    S.platform.tiers.forEach(function (t) {
      t.assign.models = t.assign.models.filter(function (id) { return id !== m.id; });
      if (t.resolved.indexOf(m.id) >= 0) { t.resolved = t.resolved.filter(function (id) { return id !== m.id; }); }
    });
    S.platform.api.models = S.platform.api.models.filter(function (id) { return id !== m.id; });
    IT.resolveAll(S, true);
    IT.news(S, m.name + ' v' + m.version + ' is uitgefaseerd; abonnementen zijn gemigreerd.', 'info');
    return { ok: true };
  };
  IT.tickReleases = function (S) {
    S.models.forEach(function (m) {
      if (m.status !== 'released') return;
      if (m.rel.stage !== 'full' && m.rel.stage !== 'open') m.rel.tested = (m.rel.tested || 0) + 1;
      if (m.rel.stage === 'staged' && S.day - m.rel.day > 21) { m.rel.stage = 'full'; IT.news(S, 'Gefaseerde rollout van ' + m.name + ' voltooid.', 'info'); }
    });
  };
})();
