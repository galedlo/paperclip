/* Intelligence Tycoon (simpele versie) — engine. Eén dag per tick. */
var T = (typeof globalThis !== 'undefined' ? globalThis : window).T = {};
T.VERSION = 1;
T.START = 2012;

// ---------- helpers ----------
T.rnd = function (G) { var t = (G.rng = (G.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
T.pick = function (G, a) { return a[Math.floor(T.rnd(G) * a.length)]; };
T.year = function (G) { return T.START + G.day / 365.25; };
T.date = function (day) { var d = new Date(Date.UTC(T.START, 0, 1) + day * 864e5); return d.getUTCDate() + ' ' + ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
T.num = function (x) { var a = Math.abs(x), s = x < 0 ? '-' : ''; if (a >= 1e12) return s + (a / 1e12).toFixed(1) + ' bln'; if (a >= 1e9) return s + (a / 1e9).toFixed(1) + ' mld'; if (a >= 1e6) return s + (a / 1e6).toFixed(1) + ' mln'; if (a >= 1e4) return s + Math.round(a / 1e3) + 'k'; return s + Math.round(a); };
T.eur = function (x) { return (x < 0 ? '-€' : '€') + T.num(Math.abs(x)); };
T.days = function (d) { return d < 1 ? Math.max(1, Math.round(d * 24)) + ' uur' : d < 60 ? Math.round(d) + ' dagen' : (d / 30).toFixed(1) + ' maanden'; };
T.log = function (G, t, k) { G.news.unshift({ d: G.day, t: t, k: k || '' }); if (G.news.length > 60) G.news.length = 60; };
T.earn = function (G, x, what) { G.money += x; G.incomeToday += x; G.stats[what] = (G.stats[what] || 0) + x; };
T.pay = function (G, x) { G.money -= x; G.costToday += x; };

// ---------- content ----------
T.GPUS = [
  { id: 'g1', name: 'Verdant GX 680', tf: 3, price: 450, kw: 0.2, year: 2012 },
  { id: 'g2', name: 'Verdant GX 1080', tf: 9, price: 650, kw: 0.2, year: 2016 },
  { id: 'g3', name: 'Verdant GX 3090', tf: 70, price: 1500, kw: 0.35, year: 2020 },
  { id: 'd1', name: 'DC-V100 server-GPU', tf: 125, price: 9000, kw: 0.3, year: 2017, dc: true },
  { id: 'd2', name: 'DC-A100 server-GPU', tf: 312, price: 15000, kw: 0.4, year: 2020, dc: true },
  { id: 'd3', name: 'DC-H100 server-GPU', tf: 990, price: 30000, kw: 0.7, year: 2022, dc: true },
  { id: 'd4', name: 'DC-B200 server-GPU', tf: 2250, price: 40000, kw: 1.0, year: 2024, dc: true }
];
T.gpus = function (G) { // future generations are generated: faster, slightly pricier
  var list = T.GPUS.slice(), y = Math.floor(T.year(G)), last = T.GPUS[T.GPUS.length - 1], k = 0;
  for (var gy = 2026; gy <= y; gy += 2) { k++; list.push({ id: 'f' + gy, name: 'DC-X' + k + ' server-GPU', tf: Math.round(last.tf * Math.pow(1.7, k)), price: Math.round(last.price * Math.pow(1.12, k)), kw: +(last.kw * Math.pow(1.08, k)).toFixed(2), year: gy, dc: true }); }
  return list;
};
T.gpuPrice = function (G, g) { return Math.round(g.price * (G.has.chips ? 0.6 : 1) * (G.shortage > G.day ? 1.5 : 1)); };
T.gpuAvailable = function (G, g) { return T.year(G) >= g.year && (!g.dc || G.has.dc); };

T.BUILDINGS = [
  { id: 'home', name: 'Thuiskantoor', gpus: 2, staff: 1, rent: 0 },
  { id: 'office', name: 'Klein kantoor', gpus: 8, staff: 8, rent: 1500 },
  { id: 'lab', name: 'Onderzoekslab', gpus: 40, staff: 40, rent: 15000 },
  { id: 'dc', name: 'Datacenter', gpus: 400, staff: 150, rent: 150000, need: 'dc' },
  { id: 'campus', name: 'Megacampus', gpus: 4000, staff: 1000, rent: 1500000, need: 'campus' }
];

T.SIZES = [
  { id: 's', name: 'Klein', params: 1e7 },
  { id: 'm', name: 'Middel', params: 1e8, need: 'lstm' },
  { id: 'l', name: 'Groot', params: 1e9, need: 'transformer' },
  { id: 'xl', name: 'Zeer groot', params: 1e10, need: 'dc' },
  { id: 'xxl', name: 'Enorm', params: 1e11, need: 'scale' },
  { id: 'fr', name: 'Frontier', params: 1e12, need: 'moe' },
  { id: 'mega', name: 'Mega', params: 1e13, need: 'selfai' }
];

T.RESEARCH = [
  { id: 'lstm', name: 'LSTM-netwerken', cost: 30, year: 2012, desc: 'Slimmere modellen + middelgrote modellen.' },
  { id: 'data', name: 'Betere data', cost: 80, year: 2012, desc: 'Data is 30% goedkoper.' },
  { id: 'transformer', name: 'Transformers', cost: 350, year: 2014, pre: 'lstm', desc: 'Veel slimmere modellen + grote modellen.' },
  { id: 'dc', name: 'Datacenters', cost: 700, year: 2015, desc: 'Server-GPU’s, datacentergebouw en zeer grote modellen.' },
  { id: 'chat', name: 'Chat-AI', cost: 900, year: 2016, pre: 'transformer', desc: 'Start je eigen AI-app met abonnees.' },
  { id: 'scale', name: 'Schaalwetten', cost: 2000, year: 2017, pre: 'transformer', desc: 'Slimmere modellen + enorme modellen.' },
  { id: 'rlhf', name: 'Menselijke feedback', cost: 3500, year: 2019, pre: 'chat', desc: 'Gebruikers vinden je app 10 punten beter.' },
  { id: 'reason', name: 'Redeneermodellen', cost: 7000, year: 2021, pre: 'rlhf', desc: 'Al je modellen +8 kwaliteit.' },
  { id: 'moe', name: 'Mixture of Experts', cost: 9000, year: 2021, pre: 'scale', desc: 'Slimmere modellen + frontiermodellen.' },
  { id: 'chips', name: 'Eigen chips', cost: 15000, year: 2022, pre: 'dc', desc: 'GPU’s 40% goedkoper.' },
  { id: 'campus', name: 'Megacampus', cost: 25000, year: 2023, pre: 'dc', desc: 'Gebouw voor 4000 GPU’s.' },
  { id: 'selfai', name: 'Zelflerende AI', cost: 80000, year: 2026, pre: 'moe', desc: 'Veel slimmere modellen + mega-modellen.' },
  { id: 'agi', name: 'AGI', cost: 300000, year: 2028, pre: 'selfai', desc: 'De volgende mijlpaal. Het spel gaat gewoon door.' }
];
T.archMult = function (G) { return G.has.selfai ? 30 : G.has.moe ? 6 : G.has.scale ? 3 : G.has.transformer ? 1.5 : G.has.lstm ? 0.4 : 0.15; };

T.STAFF = {
  res: { name: 'Onderzoekers', salary: 4000, desc: '+1 onderzoekspunt per dag' },
  eng: { name: 'Engineers', salary: 4500, desc: 'trainen sneller' },
  sales: { name: 'Sales', salary: 3500, desc: 'meer en betere opdrachten, meer app-gebruikers' }
};
T.salary = function (G, k) { return Math.round(T.STAFF[k].salary * Math.pow(1.03, T.year(G) - T.START)); };

T.RIVALS = [{ name: 'Openfield AI', off: 4 }, { name: 'Gigacore', off: 2 }, { name: 'DeepRiver', off: -3 }, { name: 'Meridian Labs', off: 0 }];
T.frontier = function (G) { var y = T.year(G) - T.START; return y < 13 ? 22 + y * 8 : 22 + 13 * 8 + (y - 13) * 3; };

// ---------- new game ----------
T.newGame = function (name, seed) {
  var G = { v: T.VERSION, name: name || 'Mijn AI-bedrijf', rng: (seed || Date.now()) | 0, day: 0, money: 5000, debt: 0, speed: 0,
    gpus: { g1: 1 }, building: 'home', data: 2e8, staff: { res: 0, eng: 0, sales: 0 }, rp: 0, has: {}, researching: null,
    models: [], training: null, jobs: [], app: { on: false, price: 15, users: 0, share: 0.5, happy: 0.7, model: null },
    rep: 10, news: [], stats: {}, incomeToday: 0, costToday: 0, hist: [], negDays: 0, over: null, nextEvent: 120, event: null, shortage: 0, tutorial: 0 };
  T.makeJobs(G);
  T.log(G, 'Januari 2012: je start met €5.000, één pc en een gratis dataset.', 'good');
  return G;
};

// ---------- compute & capacity ----------
T.gpuCount = function (G) { var n = 0; for (var k in G.gpus) n += G.gpus[k]; return n; };
T.computeTF = function (G) { var tf = 0, all = T.gpus(G); for (var k in G.gpus) { var g = all.find(function (x) { return x.id === k; }); if (g) tf += g.tf * G.gpus[k]; } return tf; };
T.powerKW = function (G) { var kw = 0, all = T.gpus(G); for (var k in G.gpus) { var g = all.find(function (x) { return x.id === k; }); if (g) kw += g.kw * G.gpus[k]; } return kw; };
T.bld = function (G) { return T.BUILDINGS.find(function (b) { return b.id === G.building; }); };
T.staffCount = function (G) { return G.staff.res + G.staff.eng + G.staff.sales; };
T.trainTF = function (G) { return T.computeTF(G) * (G.app.on ? G.app.share : 1); };
T.appTF = function (G) { return G.app.on ? T.computeTF(G) * (1 - G.app.share) : 0; };

// ---------- buying ----------
T.buyGpu = function (G, g) {
  var p = T.gpuPrice(G, g);
  if (!T.gpuAvailable(G, g)) return { ok: false, msg: 'Nog niet beschikbaar.' };
  if (T.gpuCount(G) >= T.bld(G).gpus) return { ok: false, msg: 'Geen ruimte meer. Verhuis naar een groter gebouw.' };
  if (G.money < p) return { ok: false, msg: 'Te weinig geld.' };
  T.pay(G, p); G.gpus[g.id] = (G.gpus[g.id] || 0) + 1;
  return { ok: true, msg: g.name + ' gekocht.' };
};
T.sellGpu = function (G, g) { if (!G.gpus[g.id]) return { ok: false, msg: 'Je hebt er geen.' }; G.gpus[g.id]--; if (!G.gpus[g.id]) delete G.gpus[g.id]; G.money += Math.round(T.gpuPrice(G, g) * 0.4); return { ok: true, msg: 'Verkocht voor ' + T.eur(T.gpuPrice(G, g) * 0.4) + '.' }; };
T.move = function (G, b) {
  if (b.need && !G.has[b.need]) return { ok: false, msg: 'Eerst onderzoeken.' };
  var cost = b.rent * 2;
  if (G.money < cost) return { ok: false, msg: 'Verhuizen kost ' + T.eur(cost) + ' (2 maanden huur vooruit).' };
  if (T.gpuCount(G) > b.gpus || T.staffCount(G) + 1 > b.staff + 1) return { ok: false, msg: 'Past niet: te veel GPU’s of personeel.' };
  T.pay(G, cost); G.building = b.id; T.log(G, 'Verhuisd naar ' + b.name + '.', 'good');
  return { ok: true, msg: 'Verhuisd naar ' + b.name + '.' };
};
T.dataPack = function (G) { var size = Math.round(5e8 * Math.pow(10, 0.3 * (T.year(G) - T.START))); var price = Math.round(size / 1e9 * 150 * (G.has.data ? 0.7 : 1) * Math.pow(0.8, T.year(G) - T.START)) + 50; return { size: size, price: price }; };
T.buyData = function (G, mult) { var p = T.dataPack(G); var price = p.price * mult * (mult > 1 ? 0.8 : 1); if (G.money < price) return { ok: false, msg: 'Te weinig geld.' }; T.pay(G, price); G.data += p.size * mult; return { ok: true, msg: T.num(p.size * mult) + ' tokens data gekocht.' }; };
T.hire = function (G, k, n) {
  if (n > 0 && T.staffCount(G) + n > T.bld(G).staff) return { ok: false, msg: 'Geen werkplekken. Verhuis naar een groter gebouw.' };
  if (n < 0 && G.staff[k] + n < 0) return { ok: false, msg: 'Niemand om te ontslaan.' };
  G.staff[k] += n; if (n < 0) T.pay(G, T.salary(G, k));
  return { ok: true };
};

// ---------- research ----------
T.canResearch = function (G, r) { return !G.has[r.id] && T.year(G) >= r.year && (!r.pre || G.has[r.pre]); };
T.research = function (G, r) {
  if (!T.canResearch(G, r)) return { ok: false, msg: 'Nog niet mogelijk.' };
  if (G.rp < r.cost) return { ok: false, msg: 'Nog ' + Math.ceil(r.cost - G.rp) + ' onderzoekspunten nodig.' };
  G.rp -= r.cost; G.has[r.id] = true; G.rep += 2;
  T.log(G, 'Onderzoek voltooid: ' + r.name + '.', 'good');
  return { ok: true, msg: r.name + ' ontdekt!' };
};
T.rpPerDay = function (G) { return 1 + G.staff.res * 1.2; };

// ---------- training ----------
T.quality = function (G, params, tokens) { // log-based "IQ": bigger model only helps with enough data
  var n = params * T.archMult(G), d = tokens;
  return Math.max(1, (Math.log10(Math.sqrt(n * d)) - 6.5) * 20 + (G.has.reason ? 8 : 0));
};
T.planTrain = function (G, size) {
  var need = size.params * 20, used = Math.min(G.data, need * 3);
  var flops = 6 * size.params * used;
  var speed = T.trainTF(G) * 1e12 * 0.35 * (1 + 0.15 * Math.sqrt(G.staff.eng)) * 86400;
  var days = speed > 0 ? flops / speed : Infinity;
  var cost = days * T.powerKW(G) * 24 * 0.2;
  return { size: size, days: days, cost: cost, q: T.quality(G, size.params, used), dataShort: G.data < need, need: need, used: used };
};
T.startTrain = function (G, size) {
  if (G.training) return { ok: false, msg: 'Er loopt al een training.' };
  if (size.need && !G.has[size.need]) return { ok: false, msg: 'Eerst onderzoeken.' };
  var p = T.planTrain(G, size);
  if (!isFinite(p.days)) return { ok: false, msg: 'Geen rekenkracht beschikbaar voor training.' };
  if (p.days > 365) return { ok: false, msg: 'Dit duurt meer dan een jaar met je huidige GPU’s.' };
  G.training = { size: size.id, name: size.name, done: 0, days: p.days, q: p.q, params: size.params };
  T.log(G, 'Training gestart: ' + size.name + ' model (' + T.days(p.days) + ').');
  return { ok: true, msg: 'Training gestart!' };
};
T.modelName = function (G) { return (G.name.split(' ')[0] || 'Model') + '-' + (G.models.length + 1); };

// ---------- money: jobs, licences, app ----------
T.makeJobs = function (G) {
  var best = G.models.length ? Math.max.apply(null, G.models.map(function (m) { return m.q; })) : 12;
  var names = ['Spamfilter', 'Chatbot voor webshop', 'Vertaaltool', 'Fraudedetectie', 'Beeldherkenning', 'Codeassistent', 'Juridische zoekhulp', 'Medische triage', 'Klantenservice-AI', 'Documentsamenvatter'];
  var clients = ['Brightbank', 'MediCore', 'Logistix', 'Gemeente Noordstad', 'RetailHub', 'Telcon', 'Insura', 'EduNet'];
  while (G.jobs.length < 3 + Math.min(3, Math.floor(G.staff.sales / 2))) {
    var req = Math.max(8, Math.round(best + (T.rnd(G) * 26 - 16) + G.staff.sales * 0.5));
    G.jobs.push({ id: G.day + '-' + Math.floor(T.rnd(G) * 1e6), name: T.pick(G, names), client: T.pick(G, clients), req: req, pay: Math.round(250 * Math.pow(1.065, req) * (1 + G.staff.sales * 0.03)), until: G.day + 45 });
  }
};
T.bestModel = function (G) { return G.models.length ? G.models.reduce(function (a, b) { return b.q > a.q ? b : a; }) : null; };
T.deliver = function (G, job) {
  var m = T.bestModel(G);
  if (!m || m.q < job.req) return { ok: false, msg: 'Je beste model is niet goed genoeg (nodig: ' + job.req + ').' };
  T.earn(G, job.pay, 'opdrachten'); G.rep += 1;
  G.jobs = G.jobs.filter(function (j) { return j !== job; });
  T.log(G, 'Opdracht "' + job.name + '" opgeleverd: +' + T.eur(job.pay) + '.', 'good');
  return { ok: true, msg: '+' + T.eur(job.pay) };
};
// buyers pay well only for a model that beats what you sold before
T.licence = function (G, m) { return Math.round(300 * Math.pow(1.06, m.q) * (m.q > (G.bestSold || 0) + 2 ? 1 : 0.15)); };
T.sellLicence = function (G, m) {
  if (m.sold) return { ok: false, msg: 'Al verkocht.' };
  var v = T.licence(G, m); m.sold = true; G.bestSold = Math.max(G.bestSold || 0, m.q); T.earn(G, v, 'licenties');
  T.log(G, 'Licentie van ' + m.name + ' verkocht: +' + T.eur(v) + '.', 'good');
  return { ok: true, msg: '+' + T.eur(v) };
};
T.appMarket = function (G) { var y = T.year(G) - T.START; return Math.round(2e5 * Math.pow(10, Math.min(4.2, Math.max(0, y - 6) * 0.42)) * (1 + Math.max(0, y - 16) * 0.03)); };
T.appQ = function (G) { var m = G.models.find(function (x) { return x.id === G.app.model; }) || T.bestModel(G); return m ? m.q + (G.has.rlhf ? 10 : 0) : 0; };
T.rivals = function (G) { var f = T.frontier(G); return T.RIVALS.map(function (r) { return { name: r.name, q: Math.round(f + r.off + Math.sin(G.day / 200 + r.off) * 3), price: 20 }; }); };
T.appNeedTF = function (G) { var m = G.models.find(function (x) { return x.id === G.app.model; }) || T.bestModel(G); return m ? G.app.users * Math.max(1e7, m.params) / 1e9 * 0.0006 : 0; };
T.startApp = function (G) {
  if (!G.has.chat) return { ok: false, msg: 'Onderzoek eerst Chat-AI.' };
  if (!G.models.length) return { ok: false, msg: 'Train eerst een model.' };
  if (G.money < 3000) return { ok: false, msg: 'Starten kost €3.000.' };
  T.pay(G, 3000); G.app.on = true; G.app.model = T.bestModel(G).id;
  T.log(G, 'Je AI-app is live!', 'good'); return { ok: true, msg: 'Je AI-app is live!' };
};

// ---------- events ----------
T.EVENTS = [
  { t: 'GPU-tekort', d: 'Fabrikanten kunnen de vraag niet aan. GPU’s worden 2 maanden 50% duurder.', a: [['Oké', function (G) { G.shortage = G.day + 60; }]] },
  { t: 'Investeerder', d: 'Een investeerder biedt geld voor een belang in je bedrijf.', a: [['Accepteer', function (G) { var x = Math.max(20000, G.money * 0.5 + (G.hist.length ? G.hist[G.hist.length - 1].inc * 6 : 0)); G.money += x; G.rep += 2; return '+' + T.eur(x); }], ['Weiger', function () { }]] },
  { t: 'Datalek', d: 'Hackers hebben data buitgemaakt.', a: [['Betaal beveiliging (€)', function (G) { T.pay(G, Math.max(1000, G.money * 0.05)); }], ['Negeer', function (G) { G.rep = Math.max(0, G.rep - 10); G.app.users *= 0.85; }]] },
  { t: 'Viraal moment', d: 'Een post over je bedrijf gaat viraal.', a: [['Mooi!', function (G) { G.rep += 6; if (G.app.on) G.app.users = Math.round(G.app.users * 1.4 + 1000); }]] },
  { t: 'Energiecrisis', d: 'Stroom wordt een tijd veel duurder.', a: [['Oké', function (G) { G.energyUntil = G.day + 90; }]] },
  { t: 'Talent', d: 'Een topwetenschapper wil bij je komen werken.', a: [['Neem aan', function (G) { if (T.staffCount(G) < T.bld(G).staff) G.staff.res++; G.rp += 100; }], ['Nee', function () { }]] }
];

// ---------- daily tick ----------
T.tick = function (G) {
  if (G.over || G.event != null) return;
  G.day++; G.incomeToday = 0; G.costToday = 0;
  // research points
  G.rp += T.rpPerDay(G) * (G.has.agi ? 3 : 1);
  // training
  if (G.training) {
    var tr = G.training; var p = T.planTrain(G, T.SIZES.find(function (s) { return s.id === tr.size; }));
    tr.done += isFinite(p.days) && p.days > 0 ? tr.days / p.days : 0;
    if (tr.done >= tr.days) {
      var m = { id: 'm' + G.day + '-' + G.models.length, name: T.modelName(G), size: tr.name, params: tr.params, q: Math.round(tr.q), day: G.day };
      G.models.push(m); G.training = null; G.rep += 1;
      T.log(G, 'Model klaar: ' + m.name + ' — kwaliteit ' + m.q + '.', 'good');
      if (G.app.on && (!G.app.model || T.appQ(G) < m.q)) G.app.model = m.id;
    }
  }
  // app subscribers
  if (G.app.on) {
    var q = T.appQ(G), riv = T.rivals(G);
    var u = function (qq, price) { return Math.exp((qq - T.frontier(G)) / 7 - price / 14); };
    var mine = u(q, G.app.price) * (0.3 + Math.min(1, G.rep / 60)) * (1 + G.staff.sales * 0.01);
    var den = 1.2 + mine + riv.reduce(function (s, r) { return s + u(r.q, r.price); }, 0);
    var target = T.appMarket(G) * mine / den;
    var need = T.appNeedTF(G), have = T.appTF(G);
    G.app.overload = need > have * 1.02 ? 1 - have / Math.max(1e-9, need) : 0;
    G.app.happy += ((G.app.overload > 0 ? 0.3 : 0.8) - G.app.happy) * 0.05;
    var gap = target * (G.app.happy > 0.5 ? 1 : 0.6) - G.app.users;
    G.app.users = Math.max(0, G.app.users + gap * (gap > 0 ? 0.03 : 0.02));
    T.earn(G, G.app.users * G.app.price / 30 * (1 - G.app.overload * 0.5), 'app');
  }
  // costs
  var energy = T.powerKW(G) * 24 * 0.2 * (G.energyUntil > G.day ? 2 : 1);
  T.pay(G, energy);
  if (G.day % 30 === 0) {
    T.pay(G, T.bld(G).rent);
    for (var k in G.staff) T.pay(G, G.staff[k] * T.salary(G, k));
    if (G.debt > 0) { var i = G.debt * 0.01; T.pay(G, i); }
  }
  // jobs
  G.jobs = G.jobs.filter(function (j) { return j.until > G.day; });
  if (G.day % 10 === 0) T.makeJobs(G);
  // events
  if (G.day >= G.nextEvent) { G.nextEvent = G.day + 120 + Math.floor(T.rnd(G) * 120); G.event = Math.floor(T.rnd(G) * T.EVENTS.length); }
  // bookkeeping
  var h = G.hist[G.hist.length - 1];
  if (!h || G.day % 30 === 1) { G.hist.push({ d: G.day, inc: 0, cost: 0, money: G.money }); if (G.hist.length > 120) G.hist.shift(); h = G.hist[G.hist.length - 1]; }
  h.inc += G.incomeToday; h.cost += G.costToday; h.money = G.money;
  // bankruptcy
  if (G.money < 0) { G.negDays++; if (G.negDays === 1) T.log(G, 'Je saldo is negatief! Na 30 dagen ga je failliet.', 'bad'); if (G.negDays > 30) G.over = 'Je saldo was te lang negatief. Je bedrijf is failliet.'; }
  else G.negDays = 0;
  if (!G.ms && G.money > 1e9) { G.ms = 1; T.log(G, 'Mijlpaal: je bedrijf heeft een miljard euro!', 'good'); }
};
T.answer = function (G, i) { var e = T.EVENTS[G.event]; if (!e) return ''; var r = e.a[i][1](G); G.event = null; T.log(G, e.t + ': ' + e.a[i][0] + (r ? ' (' + r + ')' : '')); return r || ''; };

// ---------- loans ----------
T.loanLimit = function (G) { var last = G.hist.slice(-3); var inc = last.reduce(function (s, h) { return s + h.inc; }, 0) / Math.max(1, last.length); return Math.max(3000, inc * 6) - G.debt; };
T.borrow = function (G, x) { if (x > T.loanLimit(G)) return { ok: false, msg: 'Boven je leenlimiet.' }; G.debt += x; G.money += x; return { ok: true, msg: T.eur(x) + ' geleend (1% rente per maand).' }; };
T.repay = function (G) { var x = Math.min(G.debt, G.money); if (x <= 0) return { ok: false, msg: 'Niets af te lossen.' }; G.debt -= x; G.money -= x; return { ok: true, msg: T.eur(x) + ' afgelost.' }; };

// ---------- saving ----------
T.save = function (G) { try { localStorage.setItem('itlite_save', JSON.stringify(G)); return true; } catch (e) { return false; } };
T.load = function () { try { var s = localStorage.getItem('itlite_save'); return s ? T.fix(JSON.parse(s)) : null; } catch (e) { return null; } };
T.fix = function (G) { if (G.event != null && !T.EVENTS[G.event]) G.event = null; return G; };
T.exportCode = function (G) { var j = JSON.stringify(G); return 'ITLITE:' + btoa(unescape(encodeURIComponent(j))); };
T.importCode = function (s) { s = String(s || '').trim(); if (s.indexOf('ITLITE:') !== 0) throw new Error('Geen geldige code.'); return T.fix(JSON.parse(decodeURIComponent(escape(atob(s.slice(7)))))); };
