/* Simulation orchestration: new game, daily/monthly ticks, phases, persistence (save/load/export/import/migrate/validate) */
(function () {
  var D = IT.D;

  IT.newGame = function (o) {
    o = o || {};
    var diffName = o.diff || 'normal';
    var diff = JSON.parse(JSON.stringify(D.difficulties[diffName === 'custom' ? 'normal' : diffName] || D.difficulties.normal));
    if (diffName === 'custom' && o.custom) for (var k in o.custom) if (k in diff) diff[k] = +o.custom[k];
    var S = {
      v: IT.SAVE_VERSION, seed: o.seed || 12345, rng: (o.seed || 12345) | 0, day: 0, nextId: 1, diffName: diffName, diff: diff,
      company: { name: o.name || 'Nova Intelligence', series: o.series || 'Nova', founded: 0 },
      flags: { tutorial: o.tutorial !== false ? 0 : -1, debug: !!o.debug, simple: o.simple !== false },
      cash: diffName === 'custom' && o.custom && o.custom.cash ? +o.custom.cash : diff.cash,
      fin: { m: { rev: {}, cost: {} }, hist: [], daily: [], loans: [], credit: 600, shares: 1e7, founderShares: 1e7, investors: [], rounds: [], offers: [], boardSeats: 0, boardConf: 70, public: false, price: 0, dividend: 0, negDays: 0, revRun: 0, profitRun: 0, growth: 0, lossCarry: 0 },
      founder: { sk: { ai: 15, hw: 12, mgmt: 8, fin: 8, neg: 10, res: 12 }, xp: {}, task: 'research', wealth: 0 },
      rep: { quality: 30, innovation: 10, reliability: 40, satisfaction: 50, employer: 30, financial: 40, openSource: 10, environment: 50 },
      tech: { has: {}, mult: {}, dead: {}, out: {}, when: {}, secret: {} },
      hw: { future: [], idx: { consumer: 1, datacenter: 1, memory: 1 }, lastGen: 2026 },
      systems: [], buildings: [], datasets: [], dataMarket: [], dataJobs: [], models: [], jobs: [], projects: [],
      bench: { gen: {}, rec: {}, hist: [] },
      platform: { founded: false, name: '', feats: {}, tiers: [], router: { built: false, version: 0, quality: 0.5, strategy: 'balanced', freeCheap: true }, marketing: 0, mktSeg: null, aware: {}, users: {}, sat: {}, hist: [], ab: [], regLimit: false, freeThrottle: false, extRent: false, extMax: 2000, autoLevel: true,
        api: { launched: false, models: [], prices: { in: 1, out: 4, cached: 0.25, reason: 4, batch: 0.5, image: 0.02, audio: 0.006, ft: 8, dedicated: 3 }, rate: 2, prepaid: false, sla: false, aware: 0, autoAdd: true } },
      staff: [], candidates: [], contracts: { offers: [], active: [], done: 0, failed: 0 },
      chips: { designs: [], products: [], orders: [], exp: 0, share: 0 }, fabs: [],
      cloud: { priceMul: 1, spot: false, reserved: [], offers: [], util: 0, platform: false },
      software: { debt: 0 }, patents: [], security: { access: false, audit: false, infra: false, backups: false },
      energy: { type: 'variable', price: 0, until: 0 }, supplier: { discount: 1 }, futures: [], partners: [], forecasts: [], internal: { code: false, support: false, research: false, admin: false, model: null, gain: 0 },
      world: { hype: 0.15, econ: 1, energyIdx: 1, chipSupply: 1, materials: 1, rate: 0.02, adopt: {}, frontierQ: -0.6, regulation: 1, featNorm: {}, spill: 0 },
      comps: [], events: { pending: [], cd: {}, log: [] }, news: [], history: [], auto: [], stats: {}, forecastsCount: 0
    };
    for (var sk in S.founder.sk) S.founder.xp[sk] = -600 * Math.log(1 - (S.founder.sk[sk] - 8) / 92);
    D.segments.forEach(function (s) { S.world.adopt[s.id] = 0; S.platform.aware[s.id] = 0; });
    IT.initComps(S);
    var home = { id: IT.uid(S, 'b'), type: 'home', loc: o.loc || 'nl', name: 'Thuiskantoor', rent: 0, deposit: 0, since: 0 };
    S.buildings.push(home);
    var start = { id: IT.uid(S, 's'), name: 'Eerste pc (GX 680)', spec: { chassis: 'tower', cpu: 'c4', ram: 16, gpu: 'gx680', ngpu: 1, storage: 'hdd2', nstorage: 1, psu: 'p650', nic: 'n1' }, bld: home.id, cond: 0.92, bought: 0, cost: 900, book: 450, watts: 380, vram: 2, link: 'pcie', space: 1, laneF: 1, assign: 'idle', broken: 0, ready: 0, used: true };
    S.systems.push(start);
    S.datasets.push({ id: IT.uid(S, 'd'), name: 'OpenText Public Domain', dom: 'text', tokens: 1.5e8, q: 0.45, div: 0.6, con: 0.05, rel: 0.55, source: 'publiek', monthly: 0, legal: 0, created: 0, resellable: false });
    IT.genDataMarket(S); IT.refreshCandidates(S); IT.genContracts(S);
    IT.news(S, 'Welkom bij ' + S.company.name + '. Januari 2012: €' + IT.fmtNum(S.cash) + ', één pc en een idee.', 'good');
    S.history.push({ d: 0, t: S.company.name + ' opgericht in een thuiskantoor.' });
    if (o.startYear && o.startYear > 2012) IT.fastForwardWorld(S, o.startYear);
    return S;
  };
  // sandbox: start later — public science and competitors are advanced
  IT.fastForwardWorld = function (S, year) {
    var target = IT.dayOfYear(year);
    while (S.day < target) {
      S.day += 30; IT.tickWorld(S); IT.compsMonthly(S); IT.genFutureHardware(S);
      for (var i = 0; i < 30; i++) IT.tickPlatform(S);
    }
    S.day = target;
    D.research.forEach(function (n) { if (n.yr <= year - 1 && n.pre.every(function (p) { return S.tech.has[p]; })) IT.applyTech(S, n, 1); });
    S.news = []; IT.genDataMarket(S); IT.refreshCandidates(S); S.contracts.offers = []; IT.genContracts(S);
    S.systems.forEach(function (s) { s.bought = S.day; s.ready = S.day; });
    S.company.founded = S.day;
    IT.news(S, 'Sandbox gestart in ' + year + '.', 'good');
  };

  IT.tick = function (S) {
    if (S.flags.gameOver && !S.flags.continueAfter) return;
    S.day++;
    var monthStart = IT.isMonthStart(S.day);
    IT.tickWorld(S);
    IT.computeStaffPower(S);
    IT.tickHardware(S);
    IT.tickJobs(S);
    IT.tickDataJobs(S);
    IT.tickProjects(S);
    IT.tickChips(S);
    IT.tickCloud(S);
    IT.tickFutures(S);
    IT.tickPlatform(S);
    IT.tickReleases(S);
    if (S.day % 3 === 0) IT.tickArena(S);
    if (S.day % 7 === 0) { IT.tickBenchmarks(S); IT.genContracts(S); }
    IT.tickContracts(S);
    IT.tickStaff(S);
    IT.tickSecurity(S);
    IT.tickAutomation(S);
    IT.tickFinanceDaily(S);
    if (monthStart) IT.monthly(S);
    IT.tutorialCheck && IT.tutorialCheck(S);
  };
  IT.monthly = function (S) {
    IT.monthlyBuildings(S);
    IT.monthlyData(S);
    IT.monthlySecurity(S);
    IT.monthlyInventory(S);
    IT.monthlyInternal(S);
    IT.tickFabsMonthly(S);
    IT.compsMonthly(S);
    IT.monthlyEvents(S);
    IT.autoResolveEvents(S);
    IT.monthlyAutomation(S);
    IT.checkSupplier(S);
    // technical debt costs maintenance and causes bugs
    var debt = S.software.debt || 0;
    if (debt > 0) { IT.spend(S, 'software', debt * 120 * (1 + IT.staffCount(S) / 50)); if (IT.chance(S, Math.min(0.3, debt / 400))) { S.rep.reliability = Math.max(0, S.rep.reliability - 2); IT.news(S, 'Bugs door technische schuld veroorzaken storingen. Overweeg refactoring.', 'warn'); } }
    S.patents.forEach(function (p) { if (p.fee && S.day >= p.granted) IT.earn(S, 'licensing', p.fee / 12); if (p.contested && S.day >= p.granted && !p.fought) { p.fought = true; var c = 30000; IT.spend(S, 'legal', c); if (IT.chance(S, 0.5)) { p.fee = 0; p.void = true; IT.news(S, 'Patent ongeldig verklaard na geschil.', 'bad'); } else IT.news(S, 'Patentgeschil gewonnen.', 'good'); } });
    if (IT.dateOf(S.day).getUTCMonth() % 2 === 0) IT.refreshCandidates(S);
    IT.genDataMarket(S);
    if (IT.dateOf(S.day).getUTCMonth() === 0) { IT.genFutureHardware(S); IT.news(S, 'Nieuw jaar: ' + IT.yearOf(S.day) + '.', 'info'); }
    IT.monthClose(S);
    IT.resolveAll(S, false, 'maandelijkse evaluatie');
    S.models.forEach(function (m) { if (m.status === 'released' || m.status === 'ready') m.econ = IT.modelEcon(S, m); });
    IT.phaseCheck(S);
  };
  IT.advance = function (S, days) { for (var i = 0; i < days; i++) { IT.tick(S); if (S.flags.gameOver && !S.flags.continueAfter) break; } };

  IT.phases = [
    { name: 'Garage Startup', test: function () { return true; } },
    { name: 'Independent Developer', test: function (S) { return IT.staffCount(S) >= 1 || S.systems.length >= 2 || S.contracts.done >= 2; } },
    { name: 'AI Startup', test: function (S) { return S.platform.founded || S.fin.rounds.length >= 1 || (S.fin.revRun || 0) > 20000; } },
    { name: 'Established Technology Company', test: function (S) { return (S.fin.revRun || 0) > 2e6 || S.buildings.some(function (b) { return b.type === 'dc'; }) || S.chips.products.length > 0; } },
    { name: 'Technology Giant', test: function (S) { return S.fin.public || (S.fin.revRun || 0) > 1e8 || IT.valuation(S) > 2e10; } },
    { name: 'Infinite Sandbox', test: function (S) { return IT.valuation(S) > 2e11 || S.tech.has.agi; } }
  ];
  IT.phaseCheck = function (S) {
    var p = S.stats.phase || 0;
    while (p + 1 < IT.phases.length && IT.phases[p + 1].test(S)) { p++; IT.milestone(S, 'phase' + p, 'Nieuwe fase: ' + IT.phases[p].name); }
    S.stats.phase = p;
  };
  IT.monthlyProfit = function (S) { var h = S.fin.hist[S.fin.hist.length - 1]; return h ? h.profit : 0; };

  // ---------- persistence ----------
  IT.serialize = function (S) {
    return JSON.stringify(S, function (k, v) { if (k.charAt(0) === '_') return undefined; if (typeof v === 'number' && !isFinite(v)) return v > 0 ? 1e300 : (v < 0 ? -1e300 : 0); return v; });
  };
  IT.sanitize = function (o, depth) {
    if (depth > 12 || !o || typeof o !== 'object') return 0;
    var bad = 0;
    for (var k in o) {
      var v = o[k];
      if (typeof v === 'number') { if (!isFinite(v)) { o[k] = 0; bad++; } }
      else if (v && typeof v === 'object') bad += IT.sanitize(v, (depth || 0) + 1);
    }
    return bad;
  };
  function fillDefaults(dst, src) {
    for (var k in src) {
      if (!(k in dst) || dst[k] === undefined) dst[k] = JSON.parse(JSON.stringify(src[k]));
      else if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') fillDefaults(dst[k], src[k]);
    }
  }
  IT.migrate = function (S) {
    var tpl = IT.newGame({ name: S.company && S.company.name, seed: 1 });
    // migrations between versions
    if ((S.v || 1) < 2) { S.futures = S.futures || []; S.partners = S.partners || []; }
    if ((S.v || 1) < 3) { (S.platform && S.platform.tiers || []).forEach(function (t) { t.guard = t.guard || { on: false, maxInc: 0.5 }; t.prevResolved = t.prevResolved || []; }); }
    var comps = S.comps;
    fillDefaults(S, tpl);
    if (!comps || !comps.length) S.comps = tpl.comps;
    S.v = IT.SAVE_VERSION;
    return S;
  };
  IT.validate = function (S) {
    var errs = [];
    if (!S || typeof S !== 'object') return ['Geen object'];
    ['day', 'cash'].forEach(function (k) { if (typeof S[k] !== 'number') errs.push('Ontbrekend veld: ' + k); });
    ['systems', 'models', 'jobs', 'staff', 'comps', 'buildings'].forEach(function (k) { if (!Array.isArray(S[k])) errs.push('Ontbrekende lijst: ' + k); });
    return errs;
  };
  IT.deserialize = function (str) {
    var S = JSON.parse(str);
    var e = IT.validate(S); if (e.length) throw new Error('Corrupte save: ' + e.join(', '));
    IT.migrate(S);
    var fixed = IT.sanitize(S, 0);
    if (fixed) S.flags.sanitized = fixed;
    S._gpuCache = null;
    return S;
  };
  function b64enc(str) { if (typeof btoa !== 'undefined') return btoa(unescape(encodeURIComponent(str))); return Buffer.from(str, 'utf8').toString('base64'); }
  function b64dec(str) { if (typeof atob !== 'undefined') return decodeURIComponent(escape(atob(str))); return Buffer.from(str, 'base64').toString('utf8'); }
  IT.exportSave = function (S) { var j = IT.serialize(S); return 'ITSAVE' + IT.SAVE_VERSION + ':' + IT.hash(j) + ':' + b64enc(j); };
  IT.importSave = function (txt) {
    txt = String(txt || '').trim().replace(/\s+/g, '');
    var m = txt.match(/^ITSAVE(\d+):([a-z0-9]+):(.+)$/);
    if (!m) throw new Error('Geen geldige Intelligence Tycoon-export.');
    var j = b64dec(m[3]);
    if (IT.hash(j) !== m[2]) throw new Error('Controlesom klopt niet: de export is beschadigd of onvolledig.');
    return IT.deserialize(j);
  };
  // storage adapter (localStorage in the browser, injectable in tests)
  IT.store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  IT.saveSlot = function (S, slot) {
    var key = 'it_slot_' + slot;
    var prev = IT.store.get(key);
    var data = IT.serialize(S);
    var payload = JSON.stringify({ h: IT.hash(data), d: data });
    if (prev) IT.store.set(key + '_bak', prev);
    var ok = IT.store.set(key, payload);
    var idx = IT.listSlots();
    idx[slot] = { name: S.company.name, day: S.day, cash: S.cash, val: S.fin.val || 0, t: Date.now(), diff: S.diffName, v: IT.SAVE_VERSION };
    IT.store.set('it_index', JSON.stringify(idx));
    return ok;
  };
  IT.listSlots = function () { try { return JSON.parse(IT.store.get('it_index') || '{}') || {}; } catch (e) { return {}; } };
  IT.loadSlot = function (slot) {
    var key = 'it_slot_' + slot;
    var tryKey = function (k) { var raw = IT.store.get(k); if (!raw) return null; var o = JSON.parse(raw); if (IT.hash(o.d) !== o.h) throw new Error('checksum'); return IT.deserialize(o.d); };
    try { var S = tryKey(key); if (S) return S; } catch (e) { /* fall through to backup */ }
    var B = tryKey(key + '_bak'); if (B) { B.flags.restoredBackup = true; return B; }
    return null;
  };
  IT.deleteSlot = function (slot) { IT.store.del('it_slot_' + slot); IT.store.del('it_slot_' + slot + '_bak'); var idx = IT.listSlots(); delete idx[slot]; IT.store.set('it_index', JSON.stringify(idx)); };

  // ---------- debug helpers ----------
  IT.debug = {
    cash: function (S, x) { S.cash += x; },
    allResearch: function (S) { D.research.forEach(function (n) { IT.applyTech(S, n, 1); }); },
    jump: function (S, days) { IT.advance(S, days); }
  };
})();

/* Easy-play helpers: automatic training setup, model licensing, freelance work */
(function () {
  var D = IT.D;
  // Finds the best model the player's free hardware and data can train within a time limit.
  IT.autoTrain = function (S, size) {
    var maxDays = { s: 5, m: 20, l: 60 }[size] || 20;
    var sys = S.systems.filter(function (s) { return s.assign === 'idle' && IT.sysGpu(S, s) && IT.sysUsable(S, s); });
    var ds = S.datasets.filter(function (x) { return !x.busy && x.dom !== 'instruct' && x.dom !== 'pref'; });
    if (!sys.length) return { ok: false, msg: 'Geen vrije computer met GPU. Wacht tot een training klaar is of koop hardware (Infra).' };
    if (!ds.length) return { ok: false, msg: 'Geen data. Koop een dataset onder AI → Data.' };
    var d = IT.defaultDesign(S); d.name = S.company.series || 'Model';
    d.version = String(S.models.filter(function (m) { return m.name === d.name; }).length + 1);
    var a = IT.arch(d.arch), rec = !a.isAtt && (d.arch === 'lstm' || d.arch === 'rnn' || d.arch === 'gru');
    var t = IT.defaultTrain(S); t.datasets = ds.map(function (x) { return x.id; }); t.systems = sys.map(function (s) { return s.id; }); t.ckptEvery = 5;
    t.ckptAct = IT.has(S, 'ckpt_act'); t.par = { tp: 1, pp: 1, ep: 1, zero: IT.has(S, 'par_zero') };
    if (IT.has(S, 'prec_bf16') && sys.every(function (s) { return IT.sysGpu(S, s).bf16; })) d.prec = 'bf16'; else d.prec = 'fp32';
    var vram = Math.min.apply(null, sys.map(function (s) { return IT.sysGpu(S, s).vram; }));
    var best = null, Ls = rec ? [1, 2, 3, 4] : [2, 4, 6, 8, 12, 16, 24, 32, 48, 64], Hs = [128, 256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096, 6144, 8192];
    Ls.forEach(function (L) { Hs.forEach(function (H) {
      if (H / L < 24 || H / L > 600) return;
      d.layers = L; d.hidden = H; d.heads = Math.max(1, Math.round(H / 64)); d.ctx = rec ? 256 : 2048;
      var st = IT.designStats(S, d);
      t.lr = IT.lrOpt(st.active, t.opt); var bo = Math.round(IT.batchOpt(st.active));
      t.batch = Math.max(1024, Math.min(bo, Math.round(vram * 3000))); t.accum = Math.max(1, Math.round(bo / t.batch));
      if (IT.has(S, 'par_tensor') && sys[0].spec.ngpu > 1 && st.params > 1e9) t.par.tp = Math.min(8, sys[0].spec.ngpu); else t.par.tp = 1;
      [1, 2, 3].forEach(function (ep) {
        t.epochs = ep; var e = IT.estimateTraining(S, d, t);
        if (e.ok && e.days <= maxDays && e.cost < Math.max(50, S.cash * 0.5) && e.risk < 0.2 && (!best || e.predCap > best.e.predCap)) best = { d: JSON.parse(JSON.stringify(d)), t: JSON.parse(JSON.stringify(t)), e: e };
      });
    }); });
    if (!best) return { ok: false, msg: 'Geen model past binnen ' + maxDays + ' dagen met deze hardware/kas. Probeer een andere grootte.' };
    return { ok: true, plan: best };
  };
  IT.startAutoTrain = function (S, size) {
    var r = IT.autoTrain(S, size); if (!r.ok) return r;
    var s = IT.startTraining(S, r.plan.d, r.plan.t);
    if (!s.ok) return s;
    return { ok: true, msg: 'Training gestart: ' + IT.fmtParams(r.plan.e.params) + ' parameters, ±' + IT.fmtDays(r.plan.e.days) + '.' };
  };
  // Sell a one-off commercial licence of a model to companies (once per model).
  IT.licenseValue = function (S, m) {
    if (!m.skills) return 0;
    var cats = ['general', 'lang', 'code', 'instruct'], g = 0;
    cats.forEach(function (c) { var gen = Math.max(0, IT.benchGen(S, c) - 2); g += (IT.scoreFor(S, m.skills[c], c, gen) || 0) / cats.length; });
    var era = Math.pow(1.25, Math.max(0, IT.yearFrac(S.day) - 2012));
    return Math.round((400 + g * g * 0.6) * era * (1 + S.rep.innovation / 100));
  };
  IT.sellLicense = function (S, m) {
    if (m.licensed) return { ok: false, msg: 'Dit model is al gelicentieerd.' };
    if (m.status !== 'ready' && m.status !== 'released') return { ok: false, msg: 'Model is nog niet klaar.' };
    var v = IT.licenseValue(S, m); m.licensed = true;
    IT.earn(S, 'licensing', v); IT.founderXp(S, 'neg', 2);
    S.rep.innovation = Math.min(100, S.rep.innovation + 0.5);
    IT.news(S, 'Licentie van ' + m.name + ' v' + m.version + ' verkocht voor ' + IT.eur(v) + '.', 'good');
    return { ok: true, msg: 'Licentie verkocht: +' + IT.eur(v) };
  };
  // Freelance work by the founder: always available, pays per day.
  IT.freelanceRate = function (S) { return Math.round(140 * (1 + S.founder.sk.ai / 40) * Math.pow(1.03, IT.yearFrac(S.day) - 2012)); };
  IT.startFreelance = function (S, days) {
    if (S.contracts.active.some(function (o) { return o.kind === 'consult'; })) return { ok: false, msg: 'Je doet al een freelanceklus.' };
    var o = { id: IT.uid(S, 'k'), kind: 'consult', name: 'Freelance AI-werk', client: 'Diverse klanten', days: days, left: days, pay: IT.freelanceRate(S) * days, deadline: days + 10, pen: 0, accepted: S.day, due: S.day + days + 10, prevTask: S.founder.task };
    S.contracts.active.push(o); S.founder.task = 'consult';
    return { ok: true, msg: 'Je werkt ' + days + ' dagen freelance voor ' + IT.eur(o.pay) + '. Onderzoek ligt zolang stil.' };
  };
})();
