/* World engine: competitors (same economic rules), macro economy, events with choices, automation, forecasting, partnerships */
(function () {
  var D = IT.D;
  var E0 = 1.69;

  // ---------- competitors ----------
  IT.initComps = function (S) {
    S.comps = D.competitors.map(function (d) {
      var c = JSON.parse(JSON.stringify(d));
      c.cash = d.cash * (d.bigtech ? 1 : S.diff.compStr); c.strength = d.strength * S.diff.compStr;
      c.fleet = d.bigtech ? 2e13 : 2e12; c.techLevel = d.start <= 2012 ? 0.3 : 0; c.users = {}; c.rev = 0; c.val = d.cash * 3; c.staff = d.bigtech ? 400 : 8;
      c.rep = 50; c.fail = 0; c.alive = IT.yearFrac(0) >= d.start; c.model = null; c.oldModels = []; c.tiers = null; c.version = 0; c.nextTrain = IT.dayOfYear(Math.max(2012, d.start)) + IT.rint(S, 30, 200);
      c.cloudPrice = 1; c.apiPrice = 0; c.node = 28; c.cap = d.sectors.indexOf('foundry') >= 0 ? 40000 * d.strength : 0; c.booked = 1; c.tech = {}; c.hist = [];
      return c;
    });
  };
  // the same scaling-law math as the player, given total training compute C
  IT.compModel = function (S, c, C) {
    var tl = c.techLevel, y = IT.yearFrac(S.day);
    var eff = tl < 3 ? 0.17 : tl < 4.5 ? 0.7 : tl < 5.5 ? 1.0 : 1.0;
    eff *= (tl > 8 ? 1.035 : 1) * (tl > 9 ? 1.02 : 1) * (tl > 11 ? 1.18 : 1) * (tl > 13 ? 1.1 : 1) * Math.pow(1.015, Math.max(0, tl - 14)) * (c.effBonus && tl > 9 ? 1.12 : 1);
    var ratio = c.focus === 'efficient' ? 60 : 20;
    var N = Math.sqrt(C / (6 * ratio)), Dt = N * ratio;
    var dataCap = Math.min(4e10 * Math.pow(10, 0.26 * Math.min(tl, y - 2012 + 1)), 1.5e14 * IT.grow(S, 1.08, 2030, 20));
    if (Dt > dataCap) { Dt = dataCap; N = C / (6 * Dt); }
    // serving economics cap model size; extra compute goes into more (synthetic) tokens instead
    var Nmax = 4e12 * IT.grow(S, 1.08, 2026, 25);
    if (N > Nmax) { N = Nmax; Dt = Math.min(C / (6 * N), dataCap * 3); }
    var dq = 0.55 + Math.min(0.35, tl * 0.025);
    var dEff = Dt * (0.35 + 0.8 * dq) * 0.95;
    var fam = function (e) { var L = E0 + 406.4 / Math.pow(Math.max(10, N * e), 0.34) + 410.7 / Math.pow(Math.max(1e3, dEff), 0.28); return Math.log10(1 / (L - E0)); };
    var lang = fam(eff), vis = tl > 10.5 ? fam(eff * 0.7) : -9, aud = tl > 11.5 ? fam(eff * 0.65) : -9;
    var sk = {};
    D.benchCats.forEach(function (bc) { sk[bc.id] = bc.fam === 'vis' ? vis : bc.fam === 'aud' ? aud : lang; });
    var sft = tl > 10.2, pref = tl > 10.8, reason = tl > 12.4 && c.focus !== 'consumer';
    sk.instruct += sft ? 0.0 : -0.45; sk.safety += pref ? 0.05 + (c.focus === 'safety' ? 0.15 : 0) : -0.3;
    sk.halluc += (dq - 0.6) * 0.7 - 0.12 + (pref ? 0.08 : 0) + (c.focus === 'safety' ? 0.05 : 0); sk.reliab = sk.halluc + 0.03;
    if (tl < 9) { sk.tool -= 0.3; sk.agentcode -= 0.4; } else if (tl < 11.5) sk.agentcode -= 0.2;
    if (reason) { ['reason', 'math'].forEach(function (k) { sk[k] += 0.26; }); ['code', 'agentcode'].forEach(function (k) { sk[k] += 0.2; }); ['science', 'general', 'tool'].forEach(function (k) { sk[k] += 0.08; }); }
    if (c.focus === 'enterprise') { sk.reliab += 0.05; sk.tool += 0.05; }
    sk.longctx += IT.clamp(Math.log2((tl > 11 ? 128000 : tl > 9 ? 16000 : 2048) / 4096) * 0.08, -0.5, 0.5);
    c.version++;
    var name = (D.modelSeriesNames[c.id] || c.name) + '-' + c.version;
    var active = c.id === 'deepriver' || (tl > 11.5 && c.focus === 'frontier') ? N / 6 : N;
    var m = { id: c.id + '_m' + c.version, name: name, version: String(c.version), arch: tl < 4.5 ? 'lstm' : 'dec', design: { prec: 'bf16', pos: 'rope' }, params: N, active: active, ctx: tl > 11 ? 128000 : 4096, mods: vis > -8 ? ['text', 'image'] : ['text'], skills: sk, reason: reason, sft: sft, pref: pref, contam: 0.03, rel: { day: S.day, stage: 'full' }, quant: 'none', kvPerTok: 1e5, ctxCost: 1.1, speedMul: c.focus === 'efficient' ? 1.5 : 1, owner: c.name, status: 'released' };
    m.econ = IT.modelEcon(S, m);
    return m;
  };
  IT.compMfu = function (c) { return c.techLevel < 4.5 ? 0.12 : c.techLevel < 8 ? 0.3 : 0.4; };
  IT.compTiers = function (S, c) {
    var tl = c.techLevel, y = IT.yearFrac(S.day);
    var p = c.price * (c.priceMod || 1) * IT.infl(S), t = [];
    var feats = ['chat']; if (tl > 10) feats.push('files', 'vision'); if (tl > 11) feats.push('voice', 'imagegen', 'memory', 'tools'); if (tl > 12) feats.push('reasoning', 'research', 'codeagent', 'projects', 'collab', 'privacy'); if (tl > 13) feats.push('agents', 'computer');
    t.push({ name: 'Free', price: 0, lim: 25000 * (c.limMod || 1), levels: ['standard'], feats: feats.slice(0, 4), kind: 'consumer', cheap: true, ads: c.focus === 'consumer' });
    t.push({ name: 'Plus', price: Math.round(20 * p * (c.id === 'deepriver' ? 0.5 : 1)), lim: 400000 * (c.limMod || 1), levels: c.model && c.model.reason ? ['standard', 'medium', 'high'] : ['standard'], feats: feats, kind: 'consumer', priority: 1 });
    if (y > 2024.9 && tl > 12) t.push({ name: 'Pro', price: Math.round(200 * p), lim: 6e6 * (c.limMod || 1), levels: ['standard', 'medium', 'high', 'xhigh'], feats: feats, kind: 'consumer', priority: 2 });
    if (tl > 10.5) t.push({ name: 'Team', price: Math.round(30 * p), lim: 600000, levels: ['standard', 'medium'], feats: feats.concat(['collab', 'privacy']), kind: 'team', privacy: true, support: 1 });
    if (tl > 11 || c.entFocus) t.push({ name: 'Enterprise', price: Math.round(60 * p), lim: 1e6, levels: ['standard', 'medium', 'high'], feats: feats.concat(['collab', 'privacy']), kind: 'enterprise', privacy: true, support: 2, priority: 2 });
    return t;
  };
  IT.tickCompMarket = function (S) { // keep competitors' failure rate tied to their capacity
    S.comps.forEach(function (c) { if (c.dead || !c.model) return; var tot = IT.sum(Object.values(c.users)); var capUsers = c.fleet / 6e11 * (c.focus === 'efficient' ? 2 : 1); c.fail = IT.clamp((tot / Math.max(1, capUsers) - 1) * 0.15, 0, 0.3); });
  };
  IT.compsMonthly = function (S) {
    var y = IT.yearFrac(S.day);
    var bestDc = IT.maxBy(IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g) && !g.own && (g.cls === 'datacenter' || y < 2014); }), function (g) { return IT.flopsAt(g, 'fp16') / IT.gpuPrice(S, g); }) || D.gpus[1];
    var flopsPerEur = IT.flopsAt(bestDc, 'fp16') * 1e12 / (IT.gpuPrice(S, bestDc) * 1.6);
    var playerU = S.platform.stats ? S.platform.stats.paid : 0;
    var allUsers = (S.platform.stats ? S.platform.stats.users : 0) + IT.sum(S.comps, function (c) { return c.dead ? 0 : IT.sum(Object.values(c.users || {})); });
    S.comps.forEach(function (c) {
      if (c.dead) return;
      if (!c.alive) { if (y >= c.start) { c.alive = true; IT.news(S, c.name + ' wordt opgericht' + (c.focus === 'open' ? ' met een open-source missie.' : '.'), 'info'); } else return; }
      // tech progress: research rate depends on strength, staff and spillovers
      var rate = c.strength * (0.75 + Math.log10(1 + c.staff) / 8) * (1 + (S.world.spill || 0) * 5) * (c.partner ? 1.08 : 1);
      c.techLevel = Math.min(y - 2012 + 1.5 * c.strength, c.techLevel + rate / 12);
      // revenue
      var users = c.users, subs = 0, tokens = 0;
      (c.tiers || []).forEach(function (t) { D.segments.forEach(function (sg) { var n = users[sg.id + ':' + t.name] || 0; subs += n * t.price; tokens += n * Math.min(t.lim, sg.use * IT.useMul(S, sg)) * 0.55 * 30; }); });
      var api = (c.apiRev || 0) * 30;
      var gpuRev = 0;
      if (c.sectors.indexOf('gpu') >= 0) { var mine = S.chips.share || 0; gpuRev = IT.gpuMarketSize(S) * 30 * (1 - mine) * (c.id === 'verdant' ? 0.78 : 0.22); }
      var foundryRev = c.sectors.indexOf('foundry') >= 0 ? c.cap * D.nodes[0].wafer * 2 * IT.grow(S, 1.1, 2012, 20) * (c.id === 'terrafab' ? 1 : 0.5) / 12 : 0;
      var cloudRev = c.sectors.indexOf('cloud') >= 0 ? IT.cloudDemand(S) * 30 * 0.3 / Math.max(0.5, c.cloudPrice) : 0;
      var coreProfit = (c.otherRev || 0) * 30 * IT.grow(S, 1.06, 2012, 25) * (S.world.econ || 1) * 0.18;
      // competitors route most traffic to their smaller model, like a player with a router would
      var infer = c.model ? tokens / 1e6 * (0.35 * c.model.econ.costPerM + 0.65 * (c.cheapModel ? c.cheapModel.econ.costPerM : c.model.econ.costPerM)) : 0;
      var staffCost = c.staff * 11000 * Math.pow(1.03, y - 2012);
      var fleetOpex = c.fleet / flopsPerEur * 0.02;
      var income = subs + api + gpuRev + foundryRev + cloudRev;
      var costs = infer + staffCost + fleetOpex + (gpuRev + foundryRev) * 0.6 + cloudRev * 0.55;
      c.rev = income; c.profit = income - costs + coreProfit; c.cash += c.profit;
      c.dbg = { subs: subs, api: api, infer: infer, staff: staffCost, fleet: fleetOpex, core: coreProfit, budget: 0 };
      // shareholders demand profitability: sustained losses force price rises and tighter limits
      c.lossStreak = c.profit < 0 ? (c.lossStreak || 0) + 1 : 0;
      if (c.lossStreak >= 3 && c.tiers && c.cash < Math.max(1, -c.profit) * 18) { c.priceMod = Math.min(2.5, (c.priceMod || 1) * 1.12); c.limMod = Math.max(0.3, (c.limMod || 1) * 0.85); c.tiers = IT.compTiers(S, c); S._coCache = null; c.lossStreak = 0; if (IT.chance(S, 0.5)) IT.news(S, c.name + ' verhoogt prijzen en verlaagt limieten om verliezen te beperken.', 'info'); }
      // fundraising for AI labs when cash is short and hype is high
      var burn = Math.max(1, -c.profit);
      if (!c.bigtech && c.owner !== 'player' && c.sectors.indexOf('ai') >= 0 && c.cash < burn * 8 && IT.chance(S, 0.1 + S.world.hype * 0.5)) {
        var raise = Math.max(5e5, c.val * (0.1 + S.world.hype * 0.2));
        c.cash += raise; IT.news(S, c.name + ' haalt ' + IT.eur(raise) + ' op bij investeerders.', 'info');
      }
      // invest in compute: big tech funds AI from core profits, labs reinvest their cash; both scale with hype
      // ambition grows as the science proves itself (tech level) and with market hype
      var g = Math.min(3, Math.pow(10, 0.4 * c.techLevel - 5)) * (0.5 + S.world.hype);
      var aiProfit = Math.max(0, income - costs);
      var budget = c.sectors.indexOf('ai') < 0 || c.cash <= 0 ? 0 : c.bigtech ? Math.min(c.cash * 0.25, coreProfit * c.aiBudget * g * 2.5 + aiProfit * 0.6) : Math.max(0, c.cash) * 0.15 * Math.min(1, g * 4);
      if (budget > 0) { c.cash -= budget; c.fleet += budget * flopsPerEur; c.aiSpend = budget; S.world.dcDemand = (S.world.dcDemand || 0) + budget; }
      c.fleet *= 0.985; // ageing hardware retires
      c.staff = Math.max(5, Math.round(IT.lerp(c.staff, Math.min(250000, 5 + (income * 0.12 + (c.aiSpend || 0) * 0.15) / (11000 * Math.pow(1.03, y - 2012))), 0.08)));
      // train & release
      if (c.sectors.indexOf('ai') >= 0) {
        if (!c.training && S.day >= c.nextTrain && c.cash > 0) {
          var dur = 75 + IT.rint(S, 0, 60);
          c.training = { start: S.day, end: S.day + dur, C: c.fleet * 0.35 * IT.compMfu(c) * dur * 86400 * 1.5 };
        }
        if (c.training && S.day >= c.training.end) {
          var m = IT.compModel(S, c, c.training.C);
          if (IT.chance(S, 0.08 * S.diff.events)) { IT.news(S, c.name + ' stelt release uit na tegenvallende resultaten.', 'info'); c.training = null; c.nextTrain = S.day + 40; S.flags.compFail = { c: c.id, d: S.day }; }
          else {
            if (c.model) { c.oldModels.unshift(c.model); c.oldModels = c.oldModels.slice(0, 1); }
            if (!c.cheapModel || IT.chance(S, 0.5)) c.cheapModel = Object.assign({}, m, { id: m.id + 'm', name: m.name + '-mini', active: m.active / 8, params: m.params / 8, skills: (function () { var s = {}; for (var k in m.skills) s[k] = m.skills[k] - 0.12; return s; })() });
            c.cheapModel.econ = IT.modelEcon(S, c.cheapModel);
            c.model = m; c.training = null; c.nextTrain = S.day + Math.round(120 / c.aggr);
            c.tiers = IT.compTiers(S, c); S._coCache = null;
            c.apiPrice = +(m.econ.costPerM * (2.2 + 1.5 * c.price) * (c.priceMod || 1)).toFixed(4);
            var score = IT.modelOverall(S, m);
            IT.news(S, c.name + ' lanceert ' + m.name + ' (' + IT.fmtParams(m.params) + ', score ' + score.toFixed(1) + ')' + (c.open > 0.6 ? ' als open source' : '') + '.', 'info');
            if (c.open > 0.6) S.world.openFrontier = Math.max(S.world.openFrontier || -1, IT.perceived(S, m));
          }
        }
        if (c.model && !c.tiers) c.tiers = IT.compTiers(S, c); S._coCache = null;
        // reaction to the player: price cuts, limit raises, faster training
        if (c.model && playerU > 1000) {
          // react to losing market share (not just absolute users): the market keeps growing
          var tot = IT.sum(Object.values(c.users));
          var share = tot / Math.max(1, allUsers);
          c.prevShare = c.prevShare || share;
          var playerGain = (S.platform.stats ? S.platform.stats.users : 0) / Math.max(1, allUsers);
          // a visibly better/cheaper player offer in the consumer market also triggers a response
          var segC = D.segments.find(function (x) { return x.id === 'consumer'; });
          var bestP = -99; (S.platform.tiers || []).forEach(function (t) { if (t.price > 0 && t.active && t.resolved.length) { var o = IT.playerOffer(S, t, segC); if (o) bestP = Math.max(bestP, IT.offerU(S, o, segC)); } });
          var mine = IT.compOffers(S, segC).filter(function (x) { return x.comp === c && x.ct.price > 0; }).map(function (x) { return IT.offerU(S, x.o, segC); });
          var outclassed = mine.length && bestP > Math.max.apply(null, mine) + 0.3 && (S.platform.stats ? S.platform.stats.users : 0) > 20000;
          var losing = (share < c.prevShare * 0.97 && playerGain > 0.002) || outclassed;
          c.prevShare = share;
          if (losing && IT.chance(S, c.aggr * 0.5)) {
            var r = IT.rnd(S);
            if (r < 0.4) { c.priceMod = Math.max(0.5, (c.priceMod || 1) * 0.85); c.tiers = IT.compTiers(S, c); S._coCache = null; IT.news(S, c.name + ' verlaagt prijzen: Plus nu ' + IT.eur(c.tiers[1].price) + '/mnd.', 'warn'); }
            else if (r < 0.7) { c.limMod = Math.min(4, (c.limMod || 1) * 1.4); c.tiers = IT.compTiers(S, c); S._coCache = null; IT.news(S, c.name + ' verhoogt gebruikslimieten om klanten terug te winnen.', 'warn'); }
            else { c.nextTrain = Math.min(c.nextTrain, S.day + 20); c.cash -= c.cash * 0.05; c.fleet *= 1.08; IT.news(S, c.name + ' versnelt de ontwikkeling van een nieuw model.', 'warn'); }
          } else if (!losing && (c.priceMod || 1) < c.price && IT.chance(S, 0.08)) { c.priceMod = Math.min(1, (c.priceMod || 1) * 1.1); c.tiers = IT.compTiers(S, c); S._coCache = null; }
        }
      }
      if (c.sectors.indexOf('cloud') >= 0) { var myShare = S.cloud.share || 0; c.cloudPrice = IT.clamp((c.cloudPrice || 1) * (myShare > 0.1 ? 0.98 : 1.005), 0.6, 1.3); }
      if (c.sectors.indexOf('foundry') >= 0) { var ns = IT.nodeAvail(S); c.node = ns[ns.length - 1].nm; c.cap *= 1.01; c.booked = IT.clamp(0.8 + S.world.hype * 0.6 + (S.world.dcDemand || 0) / 5e10, 0.8, 2); }
      // valuation
      var mult = c.sectors.indexOf('ai') >= 0 ? 8 + S.world.hype * 30 : 4;
      c.val = Math.max(1e5, income * 12 * mult * (c.profit > 0 ? 1.2 : 0.8) + c.fleet / flopsPerEur * 0.5 + Math.max(0, c.cash));
      c.rep = IT.clamp(IT.lerp(c.rep, 45 + (c.model ? IT.modelOverall(S, c.model) / 3 : 0), 0.1), 0, 100);
      // subsidiaries pay dividends to the player
      if (c.owner === 'player' && c.profit > 0) { var div = Math.min(c.cash, c.profit * 0.8); c.cash -= div; IT.earn(S, 'subsidiaries', div); }
      // bankruptcy
      if (c.cash < -Math.max(1e6, c.val * 0.15)) {
        c.dead = true; c.users = {}; S._coCache = null; IT.news(S, c.name + ' gaat failliet. Personeel komt op de arbeidsmarkt.', 'bad');
        for (var i = 0; i < 4; i++) S.candidates.push(IT.genCandidate(S, IT.pick(S, ['res', 'ml', 'sw', 'hw']), i === 0));
        if (c.owner === 'player') IT.news(S, 'Je dochterbedrijf ' + c.name + ' is failliet.', 'bad');
      }
      c.hist.push({ d: S.day, val: c.val, rev: income }); if (c.hist.length > 120) c.hist.shift();
    });
    // big competitors acquire weak ones
    var alive = S.comps.filter(function (c) { return !c.dead && c.alive && c.owner !== 'player'; });
    if (IT.chance(S, 0.03)) {
      var buyer = IT.maxBy(alive.filter(function (c) { return c.bigtech; }), function (c) { return c.cash; });
      var target = alive.filter(function (c) { return !c.bigtech && c.val < (buyer ? buyer.cash * 0.05 : 0) && c.sectors.indexOf('ai') >= 0; })[0];
      if (buyer && target) { buyer.cash -= target.val * 1.3; buyer.techLevel = Math.max(buyer.techLevel, target.techLevel); buyer.fleet += target.fleet; target.dead = true; target.users = {}; S._coCache = null; target.acquiredBy = buyer.id; IT.news(S, buyer.name + ' neemt ' + target.name + ' over voor ' + IT.eur(target.val * 1.3) + '.', 'warn'); }
    }
    // a new challenger appears occasionally in the sandbox era
    if (y > 2027 && IT.chance(S, 0.02) && S.comps.filter(function (c) { return !c.dead; }).length < 16) {
      var nm = IT.pick(S, ['Helix', 'Nova', 'Prism', 'Vector', 'Orbit', 'Cascade']) + ' ' + IT.pick(S, ['Intelligence', 'Labs', 'Systems', 'AI']);
      var nc = { id: 'n' + S.day, name: nm, sectors: ['ai', 'api'], cash: 2e9 * S.diff.compStr, aiBudget: 0.9, aggr: 0.8, price: 0.8, open: IT.rnd(S), focus: IT.pick(S, ['frontier', 'efficient', 'open']), start: y, strength: 1.1 * S.diff.compStr, fleet: 1e18, techLevel: (alive.length ? Math.max.apply(null, alive.map(function (c) { return c.techLevel; })) : y - 2012) - 0.5, users: {}, rev: 0, val: 6e9, staff: 300, rep: 50, fail: 0, alive: true, model: null, oldModels: [], tiers: null, version: 0, nextTrain: S.day + 60, cloudPrice: 1, apiPrice: 0, tech: {}, hist: [] };
      S.comps.push(nc); IT.news(S, 'Nieuwe uitdager: ' + nm + ' start met ' + IT.eur(nc.cash) + ' kapitaal.', 'warn');
    }
  };

  // ---------- macro world ----------
  IT.tickWorld = function (S) {
    var w = S.world, y = IT.yearFrac(S.day);
    var all = IT.allReleasedModels(S).filter(function (x) { return !x.legacy; });
    var fq = all.length ? Math.max.apply(null, all.map(function (x) { return IT.perceived(S, x.m); })) : -0.5;
    w.frontierQ = Math.max(w.frontierQ == null ? -0.6 : w.frontierQ * 0.999, fq);
    D.segments.forEach(function (sg) {
      var target = IT.sigmoid(6 * (w.frontierQ - 0.78 - sg.exp * 0.6));
      w.adopt[sg.id] = IT.lerp(w.adopt[sg.id] || 0, target, 0.0018);
    });
    w.adopt.dev = Math.max(w.adopt.dev, IT.sigmoid(5 * (w.frontierQ - 0.3)) * 0.6);
    var hypeT = IT.clamp(0.15 + w.adopt.consumer * 0.7 + (w.boom || 0) - (w.crash || 0), 0, 1);
    w.hype = IT.lerp(w.hype, hypeT, 0.003);
    w.boom = (w.boom || 0) * 0.997; w.crash = (w.crash || 0) * 0.995;
    w.econ = IT.lerp(w.econ, w.econT || 1, 0.004);
    w.energyIdx = IT.lerp(w.energyIdx, w.energyT || 1, 0.004);
    w.chipSupply = IT.lerp(w.chipSupply, w.supplyT || 1, 0.005);
    w.materials = IT.lerp(w.materials || 1, w.matT || 1, 0.005);
    w.rate = IT.lerp(w.rate, w.rateT || 0.02, 0.003);
    w.regulation = Math.max(w.regulation || 1, 1 + Math.max(0, y - 2023) * 0.03);
    w.spill = (w.spill || 0) * 0.995;
    // feature norms: what users expect because competitors offer it
    var top = IT.maxBy(S.comps.filter(function (c) { return !c.dead && c.tiers; }), function (c) { return c.techLevel; });
    w.featNorm = {}; if (top) top.tiers[1] && top.tiers[1].feats.forEach(function (f) { w.featNorm[f] = 1; });
    var prices = S.comps.filter(function (c) { return !c.dead && c.apiPrice > 0; }).map(function (c) { return c.apiPrice; }).sort(function (a, b) { return a - b; });
    w.apiRef = prices.length ? prices[Math.floor(prices.length / 2)] : 5;
    w.peakMul = 1 + 0.1 * Math.sin(S.day / 365 * Math.PI * 2);
    w.waferIdx = IT.clamp(0.85 + w.hype * 0.35, 0.8, 1.5) / Math.max(0.5, w.materials);
    w.cloudIdx = IT.clamp(0.7 + w.hype * 0.7, 0.6, 1.8);
    w.dataIdx = 1 + w.hype * 0.8;
    w.dcDemand = (w.dcDemand || 0) * 0.98;
  };

  // ---------- events ----------
  var EV = IT.EVENTS = [
    { id: 'shortage', w: function (S) { return S.world.chipSupply > 0.8 ? 1 : 0; }, title: 'Wereldwijd chiptekort', text: 'Productieproblemen bij foundries zorgen voor lange levertijden en hogere GPU-prijzen.',
      start: function (S) { S.world.supplyT = 0.5; S.world.supplyUntil = S.day + IT.rint(S, 150, 360); },
      choices: [{ l: 'Voorrang kopen bij leverancier (€)', f: function (S) { var c = Math.max(3000, (S.stats.hwBought || 0) * 0.04); IT.spend(S, 'suppliers', c); S.supplier.priority = true; S.supplier.until = S.day + 365; return 'Je krijgt voorrang bij leveringen (' + IT.eur(c) + ').'; } }, { l: 'Afwachten', f: function () { return 'Je wacht af.'; } }] },
    { id: 'energy', w: function (S) { return S.world.energyIdx < 1.2 ? 0.8 : 0; }, title: 'Energiecrisis', text: 'Stroomprijzen schieten omhoog door geopolitieke spanningen.',
      start: function (S) { S.world.energyT = 1.9; S.world.energyUntil = S.day + IT.rint(S, 180, 420); },
      choices: [{ l: 'Nu vast contract (3 jaar, hoge prijs)', f: function (S) { S.energy = { type: 'fixed', price: 0.15 * 1.5, until: S.day + 1095 }; return 'Vast contract afgesloten.'; } }, { l: 'Variabel blijven', f: function () { return 'Je blijft variabel.'; } }] },
    { id: 'recession', w: function (S) { return S.world.econ > 0.95 && S.day > 600 ? 0.6 : 0; }, title: 'Economische recessie', text: 'Klanten bezuinigen; investeerders worden voorzichtig en de rente stijgt.',
      start: function (S) { S.world.econT = 0.8; S.world.rateT = 0.05; S.world.econUntil = S.day + IT.rint(S, 240, 540); S.world.crash = 0.1; },
      choices: [{ l: 'Kosten snijden (marketing −50%)', f: function (S) { S.platform.marketing *= 0.5; return 'Marketing gehalveerd.'; } }, { l: 'Anticyclisch investeren', f: function (S) { S.rep.employer = Math.min(100, S.rep.employer + 5); return 'Je trekt talent aan nu anderen ontslaan.'; } }] },
    { id: 'boom', w: function (S) { return S.world.adopt.consumer > 0.05 && (S.world.boom || 0) < 0.1 ? 0.7 : 0; }, title: 'AI-boom', text: 'De markt raakt in de ban van AI. Investeerders staan in de rij.',
      start: function (S) { S.world.boom = 0.3; },
      choices: [{ l: 'Kapitaal ophalen', f: function (S) { S.fin.offers = []; S.world.hype = Math.min(1, S.world.hype + 0.1); IT.genInvestorOffers(S); IT.genInvestorOffers(S); return 'Investeerders benaderen je.'; } }, { l: 'Gefocust blijven', f: function () { return 'Je laat de hype aan je voorbij gaan.'; } }] },
    { id: 'glut', w: function (S) { return S.world.hype < 0.5 && S.day > 900 ? 0.5 : 0; }, title: 'Hardwareoverschot', text: 'Na overproductie dumpen fabrikanten GPU’s tegen lage prijzen.',
      start: function (S) { S.hw.idx.datacenter *= 0.7; S.hw.idx.consumer *= 0.75; }, choices: [{ l: 'Begrepen', f: function () { return 'Prijzen zijn tijdelijk lager.'; } }] },
    { id: 'materials', w: function (S) { return S.chips.products.length || S.fabs.length ? 0.8 : 0.1; }, title: 'Grondstoftekort', text: 'Tekort aan neon en speciale gassen beperkt waferproductie.',
      start: function (S) { S.world.matT = 0.6; S.world.matUntil = S.day + IT.rint(S, 120, 300); },
      choices: [{ l: 'Voorraad inslaan (€)', f: function (S) { IT.spend(S, 'production', 20000 + S.fabs.length * 2e6); S.world.matT = 0.8; return 'Je hebt reserves ingekocht.'; } }, { l: 'Accepteren', f: function () { return 'Productie loopt terug.'; } }] },
    { id: 'regulation', w: function (S) { return IT.yearFrac(S.day) > 2022 && S.platform.founded ? 0.6 : 0; }, title: 'Nieuwe AI-regelgeving', text: 'Toezichthouders eisen transparantie en veiligheidstests voor grote modellen.',
      choices: [{ l: 'Volledig naleven (kosten, +reputatie)', f: function (S) { IT.spend(S, 'legal', 20000 + IT.staffCount(S) * 500); S.rep.reliability = Math.min(100, S.rep.reliability + 4); S.world.regulation += 0.1; return 'Je voldoet aan de regels.'; } }, { l: 'Lobbyen', f: function (S) { IT.spend(S, 'legal', 30000); if (IT.chance(S, 0.4)) return 'Lobby geslaagd: regels afgezwakt.'; S.rep.reliability -= 3; S.world.regulation += 0.3; return 'Lobby mislukt en negatief in het nieuws.'; } }, { l: 'Negeren', f: function (S) { S.flags.noncompliant = S.day; S.world.regulation += 0.2; return 'Je negeert de regels (risico op boetes).'; } }] },
    { id: 'dcoutage', w: function (S) { return S.buildings.some(function (b) { return b.type === 'dc' && b.live; }) ? 0.7 : 0; }, title: 'Datacenterstoring', text: 'Een koelsysteem faalt; servers raken oververhit.',
      start: function (S) { S.systems.forEach(function (s) { var b = S.buildings.find(function (x) { return x.id === s.bld; }); if (b && b.type === 'dc' && IT.chance(S, 0.15)) { s.broken = IT.rint(S, 3, 10); s.outage = true; } }); },
      choices: [{ l: 'Spoedreparatie (€)', f: function (S) { IT.spend(S, 'maintenance', 50000); S.systems.forEach(function (s) { if (s.broken > 2) s.broken = 2; }); return 'Systemen sneller terug online.'; } }, { l: 'Normaal herstel', f: function () { return 'Herstel volgt het normale tempo.'; } }] },
    { id: 'crash', w: function (S) { return S.fin.public ? 0.5 : 0.1; }, title: 'Beurscrash', text: 'Techaandelen kelderen wereldwijd.',
      start: function (S) { S.world.crash = 0.25; S.world.marketMood = -1; if (S.fin.public) S.fin.price *= 0.7; S.comps.forEach(function (c) { c.val *= 0.75; }); setTimeoutSafe(S, 'marketMood', 0, 120); },
      choices: [{ l: 'Aandelen inkopen', f: function (S) { if (!S.fin.public) return 'Niet beursgenoteerd.'; var r = IT.buyback(S, S.cash * 0.1); return r.ok ? r.n + ' aandelen ingekocht.' : r.msg; } }, { l: 'Niets doen', f: function () { return 'Je wacht af.'; } }] },
    { id: 'pricewar', w: function (S) { return S.platform.founded && S.platform.stats && S.platform.stats.paid > 5000 ? 0.8 : 0; }, title: 'Prijsoorlog', text: 'Meerdere concurrenten verlagen hun abonnementsprijzen fors.',
      start: function (S) { S.comps.forEach(function (c) { if (c.tiers && IT.chance(S, 0.6)) { c.priceMod = (c.priceMod || 1) * 0.7; c.tiers = IT.compTiers(S, c); S._coCache = null; } }); },
      choices: [{ l: 'Prijzen matchen (−25%)', f: function (S) { S.platform.tiers.forEach(function (t) { t.price = Math.round(t.price * 0.75 * 100) / 100; }); return 'Je prijzen zijn verlaagd.'; } }, { l: 'Differentiëren op kwaliteit', f: function () { return 'Je houdt je prijzen.'; } }] },
    { id: 'poach', w: function (S) { return S.staff.some(function (e) { return e.count === 1 && e.skill > 65; }) ? 0.8 : 0; }, title: 'Headhunter', text: 'Een concurrent probeert je beste medewerker weg te kopen.',
      start: function (S) { var e = IT.maxBy(S.staff.filter(function (x) { return x.count === 1; }), function (x) { return x.skill; }); S.flags.poachTarget = e && e.id; },
      choices: [{ l: 'Tegenbod (+30% salaris)', f: function (S) { var e = S.staff.find(function (x) { return x.id === S.flags.poachTarget; }); if (e) { e.sal *= 1.3; e.loyalty = Math.min(100, e.loyalty + 20); return e.name + ' blijft.'; } return 'Te laat.'; } }, { l: 'Laten gaan', f: function (S) { var e = S.staff.find(function (x) { return x.id === S.flags.poachTarget; }); if (e) { S.staff = S.staff.filter(function (x) { return x !== e; }); var c = IT.pick(S, S.comps.filter(function (x) { return !x.dead && x.sectors.indexOf('ai') >= 0; })); if (c) c.techLevel += e.skill / 400; return e.name + ' vertrekt naar ' + (c ? c.name : 'een concurrent') + '.'; } return 'Oké.'; } }] },
    { id: 'troll', w: function (S) { return S.fin.revRun > 20000 ? 0.4 : 0; }, title: 'Patentclaim', text: 'Een patenthouder claimt dat je modellen een patent schenden.',
      choices: [{ l: 'Schikken', f: function (S) { var c = Math.max(5000, S.fin.revRun * 1.5); IT.spend(S, 'legal', c); return 'Geschikt voor ' + IT.eur(c) + '.'; } }, { l: 'Procederen', f: function (S) { IT.spend(S, 'legal', Math.max(8000, S.fin.revRun * 0.5)); if (IT.chance(S, 0.55 + S.patents.length * 0.05)) return 'Zaak gewonnen!'; var c = Math.max(15000, S.fin.revRun * 4); IT.spend(S, 'legal', c); return 'Zaak verloren: ' + IT.eur(c) + ' schadevergoeding.'; } }] },
    { id: 'partner', w: function (S) { return S.rep.innovation > 25 && !S.partners.length ? 0.5 : 0; }, title: 'Partnerschapsvoorstel', text: 'Een groot techbedrijf stelt een samenwerking voor.',
      start: function (S) { var c = IT.pick(S, S.comps.filter(function (x) { return !x.dead && x.bigtech; })); S.flags.partnerC = c && c.id; },
      choices: [{ l: 'Gezamenlijk onderzoek', f: function (S) { var c = S.comps.find(function (x) { return x.id === S.flags.partnerC; }); if (!c) return 'Voorstel vervallen.'; S.partners.push({ comp: c.id, kind: 'research', until: S.day + 730 }); c.partner = true; return 'Onderzoekspartnerschap met ' + c.name + ' (+onderzoekssnelheid, maar zij leren mee).'; } },
        { l: 'Exclusieve cloudpartner (cash, afhankelijkheid)', f: function (S) { var c = S.comps.find(function (x) { return x.id === S.flags.partnerC; }); if (!c) return 'Voorstel vervallen.'; var cash = Math.max(50000, IT.valuation(S) * 0.05); S.cash += cash; S.fin.m.equityIn = (S.fin.m.equityIn || 0) + cash; S.partners.push({ comp: c.id, kind: 'cloud', until: S.day + 1095, share: 0.15 }); return 'Je ontvangt ' + IT.eur(cash) + '; 15% van je API-omzet gaat naar ' + c.name + ' en cloud-GPU’s kosten 25% minder.'; } },
        { l: 'Afwijzen', f: function () { return 'Afgewezen.'; } }] },
    { id: 'scandal', w: function (S) { var m = IT.playerModels(S)[0]; return m && m.skills.halluc < 0.2 && S.platform.founded ? 0.6 : 0; }, title: 'Hallucinatieschandaal', text: 'Een viraal bericht toont je model dat overtuigend onzin verkondigt.',
      start: function (S) { S.flags.scandal = S.day; S.rep.quality = Math.max(0, S.rep.quality - 5); },
      choices: [{ l: 'Excuses + safety-investering', f: function (S) { IT.spend(S, 'research', 15000 + IT.staffCount(S) * 300); S.rep.reliability = Math.min(100, S.rep.reliability + 3); return 'Vertrouwen deels hersteld.'; } }, { l: 'Bagatelliseren', f: function (S) { S.rep.satisfaction -= 3; return 'Kritiek houdt aan.'; } }] },
    { id: 'apiviral', w: function (S) { return S.platform.api.launched && S.platform.api.tokensDay > 1e7 ? 0.7 : 0; }, title: 'Virale API-klant', text: 'Een startup die op jouw API bouwt gaat viraal; het verkeer explodeert.',
      start: function (S) { S.platform.api.viral = (S.platform.api.viral || 0) + 3; },
      choices: [{ l: 'Gratis credits & capaciteit (loyaliteit)', f: function (S) { IT.spend(S, 'marketing', 10000); S.platform.api.aware = Math.min(1, S.platform.api.aware + 0.1); return 'De startup blijft trouw.'; } }, { l: 'Rate-limiten', f: function (S) { S.platform.api.viral *= 0.4; return 'Verkeer beperkt.'; } }] },
    { id: 'heat', w: function (S) { return S.systems.length > 2 ? 0.4 : 0; }, title: 'Hittegolf', text: 'Extreme temperaturen belasten de koeling; storingen nemen toe.',
      start: function (S) { S.world.gridStress = 3; setTimeoutSafe(S, 'gridStress', 1, 20); }, choices: [{ l: 'Begrepen', f: function () { return 'Let op je hardware.'; } }] },
    { id: 'opensource', w: function (S) { return IT.yearFrac(S.day) > 2022 ? 0.5 : 0; }, title: 'Sterk open-source model', text: 'Een open-source model nadert de kwaliteit van betaalde diensten.',
      start: function (S) { S.world.openFrontier = (S.world.frontierQ || 0) - 0.05; }, choices: [{ l: 'Begrepen', f: function () { return 'Gratis alternatieven worden aantrekkelijker.'; } }] },
    { id: 'talent', w: function (S) { return S.comps.some(function (c) { return c.dead; }) ? 0.4 : 0.15; }, title: 'Talent beschikbaar', text: 'Een team onderzoekers van een gestopt lab zoekt een nieuw thuis.',
      choices: [{ l: 'Team aannemen (6 researchers)', f: function (S) { var r = IT.bulkHire(S, 'res', 6); return r.ok ? 'Team aangenomen (skill ' + r.skill + ').' : r.msg; } }, { l: 'Afslaan', f: function () { return 'Afgeslagen.'; } }] },
    { id: 'demand', w: function () { return 0.5; }, title: 'Verschuivende vraag', text: 'Programmeurs en agents gebruiken AI veel intensiever dan verwacht.',
      start: function (S) { var id = IT.pick(S, ['dev', 'agent', 'power', 'student']); var sg = D.segments.find(function (s) { return s.id === id; }); S.world.useMul = S.world.useMul || {}; S.world.useMul[id] = (S.world.useMul[id] || 1) * 1.25; S.flags.demandSeg = sg.name; }, choices: [{ l: 'Begrepen', f: function (S) { return 'Gebruik per gebruiker stijgt bij ' + S.flags.demandSeg + '.'; } }] },
    { id: 'contam', w: function (S) { return IT.playerModels(S).some(function (m) { return m.contam > 0.15; }) ? 0.6 : 0; }, title: 'Benchmarkvervuiling ontdekt', text: 'Onderzoekers tonen aan dat je trainingsdata benchmarkvragen bevatte.',
      choices: [{ l: 'Transparant corrigeren', f: function (S) { S.models.forEach(function (m) { m.contam *= 0.3; }); S.rep.reliability = Math.min(100, S.rep.reliability + 2); S.rep.quality -= 2; return 'Scores gecorrigeerd.'; } }, { l: 'Ontkennen', f: function (S) { S.rep.reliability -= 8; S.flags.scandal = S.day; return 'Je reputatie lijdt.'; } }] }
  ];
  function setTimeoutSafe(S, key, val, days) { S.world.timers = S.world.timers || []; S.world.timers.push({ k: key, v: val, d: S.day + days }); }
  IT.monthlyEvents = function (S) {
    var w = S.world;
    (w.timers || []).slice().forEach(function (t) { if (S.day >= t.d) { w[t.k] = t.v; w.timers = w.timers.filter(function (x) { return x !== t; }); } });
    if (w.supplyUntil && S.day > w.supplyUntil) { w.supplyT = 1; w.supplyUntil = 0; IT.news(S, 'Het chiptekort neemt af.', 'info'); }
    if (w.energyUntil && S.day > w.energyUntil) { w.energyT = 1; w.energyUntil = 0; IT.news(S, 'Energieprijzen normaliseren.', 'info'); }
    if (w.econUntil && S.day > w.econUntil) { w.econT = 1; w.rateT = 0.025; w.econUntil = 0; IT.news(S, 'De economie herstelt.', 'good'); }
    if (w.matUntil && S.day > w.matUntil) { w.matT = 1; w.matUntil = 0; }
    if (S.flags.noncompliant && IT.chance(S, 0.08)) { var fine = 10000 + (S.fin.revRun || 0) * 2; IT.spend(S, 'legal', fine); IT.news(S, 'Boete voor het niet naleven van AI-regels: ' + IT.eur(fine) + '.', 'bad'); }
    if (S.events.pending.length >= 2 || S.day < 150) return;
    if (!IT.chance(S, 0.28 * S.diff.events)) return;
    var cands = EV.filter(function (e) { return e.w(S) > 0 && !(S.events.cd[e.id] > S.day); });
    if (!cands.length) return;
    var e = IT.weighted(S, cands, function (x) { return x.w(S); });
    S.events.cd[e.id] = S.day + 540;
    if (e.start) e.start(S);
    S.events.pending.push({ id: e.id, d: S.day });
    IT.news(S, 'Gebeurtenis: ' + e.title, 'warn');
  };
  IT.resolveEvent = function (S, idx, choice) {
    var p = S.events.pending[idx]; if (!p) return '';
    var e = EV.find(function (x) { return x.id === p.id; });
    var msg = e.choices[choice] ? e.choices[choice].f(S) : '';
    S.events.pending.splice(idx, 1);
    S.events.log.unshift({ d: S.day, t: e.title, r: msg }); S.events.log = S.events.log.slice(0, 50);
    return msg;
  };
  IT.autoResolveEvents = function (S) { S.events.pending.slice().forEach(function (p) { if (S.day - p.d > 45) IT.resolveEvent(S, S.events.pending.indexOf(p), e2last(p)); }); function e2last(p) { var e = EV.find(function (x) { return x.id === p.id; }); return e.choices.length - 1; } };

  // ---------- automation ----------
  IT.autoTypes = {
    buyGpu: { name: 'Koop GPU-servers bij hoge bezetting', p: { util: 0.85, days: 7, maxMonth: 50000, tpl: 0 } },
    assignIdle: { name: 'Wijs vrije systemen toe', p: { to: 'infer' } },
    resumeDiverged: { name: 'Herstart gedivergeerde training (LR ×0.5)', p: {} },
    repair: { name: 'Automatisch onderhoud', p: { cond: 0.7, maxMonth: 20000 } },
    price: { name: 'Prijsaanpassing bij lage marge', p: { margin: 0.15, step: 0.05, maxPrice: 200 } },
    freeThrottle: { name: 'Gratis gebruikers lagere prioriteit bij piek', p: { util: 0.9 } },
    extRent: { name: 'Externe compute huren bij overbelasting', p: { util: 1.0, maxDay: 5000 } },
    stopTraining: { name: 'Standaard trainingsbudget', p: { budget: 100000 } },
    research: { name: 'Automatische onderzoeksplanning', p: { min: 2, cat: '' } },
    restock: { name: 'Automatisch wafers bestellen', p: { below: 500, wafers: 50, maxMonth: 500000 } },
    marketing: { name: 'Marketingbudget als % van omzet', p: { pct: 0.1, max: 1e6 } },
    dataClean: { name: 'Nieuwe datasets automatisch dedupliceren', p: {} },
    budget: { name: 'Budgetbewaker (cashreserve)', p: { reserve: 20000 } }
  };
  IT.addAuto = function (S, type) { var t = IT.autoTypes[type]; var r = { id: IT.uid(S, 'a'), type: type, on: true, p: JSON.parse(JSON.stringify(t.p)), spent: 0, cnt: 0, log: '' }; S.auto.push(r); return r; };
  IT.tickAutomation = function (S) {
    var p = S.platform;
    var reserve = (S.auto.find(function (r) { return r.on && r.type === 'budget'; }) || { p: { reserve: 0 } }).p.reserve;
    var canSpend = function (r, amt) { return S.cash - amt > reserve && (!r.p.maxMonth || r.spent + amt <= r.p.maxMonth); };
    S.auto.forEach(function (r) {
      if (!r.on) return;
      switch (r.type) {
        case 'buyGpu':
          r.hot = (p.util || 0) > r.p.util ? (r.hot || 0) + 1 : 0;
          if (r.hot >= r.p.days) {
            var tpl = IT.templates(S); var t = tpl[Math.min(tpl.length - 1, r.p.tpl | 0)] || tpl[tpl.length - 1];
            if (!t) break;
            var b = S.buildings.find(function (x) { return IT.validateBuild(S, t.spec, x.id).ok; });
            var v = b && IT.validateBuild(S, t.spec, b.id);
            if (v && canSpend(r, v.cost)) { var res = IT.buildSystem(S, t.spec, b.id); if (res.ok) { res.sys.assign = 'infer'; r.spent += v.cost; r.cnt++; r.hot = 0; r.log = 'Gekocht: ' + t.label; IT.news(S, 'Automatisering: ' + t.label + ' gekocht voor inferentie.', 'info'); } }
          }
          break;
        case 'assignIdle': S.systems.forEach(function (s) { if (s.assign === 'idle' && IT.sysUsable(S, s) && !S.jobs.some(function (j) { return j.status === 'queued' && (j.cfg.systems || []).indexOf(s.id) >= 0; })) s.assign = r.p.to; }); break;
        case 'resumeDiverged': S.jobs.forEach(function (j) { if (j.status === 'failed_ckpt') { IT.resumeJob(S, j, j.cfg.lr * 0.5); r.cnt++; r.log = 'Herstart ' + IT.jobLabel(S, j); } }); break;
        case 'repair': S.systems.forEach(function (s) { if (s.cond < r.p.cond && IT.sysUsable(S, s)) { var g = IT.sysGpu(S, s); var c = (g ? IT.gpuPrice(S, g) * s.spec.ngpu : 300) * 0.25 * (0.95 - s.cond); if (canSpend(r, c)) { IT.repairSystem(S, s); r.spent += c; r.cnt++; } } }); break;
        case 'freeThrottle': p.freeThrottle = (p.util || 0) > r.p.util; break;
        case 'extRent': p.extRent = (p.util || 0) > r.p.util; p.extMax = r.p.maxDay; break;
        case 'research':
          var act = S.projects.filter(function (x) { return x.kind === 'research'; }).length;
          if (act < r.p.min) { var av = IT.availableResearch(S).filter(function (n) { return !r.p.cat || n.cat === r.p.cat; }).sort(function (a, b) { return a.cost - b.cost; }); if (av[0]) { IT.startResearch(S, av[0].id); r.cnt++; r.log = 'Gestart: ' + av[0].name; } }
          break;
        case 'restock':
          S.chips.products.forEach(function (pr) { if (pr.stock < r.p.below && !S.chips.orders.some(function (o) { return o.product === pr.id; })) { var q = IT.foundryQuotes(S, pr).sort(function (a, b) { return a.price - b.price; })[0]; if (q) { var est = r.p.wafers * q.price * 2; if (canSpend(r, est)) { var x = IT.orderWafers(S, pr, q.id, r.p.wafers); if (x.ok) { r.spent += x.cost; r.cnt++; } } } } });
          break;
        case 'dataClean': S.datasets.forEach(function (d) { if (!d.busy && !d.autoDone && IT.has(S, 'data_dedupe') && d.source !== 'synthetisch') { d.autoDone = true; var c = d.tokens / 1e9 * 4; if (canSpend(r, c)) IT.startDataJob(S, 'dedupe', { ds: d.id }); } }); break;
        case 'stopTraining': S.jobs.forEach(function (j) { if (!j.budget) j.budget = r.p.budget; }); break;
      }
    });
  };
  IT.monthlyAutomation = function (S) {
    S.auto.forEach(function (r) {
      if (!r.on) { r.spent = 0; return; }
      if (r.type === 'price') S.platform.tiers.forEach(function (t) { var bt = S.platform.stats && S.platform.stats.byTier && S.platform.stats.byTier[t.id]; if (t.price > 0 && bt && bt.rev > 0 && bt.margin / bt.rev < r.p.margin && t.price < r.p.maxPrice) { t.price = Math.round(t.price * (1 + r.p.step) * 100) / 100; r.cnt++; r.log = t.name + ' → ' + IT.eur(t.price); IT.news(S, 'Automatisering: prijs van ' + t.name + ' verhoogd naar ' + IT.eur(t.price) + '.', 'info'); } });
      if (r.type === 'marketing') S.platform.marketing = Math.min(r.p.max, (S.fin.revRun || 0) * r.p.pct / 30);
      r.spent = 0;
    });
  };
  IT.availableResearch = function (S) { var y = IT.yearFrac(S.day); return D.research.filter(function (n) { return !S.tech.has[n.id] && n.pre.every(function (p) { return S.tech.has[p]; }) && y >= n.yr - 2 && !S.projects.some(function (p) { return p.ref === n.id; }); }); };

  // ---------- forecasting (analyst reports with uncertainty) ----------
  IT.buyForecast = function (S) {
    var cost = 3000 + (S.fin.revRun || 0) * 0.2;
    if (S.cash < cost) return { ok: false, msg: 'Analistenrapport kost ' + IT.eur(cost) + '.' };
    IT.spend(S, 'consulting', cost);
    var q = 1 / (1 + IT.staffPower(S, 'fin') * 0.15 + S.founder.sk.fin / 60 + (S.tech.has.scaling_laws ? 0.5 : 0));
    var n = function (x, s) { return x * (1 + IT.gauss(S) * s * q); };
    var w = S.world;
    var comps = S.comps.filter(function (c) { return !c.dead && c.sectors.indexOf('ai') >= 0; });
    var fleet = IT.sum(comps, function (c) { return c.fleet; });
    var nextQ = w.frontierQ + 0.12 * Math.log10(1 + fleet / 1e18) / 3 + 0.06;
    var f = { d: S.day, cost: cost, err: q,
      frontier: { v: n(nextQ, 0.15), lo: nextQ - 0.15 * q, hi: nextQ + 0.15 * q },
      gpuPrice: { v: n(w.supplyT < 1 ? 1.25 : 0.92, 0.12), txt: w.supplyT < 1 ? 'stijgend' : 'dalend' },
      demand: { v: n(1 + (w.adopt.consumer < 0.9 ? 0.6 : 0.15) * w.hype, 0.25) },
      hype: { v: IT.clamp(n(w.hype + (w.boom || 0) * 0.3 - (w.crash || 0), 0.3), 0, 1) },
      recession: IT.clamp(n((w.econ < 1 ? 0.6 : 0.15), 0.6), 0, 1) };
    S.forecasts.unshift(f); S.forecasts = S.forecasts.slice(0, 6);
    return { ok: true, f: f };
  };
  // internal AI use: own models assist the company
  IT.monthlyInternal = function (S) {
    var it = S.internal; if (!it) return;
    var areas = ['code', 'support', 'research', 'admin'].filter(function (a) { return it[a]; });
    var m = S.models.find(function (x) { return x.id === it.model; });
    if (!areas.length || !m) { it.gain = 0; return; }
    var sk = (m.skills.code + m.skills.reason + m.skills.instruct) / 3;
    it.gain = 0.3 * IT.sigmoid(5 * (sk - 0.45)) - 0.04;
    var tokens = IT.staffCount(S) * 1.5e6 * areas.length * 30;
    var cost = tokens / 1e6 * (m.econ || IT.modelEcon(S, m)).costPerM;
    IT.spend(S, 'compute', cost);
    it.cost = cost;
    if (it.gain < 0.02 && IT.chance(S, 0.3)) IT.news(S, 'Intern AI-gebruik veroorzaakt fouten: ' + m.name + ' is niet sterk genoeg.', 'warn');
    if (it.support) S.platform.supportMul = 1 - Math.max(0, it.gain);
  };
  IT.futuresGpus = function (S) { return IT.sum(S.futures.filter(function (f) { return S.day < f.end; }), function (f) { return f.gpus; }); };
  IT.buyFutures = function (S, gpus, years) {
    var ref = IT.refInferGpu(S), price = IT.rentPrice(S, ref) * (1 - 0.08 * years - S.founder.sk.neg / 1000);
    S.futures.push({ id: IT.uid(S, 'fu'), gpus: gpus | 0, priceH: price, gpu: ref.id, start: S.day, end: S.day + Math.round(years * 365) });
    IT.founderXp(S, 'neg', 3); IT.founderXp(S, 'fin', 2);
    return { ok: true, price: price };
  };
  IT.tickFutures = function (S) { S.futures.forEach(function (f) { if (S.day < f.end) IT.spend(S, 'cloudRent', f.gpus * 24 * f.priceH); }); };
  IT.negotiateSupplier = function (S, vendor, commit) {
    var disc = IT.clamp(0.03 + Math.log10(1 + commit / 1e5) * 0.03 + S.founder.sk.neg / 1000, 0.02, 0.18);
    var p = IT.clamp(0.5 + S.founder.sk.neg / 200, 0.3, 0.95);
    IT.founderXp(S, 'neg', 3);
    if (!IT.chance(S, p)) return { ok: false, msg: vendor + ' weigert deze voorwaarden.' };
    S.supplier.discount = 1 - disc; S.supplier.until = S.day + 365; S.supplier.vendor = vendor; S.supplier.commit = commit; S.supplier.base = S.stats.hwBought || 0;
    return { ok: true, msg: 'Volumekorting ' + IT.pct(disc) + ' bij ' + vendor + ' (verplichte afname ' + IT.eur(commit) + '/jaar).' };
  };
  IT.checkSupplier = function (S) {
    var s = S.supplier;
    if (s.until && S.day >= s.until) {
      var bought = (S.stats.hwBought || 0) - (s.base || 0);
      if (s.commit && bought < s.commit) { var pen = (s.commit - bought) * 0.2; IT.spend(S, 'suppliers', pen); IT.news(S, 'Afnameverplichting niet gehaald: boete ' + IT.eur(pen) + '.', 'bad'); }
      S.supplier = { discount: 1 };
    }
  };
})();
