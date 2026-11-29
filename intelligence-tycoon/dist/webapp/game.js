/* Intelligence Tycoon — core utilities: namespace, deterministic RNG, math, dates, formatting */
var IT = (typeof globalThis !== 'undefined' ? globalThis : window).IT || {};
(typeof globalThis !== 'undefined' ? globalThis : window).IT = IT;

IT.SAVE_VERSION = 3;
IT.START_YEAR = 2012;

// ---------- deterministic RNG (mulberry32, state lives in game state) ----------
IT.rnd = function (S) {
  var t = (S.rng = (S.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
IT.rint = function (S, a, b) { return a + Math.floor(IT.rnd(S) * (b - a + 1)); };
IT.rrange = function (S, a, b) { return a + IT.rnd(S) * (b - a); };
IT.pick = function (S, arr) { return arr[Math.floor(IT.rnd(S) * arr.length)]; };
IT.chance = function (S, p) { return IT.rnd(S) < p; };
IT.gauss = function (S) {
  var u = Math.max(1e-9, IT.rnd(S)), v = IT.rnd(S);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
IT.weighted = function (S, items, wf) {
  var tot = 0, i; for (i = 0; i < items.length; i++) tot += Math.max(0, wf(items[i]));
  var r = IT.rnd(S) * tot;
  for (i = 0; i < items.length; i++) { r -= Math.max(0, wf(items[i])); if (r <= 0) return items[i]; }
  return items[items.length - 1];
};

// ---------- math ----------
IT.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
IT.lerp = function (a, b, t) { return a + (b - a) * t; };
IT.sigmoid = function (x) { return 1 / (1 + Math.exp(-x)); };
IT.safe = function (x, d) { return (typeof x === 'number' && isFinite(x)) ? x : (d || 0); };
IT.sum = function (arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f ? f(arr[i]) : arr[i]; return s; };
IT.maxBy = function (arr, f) { var b = null, bv = -Infinity; for (var i = 0; i < arr.length; i++) { var v = f(arr[i]); if (v > bv) { bv = v; b = arr[i]; } } return b; };
// standard normal CDF (Abramowitz-Stegun)
IT.phi = function (x) {
  var t = 1 / (1 + 0.2316419 * Math.abs(x));
  var d = 0.3989423 * Math.exp(-x * x / 2);
  var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
};
// E[min(X, L)] for X ~ lognormal with mean m and log-sd s. Used for usage limits.
IT.lnCappedMean = function (m, s, L) {
  if (!(L > 0)) return 0;
  if (!isFinite(L)) return m;
  var mu = Math.log(m) - s * s / 2, lnL = Math.log(L);
  return m * IT.phi((lnL - mu - s * s) / s) + L * (1 - IT.phi((lnL - mu) / s));
};
// fraction of users whose demand exceeds L
IT.lnExceed = function (m, s, L) {
  if (!isFinite(L)) return 0;
  var mu = Math.log(m) - s * s / 2;
  return 1 - IT.phi((Math.log(Math.max(L, 1e-9)) - mu) / s);
};

// ---------- dates (day 0 = 1 Jan START_YEAR) ----------
IT.dateOf = function (day) { return new Date(Date.UTC(IT.START_YEAR, 0, 1) + Math.floor(day) * 86400000); };
IT.yearOf = function (day) { return IT.dateOf(day).getUTCFullYear(); };
IT.yearFrac = function (day) { return IT.START_YEAR + day / 365.25; };
IT.dayOfYear = function (y) { return Math.round((Date.UTC(y, 0, 1) - Date.UTC(IT.START_YEAR, 0, 1)) / 86400000); };
IT.MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
IT.fmtDate = function (day) { var d = IT.dateOf(day); return d.getUTCDate() + ' ' + IT.MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
IT.fmtMonth = function (day) { var d = IT.dateOf(day); return IT.MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
IT.isMonthStart = function (day) { return IT.dateOf(day).getUTCDate() === 1; };

// ---------- formatting ----------
IT.fmtNum = function (x, dp) {
  x = IT.safe(x); var a = Math.abs(x), s = x < 0 ? '-' : '';
  if (a >= 1e15) return s + (a / 1e15).toFixed(1) + ' brd';
  if (a >= 1e12) return s + (a / 1e12).toFixed(a >= 1e14 ? 0 : 1) + ' bln';
  if (a >= 1e9) return s + (a / 1e9).toFixed(a >= 1e11 ? 0 : 1) + ' mld';
  if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + ' mln';
  if (a >= 1e4) return s + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'k';
  return s + a.toFixed(dp == null ? (a < 10 && a % 1 ? 2 : 0) : dp);
};
IT.eur = function (x, dp) { x = IT.safe(x); return (x < 0 ? '-€' : '€') + IT.fmtNum(Math.abs(x), dp); };
IT.pct = function (x, dp) { return (IT.safe(x) * 100).toFixed(dp == null ? 0 : dp) + '%'; };
IT.fmtParams = function (n) {
  if (n >= 1e12) return (n / 1e12).toFixed(n >= 1e13 ? 0 : 1) + 'T';
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K';
  return String(Math.round(n));
};
IT.fmtTok = function (n) { return IT.fmtParams(n).replace('T', ' bln').replace('B', ' mld').replace('M', ' mln').replace('K', 'k'); };
IT.fmtFlops = function (f) {
  var u = [['EFLOPS', 1e18], ['PFLOPS', 1e15], ['TFLOPS', 1e12], ['GFLOPS', 1e9]];
  for (var i = 0; i < u.length; i++) if (f >= u[i][1]) return (f / u[i][1]).toFixed(f / u[i][1] >= 100 ? 0 : 1) + ' ' + u[i][0];
  return f.toExponential(1) + ' FLOPS';
};
IT.fmtDays = function (d) {
  if (!isFinite(d)) return '∞';
  if (d < 1) return Math.max(1, Math.round(d * 24)) + ' u';
  if (d < 60) return d.toFixed(d < 10 ? 1 : 0) + ' d';
  if (d < 730) return (d / 30.4).toFixed(1) + ' mnd';
  return (d / 365).toFixed(1) + ' jr';
};

// market growth: fast for `fast` years after `start`, then mature ~3%/yr (no runaway exponentials)
IT.grow = function (S, rate, start, fast) { var t = Math.max(0, IT.yearFrac(S.day) - start), f = fast || 15; return Math.pow(rate, Math.min(t, f)) * Math.pow(1.03, Math.max(0, t - f)); };
IT.uid = function (S, p) { S.nextId = (S.nextId || 1) + 1; return (p || 'x') + S.nextId; };
IT.hash = function (str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

// ---------- ledger helpers ----------
IT.earn = function (S, cat, amt) {
  amt = IT.safe(amt); if (!amt) return;
  S.cash += amt; S.fin.m.rev[cat] = (S.fin.m.rev[cat] || 0) + amt;
};
IT.spend = function (S, cat, amt) {
  amt = IT.safe(amt); if (!amt) return;
  S.cash -= amt; S.fin.m.cost[cat] = (S.fin.m.cost[cat] || 0) + amt;
};
// capital expenditure: cash leaves but becomes an asset (not an expense in P&L)
IT.capex = function (S, amt) { amt = IT.safe(amt); S.cash -= amt; S.fin.m.capex = (S.fin.m.capex || 0) + amt; };
IT.canAfford = function (S, amt) { return S.cash >= amt; };

IT.news = function (S, text, kind) {
  S.news.unshift({ d: S.day, t: text, k: kind || 'info' });
  if (S.news.length > 160) S.news.length = 160;
};
IT.milestone = function (S, key, text) {
  if (S.flags['ms_' + key]) return; S.flags['ms_' + key] = 1;
  S.history.push({ d: S.day, t: text }); IT.news(S, '★ ' + text, 'good');
};
IT.alert = function (S, text, kind) { IT.news(S, text, kind || 'warn'); };

/* Intelligence Tycoon — data-driven content. All brands and products are fictional. */
var D = IT.D = {};

// ---------------- GPUs / accelerators ----------------
// fp32, fp16 (tensor, dense TFLOPS), fp8, vram GB, bw GB/s, watts, price €, link, rel (annual failure prob)
function G(id, name, brand, cls, year, fp32, fp16, fp8, vram, bw, w, price, link, extra) {
  var g = { id: id, name: name, brand: brand, cls: cls, year: year, fp32: fp32, fp16: fp16, fp8: fp8 || 0, vram: vram, bw: bw, w: w, price: price, link: link, rel: cls === 'consumer' ? 0.05 : 0.025, bf16: year >= 2020, fp4: 0 };
  if (extra) for (var k in extra) g[k] = extra[k];
  return g;
}
D.gpus = [
  G('gx560', 'Verdant GX 560', 'Verdant', 'consumer', 2011, 1.26, 1.26, 0, 1, 128, 150, 180, 'pcie'),
  G('gx680', 'Verdant GX 680', 'Verdant', 'consumer', 2012, 3.1, 3.1, 0, 2, 192, 195, 450, 'pcie'),
  G('r7970', 'Crimson R7970', 'Crimson', 'consumer', 2012, 3.8, 3.8, 0, 3, 264, 250, 420, 'pcie'),
  G('dck20', 'Verdant DC-K20', 'Verdant', 'datacenter', 2012, 3.5, 3.5, 0, 5, 208, 225, 3200, 'pcie'),
  G('gxapex', 'Verdant GX Apex', 'Verdant', 'workstation', 2013, 4.5, 4.5, 0, 6, 288, 250, 950, 'pcie'),
  G('dck40', 'Verdant DC-K40', 'Verdant', 'datacenter', 2013, 4.3, 4.3, 0, 12, 288, 235, 4500, 'pcie'),
  G('gx980', 'Verdant GX 980', 'Verdant', 'consumer', 2014, 4.6, 4.6, 0, 4, 224, 165, 550, 'pcie'),
  G('r390', 'Crimson R9 390X', 'Crimson', 'consumer', 2015, 5.9, 5.9, 0, 8, 384, 275, 430, 'pcie'),
  G('gxapexx', 'Verdant GX Apex X', 'Verdant', 'workstation', 2015, 6.6, 6.6, 0, 12, 336, 250, 1000, 'pcie'),
  G('gx1080', 'Verdant GX 1080', 'Verdant', 'consumer', 2016, 8.9, 8.9, 0, 8, 320, 180, 650, 'pcie'),
  G('dcp100', 'Verdant DC-P100', 'Verdant', 'datacenter', 2016, 9.3, 18.7, 0, 16, 732, 300, 7000, 'xlink1'),
  G('gx1080t', 'Verdant GX 1080 Ti', 'Verdant', 'consumer', 2017, 11.3, 11.3, 0, 11, 484, 250, 750, 'pcie'),
  G('dcv100', 'Verdant DC-V100', 'Verdant', 'datacenter', 2017, 15.7, 125, 0, 32, 900, 300, 9000, 'xlink2'),
  G('mi50', 'Crimson MI-50', 'Crimson', 'datacenter', 2018, 13.4, 26.8, 0, 32, 1024, 300, 5000, 'pcie'),
  G('gx2080t', 'Verdant GX 2080 Ti', 'Verdant', 'consumer', 2018, 13.4, 54, 0, 11, 616, 250, 1150, 'pcie'),
  G('tpu3', 'Tensora T3 Pod-card', 'Tensora', 'accel', 2018, 0, 123, 0, 32, 900, 280, 8000, 'xlink2', { dcOnly: true }),
  G('gx3090', 'Verdant GX 3090', 'Verdant', 'consumer', 2020, 35.6, 71, 0, 24, 936, 350, 1500, 'pcie'),
  G('dca100', 'Verdant DC-A100', 'Verdant', 'datacenter', 2020, 19.5, 312, 0, 80, 2039, 400, 15000, 'xlink3'),
  G('mi250', 'Crimson MI-250', 'Crimson', 'datacenter', 2021, 47.9, 383, 0, 128, 3277, 560, 14000, 'xlink2'),
  G('gx4090', 'Verdant GX 4090', 'Verdant', 'consumer', 2022, 82.6, 165, 330, 24, 1008, 450, 1800, 'pcie'),
  G('dch100', 'Verdant DC-H100', 'Verdant', 'datacenter', 2022, 67, 990, 1979, 80, 3350, 700, 30000, 'xlink4'),
  G('mi300', 'Crimson MI-300X', 'Crimson', 'datacenter', 2023, 163, 1307, 2615, 192, 5300, 750, 18000, 'xlink3'),
  G('dch200', 'Verdant DC-H200', 'Verdant', 'datacenter', 2024, 67, 990, 1979, 141, 4800, 700, 32000, 'xlink4'),
  G('dcb200', 'Verdant DC-B200', 'Verdant', 'datacenter', 2024, 80, 2250, 4500, 192, 8000, 1000, 40000, 'xlink5', { fp4: 9000 }),
  G('gx5090', 'Verdant GX 5090', 'Verdant', 'consumer', 2025, 104.8, 210, 420, 32, 1792, 575, 2200, 'pcie', { fp4: 840 }),
  G('mi355', 'Crimson MI-355X', 'Crimson', 'datacenter', 2025, 157, 2300, 4600, 288, 8000, 1400, 30000, 'xlink4', { fp4: 9200 }),
  G('dcb300', 'Verdant DC-B300', 'Verdant', 'datacenter', 2025, 75, 2500, 5000, 288, 8000, 1200, 45000, 'xlink5', { fp4: 15000 }),
  G('dcr100', 'Verdant DC-R100', 'Verdant', 'datacenter', 2026, 100, 4000, 10000, 288, 13000, 1800, 55000, 'xlink6', { fp4: 25000 })
];
D.links = { pcie: { name: 'PCIe', bw: 32, ovh: 0.09 }, xlink1: { name: 'X-Link 1', bw: 160, ovh: 0.04 }, xlink2: { name: 'X-Link 2', bw: 300, ovh: 0.03 }, xlink3: { name: 'X-Link 3', bw: 600, ovh: 0.02 }, xlink4: { name: 'X-Link 4', bw: 900, ovh: 0.014 }, xlink5: { name: 'X-Link 5', bw: 1800, ovh: 0.01 }, xlink6: { name: 'X-Link 6', bw: 3600, ovh: 0.007 }, xlink7: { name: 'X-Link 7', bw: 7200, ovh: 0.005 } };

// ---------------- other components ----------------
D.cpus = [
  { id: 'c4', name: 'Corix Q4 3.4GHz', socket: 'S1155', year: 2011, cores: 4, lanes: 16, w: 95, price: 220, ramMax: 32 },
  { id: 'c8', name: 'Corix X8 Workstation', socket: 'S2011', year: 2012, cores: 8, lanes: 40, w: 130, price: 900, ramMax: 128 },
  { id: 'cs16', name: 'Xenor S16 Server', socket: 'SP3', year: 2014, cores: 16, lanes: 64, w: 165, price: 1800, ramMax: 1024 },
  { id: 'cs32', name: 'Xenor S32 Server', socket: 'SP3', year: 2017, cores: 32, lanes: 128, w: 200, price: 3500, ramMax: 2048 },
  { id: 'c16d', name: 'Corix R16 Desktop', socket: 'AM4', year: 2017, cores: 16, lanes: 24, w: 105, price: 600, ramMax: 128 },
  { id: 'cs64', name: 'Xenor S64 Server', socket: 'SP5', year: 2020, cores: 64, lanes: 128, w: 280, price: 6500, ramMax: 4096 },
  { id: 'cs128', name: 'Xenor S128 Server', socket: 'SP5', year: 2023, cores: 128, lanes: 160, w: 360, price: 11000, ramMax: 6144 }
];
D.chassis = [
  { id: 'tower', name: 'Desktop-tower', ff: 'desk', sockets: ['S1155', 'AM4'], slots: 2, ram: 4, ru: 0, price: 120, cool: 500, space: 1, year: 2011 },
  { id: 'wtower', name: 'Workstation-tower', ff: 'desk', sockets: ['S2011', 'AM4'], slots: 4, ram: 8, ru: 0, price: 400, cool: 1300, space: 1, year: 2012 },
  { id: 'srv2u', name: 'Server 2U (4 GPU)', ff: 'rack', sockets: ['SP3', 'SP5'], slots: 4, ram: 16, ru: 2, price: 2500, cool: 2600, space: 2, year: 2014 },
  { id: 'srv4u', name: 'Server 4U (8 GPU)', ff: 'rack', sockets: ['SP3', 'SP5'], slots: 8, ram: 32, ru: 4, price: 6000, cool: 6500, space: 4, year: 2016 },
  { id: 'hgx', name: 'X-Board 8-GPU node', ff: 'rack', sockets: ['SP5'], slots: 8, ram: 32, ru: 8, price: 25000, cool: 12000, space: 8, year: 2020, xlinkBoard: true, liquid: false },
  { id: 'rackscale', name: 'Rack-scale 72-GPU system', ff: 'rack', sockets: ['SP5'], slots: 72, ram: 288, ru: 48, price: 400000, cool: 140000, space: 48, year: 2024, xlinkBoard: true, needLiquid: true }
];
D.ramKit = { name: 'DDR-module 16GB', gb: 16, price0: 120, w: 5 }; // price falls over time
D.storage = [
  { id: 'hdd2', name: 'HDD 2TB', tb: 2, price: 90, w: 8, year: 2011, ssd: false },
  { id: 'ssd1', name: 'SSD 1TB', tb: 1, price: 450, w: 5, year: 2012, ssd: true },
  { id: 'hdd16', name: 'HDD 16TB', tb: 16, price: 350, w: 9, year: 2018, ssd: false },
  { id: 'nvme8', name: 'NVMe 8TB', tb: 8, price: 900, w: 12, year: 2020, ssd: true }
];
D.psus = [
  { id: 'p650', name: 'PSU 650W', w: 650, price: 80 }, { id: 'p1200', name: 'PSU 1200W', w: 1200, price: 220 },
  { id: 'p2000', name: 'PSU 2000W', w: 2000, price: 450 }, { id: 'p3600', name: 'Server-PSU 3600W', w: 3600, price: 1100 },
  { id: 'p10k', name: 'Redundante PSU 10kW', w: 10000, price: 4000 }, { id: 'p150k', name: 'Rack-busbar 150kW', w: 150000, price: 30000 }
];
D.nics = [
  { id: 'n1', name: '1 GbE', gbps: 1, price: 0, year: 2011 }, { id: 'n10', name: '10 GbE', gbps: 10, price: 300, year: 2012 },
  { id: 'n100', name: '100G Fabric', gbps: 100, price: 1200, year: 2016 }, { id: 'n400', name: '400G Fabric', gbps: 400, price: 2500, year: 2021 },
  { id: 'n800', name: '800G Fabric', gbps: 800, price: 4000, year: 2024 }
];

// ---------------- buildings & locations ----------------
D.locations = [
  { id: 'nl', name: 'Nederland', energy: 0.22, wage: 1.0, tax: 0.25, land: 1.0, climate: 0.95, infra: 0.95, reg: 0.7 },
  { id: 'us', name: 'Verenigde Staten', energy: 0.12, wage: 1.35, tax: 0.21, land: 0.7, climate: 1.0, infra: 1.0, reg: 0.45 },
  { id: 'ie', name: 'Ierland', energy: 0.24, wage: 1.05, tax: 0.125, land: 1.1, climate: 0.9, infra: 0.85, reg: 0.65 },
  { id: 'no', name: 'Noorwegen', energy: 0.07, wage: 1.3, tax: 0.22, land: 0.8, climate: 0.8, infra: 0.8, reg: 0.6 },
  { id: 'sg', name: 'Singapore', energy: 0.2, wage: 1.1, tax: 0.17, land: 2.0, climate: 1.25, infra: 1.0, reg: 0.5 },
  { id: 'tw', name: 'Taiwan', energy: 0.11, wage: 0.75, tax: 0.2, land: 1.2, climate: 1.15, infra: 0.95, reg: 0.5 },
  { id: 'in', name: 'India', energy: 0.1, wage: 0.35, tax: 0.25, land: 0.4, climate: 1.3, infra: 0.6, reg: 0.55 },
  { id: 'ae', name: 'Emiraten', energy: 0.06, wage: 0.9, tax: 0.09, land: 0.6, climate: 1.45, infra: 0.85, reg: 0.4 }
];
// space = system slots (desk systems take 1, rack servers take ru/2), power kW, staff capacity
D.buildings = [
  { id: 'home', name: 'Thuiskantoor', rent: 0, buy: 0, space: 2, kw: 2.5, staff: 1, cool: 1.0, outage: 0.004, prestige: 0, racks: false },
  { id: 'small', name: 'Klein kantoor', rent: 1800, buy: 0, deposit: 5400, space: 6, kw: 12, staff: 10, cool: 1.1, outage: 0.0015, prestige: 1, racks: false },
  { id: 'large', name: 'Groot kantoor', rent: 9000, deposit: 27000, space: 24, kw: 60, staff: 60, cool: 1.2, outage: 0.001, prestige: 2, racks: true },
  { id: 'lab', name: 'Onderzoekslaboratorium', rent: 30000, deposit: 90000, space: 80, kw: 400, staff: 120, cool: 1.3, outage: 0.0006, prestige: 3, racks: true, research: 1.15 },
  { id: 'hq', name: 'Hoofdkantoor', rent: 220000, deposit: 660000, space: 60, kw: 600, staff: 1500, cool: 1.3, outage: 0.0004, prestige: 5, racks: true, research: 1.05 },
  { id: 'campus', name: 'Research campus', rent: 900000, deposit: 2.7e6, space: 400, kw: 4000, staff: 5000, cool: 1.4, outage: 0.0003, prestige: 7, racks: true, research: 1.3 },
  { id: 'warehouse', name: 'Logistiek centrum', rent: 40000, deposit: 120000, space: 0, kw: 50, staff: 80, cool: 1, outage: 0.001, prestige: 0, racks: false, storage: 200000 }
];
// datacenters are built (capex) — cost per MW by cooling type
D.cooling = {
  air: { name: 'Luchtkoeling', pue: 1.55, capexMW: 9e6, maxRackKW: 25, research: null },
  liquid: { name: 'Vloeistofkoeling', pue: 1.22, capexMW: 12e6, maxRackKW: 130, research: 'cool_liquid' },
  immersion: { name: 'Immersion cooling', pue: 1.06, capexMW: 15e6, maxRackKW: 250, research: 'cool_immersion' }
};

// ---------------- model architectures ----------------
// eff = parameter efficiency per family (lang, vis, aud). mfu = training utilisation. seq = long-context capability (0..1)
D.archs = [
  { id: 'mlp', name: 'MLP', year: 2011, eff: { lang: 0.012, vis: 0.03, aud: 0.02 }, mfu: 0.35, seq: 0.05, gen: false, mods: ['text', 'image'] },
  { id: 'cnn', name: 'CNN', year: 2011, eff: { lang: 0.03, vis: 0.6, aud: 0.25 }, mfu: 0.4, seq: 0.1, gen: false, mods: ['image', 'audio', 'text'] },
  { id: 'rnn', name: 'RNN', year: 2011, eff: { lang: 0.07, vis: 0.03, aud: 0.12 }, mfu: 0.12, seq: 0.15, gen: true, mods: ['text', 'audio'] },
  { id: 'lstm', name: 'LSTM', tech: 'arch_lstm', eff: { lang: 0.17, vis: 0.05, aud: 0.25 }, mfu: 0.15, seq: 0.25, gen: true, mods: ['text', 'audio'] },
  { id: 'gru', name: 'GRU', tech: 'arch_lstm', eff: { lang: 0.16, vis: 0.05, aud: 0.24 }, mfu: 0.17, seq: 0.25, gen: true, mods: ['text', 'audio'] },
  { id: 'enc', name: 'Encoder-only Transformer', tech: 'arch_transformer', eff: { lang: 0.75, vis: 0.5, aud: 0.5 }, mfu: 0.42, seq: 0.5, gen: false, mods: ['text', 'image', 'audio'] },
  { id: 'encdec', name: 'Encoder-decoder Transformer', tech: 'arch_transformer', eff: { lang: 0.85, vis: 0.55, aud: 0.6 }, mfu: 0.4, seq: 0.55, gen: true, mods: ['text', 'image', 'audio'] },
  { id: 'dec', name: 'Decoder-only Transformer', tech: 'arch_decoder', eff: { lang: 1.0, vis: 0.65, aud: 0.65 }, mfu: 0.45, seq: 0.6, gen: true, mods: ['text', 'image', 'audio', 'video'] },
  { id: 'moe', name: 'Mixture of Experts', tech: 'arch_moe', eff: { lang: 1.0, vis: 0.7, aud: 0.7 }, mfu: 0.38, seq: 0.6, gen: true, moe: true, mods: ['text', 'image', 'audio', 'video'] },
  { id: 'ssm', name: 'State Space Model', tech: 'arch_ssm', eff: { lang: 0.93, vis: 0.6, aud: 0.8 }, mfu: 0.47, seq: 0.95, gen: true, linearCtx: true, mods: ['text', 'audio'] },
  { id: 'diff', name: 'Diffusion', tech: 'arch_diffusion', eff: { lang: 0.3, vis: 1.3, aud: 0.9 }, mfu: 0.45, seq: 0.2, gen: true, imageGen: true, mods: ['image', 'audio', 'video'] },
  { id: 'hybrid', name: 'Hybride (Attention+SSM)', tech: 'arch_hybrid', eff: { lang: 1.06, vis: 0.75, aud: 0.8 }, mfu: 0.45, seq: 0.9, gen: true, linearCtx: true, mods: ['text', 'image', 'audio', 'video'] }
];
D.attn = {
  mha: { name: 'Multi-head', q: 1, kv: 1, ctxCost: 1 }, mqa: { name: 'Multi-query', q: 0.975, kv: 0.08, ctxCost: 1, tech: 'attn_mqa' },
  gqa: { name: 'Grouped-query', q: 0.995, kv: 0.15, ctxCost: 1, tech: 'attn_gqa' }, mla: { name: 'Latent attention', q: 1.005, kv: 0.07, ctxCost: 1, tech: 'attn_mla' },
  sparse: { name: 'Sparse', q: 0.985, kv: 0.5, ctxCost: 0.35, tech: 'attn_sparse' }, linear: { name: 'Linear', q: 0.94, kv: 0.05, ctxCost: 0.08, tech: 'attn_linear' }
};
D.posenc = {
  learned: { name: 'Learned', q: 1, ext: 1.0 }, sin: { name: 'Sinusoidal', q: 0.995, ext: 1.3 },
  rope: { name: 'RoPE', q: 1.01, ext: 2, tech: 'pos_rope' }, alibi: { name: 'ALiBi', q: 1.0, ext: 4, tech: 'pos_alibi' }, yarn: { name: 'RoPE+YaRN', q: 1.01, ext: 8, tech: 'pos_yarn' }
};
D.acts = { relu: { name: 'ReLU', q: 1 }, tanh: { name: 'Tanh', q: 0.97 }, gelu: { name: 'GELU', q: 1.015, tech: 'act_gelu' }, swiglu: { name: 'SwiGLU', q: 1.035, tech: 'act_swiglu' } };
D.precisions = {
  fp32: { name: 'FP32', bytes: 4, q: 1, risk: 0 }, fp16: { name: 'FP16', bytes: 2, q: 0.998, risk: 0.08 },
  bf16: { name: 'BF16', bytes: 2, q: 1, risk: 0.01, tech: 'prec_bf16', hw: 'bf16' }, fp8: { name: 'FP8', bytes: 1, q: 0.993, risk: 0.04, tech: 'prec_fp8', hw: 'fp8' },
  fp4: { name: 'FP4', bytes: 0.5, q: 0.975, risk: 0.09, tech: 'prec_fp4', hw: 'fp4' }
};
D.quants = { none: { name: 'Geen', bytes: null, q: 1, speed: 1 }, int8: { name: 'INT8', bytes: 1, q: 0.995, speed: 1.7, tech: 'pt_quant' }, int4: { name: 'INT4', bytes: 0.5, q: 0.975, speed: 2.8, tech: 'pt_quant' } };
D.tokenizers = { char: { name: 'Karakter', eff: 0.5, vocabIdeal: 300 }, word: { name: 'Woord', eff: 0.72, vocabIdeal: 100000 }, bpe: { name: 'BPE', eff: 1, vocabIdeal: 50000, tech: 'tok_bpe' }, sp: { name: 'SentencePiece', eff: 1.02, vocabIdeal: 64000, tech: 'tok_sp', multi: 1.12 }, byte: { name: 'Byte-level BPE', eff: 1.03, vocabIdeal: 128000, tech: 'tok_byte', multi: 1.08 } };
D.optimizers = { sgd: { name: 'SGD', q: 0.72, state: 0 }, mom: { name: 'SGD+Momentum', q: 0.82, state: 4 }, adam: { name: 'Adam', q: 1, state: 8, tech: 'opt_adam' }, adamw: { name: 'AdamW', q: 1.02, state: 8, tech: 'opt_adamw' }, lion: { name: 'Lion', q: 1.01, state: 4, tech: 'opt_lion' }, muon: { name: 'Muon-orthogonal', q: 1.06, state: 4, tech: 'opt_muon' } };
D.schedulers = { const: { name: 'Constant', q: 0.95 }, step: { name: 'Step decay', q: 0.97 }, linear: { name: 'Linear decay', q: 0.985 }, cosine: { name: 'Cosine', q: 1, tech: 'sched_cosine' }, wsd: { name: 'Warmup-Stable-Decay', q: 1.012, tech: 'sched_wsd' } };

// ---------------- benchmarks ----------------
// fam = parameter-efficiency family; mod = required modality; dom = dataset domains that boost it
D.benchCats = [
  { id: 'general', name: 'Algemene intelligentie', fam: 'lang', dom: { text: 1, science: 0.3, reason: 0.3 } },
  { id: 'lang', name: 'Taal', fam: 'lang', dom: { text: 1, multi: 0.5 } },
  { id: 'code', name: 'Coding', fam: 'lang', dom: { code: 1 } },
  { id: 'agentcode', name: 'Agentic coding', fam: 'lang', dom: { code: 0.6, agent: 1, tool: 0.4 }, needs: 'agentic' },
  { id: 'math', name: 'Wiskunde', fam: 'lang', dom: { math: 1, reason: 0.4 } },
  { id: 'reason', name: 'Reasoning', fam: 'lang', dom: { reason: 1, math: 0.4, code: 0.2 } },
  { id: 'science', name: 'Wetenschappelijke kennis', fam: 'lang', dom: { science: 1, text: 0.2 } },
  { id: 'vision', name: 'Vision', fam: 'vis', mod: 'image', dom: { image: 1 } },
  { id: 'audio', name: 'Audio', fam: 'aud', mod: 'audio', dom: { audio: 1 } },
  { id: 'multimodal', name: 'Multimodaliteit', fam: 'vis', mod: 'image', dom: { image: 0.5, video: 0.6, audio: 0.3 } },
  { id: 'tool', name: 'Tool use', fam: 'lang', dom: { tool: 1, agent: 0.4 } },
  { id: 'longctx', name: 'Lange context', fam: 'lang', dom: { text: 0.5 }, ctx: true },
  { id: 'instruct', name: 'Instructies volgen', fam: 'lang', dom: { instruct: 1 }, post: 'sft' },
  { id: 'reliab', name: 'Betrouwbaarheid', fam: 'lang', dom: { science: 0.3 }, qual: true },
  { id: 'halluc', name: 'Hallucinatie-resistentie', fam: 'lang', dom: {}, qual: true },
  { id: 'safety', name: 'Veiligheid', fam: 'lang', dom: { pref: 1 }, post: 'pref' }
];
D.benchGenDiff = [-0.95, -0.5, -0.1, 0.28, 0.6, 0.9, 1.18, 1.45];
D.benchGenName = ['Classic', 'Foundations', 'Reader', 'Expert', 'Frontier', 'Grad-Hard', 'Humanity-X', 'Horizon'];
D.domains = ['text', 'science', 'code', 'math', 'image', 'audio', 'video', 'multi', 'reason', 'tool', 'agent', 'business', 'instruct', 'pref'];
D.domainNames = { text: 'Algemene tekst', science: 'Wetenschap', code: 'Code', math: 'Wiskunde', image: 'Afbeeldingen', audio: 'Audio', video: 'Video', multi: 'Meertalig', reason: 'Redeneren', tool: 'Tool-use', agent: 'Agentic workflows', business: 'Bedrijfsdata', instruct: 'Instructiedata', pref: 'Voorkeursdata' };
// web-like reference mix used for specialisation bonus
D.refMix = { text: 0.55, science: 0.08, code: 0.08, math: 0.03, image: 0.05, audio: 0.02, video: 0.02, multi: 0.07, reason: 0.02, tool: 0.01, agent: 0.01, business: 0.03, instruct: 0.02, pref: 0.01 };

// ---------------- customer segments ----------------
// tam: potential users at full adoption; use: tokens/day mean; sig: log-sd; wtp: €/month; tasks: benchmark weights
D.segments = [
  { id: 'casual', name: 'Incidentele gebruikers', tam: 1.4e9, use: 2500, sig: 1.0, wtp: 4, el: 1.6, exp: -0.15, tasks: { general: 0.5, lang: 0.4, halluc: 0.1 }, feat: { chat: 1, voice: 0.3, imagegen: 0.3 } },
  { id: 'student', name: 'Studenten', tam: 3.5e8, use: 14000, sig: 1.1, wtp: 9, el: 1.5, exp: -0.05, tasks: { general: 0.3, math: 0.25, science: 0.2, lang: 0.15, code: 0.1 }, feat: { chat: 1, files: 0.6, research: 0.4, vision: 0.3 } },
  { id: 'consumer', name: 'Consumenten', tam: 7e8, use: 9000, sig: 1.1, wtp: 15, el: 1.2, exp: 0, tasks: { general: 0.4, lang: 0.3, halluc: 0.15, instruct: 0.15 }, feat: { chat: 1, voice: 0.6, imagegen: 0.6, memory: 0.5, vision: 0.4 } },
  { id: 'dev', name: 'Programmeurs', tam: 3.2e7, use: 160000, sig: 1.3, wtp: 45, el: 0.9, exp: 0.1, tasks: { code: 0.5, agentcode: 0.25, reason: 0.15, tool: 0.1 }, feat: { codeagent: 1, files: 0.5, projects: 0.6, tools: 0.6 } },
  { id: 'power', name: 'Power users', tam: 2.2e7, use: 420000, sig: 1.4, wtp: 90, el: 0.7, exp: 0.15, tasks: { reason: 0.3, general: 0.2, code: 0.2, longctx: 0.15, tool: 0.15 }, feat: { reasoning: 1, research: 0.8, agents: 0.6, memory: 0.5 } },
  { id: 'research', name: 'Onderzoekers', tam: 6e6, use: 220000, sig: 1.2, wtp: 70, el: 0.8, exp: 0.2, tasks: { science: 0.35, math: 0.25, reason: 0.25, longctx: 0.15 }, feat: { research: 1, reasoning: 0.8, files: 0.7 } },
  { id: 'smb', name: 'Zakelijke gebruikers', tam: 1.2e8, use: 40000, sig: 1.0, wtp: 30, el: 1.0, exp: 0.05, tasks: { general: 0.3, instruct: 0.25, reliab: 0.25, lang: 0.2 }, feat: { collab: 1, files: 0.7, projects: 0.5, privacy: 0.6 }, privacy: 0.6 },
  { id: 'ent', name: 'Grote ondernemingen', tam: 2.5e7, use: 65000, sig: 1.0, wtp: 60, el: 0.6, exp: 0.1, tasks: { reliab: 0.3, instruct: 0.2, safety: 0.15, general: 0.2, tool: 0.15 }, feat: { collab: 1, agents: 0.6, privacy: 1, tools: 0.5 }, privacy: 1, ent: true },
  { id: 'agent', name: 'AI-agentgebruikers', tam: 5e6, use: 3.2e6, sig: 1.5, wtp: 220, el: 0.6, exp: 0.25, tasks: { agentcode: 0.35, tool: 0.35, reason: 0.2, longctx: 0.1 }, feat: { agents: 1, computer: 0.8, tools: 1, codeagent: 0.6 } }
];

// ---------------- platform features ----------------
D.features = [
  { id: 'chat', name: 'Normale chat', dev: 30, upkeep: 400, tech: null, mult: 1 },
  { id: 'files', name: 'Bestandsanalyse', dev: 60, upkeep: 800, tech: 'f_files', mult: 1.15 },
  { id: 'reasoning', name: 'Reasoning mode', dev: 120, upkeep: 2500, tech: 'f_reasoning', mult: 1.4, needsReason: true },
  { id: 'research', name: 'Deep research', dev: 200, upkeep: 5000, tech: 'f_research', mult: 1.25, needsReason: true },
  { id: 'codeagent', name: 'Coding agent', dev: 260, upkeep: 6000, tech: 'f_codeagent', mult: 1.35 },
  { id: 'imagegen', name: 'Image generation', dev: 150, upkeep: 4000, tech: 'f_imagegen', mult: 1.1, needsImageGen: true },
  { id: 'voice', name: 'Voice mode', dev: 160, upkeep: 3500, tech: 'f_voice', mult: 1.05, needsMod: 'audio' },
  { id: 'vision', name: 'Vision', dev: 90, upkeep: 1500, tech: 'f_vision', mult: 1.05, needsMod: 'image' },
  { id: 'memory', name: 'Memory', dev: 100, upkeep: 1200, tech: 'f_memory', mult: 1.05 },
  { id: 'computer', name: 'Computer use', dev: 320, upkeep: 8000, tech: 'f_computer', mult: 1.3 },
  { id: 'tools', name: 'Tool use', dev: 110, upkeep: 1500, tech: 'f_tools', mult: 1.08 },
  { id: 'agents', name: 'Custom agents', dev: 240, upkeep: 5000, tech: 'f_agents', mult: 1.2 },
  { id: 'projects', name: 'Project workspaces', dev: 90, upkeep: 1000, tech: 'f_projects', mult: 1.02 },
  { id: 'collab', name: 'Zakelijke samenwerking', dev: 180, upkeep: 3000, tech: 'f_collab', mult: 1.02 },
  { id: 'privacy', name: 'Zakelijke privacy (SSO, geen training)', dev: 140, upkeep: 2500, tech: 'f_collab', mult: 1 }
];
D.levels = [
  { id: 'instant', name: 'Instant', tok: 0.45, skill: -0.1 }, { id: 'standard', name: 'Standard', tok: 1, skill: 0 },
  { id: 'medium', name: 'Medium', tok: 2.2, skill: 0.07, reason: true }, { id: 'high', name: 'High', tok: 4.5, skill: 0.13, reason: true },
  { id: 'xhigh', name: 'Extra High', tok: 9, skill: 0.18, reason: true }, { id: 'research', name: 'Extended Research', tok: 28, skill: 0.25, reason: true }
];

// ---------------- staff ----------------
D.roles = [
  { id: 'res', name: 'AI-researcher', sal: 85000 }, { id: 'ml', name: 'ML-engineer', sal: 80000 },
  { id: 'sw', name: 'Software-engineer', sal: 65000 }, { id: 'hw', name: 'Hardware-engineer', sal: 75000 },
  { id: 'chip', name: 'Chiparchitect', sal: 110000 }, { id: 'hpc', name: 'HPC-engineer', sal: 85000 },
  { id: 'dct', name: 'Datacentertechnicus', sal: 48000 }, { id: 'data', name: 'Data-engineer', sal: 62000 },
  { id: 'mkt', name: 'Marketing', sal: 52000 }, { id: 'sales', name: 'Sales', sal: 58000 },
  { id: 'mgr', name: 'Manager', sal: 95000 }, { id: 'fin', name: 'Financieel specialist', sal: 70000 },
  { id: 'sec', name: 'Securityspecialist', sal: 82000 }, { id: 'annot', name: 'Annotator', sal: 28000 }
];
D.firstNames = ['Sanne', 'Daan', 'Lotte', 'Milan', 'Emma', 'Noah', 'Yara', 'Finn', 'Aisha', 'Lucas', 'Mei', 'Omar', 'Ingrid', 'Ravi', 'Sofia', 'Jonas', 'Lena', 'Kenji', 'Amara', 'Tobias', 'Nadia', 'Victor', 'Priya', 'Hugo', 'Zoë', 'Mateo', 'Freya', 'Ilias', 'Chen', 'Elif'];
D.lastNames = ['de Vries', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Okafor', 'Tanaka', 'Novak', 'Haddad', 'Kowalski', 'Singh', 'Lindqvist', 'Moreau', 'Rossi', 'Kim', 'Ivanova', 'Mensah', 'Costa', 'Schulz', 'Nakamura', 'Patel', 'Larsen', 'Dubois', 'Yilmaz'];

// ---------------- research tree ----------------
// cost in research points (RP); role = which staff generate it; pre = prerequisites; yr = earliest year
function R(id, name, cat, cost, pre, yr, fx, desc, role) { return { id: id, name: name, cat: cat, cost: cost, pre: pre || [], yr: yr || 2012, fx: fx || {}, desc: desc || '', role: role || 'res' }; }
D.research = [
  // architectures
  R('arch_lstm', 'Gated recurrente netwerken', 'Architecturen', 25, [], 2012, {}, 'Ontgrendelt LSTM en GRU.'),
  R('arch_attn', 'Attention-mechanismen', 'Architecturen', 160, ['arch_lstm'], 2014, { mult: { paramEff: 1.04 } }, 'Basis voor transformers.'),
  R('arch_transformer', 'Transformer', 'Architecturen', 600, ['arch_attn'], 2016, {}, 'Encoder-only en encoder-decoder.'),
  R('arch_decoder', 'Decoder-only schaalmodellen', 'Architecturen', 1500, ['arch_transformer'], 2017, {}, 'Generatieve taalmodellen die goed schalen.'),
  R('arch_moe', 'Mixture of Experts', 'Architecturen', 6000, ['arch_decoder', 'par_tensor'], 2019, {}, 'Veel parameters, weinig actieve compute.'),
  R('arch_ssm', 'State Space Models', 'Architecturen', 9000, ['arch_decoder'], 2021, {}, 'Lineaire contextkosten.'),
  R('arch_diffusion', 'Diffusiemodellen', 'Architecturen', 4000, ['arch_transformer'], 2019, {}, 'Beeld- en audiogeneratie.'),
  R('arch_hybrid', 'Hybride architecturen', 'Architecturen', 30000, ['arch_ssm', 'arch_moe'], 2024, {}, 'Combineert attention en SSM.'),
  R('arch_selfdesign', 'Zelfontworpen architecturen', 'Toekomst', 250000, ['arch_hybrid', 'ai_autoresearch'], 2027, { mult: { paramEff: 1.25 } }, 'AI ontwerpt nieuwe architecturen. Ontgrendelt toekomstige architectuurgeneraties.'),
  R('attn_mqa', 'Multi-query attention', 'Architecturen', 1200, ['arch_transformer'], 2018, {}, 'Kleinere KV-cache, goedkopere inferentie.'),
  R('attn_gqa', 'Grouped-query attention', 'Architecturen', 2500, ['attn_mqa'], 2021, {}, 'Bijna MHA-kwaliteit, veel kleinere KV-cache.'),
  R('attn_mla', 'Latent attention', 'Architecturen', 14000, ['attn_gqa'], 2023, {}, 'Gecomprimeerde KV-cache.'),
  R('attn_sparse', 'Sparse attention', 'Architecturen', 3500, ['arch_transformer'], 2019, {}, 'Goedkopere lange context.'),
  R('attn_linear', 'Lineaire attention', 'Architecturen', 5000, ['attn_sparse'], 2020, {}, 'Zeer goedkope context, lagere kwaliteit.'),
  R('pos_rope', 'Rotary positional encoding', 'Architecturen', 1800, ['arch_transformer'], 2020, {}, 'Betere positie-informatie.'),
  R('pos_alibi', 'ALiBi', 'Architecturen', 1600, ['arch_transformer'], 2021, {}, 'Goede extrapolatie naar langere context.'),
  R('pos_yarn', 'Context-extensie (YaRN)', 'Architecturen', 7000, ['pos_rope'], 2023, {}, 'Zeer lange contextvensters.'),
  R('act_gelu', 'GELU-activatie', 'Architecturen', 300, ['arch_attn'], 2016, {}, ''),
  R('act_swiglu', 'Gated linear units (SwiGLU)', 'Architecturen', 2200, ['act_gelu', 'arch_decoder'], 2020, {}, ''),
  // training
  R('opt_adam', 'Adaptieve optimizers (Adam)', 'Training', 40, [], 2012, {}, ''),
  R('opt_adamw', 'Ontkoppelde weight decay (AdamW)', 'Training', 500, ['opt_adam'], 2017, {}, ''),
  R('opt_lion', 'Lion optimizer', 'Training', 4000, ['opt_adamw'], 2023, {}, 'Minder geheugen voor optimizer-state.'),
  R('opt_muon', 'Orthogonale optimizers', 'Training', 18000, ['opt_lion'], 2025, {}, 'Merkbaar efficiëntere training.'),
  R('sched_cosine', 'Cosine learning-rate schedules', 'Training', 120, ['opt_adam'], 2014, {}, ''),
  R('sched_wsd', 'Warmup-Stable-Decay', 'Training', 6000, ['sched_cosine', 'arch_decoder'], 2024, {}, ''),
  R('prec_fp16', 'Mixed precision training', 'Training', 700, ['opt_adam'], 2016, { mult: { trainEff: 1.03 } }, 'Loss scaling maakt FP16 stabieler.'),
  R('prec_bf16', 'BF16 training', 'Training', 1500, ['prec_fp16'], 2019, {}, 'Stabiele 16-bit training (vereist ondersteunende GPU).'),
  R('prec_fp8', 'FP8 training', 'Training', 12000, ['prec_bf16'], 2023, {}, 'Vereist FP8-hardware.'),
  R('prec_fp4', 'FP4 training', 'Training', 45000, ['prec_fp8'], 2025, {}, 'Vereist FP4-hardware.'),
  R('par_data', 'Data parallelism', 'Training', 200, [], 2013, {}, 'Training over meerdere GPU’s.', 'ml'),
  R('par_tensor', 'Tensor parallelism', 'Training', 2000, ['par_data', 'arch_transformer'], 2018, {}, 'Model verdelen over GPU’s binnen een node.', 'ml'),
  R('par_pipeline', 'Pipeline parallelism', 'Training', 2500, ['par_data'], 2018, {}, 'Lagen verdelen over nodes.', 'ml'),
  R('par_zero', 'Sharded optimizer (ZeRO/FSDP)', 'Training', 3500, ['par_data', 'opt_adam'], 2019, {}, 'Optimizer-state verdelen.', 'ml'),
  R('par_expert', 'Expert parallelism', 'Training', 7000, ['arch_moe'], 2020, {}, 'Efficiënte MoE-training.', 'ml'),
  R('ckpt_act', 'Activation checkpointing', 'Training', 600, ['par_data'], 2016, {}, 'Minder geheugen, meer compute.', 'ml'),
  R('scaling_laws', 'Schaalwetten', 'Training', 3000, ['arch_decoder'], 2019, { mult: { trainEff: 1.05 }, forecast: true }, 'Betere voorspellingen van modelkwaliteit.'),
  R('flash_kernels', 'IO-bewuste attention kernels', 'Optimalisatie', 5000, ['arch_transformer', 'sw_engine'], 2021, { mult: { trainEff: 1.12, inferEff: 1.15 } }, '', 'ml'),
  // post-training
  R('pt_sft', 'Supervised fine-tuning', 'Post-training', 400, ['arch_lstm'], 2014, {}, ''),
  R('pt_lora', 'LoRA', 'Post-training', 3000, ['pt_sft', 'arch_transformer'], 2020, {}, 'Goedkope adapters.'),
  R('pt_qlora', 'QLoRA', 'Post-training', 4000, ['pt_lora', 'pt_quant'], 2023, {}, ''),
  R('pt_dpo', 'Preference optimization', 'Post-training', 5000, ['pt_sft', 'arch_decoder'], 2021, {}, 'Betere gebruikerservaring en veiligheid.'),
  R('pt_rl', 'Reinforcement learning voor reasoning', 'Post-training', 25000, ['pt_dpo', 'scaling_laws'], 2023, {}, 'Reasoningmodellen en intelligentieniveaus.'),
  R('pt_distill', 'Distillation', 'Post-training', 2000, ['pt_sft'], 2016, {}, 'Klein model leert van groot model.'),
  R('pt_prune', 'Pruning', 'Post-training', 1200, ['pt_sft'], 2016, {}, ''),
  R('pt_quant', 'Quantization', 'Post-training', 1500, ['arch_attn'], 2017, {}, 'INT8/INT4 inferentie.'),
  R('pt_merge', 'Model merging', 'Post-training', 6000, ['pt_lora'], 2023, {}, ''),
  R('pt_specdec', 'Speculative decoding', 'Post-training', 7000, ['pt_distill', 'arch_decoder'], 2023, {}, ''),
  R('pt_inferopt', 'Inferentie-optimalisatie', 'Optimalisatie', 4000, ['pt_quant', 'sw_engine'], 2021, { mult: { inferEff: 1.25 } }, 'Batching en kernels.', 'ml'),
  R('ai_autoresearch', 'Geautomatiseerd AI-onderzoek', 'Toekomst', 120000, ['pt_rl', 'f_agents'], 2026, { mult: { researchSpeed: 1.3 } }, 'Eigen modellen versnellen onderzoek.'),
  // data
  R('data_dedupe', 'Deduplicatie op schaal', 'Data', 250, [], 2013, {}, '', 'data'),
  R('data_filter', 'Kwaliteitsfilters', 'Data', 900, ['data_dedupe'], 2016, { mult: { dataEff: 1.05 } }, '', 'data'),
  R('data_annot', 'Annotatiepijplijnen', 'Data', 400, [], 2013, {}, 'Instructie- en voorkeursdata maken.', 'data'),
  R('data_synth', 'Synthetische data', 'Data', 8000, ['data_filter', 'pt_distill'], 2022, {}, 'Genereer trainingsdata met eigen modellen.', 'data'),
  R('data_curric', 'Curriculum learning', 'Data', 12000, ['data_synth'], 2024, { mult: { dataEff: 1.08 } }, '', 'data'),
  // platform
  R('f_files', 'Documentbegrip', 'Platform', 1500, ['arch_transformer'], 2019, {}, '', 'sw'),
  R('f_reasoning', 'Reasoning-interface', 'Platform', 3000, ['pt_rl'], 2023, {}, '', 'sw'),
  R('f_research', 'Deep research agents', 'Platform', 9000, ['f_reasoning', 'f_tools'], 2024, {}, '', 'sw'),
  R('f_tools', 'Function calling', 'Platform', 2500, ['arch_decoder'], 2021, {}, '', 'sw'),
  R('f_codeagent', 'Coding agents', 'Platform', 8000, ['f_tools'], 2023, {}, '', 'sw'),
  R('f_imagegen', 'Beeldgeneratie-product', 'Platform', 2000, ['arch_diffusion'], 2021, {}, '', 'sw'),
  R('f_voice', 'Spraakinterface', 'Platform', 3500, ['arch_transformer'], 2021, {}, '', 'sw'),
  R('f_vision', 'Beeldinvoer', 'Platform', 2000, ['arch_transformer'], 2021, {}, '', 'sw'),
  R('f_memory', 'Langetermijngeheugen', 'Platform', 3000, ['f_tools'], 2023, {}, '', 'sw'),
  R('f_computer', 'Computer use', 'Platform', 16000, ['f_codeagent', 'f_vision'], 2024, {}, '', 'sw'),
  R('f_agents', 'Custom agents', 'Platform', 9000, ['f_tools'], 2024, {}, '', 'sw'),
  R('f_projects', 'Workspaces', 'Platform', 1500, ['f_files'], 2022, {}, '', 'sw'),
  R('f_collab', 'Enterprise-samenwerking', 'Platform', 2500, ['f_projects'], 2022, {}, '', 'sw'),
  R('router', 'Modelrouter', 'Platform', 4000, ['arch_decoder'], 2021, {}, 'Automatisch het juiste model kiezen.', 'sw'),
  R('levels', 'Intelligentieniveaus', 'Platform', 5000, ['pt_rl'], 2023, {}, 'Meer inference compute per verzoek.', 'sw'),
  R('autolevel', 'Automatische niveaukeuze', 'Platform', 8000, ['levels', 'router'], 2024, {}, '', 'sw'),
  R('abuse_ml', 'Misbruikdetectie', 'Platform', 1800, ['arch_transformer'], 2019, {}, 'Minder fraude en misbruik op de API.', 'sec'),
  // software
  R('sw_framework', 'Eigen AI-framework', 'Software', 400, [], 2013, { mult: { trainEff: 1.04 } }, '', 'sw'),
  R('sw_engine', 'Training engine', 'Software', 2500, ['sw_framework', 'par_data'], 2017, { mult: { trainEff: 1.08 } }, '', 'sw'),
  R('sw_inference', 'Inference engine', 'Software', 3000, ['sw_engine'], 2019, { mult: { inferEff: 1.15 } }, '', 'sw'),
  R('sw_driver', 'GPU-drivers en compiler', 'Software', 9000, ['chip_gpu'], 2016, { mult: { chipEco: 1.4 } }, 'Ecosysteem voor eigen chips.', 'sw'),
  R('sw_dcos', 'Datacenter-besturingssoftware', 'Software', 6000, ['dc_build'], 2018, { mult: { uptime: 1.5, dcEff: 1.04 } }, '', 'sw'),
  R('cloud_platform', 'Cloudplatform', 'Cloud', 5000, ['sw_dcos'], 2018, {}, 'Verkoop instances, contracten en spot.', 'sw'),
  // hardware & chips
  R('hw_cluster', 'GPU-clustering', 'Hardware', 300, ['par_data'], 2013, { mult: { scale: 1.1 } }, 'Betere schaling over meerdere GPU’s.', 'hw'),
  R('chip_gpu', 'GPU-ontwerp', 'Halfgeleiders', 4000, ['hw_cluster'], 2014, {}, 'Ontwerp eigen GPU’s.', 'hw'),
  R('chip_accel', 'AI-accelerators', 'Halfgeleiders', 12000, ['chip_gpu', 'arch_transformer'], 2017, {}, '', 'hw'),
  R('chip_npu', 'NPU’s', 'Halfgeleiders', 6000, ['chip_accel'], 2018, {}, '', 'hw'),
  R('chip_cpu', 'CPU-ontwerp', 'Halfgeleiders', 6000, ['hw_cluster'], 2014, {}, '', 'hw'),
  R('chip_mem', 'Geheugenchips (HBM)', 'Geheugentechnologie', 15000, ['chip_gpu'], 2018, { mult: { memTech: 1.2 } }, '', 'hw'),
  R('chip_net', 'Netwerkchips', 'Netwerken', 8000, ['hw_cluster'], 2016, { mult: { scale: 1.15 } }, '', 'hw'),
  R('chip_asic', 'Custom ASIC’s', 'Halfgeleiders', 20000, ['chip_accel'], 2020, {}, '', 'hw'),
  R('chiplets', 'Chiplets', 'Halfgeleiders', 18000, ['chip_gpu'], 2019, {}, 'Betere yield bij grote chips.', 'hw'),
  R('pack_25d', '2.5D packaging', 'Halfgeleiders', 10000, ['chip_gpu'], 2016, {}, 'Vereist voor HBM.', 'hw'),
  R('pack_3d', '3D stacking', 'Halfgeleiders', 40000, ['pack_25d', 'chiplets'], 2023, {}, '', 'hw'),
  R('fab_build', 'Fabricage-expertise', 'Halfgeleiders', 30000, ['chip_gpu'], 2016, {}, 'Bouw eigen chipfabrieken.', 'hw'),
  R('fab_euv', 'EUV-lithografie', 'Halfgeleiders', 90000, ['fab_build'], 2019, { mult: { fabYield: 1.1 } }, 'Nodes onder 7 nm in eigen fabs.', 'hw'),
  R('fab_gaa', 'Gate-all-around transistors', 'Halfgeleiders', 200000, ['fab_euv'], 2024, { mult: { chipPerf: 1.08 } }, '', 'hw'),
  R('net_fabric', 'Hoge-bandbreedte fabrics', 'Netwerken', 5000, ['hw_cluster'], 2017, { mult: { scale: 1.12 } }, '', 'hpc'),
  // datacenters & energy
  R('dc_build', 'Datacenterontwerp', 'Datacenters', 1500, ['hw_cluster'], 2014, {}, 'Bouw eigen datacenters.', 'hpc'),
  R('cool_liquid', 'Vloeistofkoeling', 'Koeling', 6000, ['dc_build'], 2018, {}, '', 'hpc'),
  R('cool_immersion', 'Immersion cooling', 'Koeling', 20000, ['cool_liquid'], 2021, {}, '', 'hpc'),
  R('energy_solar', 'Zonne-energie op locatie', 'Energie', 4000, ['dc_build'], 2016, {}, '', 'hpc'),
  R('energy_battery', 'Batterijopslag', 'Energie', 7000, ['energy_solar'], 2019, {}, '', 'hpc'),
  R('energy_smr', 'Eigen energiecentrales (SMR)', 'Energie', 150000, ['energy_battery'], 2027, {}, '', 'hpc'),
  // exotic future
  R('quantum', 'Quantum computing', 'Toekomst', 400000, ['fab_gaa'], 2028, { mult: { researchSpeed: 1.1 } }, '', 'res'),
  R('neuromorphic', 'Neuromorphic computing', 'Toekomst', 300000, ['chip_asic', 'arch_ssm'], 2027, { mult: { inferEff: 1.4 } }, '', 'hw'),
  R('photonic', 'Photonic interconnects', 'Toekomst', 350000, ['chip_net', 'fab_gaa'], 2028, { mult: { scale: 1.3, energyEff: 1.2 } }, '', 'hw'),
  R('robotics', 'Robotica-foundation models', 'Toekomst', 200000, ['arch_hybrid', 'f_computer'], 2027, { robotics: true }, 'Nieuwe markt: robotica.', 'res'),
  R('agi', 'Algemene intelligentie (AGI)', 'Toekomst', 1.2e6, ['arch_selfdesign', 'ai_autoresearch'], 2030, { mult: { researchSpeed: 1.5, paramEff: 1.2 } }, 'Een technologische mijlpaal, geen einde.', 'res'),
  R('asi_1', 'Recursieve zelfverbetering', 'Toekomst', 4e6, ['agi'], 2032, { mult: { researchSpeed: 1.3, dataEff: 1.15 } }, '', 'res')
];

// ---------------- competitors ----------------
D.competitors = [
  { id: 'openfield', name: 'Openfield AI', sectors: ['ai', 'api'], cash: 1e6, aiBudget: 0.9, aggr: 0.8, price: 1.0, open: 0.1, focus: 'frontier', start: 2015, strength: 1.15 },
  { id: 'meridian', name: 'Meridian Labs', sectors: ['ai', 'api'], cash: 4e5, aiBudget: 0.9, aggr: 0.6, price: 1.05, open: 0.05, focus: 'safety', start: 2020, strength: 1.05 },
  { id: 'gigacore', name: 'Gigacore', sectors: ['ai', 'api', 'cloud', 'accel'], cash: 4e10, aiBudget: 0.05, aggr: 0.6, price: 0.9, open: 0.2, focus: 'scale', start: 2012, strength: 1.0, bigtech: true, otherRev: 2e8 },
  { id: 'nimbus', name: 'Nimbus Cloud', sectors: ['cloud', 'ai'], cash: 2e10, aiBudget: 0.03, aggr: 0.5, price: 0.95, open: 0.1, focus: 'cloud', start: 2012, strength: 0.85, bigtech: true, otherRev: 1.5e8 },
  { id: 'hexa', name: 'Hexa Research', sectors: ['ai', 'api'], cash: 2e5, aiBudget: 0.95, aggr: 0.5, price: 0.6, open: 0.95, focus: 'open', start: 2019, strength: 0.85 },
  { id: 'deepriver', name: 'DeepRiver', sectors: ['ai', 'api'], cash: 3e5, aiBudget: 0.95, aggr: 0.9, price: 0.35, open: 0.8, focus: 'efficient', start: 2022, strength: 0.95, effBonus: 1.6 },
  { id: 'quanta', name: 'Quanta Dynamics', sectors: ['ai', 'api'], cash: 1e6, aiBudget: 0.8, aggr: 0.5, price: 1.2, open: 0.0, focus: 'enterprise', start: 2018, strength: 0.75, entFocus: true },
  { id: 'lumen', name: 'Lumen Mobile', sectors: ['ai'], cash: 1.5e10, aiBudget: 0.02, aggr: 0.4, price: 0.8, open: 0.3, focus: 'consumer', start: 2012, strength: 0.7, bigtech: true, otherRev: 2.5e8 },
  { id: 'verdant', name: 'Verdant Systems', sectors: ['gpu'], cash: 2e9, aiBudget: 0.1, aggr: 0.7, price: 1.0, open: 0, focus: 'gpu', start: 2012, strength: 1.0, gpuBrand: 'Verdant', otherRev: 1.2e7 },
  { id: 'crimson', name: 'Crimson Micro', sectors: ['gpu'], cash: 8e8, aiBudget: 0.05, aggr: 0.6, price: 0.85, open: 0, focus: 'gpu', start: 2012, strength: 0.8, gpuBrand: 'Crimson', otherRev: 1.1e7 },
  { id: 'terrafab', name: 'TerraFab Semiconductor', sectors: ['foundry'], cash: 5e9, aiBudget: 0, aggr: 0.5, price: 1.0, open: 0, focus: 'foundry', start: 2012, strength: 1.0, otherRev: 4e7 },
  { id: 'sakura', name: 'Sakura Semi', sectors: ['foundry'], cash: 2e9, aiBudget: 0, aggr: 0.4, price: 0.9, open: 0, focus: 'foundry', start: 2012, strength: 0.75, otherRev: 1.5e7 }
];
D.modelSeriesNames = { openfield: 'Aurora', meridian: 'Sonnetta', gigacore: 'Gemma-X', nimbus: 'Cirrus', hexa: 'Hexaflow', deepriver: 'River', quanta: 'Q-Core', lumen: 'Lumi' };

// ---------------- process nodes (chips) ----------------
// nm, year available at foundries, density MTr/mm², wafer €, mask set €, base D0 defects/cm², power factor
D.nodes = [
  { nm: 28, yr: 2011, dens: 15, wafer: 3000, mask: 2e6, d0: 0.09, pw: 1.0, design: 3e7 },
  { nm: 20, yr: 2014, dens: 22, wafer: 4000, mask: 3e6, d0: 0.11, pw: 0.85, design: 5e7 },
  { nm: 16, yr: 2015, dens: 28, wafer: 5500, mask: 5e6, d0: 0.1, pw: 0.65, design: 8e7 },
  { nm: 10, yr: 2017, dens: 50, wafer: 6500, mask: 8e6, d0: 0.12, pw: 0.52, design: 1.3e8 },
  { nm: 7, yr: 2018, dens: 90, wafer: 9500, mask: 1.2e7, d0: 0.12, pw: 0.42, design: 2.2e8 },
  { nm: 5, yr: 2020, dens: 135, wafer: 16000, mask: 2e7, d0: 0.11, pw: 0.33, design: 3.5e8 },
  { nm: 3, yr: 2022, dens: 200, wafer: 20000, mask: 3.5e7, d0: 0.13, pw: 0.27, design: 5.5e8 },
  { nm: 2, yr: 2025, dens: 280, wafer: 30000, mask: 5e7, d0: 0.15, pw: 0.22, design: 8e8 }
];
D.memTypes = [
  { id: 'gddr5', name: 'GDDR5', yr: 2011, bwPer: 32, gbPer: 1, w: 3, cost: 12, pack: null },
  { id: 'gddr6', name: 'GDDR6', yr: 2018, bwPer: 64, gbPer: 2, w: 3, cost: 10, pack: null },
  { id: 'hbm2', name: 'HBM2', yr: 2016, bwPer: 300, gbPer: 8, w: 6, cost: 120, pack: 'pack_25d' },
  { id: 'hbm3', name: 'HBM3', yr: 2022, bwPer: 820, gbPer: 16, w: 9, cost: 260, pack: 'pack_25d' },
  { id: 'hbm3e', name: 'HBM3e', yr: 2024, bwPer: 1200, gbPer: 36, w: 11, cost: 450, pack: 'pack_25d' },
  { id: 'hbm4', name: 'HBM4', yr: 2026, bwPer: 2000, gbPer: 48, w: 13, cost: 600, pack: 'pack_25d' }
];
D.chipTypes = { gpu: { name: 'GPU', tech: 'chip_gpu' }, accel: { name: 'AI-accelerator', tech: 'chip_accel', tensorMul: 1.5, fp32Mul: 0.2 }, npu: { name: 'NPU', tech: 'chip_npu', tensorMul: 1.3, fp32Mul: 0.1, edge: true }, asic: { name: 'Custom ASIC', tech: 'chip_asic', tensorMul: 1.9, fp32Mul: 0.05 } };

D.difficulties = {
  casual: { name: 'Casual', cash: 15000, priceMult: 0.85, compStr: 0.7, fail: 0.5, churn: 0.7, rate: 0.8, research: 1.3, train: 1.3, events: 0.7, board: false, demand: 1.25 },
  normal: { name: 'Normal', cash: 5000, priceMult: 1, compStr: 1, fail: 1, churn: 1, rate: 1, research: 1, train: 1, events: 1, board: 'soft', demand: 1 },
  realistic: { name: 'Realistic', cash: 5000, priceMult: 1.1, compStr: 1.2, fail: 1.3, churn: 1.2, rate: 1.2, research: 0.85, train: 0.9, events: 1.2, board: 'hard', demand: 0.9 },
  hardcore: { name: 'Hardcore', cash: 3000, priceMult: 1.2, compStr: 1.45, fail: 1.7, churn: 1.4, rate: 1.45, research: 0.7, train: 0.8, events: 1.4, board: 'hard', demand: 0.8 }
};
D.speeds = [0, 0.25, 0.5, 1.25, 2.5, 6.25, 25]; // days per real second
D.speedLabels = ['❚❚', '1×', '2×', '5×', '10×', '25×', '100×'];

/* Hardware engine: catalog, market prices, system builder, compute capacity, wear, energy */
(function () {
  var D = IT.D;

  // ---------- catalog ----------
  IT.allGpus = function (S) {
    var out = D.gpus.concat(S.hw.future || []);
    (S.chips.products || []).forEach(function (p) { if (p.gpu) out.push(p.gpu); });
    return out;
  };
  IT.gpu = function (S, id) {
    var c = S._gpuCache;
    if (!c || c.n !== (S.hw.future.length + S.chips.products.length)) {
      c = S._gpuCache = { n: S.hw.future.length + S.chips.products.length, m: {} };
      IT.allGpus(S).forEach(function (g) { c.m[g.id] = g; });
    }
    return c.m[id];
  };
  IT.releaseDay = function (g) { return g.day != null ? g.day : IT.dayOfYear(g.year) + 80; };
  IT.gpuAvailable = function (S, g) {
    if (g.own) return true;
    var rd = IT.releaseDay(g);
    return S.day >= rd && S.day < rd + 365 * 7;
  };
  IT.flopsAt = function (g, prec) {
    if (prec === 'fp32') return g.fp32 || g.fp16 * 0.25;
    if (prec === 'fp16') return g.fp16;
    if (prec === 'bf16') return g.bf16 ? g.fp16 : g.fp16 * 0.5; // emulated
    if (prec === 'fp8') return g.fp8 || g.fp16;
    if (prec === 'fp4') return g.fp4 || g.fp8 || g.fp16;
    return g.fp16;
  };
  IT.precSupported = function (g, prec) {
    if (prec === 'bf16') return !!g.bf16;
    if (prec === 'fp8') return g.fp8 > 0;
    if (prec === 'fp4') return g.fp4 > 0;
    return true;
  };

  // Future hardware: generated logically from the last generation, with diminishing returns
  IT.genFutureHardware = function (S) {
    var y = IT.yearOf(S.day);
    if (y <= 2026) return;
    S.hw.lastGen = S.hw.lastGen || 2026;
    while (S.hw.lastGen < y) {
      var ny = S.hw.lastGen + 1; S.hw.lastGen = ny;
      var all = IT.allGpus(S).filter(function (g) { return !g.own; });
      ['datacenter', 'consumer'].forEach(function (cls) {
        if (cls === 'consumer' && ny % 2) return;
        var prev = IT.maxBy(all.filter(function (g) { return g.cls === cls; }), function (g) { return g.year * 1000 + g.fp16; });
        var t = ny - 2026;
        var gain = 1 + 0.42 * Math.exp(-t / 22) * (S.tech.mult.chipPerf || 1) + (S.tech.has.photonic ? 0.06 : 0) + (S.tech.has.neuromorphic ? 0.03 : 0);
        var bwGain = 1 + 0.3 * Math.exp(-t / 25) * (S.tech.mult.memTech || 1);
        var gen = (S.hw.future.length / 2 | 0) + 1;
        var brand = IT.pick(S, ['Verdant', 'Verdant', 'Crimson', 'Tensora']);
        var g = {
          id: 'fut' + ny + cls[0], name: brand + (cls === 'consumer' ? ' GX ' + (60 + gen) + '90' : ' DC-' + String.fromCharCode(83 + (gen % 7)) + (100 * gen)),
          brand: brand, cls: cls, year: ny, fp32: prev.fp32 * gain, fp16: prev.fp16 * gain, fp8: prev.fp8 * gain, fp4: (prev.fp4 || prev.fp8 * 2) * gain,
          vram: Math.round(prev.vram * (cls === 'consumer' ? 1.15 : 1.25)), bw: prev.bw * bwGain,
          w: prev.w * (1.06 + 0.04 * Math.exp(-t / 10)) / (S.tech.mult.energyEff || 1), price: prev.price * (cls === 'consumer' ? 1.05 : 1.09),
          link: cls === 'consumer' ? 'pcie' : 'xlink7', rel: cls === 'consumer' ? 0.05 : 0.022, bf16: true, future: true
        };
        // new physical constraint: power density rises; above 3kW cards require liquid-cooled racks
        if (g.w > 2600) g.needLiquid = true;
        S.hw.future.push(g);
        IT.news(S, brand + ' kondigt ' + g.name + ' aan: ' + IT.fmtFlops(g.fp8 * 1e12) + ' FP8, ' + g.vram + ' GB.', 'info');
      });
    }
  };

  IT.priceIdx = function (S, cls) { return (S.hw.idx[cls === 'workstation' ? 'consumer' : cls === 'accel' ? 'datacenter' : cls] || 1); };
  IT.gpuPrice = function (S, g) {
    if (g.own) return g.price;
    var age = (S.day - IT.releaseDay(g)) / 365;
    var ageF = Math.max(0.42, 1 - Math.max(0, age) * 0.11);
    return g.price * ageF * IT.priceIdx(S, g.cls) * S.diff.priceMult * (S.supplier.discount || 1);
  };
  IT.usedPrice = function (S, g, cond) { return IT.gpuPrice(S, g) * 0.55 * (cond == null ? 1 : cond) * Math.max(0.25, 1 - Math.max(0, (S.day - IT.releaseDay(g)) / 365) * 0.06); };
  IT.ramModuleGB = function (S) { var y = IT.yearOf(S.day); return y < 2016 ? 16 : y < 2019 ? 32 : y < 2023 ? 64 : 128; };
  IT.ramPricePerGB = function (S) { return 7.5 * Math.pow(0.86, IT.yearFrac(S.day) - 2012) * (S.hw.idx.memory || 1); };
  IT.partAvail = function (S, p) { return !p.year || IT.yearOf(S.day) >= p.year; };
  // cloud rental price for one GPU-hour (market)
  IT.rentPrice = function (S, g) { return IT.gpuPrice(S, g) / (365 * 24 * 1.5) * 2.2 * (S.world.cloudIdx || 1) + g.w / 1000 * 0.12; };

  // ---------- building helpers ----------
  IT.bType = function (b) { return b.type === 'dc' ? { name: 'Datacenter', racks: true } : D.buildings.find(function (x) { return x.id === b.type; }); };
  IT.bLoc = function (b) { return D.locations.find(function (l) { return l.id === b.loc; }) || D.locations[0]; };
  IT.bCaps = function (S, b) {
    if (b.type === 'dc') {
      var c = D.cooling[b.cool];
      return { space: b.mw * 1200, kw: b.mw * 1000, racks: true, pue: c.pue, liquid: b.cool !== 'air', outage: b.backup ? 0.00004 : 0.0004, staff: 40 * b.mw, built: S.day >= b.ready };
    }
    var t = IT.bType(b);
    return { space: t.space, kw: t.kw, racks: t.racks, pue: b.type === 'home' ? 1.0 : 1.35, liquid: false, outage: t.outage, staff: t.staff, built: true };
  };
  IT.bUse = function (S, b) {
    var sp = 0, kw = 0;
    S.systems.forEach(function (s) { if (s.bld === b.id) { sp += s.space; kw += s.watts / 1000; } });
    return { space: sp, kw: kw };
  };

  // ---------- system builder ----------
  IT.validateBuild = function (S, spec, bldId) {
    var err = [], warn = [];
    var ch = D.chassis.find(function (c) { return c.id === spec.chassis; });
    var cpu = D.cpus.find(function (c) { return c.id === spec.cpu; });
    var g = spec.gpu ? IT.gpu(S, spec.gpu) : null;
    var n = spec.gpu ? Math.max(0, spec.ngpu | 0) : 0;
    var psu = D.psus.find(function (p) { return p.id === spec.psu; });
    var nic = D.nics.find(function (p) { return p.id === spec.nic; }) || D.nics[0];
    var st = D.storage.find(function (p) { return p.id === spec.storage; });
    if (!ch || !cpu || !psu || !st) { err.push('Kies behuizing/moederbord, CPU, voeding en opslag.'); return { ok: false, err: err, warn: warn, cost: 0 }; }
    [ch, cpu, nic, st].forEach(function (p) { if (!IT.partAvail(S, p)) err.push(p.name + ' is nog niet verkrijgbaar.'); });
    if (g && !IT.gpuAvailable(S, g)) err.push(g.name + ' is niet (meer) nieuw verkrijgbaar.');
    if (ch.sockets.indexOf(cpu.socket) < 0) err.push('Socket ' + cpu.socket + ' past niet op ' + ch.name + ' (' + ch.sockets.join('/') + ').');
    if (n > ch.slots) err.push(ch.name + ' heeft maar ' + ch.slots + ' GPU-slots.');
    if (g && (g.cls === 'datacenter' || g.cls === 'accel' || g.dcOnly) && ch.ff !== 'rack') err.push(g.name + ' vereist een serverbehuizing (passieve koeling, rack).');
    var lanesNeed = n * 16;
    if (n && !ch.xlinkBoard && cpu.lanes < n * 8) err.push('Te weinig PCIe-lanes: ' + cpu.lanes + ' beschikbaar, minimaal ' + n * 8 + ' nodig.');
    else if (n && !ch.xlinkBoard && cpu.lanes < lanesNeed) warn.push('PCIe-lanes beperkt (x8 per GPU): ~12% minder bandbreedte.');
    var modGB = IT.ramModuleGB(S);
    var ramMax = Math.min(cpu.ramMax, ch.ram * modGB);
    var ram = Math.max(8, spec.ram | 0);
    if (ram > ramMax) err.push('Maximaal ' + ramMax + ' GB RAM met deze CPU/behuizing.');
    var nst = Math.max(1, spec.nstorage | 0);
    var gw = g ? g.w * n : 0;
    var watts = gw + cpu.w + ram / 16 * 5 + st.w * nst + 60;
    if (psu.w < watts * 1.1) err.push('Voeding te zwak: ' + Math.round(watts) + ' W nodig (+10% marge), ' + psu.w + ' W beschikbaar.');
    else if (psu.w < watts * 1.3) warn.push('Voeding heeft weinig marge; hogere slijtage.');
    if (watts > ch.cool) err.push('Koeling onvoldoende: ' + Math.round(watts) + ' W warmte, behuizing koelt ' + ch.cool + ' W.');
    var link = g ? (ch.xlinkBoard || n <= 2 ? g.link : 'pcie') : 'pcie';
    if (g && g.link !== 'pcie' && link === 'pcie') warn.push('Zonder X-Board valt ' + g.name + ' terug op PCIe-communicatie.');
    if (g && n > 1 && g.cls === 'consumer' && n > 4) warn.push('Consumer-GPU’s schalen slecht boven 4 kaarten.');
    if (spec.chassis === 'hgx' && g && g.cls === 'consumer') err.push('X-Board accepteert alleen datacenter-GPU’s.');
    if (ram < (g ? g.vram * n : 8) * 0.5) warn.push('Weinig RAM t.o.v. VRAM: CPU-offloading en data-loading worden traag.');
    // building checks
    if (bldId) {
      var b = S.buildings.find(function (x) { return x.id === bldId; });
      if (!b) err.push('Locatie onbekend.');
      else {
        var cap = IT.bCaps(S, b), use = IT.bUse(S, b);
        if (!cap.built) err.push('Datacenter is nog in aanbouw.');
        if (ch.ff === 'rack' && !cap.racks) err.push(IT.bType(b).name + ' heeft geen serverracks.');
        if ((ch.needLiquid || (g && g.needLiquid)) && !cap.liquid) err.push('Dit systeem vereist vloeistofkoeling in een datacenter.');
        if (use.space + ch.space > cap.space) err.push('Geen fysieke ruimte meer in ' + b.name + '.');
        if (use.kw + watts / 1000 > cap.kw) err.push('Stroomlimiet van ' + b.name + ' (' + IT.fmtNum(cap.kw) + ' kW) overschreden.');
      }
    }
    var gpuCost = g ? IT.gpuPrice(S, g) * n : 0;
    var cost = gpuCost + ch.price + cpu.price * (ch.ff === 'rack' && ch.slots >= 8 ? 2 : 1) + ram * IT.ramPricePerGB(S) + st.price * nst + psu.price + nic.price;
    var vram = g ? g.vram * n : 0;
    return { ok: err.length === 0, err: err, warn: warn, cost: cost, watts: watts, link: link, vram: vram, ram: ram, space: ch.space, gpuCost: gpuCost, laneF: (n && !ch.xlinkBoard && cpu.lanes < lanesNeed) ? 0.88 : 1 };
  };

  IT.buildSystem = function (S, spec, bldId, opts) {
    var v = IT.validateBuild(S, spec, bldId);
    if (!v.ok) return { ok: false, msg: v.err[0] };
    var price = v.cost * (opts && opts.used ? 0.6 : 1);
    if (S.cash < price) return { ok: false, msg: 'Onvoldoende saldo (' + IT.eur(price) + ').' };
    var g = spec.gpu ? IT.gpu(S, spec.gpu) : null;
    // supply: datacenter GPUs may have lead times during shortages
    var lead = 0;
    if (g && !g.own && (g.cls === 'datacenter' || g.cls === 'accel')) lead = Math.round(7 + 50 * Math.max(0, 1.1 - S.world.chipSupply) * (S.supplier.priority ? 0.4 : 1));
    if (g && g.own) {
      var prod = S.chips.products.find(function (p) { return p.gpu === g; });
      if (!prod || prod.stock < spec.ngpu) return { ok: false, msg: 'Onvoldoende eigen chips op voorraad.' };
      prod.stock -= spec.ngpu;
    }
    IT.capex(S, price);
    var sys = {
      id: IT.uid(S, 's'), name: spec.name || ((g ? g.name.split(' ').slice(-2).join(' ') : 'CPU') + ' ×' + (spec.ngpu || 0)),
      spec: JSON.parse(JSON.stringify(spec)), bld: bldId, cond: opts && opts.used ? 0.75 : 1, bought: S.day, cost: price, book: price,
      watts: v.watts, vram: v.vram, link: v.link, space: v.space, laneF: v.laneF, assign: 'idle', broken: 0, ready: S.day + lead, used: !!(opts && opts.used)
    };
    S.systems.push(sys);
    S.stats.hwBought = (S.stats.hwBought || 0) + price;
    IT.founderXp(S, 'hw', 2 + Math.log10(1 + price / 1000));
    if (lead > 0) IT.news(S, sys.name + ' besteld — levering over ' + lead + ' dagen (chipaanbod ' + IT.pct(S.world.chipSupply) + ').', 'info');
    return { ok: true, sys: sys };
  };

  IT.sysGpu = function (S, s) { return s.spec.gpu ? IT.gpu(S, s.spec.gpu) : null; };
  IT.sysUsable = function (S, s) { return !s.broken && S.day >= s.ready; };
  IT.intraScale = function (S, n, link) {
    if (n <= 1) return 1;
    var o = (D.links[link] || D.links.pcie).ovh / (S.tech.mult.scale || 1);
    return 1 / (1 + o * (n - 1));
  };
  // peak FLOPS of a system at precision (no MFU)
  IT.sysFlops = function (S, s, prec) {
    var g = IT.sysGpu(S, s); if (!g) return 0.05e12;
    var n = s.spec.ngpu;
    var condF = s.cond > 0.6 ? 1 : 0.6 + (s.cond - 0.3) * 1.33;
    return IT.flopsAt(g, prec || 'fp16') * 1e12 * n * IT.intraScale(S, n, s.link) * s.laneF * Math.max(0.3, condF);
  };
  // multi-node scaling efficiency for distributed training
  IT.interScale = function (S, systems, comm) {
    if (systems.length <= 1) return 1;
    var nic = Math.min.apply(null, systems.map(function (s) { var x = D.nics.find(function (n) { return n.id === s.spec.nic; }); return x ? x.gbps : 1; }));
    var k = 0.25 / Math.sqrt(nic) * (comm || 1) / (S.tech.mult.scale || 1);
    return 1 / (1 + k * Math.pow(systems.length - 1, 0.6));
  };

  // inference throughput (tokens/s) of a system for a model; 0 if it does not fit
  IT.sysInferTps = function (S, s, m) {
    var g = IT.sysGpu(S, s); if (!g || !IT.sysUsable(S, s)) return 0;
    var bytes = IT.modelInferBytes(m);
    var need = m.params * bytes * 1.25 + 2e9;
    if (need > s.vram * 1e9) return 0;
    var n = s.spec.ngpu;
    var prec = bytes <= 0.5 ? 'fp4' : bytes <= 1 ? 'fp8' : 'fp16';
    var comp = IT.flopsAt(g, prec) * 1e12 * n * IT.intraScale(S, n, s.link) * 0.38 / (2 * m.active * (m.ctxCost || 1));
    var batch = Math.max(1, Math.min(96, (s.vram * 1e9 - m.params * bytes) / Math.max(1e6, m.kvPerTok * 2048)));
    var mem = g.bw * 1e9 * n * 0.75 / (m.active * bytes) * batch;
    return Math.min(comp, mem) * (S.tech.mult.inferEff || 1) * (m.speedMul || 1) * Math.max(0.4, s.cond);
  };

  // ---------- daily wear, failures, energy ----------
  IT.energyPrice = function (S, b) {
    var loc = IT.bLoc(b);
    var base = loc.energy * S.world.energyIdx;
    var c = S.energy;
    if (c.type === 'fixed' && S.day < c.until) base = c.price * loc.energy / 0.15;
    if (c.type === 'green') base *= 1.12;
    if (b.solar) base *= 0.82;
    if (b.battery) base *= 0.93;
    if (b.smr) base = Math.min(base, 0.035);
    return base * (b.type === 'home' ? 1.3 : 1);
  };
  IT.tickHardware = function (S) {
    var dct = IT.staffPower(S, 'dct'), maint = Math.min(1, 0.35 + dct * 0.08 / Math.max(1, S.systems.length / 20));
    var energyCost = 0, outageB = {};
    S.buildings.forEach(function (b) {
      var cap = IT.bCaps(S, b);
      if (cap.built && IT.chance(S, cap.outage * S.diff.fail * (S.world.gridStress || 1))) {
        outageB[b.id] = true;
        IT.news(S, 'Stroomuitval in ' + b.name + '.', 'bad');
      }
    });
    S.systems.forEach(function (s) {
      var b = S.buildings.find(function (x) { return x.id === s.bld; });
      if (!b) return;
      var cap = IT.bCaps(S, b), use = IT.bUse(S, b);
      var load = s.assign === 'idle' ? 0.15 : 1;
      if (s.broken) { s.broken--; load = 0.05; if (!s.broken) IT.news(S, s.name + ' is gerepareerd.', 'info'); }
      energyCost += s.watts * load * 24 / 1000 * IT.energyPrice(S, b) * cap.pue;
      if (!IT.sysUsable(S, s)) return;
      // wear
      var heat = use.kw > cap.kw * 0.9 ? 1.6 : 1;
      if (b.type === 'home' && use.kw > 1.6) heat *= 1.3;
      s.cond = Math.max(0.2, s.cond - 0.00028 * load * heat * (1.25 - maint * 0.6));
      var g = IT.sysGpu(S, s);
      var pf = (g ? g.rel : 0.03) / 365 * Math.max(1, s.spec.ngpu * 0.6) * (1.6 - s.cond) * heat * S.diff.fail * load;
      if (outageB[s.bld] && s.assign !== 'idle') { s.outage = true; }
      if (IT.chance(S, pf)) {
        s.broken = Math.round(IT.rrange(S, 4, 14) * (1.3 - maint * 0.6));
        var rc = (g ? IT.gpuPrice(S, g) * 0.3 : 200);
        IT.spend(S, 'maintenance', rc);
        S.stats.failures = (S.stats.failures || 0) + 1;
        IT.news(S, 'Hardwaredefect: ' + s.name + ' (' + IT.eur(rc) + ' reparatie, ' + s.broken + ' dagen).', 'bad');
      }
    });
    IT.spend(S, 'energy', energyCost);
    S.stats.energyDay = energyCost;
    // deliveries
    S.systems.forEach(function (s) { if (s.ready === S.day) IT.news(S, s.name + ' is geleverd en geïnstalleerd.', 'good'); });
    // market price indices drift towards demand
    var hype = S.world.hype;
    S.hw.idx.datacenter = IT.lerp(S.hw.idx.datacenter, (0.75 + 0.45 * hype) / Math.max(0.5, S.world.chipSupply), 0.01);
    S.hw.idx.consumer = IT.lerp(S.hw.idx.consumer, (0.9 + 0.15 * hype) / Math.max(0.6, Math.sqrt(S.world.chipSupply)), 0.01);
    S.hw.idx.memory = IT.lerp(S.hw.idx.memory || 1, 1 / Math.max(0.5, S.world.chipSupply), 0.01);
  };
  IT.repairSystem = function (S, s) { // pay to repair a worn system back to 0.95
    var g = IT.sysGpu(S, s); var c = (g ? IT.gpuPrice(S, g) * s.spec.ngpu : 300) * 0.25 * Math.max(0, 0.95 - s.cond);
    if (S.cash < c) return { ok: false, msg: 'Onvoldoende saldo.' };
    IT.spend(S, 'maintenance', c); s.cond = Math.max(s.cond, 0.95); return { ok: true, cost: c };
  };
  IT.sysValue = function (S, s) {
    var g = IT.sysGpu(S, s);
    return ((g ? (g.own ? g.price * 0.5 : IT.usedPrice(S, g, s.cond)) * s.spec.ngpu : 0) + s.cost * 0.08 * Math.max(0.2, 1 - (S.day - s.bought) / 1460));
  };
  IT.sellSystem = function (S, s) {
    if (s.assign !== 'idle') return { ok: false, msg: 'Systeem is in gebruik (' + s.assign + ').' };
    var v = IT.sysValue(S, s);
    S.cash += v; S.fin.m.assetSales = (S.fin.m.assetSales || 0) + v;
    var loss = s.book - v; if (loss > 0) IT.spend(S, 'writeoff', 0); // book loss handled via book value removal
    S.fin.m.bookLoss = (S.fin.m.bookLoss || 0) + (s.book - v);
    S.systems = S.systems.filter(function (x) { return x !== s; });
    return { ok: true, value: v };
  };
  IT.monthlyDepreciation = function (S) {
    var tot = 0;
    S.systems.forEach(function (s) { var d = Math.min(s.book - s.cost * 0.1, s.cost * 0.9 / 48); if (d > 0) { s.book -= d; tot += d; } });
    S.buildings.forEach(function (b) { if (b.capex && b.book > 0) { var d = Math.min(b.book, b.capex / 240); b.book -= d; tot += d; } });
    (S.fabs || []).forEach(function (f) { if (f.book > 0 && S.day >= f.ready) { var d = Math.min(f.book, f.capex / 180); f.book -= d; tot += d; } });
    return tot;
  };

  // quick templates for convenient buying
  IT.templates = function (S) {
    var y = IT.yearOf(S.day), out = [];
    var avail = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g) && !g.own; });
    var bestBy = function (cls) { return IT.maxBy(avail.filter(function (g) { return cls.indexOf(g.cls) >= 0; }), function (g) { return g.fp16 / IT.gpuPrice(S, g) + g.year * 0.001; }); };
    var cons = bestBy(['consumer', 'workstation']);
    var dc = IT.maxBy(avail.filter(function (g) { return g.cls === 'datacenter'; }), function (g) { return g.fp16 + g.vram * 3; });
    var srvCpu = y >= 2023 ? 'cs128' : y >= 2020 ? 'cs64' : y >= 2017 ? 'cs32' : 'cs16';
    var deskCpu = y >= 2017 ? 'c16d' : 'c4';
    var nicBest = D.nics.filter(function (n) { return IT.partAvail(S, n); }).pop().id;
    var stor = y >= 2020 ? 'nvme8' : y >= 2018 ? 'hdd16' : 'hdd2';
    if (cons) {
      out.push({ label: 'Desktop + 1× ' + cons.name, spec: { chassis: y >= 2017 ? 'tower' : 'tower', cpu: deskCpu, ram: 32, gpu: cons.id, ngpu: 1, storage: stor, nstorage: 1, psu: cons.w > 400 ? 'p1200' : 'p650', nic: 'n1' } });
      if (y >= 2012) out.push({ label: 'Workstation + 4× ' + cons.name, spec: { chassis: 'wtower', cpu: y >= 2017 ? 'c16d' : 'c8', ram: 128, gpu: cons.id, ngpu: 4, storage: stor, nstorage: 2, psu: cons.w * 4 > 1500 ? 'p3600' : cons.w * 4 > 900 ? 'p2000' : 'p1200', nic: y >= 2012 ? 'n10' : 'n1' } });
    }
    if (dc && y >= 2014) {
      var big = y >= 2020 ? 'hgx' : y >= 2016 ? 'srv4u' : 'srv2u';
      var ch = D.chassis.find(function (c) { return c.id === big; });
      var n = ch.slots;
      var w = dc.w * n + 800;
      var psu = D.psus.find(function (p) { return p.w >= w * 1.25; }) || D.psus[D.psus.length - 1];
      out.push({ label: ch.name + ' + ' + n + '× ' + dc.name, spec: { chassis: big, cpu: srvCpu, ram: Math.min(2048, dc.vram * n * 2), gpu: dc.id, ngpu: n, storage: stor, nstorage: 4, psu: psu.id, nic: nicBest }, rack: true });
      if (y >= 2024 && dc.cls === 'datacenter' && dc.vram >= 140) {
        out.push({ label: 'Rack-scale 72× ' + dc.name, spec: { chassis: 'rackscale', cpu: 'cs128', ram: 18432 > 6144 * 2 ? 6144 : 6144, gpu: dc.id, ngpu: 72, storage: 'nvme8', nstorage: 16, psu: 'p150k', nic: nicBest }, rack: true });
      }
    }
    return out;
  };
})();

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

/* Dataset engine: market, collection, cleaning, dedupe, annotation, synthetic data, merging, selling, storage */
(function () {
  var D = IT.D;
  var bytesPerTok = { image: 60, audio: 40, video: 200 };
  var domBase = { text: 3e9, science: 4e8, code: 6e8, math: 1.5e8, image: 3e8, audio: 1e8, video: 1e8, multi: 8e8, reason: 5e7, tool: 2e7, agent: 1e7, business: 2e8, instruct: 3e7, pref: 1e7 };
  var domYear = { reason: 2019, tool: 2021, agent: 2023, instruct: 2016, pref: 2019, video: 2016 };
  var names = { text: ['WebCrawl', 'OpenText', 'BookCorpus-NL', 'NewsArchive'], science: ['ArxivDump', 'SciPapers', 'PubLit'], code: ['CodeHub Mirror', 'StackScrape', 'RepoCorpus'], math: ['MathProofs', 'OlympiadSet', 'MathWeb'], image: ['ImageNet-X', 'PhotoPairs', 'CaptionedWeb'], audio: ['SpeechHours', 'PodcastCorpus'], video: ['ClipArchive', 'VideoNarratives'], multi: ['PolyglotWeb', 'TransCorpus'], reason: ['ChainSet', 'LogicTraces'], tool: ['ToolCalls', 'APITraces'], agent: ['AgentTrajectories', 'WorkflowLogs'], business: ['FinDocs', 'LegalCorpus', 'SupportTickets'], instruct: ['InstructPairs', 'DialogSFT'], pref: ['PrefPairs', 'HumanRankings'] };

  IT.dsStorageTB = function (ds) { return ds.tokens * (bytesPerTok[ds.dom] || 4) / 1e12; };
  IT.genDataMarket = function (S) {
    var y = IT.yearFrac(S.day), out = [];
    D.domains.forEach(function (dom) {
      if (domYear[dom] && y < domYear[dom]) return;
      var n = IT.rint(S, 1, 2);
      for (var i = 0; i < n; i++) {
        var scale = domBase[dom] * Math.pow(10, 0.22 * (y - 2012)) * Math.exp(IT.gauss(S) * 0.6);
        var q = IT.clamp(0.35 + IT.rnd(S) * 0.55, 0.2, 0.95);
        var tok = Math.round(scale * (1.2 - q * 0.6));
        var price = tok / 1e9 * (40 + 900 * q * q) * (dom === 'instruct' || dom === 'pref' || dom === 'agent' ? 25 : dom === 'business' ? 6 : 1) * (S.world.dataIdx || 1);
        out.push({ id: IT.uid(S, 'dm'), name: IT.pick(S, names[dom]) + ' ' + Math.floor(y) + '-' + IT.rint(S, 1, 99), dom: dom, tokens: tok, q: q, div: IT.clamp(0.4 + IT.rnd(S) * 0.5, 0, 1), con: IT.clamp(IT.rnd(S) * 0.25 * (1 - q), 0, 0.4), rel: IT.clamp(q + IT.gauss(S) * 0.1, 0.2, 0.98), price: price, license: IT.chance(S, 0.3) ? 'monthly' : 'once', seller: IT.pick(S, ['DataVault', 'Corpus Partners', 'OpenData Coop', 'LabelForge', 'Archivum']) });
      }
    });
    S.dataMarket = out;
  };
  IT.buyDataset = function (S, offer) {
    var up = offer.license === 'monthly' ? offer.price * 0.12 : offer.price;
    if (S.cash < up) return { ok: false, msg: 'Onvoldoende saldo.' };
    IT.spend(S, 'data', up);
    var ds = { id: IT.uid(S, 'd'), name: offer.name, dom: offer.dom, tokens: offer.tokens, q: offer.q, div: offer.div, con: offer.con, rel: offer.rel, source: 'gekocht', monthly: offer.license === 'monthly' ? offer.price * 0.12 : 0, legal: 0, created: S.day, resellable: offer.license !== 'monthly' && IT.chance(S, 0.5) };
    S.datasets.push(ds);
    S.dataMarket = S.dataMarket.filter(function (o) { return o !== offer; });
    IT.founderXp(S, 'neg', 1);
    return { ok: true, ds: ds };
  };
  IT.dataPower = function (S) { return 1 + IT.staffPower(S, 'data') * 0.6 + S.founder.sk.ai * 0.02; };
  IT.dataOps = {
    collect: { name: 'Verzamelen (crawlen)', costB: 12, speedB: 0.6, desc: 'Verzamel eigen ruwe data. Lage kwaliteit, juridisch risico.' },
    clean: { name: 'Opschonen', costB: 8, speedB: 3, desc: 'Kwaliteit omhoog, ~20% tokens vervalt.' },
    dedupe: { name: 'Dedupliceren', costB: 4, speedB: 6, tech: 'data_dedupe', desc: 'Minder vervuiling en herhaling, iets minder tokens.' },
    filter: { name: 'Kwaliteitsfilter', costB: 10, speedB: 3, tech: 'data_filter', desc: 'Houdt de beste helft, sterke kwaliteitswinst.' },
    annotate: { name: 'Annoteren → instructiedata', costB: 0, speedB: 0, tech: 'data_annot', desc: 'Annotatoren maken instructie- of voorkeursparen.' },
    synth: { name: 'Synthetische data', costB: 0, speedB: 0, tech: 'data_synth', desc: 'Laat een eigen model data genereren.' }
  };
  // start a data processing job (runs on staff + generic compute, not on GPUs)
  IT.startDataJob = function (S, op, o) {
    var def = IT.dataOps[op]; o = o || {};
    if (def.tech && !IT.has(S, def.tech)) return { ok: false, msg: def.name + ' vereist onderzoek.' };
    var ds = o.ds ? S.datasets.find(function (x) { return x.id === o.ds; }) : null;
    if (op !== 'collect' && op !== 'synth' && op !== 'annotate' && !ds) return { ok: false, msg: 'Kies een dataset.' };
    if (ds && ds.busy) return { ok: false, msg: 'Dataset wordt al verwerkt.' };
    var tokens, cost, days, label;
    var pw = IT.dataPower(S);
    if (op === 'collect') {
      tokens = Math.max(1e8, +o.tokens || 1e9); cost = tokens / 1e9 * def.costB; days = tokens / (def.speedB * 1e9 * pw);
      label = 'Crawl ' + D.domainNames[o.dom || 'text'];
    } else if (op === 'annotate') {
      var ann = IT.staffPower(S, 'annot');
      tokens = Math.max(1e6, +o.tokens || 2e7);
      cost = tokens / 1e6 * (ann > 0 ? 25 : 90); // in-house vs outsourced
      days = tokens / ((ann > 0 ? ann * 4e5 : 3e5) + 2e5);
      label = 'Annotatie ' + (o.kind === 'pref' ? 'voorkeursdata' : 'instructiedata');
    } else if (op === 'synth') {
      var m = S.models.find(function (x) { return x.id === o.model; });
      if (!m) return { ok: false, msg: 'Kies een generatormodel.' };
      tokens = Math.max(1e8, +o.tokens || 1e9);
      var econ = m.econ || IT.modelEcon(S, m);
      cost = tokens / 1e6 * econ.costPerM * 1.2; days = Math.max(1, tokens / (econ.tps * 86400 * 4));
      label = 'Synthetisch: ' + D.domainNames[o.dom || 'reason'] + ' via ' + m.name;
    } else {
      tokens = ds.tokens; cost = tokens / 1e9 * def.costB; days = tokens / (def.speedB * 1e9 * pw); label = def.name + ': ' + ds.name;
    }
    if (S.cash < cost) return { ok: false, msg: 'Onvoldoende saldo (' + IT.eur(cost) + ').' };
    IT.spend(S, 'data', cost);
    if (ds) ds.busy = true;
    var job = { id: IT.uid(S, 'dj'), op: op, ds: ds && ds.id, o: o, tokens: tokens, days: Math.max(0.5, days), done: 0, cost: cost, label: label };
    S.dataJobs.push(job);
    return { ok: true, job: job };
  };
  IT.tickDataJobs = function (S) {
    S.dataJobs.slice().forEach(function (j) {
      j.done += 1;
      if (j.done < j.days) return;
      S.dataJobs = S.dataJobs.filter(function (x) { return x !== j; });
      IT.finishDataJob(S, j);
    });
  };
  IT.finishDataJob = function (S, j) {
    var ds = j.ds && S.datasets.find(function (x) { return x.id === j.ds; });
    if (ds) ds.busy = false;
    var o = j.o || {};
    IT.founderXp(S, 'ai', 1);
    switch (j.op) {
      case 'collect':
        var q = IT.clamp(0.3 + IT.rnd(S) * 0.2 + S.founder.sk.ai * 0.003, 0.2, 0.6);
        S.datasets.push({ id: IT.uid(S, 'd'), name: 'Eigen crawl ' + D.domainNames[o.dom || 'text'] + ' #' + (S.datasets.length + 1), dom: o.dom || 'text', tokens: j.tokens, q: q, div: 0.75, con: 0.15 + IT.rnd(S) * 0.1, rel: q, source: 'verzameld', monthly: 0, legal: 0.25, created: S.day, resellable: true });
        break;
      case 'clean': ds.q = ds.q + (1 - ds.q) * 0.22; ds.tokens *= 0.8; ds.con *= 0.8; ds.rel = Math.min(0.98, ds.rel + 0.06); ds.name = ds.name.replace(/( \(clean\))?$/, ' (clean)'); break;
      case 'dedupe': ds.con *= 0.4; ds.div = Math.min(1, ds.div + 0.06); ds.tokens *= 0.86; ds.q = Math.min(0.98, ds.q + 0.03); break;
      case 'filter': ds.tokens *= 0.5; ds.q = Math.min(0.98, ds.q + (1 - ds.q) * 0.4); ds.div *= 0.95; break;
      case 'annotate':
        var src = ds || null, kind = o.kind === 'pref' ? 'pref' : 'instruct';
        var aq = IT.clamp(0.55 + IT.staffSkill(S, 'annot') * 0.003 + (src ? (src.q - 0.5) * 0.3 : 0), 0.4, 0.97);
        S.datasets.push({ id: IT.uid(S, 'd'), name: (kind === 'pref' ? 'Voorkeursparen' : 'Instructieset') + ' #' + (S.datasets.length + 1), dom: kind, dom2: src ? src.dom : null, tokens: j.tokens, q: aq, div: 0.6, con: 0, rel: aq, source: 'geannoteerd', monthly: 0, legal: 0, created: S.day, resellable: true });
        break;
      case 'synth':
        var m = S.models.find(function (x) { return x.id === o.model; });
        var dom = o.dom || 'reason';
        var cat = { code: 'code', math: 'math', reason: 'reason', science: 'science', text: 'lang', instruct: 'instruct', tool: 'tool', agent: 'agentcode' }[dom] || 'general';
        var skill = m ? IT.modelSkill(S, m, cat) : 0;
        var sq = IT.clamp(0.3 + 0.5 * IT.sigmoid(4 * (skill - 0.3)), 0.25, 0.92);
        S.datasets.push({ id: IT.uid(S, 'd'), name: 'Synth-' + D.domainNames[dom] + ' (' + (m ? m.name : '?') + ')', dom: dom, tokens: j.tokens, q: sq, div: 0.45, con: 0.02, rel: sq * 0.95, source: 'synthetisch', synthetic: true, monthly: 0, legal: 0, created: S.day, resellable: true });
        break;
    }
    IT.news(S, 'Dataverwerking klaar: ' + j.label + '.', 'good');
  };
  IT.mergeDatasets = function (S, ids, name) {
    var ds = ids.map(function (id) { return S.datasets.find(function (x) { return x.id === id; }); }).filter(Boolean);
    if (ds.length < 2) return { ok: false, msg: 'Kies minimaal twee datasets.' };
    if (ds.some(function (x) { return x.busy; })) return { ok: false, msg: 'Een dataset is bezig.' };
    var mix = IT.dataMix(S, ids);
    var main = IT.maxBy(ds, function (x) { return x.tokens; });
    var nd = { id: IT.uid(S, 'd'), name: name || ('Mix ' + ds.map(function (x) { return x.name.split(' ')[0]; }).join('+')), dom: main.dom, dom2: (ds.find(function (x) { return x.dom !== main.dom; }) || {}).dom || null, tokens: mix.tokens, q: mix.q, div: Math.min(1, mix.div + 0.05), con: mix.con, rel: mix.rel, source: 'samengevoegd', monthly: IT.sum(ds, function (x) { return x.monthly || 0; }), legal: Math.max.apply(null, ds.map(function (x) { return x.legal || 0; })), created: S.day, resellable: ds.every(function (x) { return x.resellable; }) };
    S.datasets = S.datasets.filter(function (x) { return ids.indexOf(x.id) < 0; });
    S.datasets.push(nd);
    return { ok: true, ds: nd };
  };
  IT.datasetValue = function (S, ds) { return ds.tokens / 1e9 * (30 + 700 * ds.q * ds.q) * (ds.dom === 'instruct' || ds.dom === 'pref' || ds.dom === 'agent' ? 20 : 1) * (S.world.dataIdx || 1) * 0.6; };
  IT.sellDataset = function (S, ds, licenseOnly) {
    if (!ds.resellable) return { ok: false, msg: 'Licentie staat doorverkoop niet toe.' };
    if (ds.busy) return { ok: false, msg: 'Dataset is bezig.' };
    var v = IT.datasetValue(S, ds);
    if (licenseOnly) { ds.licensedOut = (ds.licensedOut || 0) + 1; ds.licIncome = (ds.licIncome || 0) + v * 0.03; IT.earn(S, 'data', v * 0.15); return { ok: true, value: v * 0.15 }; }
    IT.earn(S, 'data', v);
    S.datasets = S.datasets.filter(function (x) { return x !== ds; });
    return { ok: true, value: v };
  };
  IT.monthlyData = function (S) {
    var store = 0, lic = 0, licIn = 0;
    var tbPrice = 22 * Math.pow(0.88, IT.yearFrac(S.day) - 2012);
    S.datasets.forEach(function (ds) { store += IT.dsStorageTB(ds) * tbPrice; lic += ds.monthly || 0; licIn += ds.licIncome || 0; });
    IT.spend(S, 'storage', store); IT.spend(S, 'data', lic); IT.earn(S, 'data', licIn);
    // legal risk for scraped data
    S.datasets.forEach(function (ds) {
      if (ds.legal > 0 && IT.chance(S, ds.legal * 0.02 * (S.world.regulation || 1))) {
        var fine = Math.min(5e6, ds.tokens / 1e9 * 2000 + 5000);
        IT.spend(S, 'legal', fine); ds.legal = 0;
        IT.news(S, 'Auteursrechtclaim over "' + ds.name + '": schikking ' + IT.eur(fine) + '.', 'bad');
        S.rep.financial = Math.max(0, S.rep.financial - 1);
      }
    });
  };
})();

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

/* Company engine: founder, staff, projects & research, contracts, finance (loans, tax, investors, IPO, stock, board), patents, security */
(function () {
  var D = IT.D;

  // ---------- founder ----------
  IT.founderXp = function (S, sk, x) {
    var f = S.founder; f.xp[sk] = (f.xp[sk] || 0) + x;
    var nv = 8 + 92 * (1 - Math.exp(-f.xp[sk] / 600));
    if (Math.floor(nv / 10) > Math.floor(f.sk[sk] / 10)) IT.news(S, 'Oprichtersvaardigheid ' + IT.founderSkillNames[sk] + ' gestegen naar ' + Math.floor(nv) + '.', 'good');
    f.sk[sk] = nv;
  };
  IT.founderSkillNames = { ai: 'AI', hw: 'Hardware', mgmt: 'Management', fin: 'Financiën', neg: 'Onderhandelen', res: 'Onderzoek' };
  IT.founderTasks = { research: 'Onderzoek doen', engineer: 'Software bouwen', consult: 'Freelance consultancy', manage: 'Team leiden', sales: 'Sales & netwerken', data: 'Data verwerken' };

  // ---------- staff ----------
  IT.marketSalary = function (S, role, skill) {
    var r = D.roles.find(function (x) { return x.id === role; });
    var y = IT.yearFrac(S.day);
    var boom = role === 'res' || role === 'ml' ? 1 + Math.max(0, (S.world.hype - 0.5)) * 1.2 : 1;
    return r.sal * Math.pow(1.03, y - 2012) * (0.55 + skill / 70) * boom * IT.hqLoc(S).wage;
  };
  IT.hqLoc = function (S) { var b = IT.hqBuilding(S); return IT.bLoc(b); };
  IT.hqBuilding = function (S) { var order = ['campus', 'hq', 'lab', 'large', 'small', 'home']; for (var i = 0; i < order.length; i++) { var b = S.buildings.find(function (x) { return x.type === order[i]; }); if (b) return b; } return S.buildings[0]; };
  IT.staffCount = function (S) { return IT.sum(S.staff, function (e) { return e.count; }); };
  IT.officeCap = function (S) { return IT.sum(S.buildings, function (b) { return IT.bCaps(S, b).staff; }); };
  IT.genCandidate = function (S, role, rare) {
    var skill = IT.clamp(Math.round(25 + IT.rnd(S) * 45 + S.rep.employer * 0.15 + (rare ? 30 : 0)), 5, 99);
    var name = IT.pick(S, D.firstNames) + ' ' + IT.pick(S, D.lastNames);
    var traits = ['Snelle leerling', 'Teamspeler', 'Perfectionist', 'Visionair', 'Pragmaticus', 'Netwerker', 'Workaholic', 'Rustig'];
    return { id: IT.uid(S, 'c'), name: name, role: role, skill: skill, exp: Math.round(skill / 10 + IT.rnd(S) * 4), ask: Math.round(IT.marketSalary(S, role, skill) * (rare ? 1.6 : 1) * (0.9 + IT.rnd(S) * 0.25)), rare: !!rare, trait: IT.pick(S, traits) };
  };
  IT.refreshCandidates = function (S) {
    var n = 5 + Math.min(10, Math.floor(S.rep.employer / 10));
    S.candidates = [];
    for (var i = 0; i < n; i++) {
      var role = IT.pick(S, D.roles).id;
      S.candidates.push(IT.genCandidate(S, role, IT.chance(S, 0.03 + S.rep.employer / 2500)));
    }
  };
  IT.hire = function (S, cand, offer) {
    offer = offer || cand.ask;
    if (IT.staffCount(S) + 1 > IT.officeCap(S)) return { ok: false, msg: 'Geen werkplekken meer: huur een groter kantoor.' };
    var ratio = offer / cand.ask;
    var p = IT.clamp(0.25 + (ratio - 0.85) * 2.4 + (S.rep.employer - 50) / 150 + S.founder.sk.neg / 400, 0.02, 0.98);
    S.candidates = S.candidates.filter(function (c) { return c !== cand; });
    IT.founderXp(S, 'neg', 1); IT.founderXp(S, 'mgmt', 1);
    if (!IT.chance(S, p)) return { ok: false, msg: cand.name + ' wijst het aanbod af (kans was ' + IT.pct(p) + ').' };
    var e = { id: IT.uid(S, 'e'), name: cand.name, role: cand.role, skill: cand.skill, exp: cand.exp, sal: offer, morale: IT.clamp(60 + (ratio - 1) * 60, 20, 95), loyalty: 50, count: 1, rare: cand.rare, trait: cand.trait, hired: S.day };
    S.staff.push(e);
    IT.spend(S, 'recruiting', offer * 0.05);
    if (cand.rare) IT.news(S, 'Toptalent aangenomen: ' + cand.name + ' (' + IT.roleName(cand.role) + ', skill ' + cand.skill + ').', 'good');
    return { ok: true, e: e };
  };
  IT.roleName = function (id) { var r = D.roles.find(function (x) { return x.id === id; }); return r ? r.name : id; };
  IT.bulkHire = function (S, role, count) {
    count = Math.max(1, count | 0);
    if (IT.staffCount(S) + count > IT.officeCap(S)) return { ok: false, msg: 'Onvoldoende werkplekken (' + IT.staffCount(S) + '/' + IT.officeCap(S) + ').' };
    var skill = IT.clamp(Math.round(30 + S.rep.employer * 0.3 + IT.rnd(S) * 10), 10, 75);
    var sal = IT.marketSalary(S, role, skill);
    var fee = sal * count * 0.15;
    if (S.cash < fee) return { ok: false, msg: 'Wervingsbureau kost ' + IT.eur(fee) + '.' };
    IT.spend(S, 'recruiting', fee);
    var grp = S.staff.find(function (e) { return e.count > 1 && e.role === role && Math.abs(e.skill - skill) < 8; });
    if (grp) { grp.skill = (grp.skill * grp.count + skill * count) / (grp.count + count); grp.count += count; grp.sal = (grp.sal * (grp.count - count) + sal * count) / grp.count; }
    else S.staff.push({ id: IT.uid(S, 'e'), name: 'Team ' + IT.roleName(role), role: role, skill: skill, exp: 3, sal: sal, morale: 62, loyalty: 40, count: count, rare: false, trait: 'Team', hired: S.day });
    return { ok: true, fee: fee, skill: skill };
  };
  IT.fire = function (S, e, n) {
    n = Math.min(e.count, Math.max(1, n || e.count));
    var sev = e.sal / 12 * 2 * n;
    IT.spend(S, 'salaries', sev);
    e.count -= n;
    if (e.count <= 0) S.staff = S.staff.filter(function (x) { return x !== e; });
    S.staff.forEach(function (x) { x.morale = Math.max(0, x.morale - Math.min(10, 2 + n * 0.1)); });
    S.rep.employer = Math.max(0, S.rep.employer - Math.min(8, 0.3 + n * 0.05));
    return { ok: true, sev: sev };
  };
  IT.promote = function (S, e) { e.sal *= 1.15; e.morale = Math.min(100, e.morale + 15); e.loyalty = Math.min(100, e.loyalty + 12); e.skill = Math.min(100, e.skill + 1); e.title = (e.title || 0) + 1; return { ok: true }; };
  IT.trainStaff = function (S, e) {
    var c = 2500 * e.count * Math.pow(1.02, IT.yearFrac(S.day) - 2012);
    if (S.cash < c) return { ok: false, msg: 'Training kost ' + IT.eur(c) + '.' };
    IT.spend(S, 'training', c); e.skill = Math.min(100, e.skill + Math.max(0.5, 4 * (1 - e.skill / 110))); e.morale = Math.min(100, e.morale + 5); e.loyalty = Math.min(100, e.loyalty + 3);
    return { ok: true, cost: c };
  };
  IT.raise = function (S, e, pct) { e.sal *= 1 + pct; e.morale = Math.min(100, e.morale + pct * 80); return { ok: true }; };

  // aggregated productive power per role (recomputed daily)
  IT.computeStaffPower = function (S) {
    var pw = {}, cnt = IT.staffCount(S);
    var mgrCap = 6 * (1 + S.founder.sk.mgmt / 40) + (S.founder.task === 'manage' ? 10 : 0);
    S.staff.forEach(function (e) { if (e.role === 'mgr') mgrCap += e.count * 9 * e.skill / 50; });
    var mgmtF = cnt > mgrCap ? Math.pow(mgrCap / cnt, 0.5) : 1;
    var crowd = cnt > IT.officeCap(S) ? 0.7 : 1;
    var aiAssist = S.internal && S.internal.code ? (S.internal.gain || 0) : 0;
    S.staff.forEach(function (e) {
      var p = e.count * (e.skill / 50) * (0.5 + e.morale / 100) * mgmtF * crowd;
      if (e.role === 'sw' || e.role === 'ml') p *= 1 + aiAssist;
      pw[e.role] = (pw[e.role] || 0) + p;
    });
    var f = S.founder, fp = 0.9 + f.sk[{ research: 'res', engineer: 'ai', data: 'ai', manage: 'mgmt', sales: 'neg', consult: 'ai' }[f.task] || 'ai'] / 40;
    var roleOf = { research: 'res', engineer: 'sw', data: 'data', sales: 'sales' }[f.task];
    if (roleOf) pw[roleOf] = (pw[roleOf] || 0) + fp;
    S._founderRP = f.task === 'research' ? fp : 0; // the founder is a generalist researcher
    S._sp = pw; S._mgmtF = mgmtF; S._mgrCap = mgrCap;
  };
  IT.staffPower = function (S, role) { return (S._sp && S._sp[role]) || 0; };
  IT.staffSkill = function (S, role) { var es = S.staff.filter(function (e) { return e.role === role; }); var c = IT.sum(es, function (e) { return e.count; }); return c ? IT.sum(es, function (e) { return e.skill * e.count; }) / c : 0; };

  IT.tickStaff = function (S) {
    var wage = IT.hqLoc(S).wage, tot = 0;
    var overload = S._overload || {};
    var success = IT.clamp((S.fin.growth || 0) * 2, -1, 1);
    S.staff.slice().forEach(function (e) {
      tot += e.sal / 365 * e.count;
      var mkt = IT.marketSalary(S, e.role, e.skill) / wage;
      var target = 62 + (e.sal / Math.max(1, mkt * wage) - 1) * 70 + (S.rep.employer - 50) / 3 - (overload[e.role] || 0) * 25 + success * 6 - (S.fin.negDays > 0 ? 25 : 0) + (S._mgmtF < 0.8 ? -10 : 0);
      e.morale = IT.clamp(IT.lerp(e.morale, target, 0.02), 0, 100);
      e.loyalty = IT.clamp(e.loyalty + 0.01, 0, 100);
      var pq = 0.00025 * (1 + Math.max(0, 55 - e.morale) / 12) * (1 - e.loyalty / 160) * (e.rare ? 1.4 : 1);
      if (IT.chance(S, pq * Math.min(e.count, 50))) {
        var n = e.count > 1 ? Math.max(1, Math.round(e.count * 0.02)) : 1;
        e.count -= n;
        if (e.count <= 0) S.staff = S.staff.filter(function (x) { return x !== e; });
        if (e.rare || n > 3 || e.count === 0 && e.skill > 60) IT.news(S, (e.count > 0 ? n + ' medewerkers van ' + e.name : e.name) + ' (' + IT.roleName(e.role) + ') vertrekt.', 'warn');
        if (e.rare && e.role === 'res') { S.projects.forEach(function (p) { if (p.kind === 'research') p.done *= 0.9; }); IT.news(S, 'Vertrek van hoofdonderzoeker vertraagt lopende onderzoeksprojecten.', 'bad'); }
      }
    });
    IT.spend(S, 'salaries', tot * wage / IT.hqLoc(S).wage);
    S.rep.employer = IT.lerp(S.rep.employer, IT.clamp(40 + IT.sum(S.staff, function (e) { return e.morale * e.count; }) / Math.max(1, IT.staffCount(S)) * 0.4 + IT.bType(IT.hqBuilding(S)).prestige * 3, 0, 100), 0.003);
  };

  // ---------- projects (research, features, router, software) ----------
  IT.startResearch = function (S, id, secret) {
    var n = D.research.find(function (r) { return r.id === id; });
    if (!n) return { ok: false, msg: '?' };
    if (S.tech.has[id]) return { ok: false, msg: 'Al onderzocht.' };
    if (S.projects.some(function (p) { return p.ref === id; })) return { ok: false, msg: 'Al in uitvoering.' };
    if (n.pre.some(function (p) { return !S.tech.has[p]; })) return { ok: false, msg: 'Vereisten ontbreken.' };
    if (IT.yearFrac(S.day) < n.yr - 2) return { ok: false, msg: 'Wetenschap is hier nog niet aan toe (vanaf ~' + (n.yr - 2) + ').' };
    var early = Math.max(0, n.yr - IT.yearFrac(S.day));
    var cost = n.cost * (1 + early * 0.6) * (S.tech.dead[id] ? 1.5 : 1);
    S.projects.push({ id: IT.uid(S, 'p'), kind: 'research', ref: id, name: n.name, role: n.role, need: cost, done: 0, prio: 3, secret: !!secret, started: S.day, mat: n.cost * 4 });
    return { ok: true };
  };
  IT.startFeature = function (S, fid) {
    var f = D.features.find(function (x) { return x.id === fid; });
    if (!f || S.platform.feats[fid]) return { ok: false, msg: 'Al gebouwd.' };
    if (f.tech && !IT.has(S, f.tech)) return { ok: false, msg: 'Vereist onderzoek: ' + f.tech };
    if (S.projects.some(function (p) { return p.ref === fid; })) return { ok: false, msg: 'Al in ontwikkeling.' };
    S.projects.push({ id: IT.uid(S, 'p'), kind: 'feature', ref: fid, name: f.name, role: 'sw', need: f.dev, done: 0, prio: 3, mode: 'normal', started: S.day });
    return { ok: true };
  };
  IT.devModes = { fast: { name: 'Snel', speed: 1.6, debt: 0.35, cost: 1 }, normal: { name: 'Normaal', speed: 1, debt: 0.12, cost: 1 }, thorough: { name: 'Grondig', speed: 0.65, debt: 0.02, cost: 1.15 }, cheap: { name: 'Goedkoop', speed: 0.85, debt: 0.25, cost: 0.6 } };
  IT.startSoftware = function (S, kind, mode) {
    var defs = IT.softwareDefs;
    var d = defs[kind]; if (!d) return { ok: false, msg: '?' };
    if (d.tech && !IT.has(S, d.tech)) return { ok: false, msg: 'Vereist onderzoek.' };
    if (S.projects.some(function (p) { return p.ref === kind && p.kind === 'software'; })) return { ok: false, msg: 'Al in ontwikkeling.' };
    var cur = S.software[kind] || { v: 0 };
    S.projects.push({ id: IT.uid(S, 'p'), kind: 'software', ref: kind, name: d.name + ' v' + (cur.v + 1), role: 'sw', need: d.dev * Math.pow(1.4, cur.v), done: 0, prio: 3, mode: mode || 'normal', started: S.day });
    return { ok: true };
  };
  IT.softwareDefs = {
    router: { name: 'Modelrouter', dev: 90, tech: 'router', desc: 'Routeert verzoeken naar het goedkoopste geschikte model.' },
    infer: { name: 'Inference engine', dev: 140, tech: 'sw_inference', desc: '+6% inferentie-efficiëntie per versie.', fx: { inferEff: 0.06 } },
    train: { name: 'Training engine', dev: 160, tech: 'sw_engine', desc: '+5% trainingsefficiëntie per versie.', fx: { trainEff: 0.05 } },
    driver: { name: 'GPU-drivers & compiler', dev: 220, tech: 'sw_driver', desc: 'Ecosysteem voor eigen chips (+marktaandeel).', fx: { chipEco: 0.15 } },
    dcos: { name: 'Datacenter-OS', dev: 180, tech: 'sw_dcos', desc: 'Minder downtime, hogere bezetting.', fx: { uptime: 0.1 } },
    agentfw: { name: 'Agent framework', dev: 200, tech: 'f_agents', desc: 'Developer-ecosysteem: +API-aantrekkingskracht.', fx: { apiEco: 0.1 } },
    devtools: { name: 'Developer tools/SDK', dev: 80, tech: 'sw_framework', desc: 'Meer API-ontwikkelaars.', fx: { apiEco: 0.06 } },
    cloudos: { name: 'Cloudplatform-software', dev: 250, tech: 'cloud_platform', desc: 'Vereist voor grootschalige cloudverkoop.', fx: { cloudEff: 0.1 } }
  };
  IT.tickProjects = function (S) {
    var byRole = {};
    S.projects.forEach(function (p) { if (!p.paused) byRole[p.role] = (byRole[p.role] || 0) + p.prio; });
    var overload = {};
    var rpMult = 1.4 * S.diff.research * (S.tech.mult.researchSpeed || 1) * (IT.bType(IT.hqBuilding(S)).research || 1) * (1 + (S.internal && S.internal.research ? S.internal.gain || 0 : 0));
    var computeRP = IT.sum(S.systems.filter(function (s) { return s.assign === 'research' && IT.sysUsable(S, s); }), function (s) { return Math.sqrt(IT.sysFlops(S, s, 'fp16') / 1e15) * 3; });
    S.projects.slice().forEach(function (p) {
      if (p.paused) return;
      var pw = IT.staffPower(S, p.role) + (p.kind === 'research' && p.role !== 'res' ? (S._founderRP || 0) * 0.8 + IT.staffPower(S, 'res') * 0.25 : 0);
      if (p.role === 'hpc' && !IT.staffPower(S, 'hpc')) pw = IT.staffPower(S, 'hw') * 0.5 + IT.staffPower(S, 'res') * 0.2;
      var share = pw * p.prio / Math.max(1, byRole[p.role]);
      var rate = share * (p.kind === 'research' ? rpMult : 1) * (p.mode ? IT.devModes[p.mode].speed : 1);
      if (p.kind === 'research') rate += computeRP * p.prio / Math.max(1, byRole[p.role]);
      if (p.kind === 'research') { var mat = p.mat / Math.max(30, p.need / Math.max(0.1, rate)); IT.spend(S, 'research', mat); }
      p.done += rate; p.rate = rate;
      overload[p.role] = Math.max(overload[p.role] || 0, (byRole[p.role] - 6) / 10);
      if (p.done >= p.need) { S.projects = S.projects.filter(function (x) { return x !== p; }); IT.finishProject(S, p); }
    });
    S._overload = overload;
  };
  IT.finishProject = function (S, p) {
    if (p.kind === 'research') {
      var n = D.research.find(function (r) { return r.id === p.ref; });
      var roll = IT.rnd(S) * (1 + S.founder.sk.res / 200);
      var outcome;
      if (roll < 0.07) { outcome = 'fail'; p.done = p.need * 0.45; S.projects.push(p); IT.news(S, 'Onderzoek "' + n.name + '" mislukt; een deel van het werk blijft bruikbaar.', 'bad'); return; }
      if (roll < 0.1 && !S.tech.dead[p.ref]) { S.tech.dead[p.ref] = true; IT.news(S, 'Onderzoekslijn "' + n.name + '" bleek doodlopend. Een nieuwe aanpak kost 50% meer.', 'bad'); return; }
      outcome = roll < 0.25 ? 'small' : roll > 1.07 ? 'discovery' : roll > 0.95 ? 'breakthrough' : 'expected';
      IT.applyTech(S, n, outcome === 'small' ? 0.6 : outcome === 'breakthrough' ? 1.5 : 1);
      S.tech.out[p.ref] = outcome; S.tech.when[p.ref] = S.day;
      if (p.secret) S.tech.secret[p.ref] = true; else { S.rep.innovation = Math.min(100, S.rep.innovation + 0.6 + (outcome === 'breakthrough' ? 3 : 0)); S.world.spill = (S.world.spill || 0) + 0.002; }
      var lbl = { small: 'kleine verbetering', expected: 'verwacht resultaat', breakthrough: 'grote doorbraak!', discovery: 'onverwachte ontdekking!' }[outcome];
      IT.news(S, 'Onderzoek afgerond: ' + n.name + ' — ' + lbl + (p.secret ? ' (geheim)' : ''), outcome === 'small' ? 'info' : 'good');
      if (outcome === 'discovery') { var other = S.projects.find(function (x) { return x.kind === 'research'; }); if (other) other.done += other.need * 0.35; S.tech.mult.paramEff = (S.tech.mult.paramEff || 1) * 1.015; }
      IT.founderXp(S, 'res', 3 + Math.log10(n.cost));
      if (n.id === 'agi') IT.milestone(S, 'agi', 'AGI bereikt — de simulatie gaat door; nieuwe grenzen wachten.');
      if (n.id === 'arch_selfdesign') S.archGen = (S.archGen || 0) + 1;
    } else if (p.kind === 'feature') {
      S.platform.feats[p.ref] = true;
      S.software.debt = (S.software.debt || 0) + IT.devModes[p.mode || 'normal'].debt * 20;
      IT.news(S, 'Platformfunctie live: ' + p.name + '.', 'good');
    } else if (p.kind === 'software') {
      var cur = S.software[p.ref] || { v: 0 };
      cur.v++; cur.mode = p.mode; S.software[p.ref] = cur;
      S.software.debt = (S.software.debt || 0) + IT.devModes[p.mode || 'normal'].debt * 30;
      var d = IT.softwareDefs[p.ref];
      if (d.fx) for (var k in d.fx) S.tech.mult[k] = (S.tech.mult[k] || 1) * (1 + d.fx[k]);
      if (p.ref === 'router') { S.platform.router.built = true; S.platform.router.version = cur.v; S.platform.router.quality = IT.clamp(0.55 + 0.1 * cur.v - (p.mode === 'fast' ? 0.06 : 0) + (p.mode === 'thorough' ? 0.04 : 0), 0.5, 0.97); }
      if (p.ref === 'cloudos') S.cloud.platform = true;
      IT.news(S, 'Software opgeleverd: ' + p.name + '.', 'good');
    } else if (p.kind === 'refactor') {
      S.software.debt = Math.max(0, (S.software.debt || 0) - 40); IT.news(S, 'Refactoring afgerond: technische schuld verlaagd.', 'good');
    } else if (p.kind === 'chip') IT.chipPhaseDone(S, p);
  };
  IT.applyTech = function (S, n, strength) {
    S.tech.has[n.id] = true;
    if (n.fx.mult) for (var k in n.fx.mult) S.tech.mult[k] = (S.tech.mult[k] || 1) * (1 + (n.fx.mult[k] - 1) * strength);
    if (n.fx.robotics) S.world.robotics = true;
    // tokenizer techs unlock implicitly
    if (n.id === 'arch_attn') { S.tech.has.tok_bpe = true; }
    if (n.id === 'arch_transformer') { S.tech.has.tok_sp = true; }
    if (n.id === 'arch_decoder') { S.tech.has.tok_byte = true; }
  };
  IT.announceSecret = function (S, id) {
    if (!S.tech.secret[id]) return { ok: false };
    delete S.tech.secret[id];
    var lead = S.comps.filter(function (c) { return !c.dead && c.tech && c.tech[id]; }).length === 0;
    S.rep.innovation = Math.min(100, S.rep.innovation + (lead ? 4 : 1));
    S.world.spill = (S.world.spill || 0) + 0.003;
    IT.news(S, S.company.name + ' onthult geheim onderzoek: ' + D.research.find(function (r) { return r.id === id; }).name + (lead ? ' — de industrie is verrast.' : '.'), 'good');
    return { ok: true };
  };
  // patents
  IT.patentCost = function (S, id) { var n = D.research.find(function (r) { return r.id === id; }); return 15000 + Math.sqrt(n.cost) * 600; };
  IT.filePatent = function (S, id) {
    if (!S.tech.has[id]) return { ok: false, msg: 'Nog niet ontwikkeld.' };
    if (S.patents.some(function (p) { return p.tech === id; })) return { ok: false, msg: 'Al gepatenteerd.' };
    var rival = S.comps.find(function (c) { return !c.dead && c.tech && c.tech[id]; });
    var c = IT.patentCost(S, id); if (S.cash < c) return { ok: false, msg: 'Kost ' + IT.eur(c) + '.' };
    IT.spend(S, 'legal', c);
    S.patents.push({ id: IT.uid(S, 'pt'), tech: id, filed: S.day, granted: S.day + 240, contested: !!rival && IT.chance(S, 0.4), lic: 0 });
    if (S.tech.secret[id]) { delete S.tech.secret[id]; }
    return { ok: true };
  };
  IT.licensePatent = function (S, p) {
    if (S.day < p.granted) return { ok: false, msg: 'Nog niet verleend.' };
    var n = D.research.find(function (r) { return r.id === p.tech; });
    var takers = S.comps.filter(function (c) { return !c.dead && c.sectors.indexOf('ai') >= 0 || c.sectors.indexOf('gpu') >= 0; }).length;
    var fee = Math.sqrt(n.cost) * 140 * (1 + S.founder.sk.neg / 100);
    p.lic = (p.lic || 0) + 1; p.fee = (p.fee || 0) + fee;
    S.world.spill = (S.world.spill || 0) + 0.001;
    return { ok: true, fee: fee, takers: takers };
  };

  // ---------- contracts ----------
  var contractKinds = [
    { k: 'model', w: 5, names: ['Spamfilter', 'Klantenservice-AI', 'Sentimentanalyse', 'Documentclassificatie', 'Beeldherkenningsmodel', 'Programmeerassistent', 'Vertaalmodel', 'Medisch triagemodel', 'Juridische zoekassistent', 'Fraudedetectie'] },
    { k: 'data', w: 2, names: ['Dataset opschonen', 'Datalevering', 'Annotatiepakket'] },
    { k: 'compute', w: 2, names: ['Servercapaciteit verhuren', 'Renderfarm', 'Trainingscluster huren'] },
    { k: 'optimize', w: 1.5, names: ['Model optimaliseren', 'Inferentiekosten verlagen'] },
    { k: 'consult', w: 1.5, names: ['AI-adviesopdracht', 'Workshop machine learning'] },
    { k: 'enterprise', w: 1, names: ['Enterprise-licentie', 'Overheidsopdracht', 'Meerjarige samenwerking'] }
  ];
  var catFor = { 'Spamfilter': 'lang', 'Klantenservice-AI': 'instruct', 'Sentimentanalyse': 'lang', 'Documentclassificatie': 'lang', 'Beeldherkenningsmodel': 'vision', 'Programmeerassistent': 'code', 'Vertaalmodel': 'lang', 'Medisch triagemodel': 'science', 'Juridische zoekassistent': 'reliab', 'Fraudedetectie': 'reason' };
  IT.companyScale = function (S) { return Math.max(1, (S.fin.revRun || 0) / 3000 + IT.staffCount(S) * 0.5 + S.rep.innovation / 10); };
  IT.genContracts = function (S) {
    var scale = IT.companyScale(S), y = IT.yearFrac(S.day);
    var best = IT.maxBy(S.models.filter(function (m) { return m.status === 'ready' || m.status === 'released'; }), function (m) { return m.skills.general; });
    S.contracts.offers = S.contracts.offers.filter(function (o) { return o.expires > S.day; });
    var n = 3 + Math.min(4, Math.floor(scale / 20)) - S.contracts.offers.length;
    for (var i = 0; i < n; i++) {
      var kd = IT.weighted(S, contractKinds, function (x) { return x.w * (x.k === 'enterprise' ? (S.rep.reliability > 40 && scale > 40 ? 1 : 0) : 1) * (x.k === 'compute' ? (S.systems.length ? 1 : 0.2) : 1); });
      var name = IT.pick(S, kd.names);
      var mag = Math.pow(10, 0.08 * (y - 2012)) * Math.pow(scale, 0.55) * (0.6 + IT.rnd(S));
      var o = { id: IT.uid(S, 'k'), kind: kd.k, name: name, client: IT.pick(S, ['Brightbank', 'MediCore', 'Logistix', 'Gemeente Noordstad', 'RetailHub', 'Telcon', 'Insura', 'EduNet', 'AgriData', 'Shipwise', 'NovaPharma', 'CityGrid']), expires: S.day + 30, deadline: 0, pay: 0, pen: 0 };
      if (kd.k === 'model') {
        var cat = catFor[name] || 'lang';
        // clients judge on a task-appropriate benchmark generation, not on the frontier one
        var gen = IT.clamp(Math.round(IT.rrange(S, -0.4, 0.9) + Math.log10(scale) * 0.8 + (y - 2012) * 0.08), 0, Math.max(0, IT.benchGen(S, cat) - 2));
        var bs = best ? (IT.scoreFor(S, best.skills[cat], cat, gen) || 0) : 25;
        var req = IT.clamp(Math.round(bs + IT.rrange(S, -15, 22)), 15, 97);
        if (!best) req = IT.rint(S, 20, 40);
        else if (scale < 15 && gen <= 1 && IT.chance(S, 0.4)) req = IT.clamp(Math.min(req, Math.round(bs - IT.rint(S, 1, 10))), 10, 97);
        o.cat = cat; o.req = req; o.gen = gen; o.deadline = IT.rint(S, 40, 150); o.pay = Math.round(1200 * mag * (1 + req / 50)); o.pen = Math.round(o.pay * 0.3);
        if (cat === 'vision') o.pay = Math.round(o.pay * 1.3);
      } else if (kd.k === 'data') {
        o.dom = IT.pick(S, ['text', 'code', 'science', 'business', 'multi']); o.tokens = Math.round(2e8 * Math.pow(10, 0.18 * (y - 2012)) * (0.5 + IT.rnd(S))); o.q = IT.clamp(0.55 + IT.rnd(S) * 0.3, 0.5, 0.9);
        o.deadline = IT.rint(S, 30, 90); o.pay = Math.round(o.tokens / 1e9 * 900 * mag * o.q + 600); o.pen = Math.round(o.pay * 0.25);
      } else if (kd.k === 'compute') {
        o.tflops = Math.round(4 * Math.pow(10, 0.3 * (y - 2012)) * (0.5 + IT.rnd(S) * 2)); o.days = IT.rint(S, 20, 120);
        o.pay = Math.round(o.tflops * o.days * 0.06 * (1 + (S.world.cloudIdx || 1)) / Math.pow(1.25, y - 2012) * 3); o.deadline = 14; o.pen = Math.round(o.pay * 0.4);
      } else if (kd.k === 'optimize') {
        o.cat = 'general'; o.gen = Math.max(0, IT.benchGen(S, 'general') - 1); var bs2 = best ? IT.scoreFor(S, best.skills.general, 'general', o.gen) || 0 : 20; o.req = IT.clamp(Math.round(bs2 - IT.rrange(S, 5, 25)), 10, 90);
        o.maxCost = best ? +((best.econ || IT.modelEcon(S, best)).costPerM * IT.rrange(S, 0.25, 0.7)).toPrecision(2) : 1;
        o.deadline = IT.rint(S, 40, 120); o.pay = Math.round(2500 * mag); o.pen = Math.round(o.pay * 0.3);
      } else if (kd.k === 'consult') {
        o.days = IT.rint(S, 5, 20); o.pay = Math.round(o.days * 260 * (1 + S.founder.sk.ai / 40) * Math.pow(1.03, y - 2012)); o.deadline = o.days + 30; o.pen = 0;
      } else {
        o.cat = 'reliab'; o.gen = Math.max(0, IT.benchGen(S, 'reliab') - 1); var bs3 = best ? IT.scoreFor(S, best.skills.reliab, 'reliab', o.gen) || 0 : 20; o.req = IT.clamp(Math.round(bs3 + IT.rrange(S, -10, 10)), 20, 95);
        o.months = IT.rint(S, 6, 36); o.monthly = Math.round(8000 * mag * (name === 'Overheidsopdracht' ? 2 : 1)); o.pay = o.monthly; o.deadline = 60; o.pen = Math.round(o.monthly * 3);
        o.needSec = name === 'Overheidsopdracht' ? 3 : 0;
      }
      S.contracts.offers.push(o);
    }
  };
  IT.acceptContract = function (S, o) {
    if (S.contracts.active.length >= 3 + Math.floor(IT.staffPower(S, 'sales') + IT.staffCount(S) / 15)) return { ok: false, msg: 'Te veel lopende opdrachten voor je team.' };
    if (o.needSec && IT.staffPower(S, 'sec') < o.needSec) return { ok: false, msg: 'Overheid eist een securityteam (power ≥ ' + o.needSec + ').' };
    o.accepted = S.day; o.due = S.day + o.deadline;
    S.contracts.offers = S.contracts.offers.filter(function (x) { return x !== o; });
    S.contracts.active.push(o);
    if (o.kind === 'consult') { o.prevTask = S.founder.task; S.founder.task = 'consult'; o.left = o.days; }
    IT.founderXp(S, 'neg', 1);
    return { ok: true };
  };
  IT.contractEligible = function (S, o) {
    if (o.kind === 'model' || o.kind === 'enterprise') return S.models.filter(function (m) { return (m.status === 'ready' || m.status === 'released') && m.skills && (IT.scoreFor(S, m.skills[o.cat], o.cat, o.gen) || 0) >= o.req; });
    if (o.kind === 'optimize') return S.models.filter(function (m) { return (m.status === 'ready' || m.status === 'released') && m.skills && (IT.scoreFor(S, m.skills.general, 'general', o.gen) || 0) >= o.req && (m.econ || IT.modelEcon(S, m)).costPerM <= o.maxCost; });
    if (o.kind === 'data') return S.datasets.filter(function (d) { return !d.busy && d.dom === o.dom && d.tokens >= o.tokens && d.q >= o.q; });
    if (o.kind === 'compute') return S.systems.filter(function (s) { return s.assign === 'idle' && IT.sysUsable(S, s); });
    return [];
  };
  IT.deliverContract = function (S, o, ids) {
    if (o.kind === 'compute') {
      var sys = ids.map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(function (s) { return s && s.assign === 'idle'; });
      var tf = IT.sum(sys, function (s) { return IT.sysFlops(S, s, 'fp32') / 1e12; });
      if (tf < o.tflops) return { ok: false, msg: 'Onvoldoende capaciteit: ' + tf.toFixed(1) + ' / ' + o.tflops + ' TFLOPS (FP32).' };
      sys.forEach(function (s) { s.assign = 'contract:' + o.id; });
      o.running = true; o.end = S.day + o.days; o.sys = sys.map(function (s) { return s.id; });
      return { ok: true };
    }
    var el = IT.contractEligible(S, o);
    var pick = el.find(function (x) { return x.id === ids[0]; });
    if (!pick) return { ok: false, msg: 'Voldoet niet aan de eisen.' };
    if (o.kind === 'enterprise') { o.running = true; o.model = pick.id; o.end = S.day + o.months * 30; o.nextPay = S.day + 30; IT.earn(S, 'contracts', o.monthly); return { ok: true }; }
    IT.earn(S, 'contracts', o.pay);
    S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; });
    S.contracts.done++;
    S.rep.reliability = Math.min(100, S.rep.reliability + 0.8); S.rep.satisfaction = Math.min(100, S.rep.satisfaction + 0.3);
    IT.founderXp(S, 'ai', 2);
    IT.news(S, 'Opdracht "' + o.name + '" opgeleverd aan ' + o.client + ': +' + IT.eur(o.pay) + '.', 'good');
    IT.milestone(S, 'contract', 'Eerste opdracht opgeleverd');
    return { ok: true };
  };
  IT.tickContracts = function (S) {
    S.contracts.active.slice().forEach(function (o) {
      if (o.kind === 'consult') {
        if (S.founder.task === 'consult') o.left -= 1;
        if (o.left <= 0) { IT.earn(S, 'contracts', o.pay); S.founder.task = o.prevTask || 'research'; S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; }); S.contracts.done++; IT.founderXp(S, 'ai', 3); IT.news(S, 'Consultancy afgerond: +' + IT.eur(o.pay) + '.', 'good'); return; }
      }
      if (o.running && o.kind === 'compute') {
        var sys = o.sys.map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(Boolean);
        var tf = IT.sum(sys, function (s) { return IT.sysUsable(S, s) ? IT.sysFlops(S, s, 'fp32') / 1e12 : 0; });
        var frac = Math.min(1, tf / o.tflops);
        IT.earn(S, 'contracts', o.pay / o.days * frac);
        if (frac < 0.8 && IT.chance(S, 0.1)) { IT.spend(S, 'penalties', o.pay * 0.02); IT.news(S, 'SLA-boete voor ' + o.client + ': capaciteit onder contract.', 'bad'); }
        if (S.day >= o.end) { sys.forEach(function (s) { if (s.assign === 'contract:' + o.id) s.assign = 'idle'; }); S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; }); S.contracts.done++; IT.news(S, 'Computecontract met ' + o.client + ' afgerond.', 'good'); }
        return;
      }
      if (o.running && o.kind === 'enterprise') {
        if (S.day >= o.nextPay) {
          o.nextPay += 30;
          var m = S.models.find(function (x) { return x.id === o.model; });
          var ok = m && m.status !== 'retired' && (S.platform.failPaid || 0) < 0.05;
          if (ok) IT.earn(S, 'contracts', o.monthly); else { IT.spend(S, 'penalties', o.monthly * 0.5); IT.news(S, 'SLA geschonden bij ' + o.client + ' (beschikbaarheid/model).', 'bad'); }
        }
        if (S.day >= o.end) { S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; }); S.contracts.done++; IT.news(S, 'Meerjarig contract met ' + o.client + ' afgelopen.', 'info'); }
        return;
      }
      if (!o.running && S.day > o.due) {
        IT.spend(S, 'penalties', o.pen);
        S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; });
        S.contracts.failed++;
        S.rep.reliability = Math.max(0, S.rep.reliability - 3);
        IT.news(S, 'Deadline gemist voor "' + o.name + '": boete ' + IT.eur(o.pen) + '.', 'bad');
      }
    });
  };

  // ---------- finance ----------
  IT.creditLimit = function (S) {
    var assets = IT.totalAssets(S) - S.cash;
    return Math.max(4000, (S.fin.revRun || 0) * 12 * 0.4 + assets * 0.35) * Math.pow(S.fin.credit / 700, 2.2) - IT.sum(S.fin.loans, function (l) { return l.bal; });
  };
  IT.loanRate = function (S, months) { return (S.world.rate + 0.025 + Math.max(0, 760 - S.fin.credit) / 100 * 0.022 + (months > 36 ? 0.01 : 0)) * S.diff.rate * (1 - S.founder.sk.fin / 600); };
  IT.takeLoan = function (S, amount, months) {
    amount = Math.round(amount); months = months | 0;
    if (amount <= 0) return { ok: false, msg: 'Bedrag ongeldig.' };
    if (amount > IT.creditLimit(S)) return { ok: false, msg: 'Boven je kredietlimiet (' + IT.eur(IT.creditLimit(S)) + ').' };
    var r = IT.loanRate(S, months), mr = r / 12;
    var pay = amount * mr / (1 - Math.pow(1 + mr, -months));
    S.fin.loans.push({ id: IT.uid(S, 'l'), amt: amount, bal: amount, rate: r, months: months, left: months, pay: pay, missed: 0, taken: S.day });
    S.cash += amount;
    IT.founderXp(S, 'fin', 2);
    return { ok: true, pay: pay, rate: r };
  };
  IT.repayLoan = function (S, l, amt) {
    amt = Math.min(amt == null ? l.bal : amt, l.bal, Math.max(0, S.cash));
    if (amt <= 0) return { ok: false, msg: 'Onvoldoende saldo.' };
    S.cash -= amt; l.bal -= amt; S.fin.m.principal = (S.fin.m.principal || 0) + amt;
    if (l.bal < 1) { S.fin.loans = S.fin.loans.filter(function (x) { return x !== l; }); S.fin.credit = Math.min(850, S.fin.credit + 15); IT.news(S, 'Lening volledig afgelost.', 'good'); }
    else if (l.left > 0) { var mr = l.rate / 12; l.pay = l.bal * mr / (1 - Math.pow(1 + mr, -l.left)); }
    return { ok: true };
  };
  IT.totalAssets = function (S) {
    var hw = IT.sum(S.systems, function (s) { return s.book; });
    var b = IT.sum(S.buildings, function (x) { return x.book || 0; }) + IT.sum(S.buildings, function (x) { return x.deposit || 0; });
    var fabs = IT.sum(S.fabs, function (f) { return f.book || 0; });
    var inv = IT.inventoryValue ? IT.inventoryValue(S) : 0;
    var subs = IT.sum(S.comps.filter(function (c) { return c.owner === 'player' && !c.dead; }), function (c) { return c.val * 0.6; });
    return S.cash + hw + b + fabs + inv + subs + IT.sum(S.datasets, function (d) { return IT.datasetValue(S, d) * 0.3; });
  };
  IT.liabilities = function (S) { return IT.sum(S.fin.loans, function (l) { return l.bal; }) + Math.max(0, S.fin.taxDue || 0) + Math.max(0, -S.cash); };
  IT.valuation = function (S) {
    var f = S.fin;
    if (f.public) return f.price * f.shares;
    var run = (f.revRun || 0) * 12;
    var growth = IT.clamp(f.growth || 0, -0.5, 3);
    var margin = run > 0 ? IT.clamp((f.profitRun || 0) * 12 / run, -1, 0.6) : 0;
    var mult = IT.clamp(3 + growth * 8 + S.world.hype * 6 + margin * 6 + S.rep.innovation / 25, 1, 45);
    var tech = IT.sum(Object.keys(S.tech.has), function (id) { var n = D.research.find(function (r) { return r.id === id; }); return n ? n.cost * 6 : 0; });
    var mdl = IT.sum(S.models.filter(function (m) { return m.status === 'released'; }), function (m) { return Math.pow(10, 3.5 + m.skills.general * 2.5); });
    return Math.max(0, IT.totalAssets(S) - IT.liabilities(S) + run * mult + tech + mdl + IT.sum(S.platform.tiers || [], function () { return 0; }));
  };
  IT.founderShare = function (S) { return S.fin.founderShares / S.fin.shares; };

  IT.tickFinanceDaily = function (S) {
    var f = S.fin;
    if (S.cash < 0) {
      f.negDays = (f.negDays || 0) + 1;
      if (!S.flags.noBankrupt || S.cash > -1e8) IT.spend(S, 'interest', -S.cash * 0.18 / 365);
      if (f.negDays === 1) IT.alert(S, 'Negatief saldo! Activeer het noodplan of zoek financiering.', 'bad');
      var lim = { casual: 120, normal: 60, realistic: 40, hardcore: 25 }[S.diffName] || 60;
      if (S.diffName === 'custom') lim = 60;
      if (f.negDays > lim || S.cash < -Math.max(20000, IT.totalAssets(S) * 0.5 + 20000)) IT.bankrupt(S, 'Langdurig negatief saldo: de bank heeft het faillissement aangevraagd.');
    } else f.negDays = 0;
    f.daily.push(Math.round(S.cash)); if (f.daily.length > 180) f.daily.shift();
    if (f.public) IT.tickStock(S);
  };
  IT.bankrupt = function (S, why) {
    if (S.flags.gameOver || S.flags.noBankrupt) return;
    S.flags.gameOver = { d: S.day, why: why, kind: 'bankrupt' };
    S.history.push({ d: S.day, t: 'Faillissement: ' + why });
    IT.news(S, 'FAILLISSEMENT: ' + why, 'bad');
  };
  IT.monthClose = function (S) {
    var f = S.fin, m = f.m;
    // loans
    f.loans.slice().forEach(function (l) {
      var interest = l.bal * l.rate / 12;
      var principal = Math.min(l.bal, l.pay - interest);
      if (S.cash >= l.pay) {
        IT.spend(S, 'interest', interest); S.cash -= principal; m.principal = (m.principal || 0) + principal; l.bal -= principal; l.left--; l.missed = 0;
        if (l.bal < 1 || l.left <= 0) { S.fin.loans = S.fin.loans.filter(function (x) { return x !== l; }); f.credit = Math.min(850, f.credit + 20); IT.news(S, 'Lening afgelost.', 'good'); }
      } else {
        l.missed++; f.credit = Math.max(300, f.credit - 70); l.bal += interest + l.pay * 0.05;
        IT.news(S, 'Leningtermijn gemist! Kredietscore daalt.', 'bad');
        if (l.missed >= 3) IT.bankrupt(S, 'Wanbetaling op een lening (3 termijnen gemist).');
      }
    });
    var dep = IT.monthlyDepreciation(S);
    var rev = IT.sum(Object.values(m.rev)), cost = IT.sum(Object.values(m.cost));
    var ebit = rev - cost - dep;
    f.quarterProfit = (f.quarterProfit || 0) + ebit;
    var mon = IT.dateOf(S.day).getUTCMonth();
    var taxPaid = 0;
    if (mon % 3 === 0) {
      var q = f.quarterProfit; f.quarterProfit = 0;
      if (q < 0) f.lossCarry = (f.lossCarry || 0) - q;
      else { var taxable = Math.max(0, q - (f.lossCarry || 0)); f.lossCarry = Math.max(0, (f.lossCarry || 0) - q); taxPaid = taxable * IT.hqLoc(S).tax * (1 - S.founder.sk.fin / 800) * (1 - Math.min(0.3, IT.staffPower(S, 'fin') * 0.02)); IT.spend(S, 'tax', taxPaid); }
      if (f.public) IT.quarterEarnings(S, q);
    }
    var hist = { d: S.day - 1, rev: rev, cost: cost + taxPaid, dep: dep, profit: rev - cost - dep - taxPaid, cash: S.cash, revCat: m.rev, costCat: m.cost, capex: m.capex || 0, val: 0, users: S.platform.stats ? S.platform.stats.users : 0 };
    f.hist.push(hist); if (f.hist.length > 600) f.hist.splice(0, f.hist.length - 600);
    var last3 = f.hist.slice(-3), prev3 = f.hist.slice(-15, -12);
    f.revRun = IT.sum(last3, function (h) { return h.rev; }) / Math.max(1, last3.length);
    f.profitRun = IT.sum(last3, function (h) { return h.profit; }) / Math.max(1, last3.length);
    var prevRun = prev3.length ? IT.sum(prev3, function (h) { return h.rev; }) / prev3.length : 0;
    f.growth = prevRun > 1000 ? f.revRun / prevRun - 1 : (f.revRun > 2000 ? 1 : 0);
    f.val = IT.valuation(S); hist.val = f.val;
    f.m = { rev: {}, cost: {} };
    // credit drifts toward fundamentals
    var health = (S.cash > 0 ? 30 : -60) + (f.profitRun > 0 ? 30 : -20) + Math.min(60, Math.log10(1 + f.revRun) * 10);
    f.credit = IT.clamp(IT.lerp(f.credit, 580 + health, 0.06), 300, 850);
    S.rep.financial = IT.lerp(S.rep.financial, IT.clamp(50 + (f.profitRun > 0 ? 20 : -15) + (S.cash > 0 ? 10 : -30) + (f.credit - 600) / 8, 0, 100), 0.15);
    IT.boardMonthly(S);
    IT.genInvestorOffers(S);
  };

  // ---------- investors ----------
  IT.roundNames = ['Pre-seed', 'Seed', 'Series A', 'Series B', 'Series C', 'Series D', 'Series E', 'Late stage'];
  IT.genInvestorOffers = function (S) {
    var f = S.fin; if (f.public) { f.offers = []; return; }
    f.offers = (f.offers || []).filter(function (o) { return o.exp > S.day; });
    if (f.offers.length >= 2) return;
    var r = f.rounds.length;
    var users = S.platform.stats ? S.platform.stats.users : 0;
    var traction = Math.max(f.revRun || 0, users * 0.3, S.models.some(function (m) { return m.status === 'released'; }) ? 800 : 0, S.contracts.done * 300);
    var need = [500, 5000, 80000, 800000, 4e6, 2e7, 6e7, 1.5e8][Math.min(7, r)];
    if (traction < need * (0.7 + IT.rnd(S) * 0.6)) return;
    if (!IT.chance(S, 0.35 + S.world.hype * 0.4)) return;
    var val = Math.max(IT.valuation(S), traction * 12 * (4 + S.world.hype * 10)) * (0.7 + IT.rnd(S) * 0.6);
    var pct = IT.clamp(0.1 + IT.rnd(S) * 0.15, 0.08, 0.28);
    var amt = val * pct / (1 - pct);
    var names = ['Sequoia Pines Capital', 'Blue Harbor Ventures', 'Atlas Growth', 'Northwind Partners', 'Lighthouse Fund', 'Quantum Leap VC', 'Meridian Sovereign Fund', 'Founders Circle'];
    f.offers.push({ id: IT.uid(S, 'io'), round: IT.roundNames[Math.min(7, r)], investor: IT.pick(S, names), amount: Math.round(amt), pre: Math.round(val), pct: pct, board: r >= 1 && IT.chance(S, 0.7), target: 0.6 + IT.rnd(S) * 1.2, exp: S.day + 45 });
  };
  IT.acceptInvestment = function (S, o) {
    var f = S.fin;
    var price = o.pre / f.shares;
    var newShares = Math.round(o.amount / price);
    f.shares += newShares;
    f.investors.push({ name: o.investor, shares: newShares, round: o.round, board: o.board, target: o.target, day: S.day });
    if (o.board) f.boardSeats++;
    S.cash += o.amount; f.m.equityIn = (f.m.equityIn || 0) + o.amount;
    f.rounds.push({ name: o.round, amount: o.amount, pre: o.pre, d: S.day, investor: o.investor });
    f.offers = f.offers.filter(function (x) { return x !== o; });
    f.boardConf = Math.max(f.boardConf, 65);
    S.rep.financial = Math.min(100, S.rep.financial + 4);
    IT.founderXp(S, 'fin', 5); IT.founderXp(S, 'neg', 3);
    IT.news(S, o.investor + ' investeert ' + IT.eur(o.amount) + ' (' + o.round + ', pre-money ' + IT.eur(o.pre) + ').', 'good');
    IT.milestone(S, 'invest', 'Eerste investeringsronde: ' + o.round);
    return { ok: true };
  };
  IT.negotiateInvestment = function (S, o, bump) {
    var p = IT.clamp(Math.exp(-bump * 4) * (0.7 + S.founder.sk.neg / 150) * (0.6 + S.world.hype * 0.6), 0.03, 0.95);
    IT.founderXp(S, 'neg', 2);
    if (IT.chance(S, p)) { o.pre = Math.round(o.pre * (1 + bump)); o.amount = Math.round(o.pre * o.pct / (1 - o.pct)); o.negotiated = true; return { ok: true, msg: 'Akkoord! Nieuwe pre-money: ' + IT.eur(o.pre) + '.' }; }
    S.fin.offers = S.fin.offers.filter(function (x) { return x !== o; });
    return { ok: false, msg: o.investor + ' trekt zich terug (kans was ' + IT.pct(p) + ').' };
  };
  IT.boardMonthly = function (S) {
    var f = S.fin; if (!f.boardSeats) return;
    var invs = f.investors.filter(function (i) { return i.board; });
    var target = IT.sum(invs, function (i) { return i.target; }) / Math.max(1, invs.length);
    var perf = (f.growth || 0) - target / 4 + (f.profitRun > 0 ? 0.1 : -0.05) + (S.cash > 0 ? 0.05 : -0.3);
    f.boardConf = IT.clamp(f.boardConf + perf * 12 - (S.flags.scandal && S.day - S.flags.scandal < 60 ? 6 : 0), 0, 100);
    if (f.boardConf < 25 && IT.chance(S, 0.3)) IT.news(S, 'De raad van bestuur is ontevreden en eist een winstgevender koers.', 'warn');
    if (f.boardConf < 12 && IT.founderShare(S) < 0.5) {
      if (S.diff.board === 'hard') {
        S.flags.gameOver = { d: S.day, why: 'De raad van bestuur heeft je ontslagen als CEO.', kind: 'fired' };
        S.history.push({ d: S.day, t: 'Ontslagen als CEO door de raad van bestuur.' });
        IT.news(S, 'Je bent ontslagen als CEO door de raad van bestuur.', 'bad');
      } else if (S.diff.board === 'soft' && !S.flags.boardForced) {
        S.flags.boardForced = S.day; S.platform.marketing *= 0.5;
        S.projects.forEach(function (p) { if (p.kind === 'research' && p.prio > 1) p.prio--; });
        f.boardConf = 30;
        IT.news(S, 'De raad dwingt bezuinigingen af: marketing gehalveerd, onderzoek minder prioriteit.', 'bad');
      }
    }
  };
  // ---------- stock market ----------
  IT.canIPO = function (S) {
    var f = S.fin, r = [];
    if (f.public) r.push('Al beursgenoteerd.');
    if (IT.valuation(S) < 1.5e9) r.push('Waardering ≥ €1,5 mld (nu ' + IT.eur(IT.valuation(S)) + ').');
    if ((f.revRun || 0) * 12 < 8e7) r.push('Jaaromzet ≥ €80 mln.');
    if (S.day < 4 * 365) r.push('Bedrijf moet ≥ 4 jaar bestaan.');
    if (S.cash < 2e6) r.push('€2 mln saldo voor IPO-kosten.');
    return r;
  };
  IT.doIPO = function (S) {
    var r = IT.canIPO(S); if (r.length) return { ok: false, msg: r[0] };
    var f = S.fin, val = IT.valuation(S) * (0.85 + S.world.hype * 0.4);
    var newShares = Math.round(f.shares * 0.18);
    var price = val / f.shares;
    var raised = newShares * price;
    IT.spend(S, 'fees', raised * 0.05);
    f.shares += newShares; f.public = true; f.price = price; f.ipoDay = S.day; f.ipoPrice = price; f.priceHist = [price]; f.expEPS = 0;
    S.cash += raised; f.m.equityIn = (f.m.equityIn || 0) + raised;
    IT.news(S, S.company.name + ' gaat naar de beurs! Opbrengst ' + IT.eur(raised) + ', marktkapitalisatie ' + IT.eur(price * f.shares) + '.', 'good');
    IT.milestone(S, 'ipo', 'Beursgang');
    return { ok: true, raised: raised };
  };
  IT.fundamentalPrice = function (S) {
    var f = S.fin, run = (f.revRun || 0) * 12, prof = (f.profitRun || 0) * 12;
    var v = run * IT.clamp(3 + (f.growth || 0) * 10 + S.world.hype * 5, 1, 30) + Math.max(0, prof) * 12 + IT.totalAssets(S) * 0.5 - IT.liabilities(S);
    return Math.max(0.01, v / f.shares);
  };
  IT.tickStock = function (S) {
    var f = S.fin, fund = IT.fundamentalPrice(S);
    var drift = Math.log(fund / f.price) * 0.01 + (S.world.marketMood || 0) * 0.002;
    f.price = Math.max(0.01, f.price * Math.exp(drift + IT.gauss(S) * 0.018 * (S.world.vol || 1)));
    if (S.day % 7 === 0) { f.priceHist.push(f.price); if (f.priceHist.length > 260) f.priceHist.shift(); }
  };
  IT.quarterEarnings = function (S, q) {
    var f = S.fin, exp = f.expProfit == null ? q : f.expProfit;
    var surprise = (q - exp) / Math.max(1e5, Math.abs(exp));
    f.price *= Math.exp(IT.clamp(surprise * 0.12, -0.25, 0.25));
    f.expProfit = q * (1 + Math.max(0, f.growth || 0) * 0.5);
    f.investorConf = IT.clamp((f.investorConf || 60) + surprise * 15, 0, 100);
    IT.news(S, 'Kwartaalcijfers: winst ' + IT.eur(q) + ' vs verwachting ' + IT.eur(exp) + ' → aandeel ' + (surprise >= 0 ? '+' : '') + IT.pct(IT.clamp(surprise * 0.12, -0.25, 0.25)) + '.', surprise >= 0 ? 'good' : 'bad');
    if (f.dividend > 0) { var pay = f.dividend * f.shares; if (S.cash > pay) { S.cash -= pay; f.m.dividends = (f.m.dividends || 0) + pay; var own = f.dividend * f.founderShares; S.founder.wealth = (S.founder.wealth || 0) + own; f.price *= 1.005; } }
  };
  IT.buyback = function (S, amount) {
    var f = S.fin; if (!f.public) return { ok: false, msg: 'Alleen na beursgang.' };
    if (S.cash < amount) return { ok: false, msg: 'Onvoldoende saldo.' };
    var px = f.price * 1.03, n = Math.min(Math.floor(amount / px), f.shares - f.founderShares - 1);
    S.cash -= n * px; f.shares -= n; f.price *= 1 + n / f.shares * 0.5; f.m.buyback = (f.m.buyback || 0) + n * px;
    return { ok: true, n: n };
  };
  IT.issueShares = function (S, pct) {
    var f = S.fin; if (!f.public) return { ok: false, msg: 'Alleen na beursgang.' };
    var n = Math.round(f.shares * pct), px = f.price * 0.96;
    f.shares += n; S.cash += n * px; f.m.equityIn = (f.m.equityIn || 0) + n * px; f.price *= 1 - pct * 0.6;
    return { ok: true, raised: n * px };
  };

  // ---------- acquisitions ----------
  IT.acqPrice = function (S, c) { return Math.max(1e5, c.val * 1.35); };
  IT.acquire = function (S, c, integrate) {
    if (c.dead || c.owner === 'player') return { ok: false, msg: 'Niet beschikbaar.' };
    var price = IT.acqPrice(S, c);
    if (S.cash < price) return { ok: false, msg: 'Overname kost ' + IT.eur(price) + '.' };
    IT.capex(S, price);
    c.owner = 'player'; c.acquired = S.day;
    var integ = price * 0.08; IT.spend(S, 'integration', integ);
    // talent & technology transfer
    var heads = Math.round(Math.min(2000, c.staff || 20));
    [['res', 0.3], ['ml', 0.2], ['sw', 0.3], ['hw', c.sectors.indexOf('gpu') >= 0 ? 0.3 : 0.05], ['sales', 0.1]].forEach(function (r) { var n = Math.round(heads * r[1]); if (n > 0) S.staff.push({ id: IT.uid(S, 'e'), name: c.name + ' ' + IT.roleName(r[0]), role: r[0], skill: 45 + c.strength * 10, exp: 5, sal: IT.marketSalary(S, r[0], 50), morale: 45, loyalty: 25, count: n, rare: false, trait: 'Overgenomen', hired: S.day }); });
    var gained = [];
    D.research.forEach(function (n) { if (!S.tech.has[n.id] && c.techLevel >= n.yr - 2012 + 1 && n.pre.every(function (p) { return S.tech.has[p]; }) && gained.length < 4) { IT.applyTech(S, n, 1); gained.push(n.name); } });
    if (integrate && S.platform.founded) {
      var tot = IT.sum(Object.values(c.users || {}));
      var t = S.platform.tiers.find(function (x) { return x.price > 0; }) || S.platform.tiers[0];
      if (t) D.segments.forEach(function (sg) { S.platform.aware[sg.id] = Math.min(0.98, (S.platform.aware[sg.id] || 0) + 0.15); });
      c.dead = true; c.integrated = true; c.users = {}; S._coCache = null;
      IT.news(S, S.company.name + ' integreert ' + c.name + ': ' + IT.fmtNum(tot) + ' gebruikers migreren.', 'good');
    } else IT.news(S, S.company.name + ' neemt ' + c.name + ' over voor ' + IT.eur(price) + '. Het wordt een dochterbedrijf.', 'good');
    S.staff.forEach(function (e) { e.morale = Math.max(0, e.morale - 3); });
    IT.milestone(S, 'acq', 'Eerste overname: ' + c.name);
    return { ok: true, gained: gained };
  };

  // ---------- emergency plan ----------
  IT.emergency = function (S, action) {
    var r = { ok: true, msg: '' };
    switch (action) {
      case 'layoff':
        var n0 = IT.staffCount(S);
        S.staff.slice().forEach(function (e) { var k = Math.ceil(e.count * 0.3); if (e.count === 1 && IT.chance(S, 0.7)) return; IT.fire(S, e, k); });
        r.msg = (n0 - IT.staffCount(S)) + ' medewerkers ontslagen.'; break;
      case 'sellhw':
        var v = 0; S.systems.filter(function (s) { return s.assign === 'idle'; }).forEach(function (s) { var x = IT.sellSystem(S, s); if (x.ok) v += x.value; });
        r.msg = 'Ongebruikte hardware verkocht voor ' + IT.eur(v) + '.'; break;
      case 'stopresearch': S.projects.forEach(function (p) { if (p.kind === 'research') p.paused = true; }); r.msg = 'Alle onderzoek gepauzeerd.'; break;
      case 'raiseprices': S.platform.tiers.forEach(function (t) { t.price = Math.round(t.price * 1.25 * 100) / 100; }); S.rep.satisfaction = Math.max(0, S.rep.satisfaction - 4); r.msg = 'Abonnementsprijzen +25%.'; break;
      case 'cutmkt': S.platform.marketing = 0; r.msg = 'Marketingbudget naar nul.'; break;
      case 'distress':
        var f = S.fin, val = Math.max(20000, IT.valuation(S) * 0.35), amt = Math.max(15000, val * 0.4);
        IT.acceptInvestment(S, { id: 'x', round: 'Noodfinanciering', investor: 'Vulture Capital Partners', amount: Math.round(amt), pre: Math.round(val), pct: 0.4, board: true, target: 1.5, exp: S.day + 1 });
        f.boardConf = 40; r.msg = 'Noodfinanciering: ' + IT.eur(amt) + ' tegen zware verwatering.'; break;
      case 'restructure':
        if (!S.fin.loans.length) return { ok: false, msg: 'Geen schulden om te herstructureren.' };
        S.fin.loans.forEach(function (l) { l.left += 24; l.rate += 0.02; var mr = l.rate / 12; l.pay = l.bal * mr / (1 - Math.pow(1 + mr, -l.left)); l.missed = 0; });
        S.fin.credit = Math.max(300, S.fin.credit - 90); r.msg = 'Schulden geherstructureerd: lagere termijnen, hogere rente.'; break;
      case 'closedc':
        var dc = S.buildings.filter(function (b) { return b.type === 'dc'; }).pop();
        if (!dc) return { ok: false, msg: 'Geen datacenter.' };
        S.systems.filter(function (s) { return s.bld === dc.id; }).forEach(function (s) { s.assign = 'idle'; IT.sellSystem(S, s); });
        var sale = (dc.book || 0) * 0.45; S.cash += sale; S.buildings = S.buildings.filter(function (b) { return b !== dc; });
        r.msg = 'Datacenter verkocht voor ' + IT.eur(sale) + '.'; break;
    }
    IT.news(S, 'Noodplan: ' + r.msg, 'warn');
    return r;
  };

  // ---------- security ----------
  IT.secLevel = function (S) { var s = S.security; return IT.staffPower(S, 'sec') * 0.5 + (s.access ? 1 : 0) + (s.audit ? 1 : 0) + (s.infra ? 1.5 : 0); };
  IT.tickSecurity = function (S) {
    var size = Math.log10(10 + IT.staffCount(S) * 10 + (S.platform.stats ? S.platform.stats.users : 0));
    var p = 0.0008 * size * S.diff.events / (1 + IT.secLevel(S));
    if (!IT.chance(S, p)) return;
    var kind = IT.pick(S, ['leak', 'breach', 'theft', 'insider', 'plans']);
    if (kind === 'breach' && S.platform.founded) {
      var fine = Math.min(5e8, (S.platform.stats.users || 0) * 0.5 + 5000) * S.world.regulation;
      IT.spend(S, 'legal', fine); S.rep.reliability = Math.max(0, S.rep.reliability - 8); S.rep.satisfaction = Math.max(0, S.rep.satisfaction - 5); S.flags.scandal = S.day;
      IT.news(S, 'Datalek bij ' + S.platform.name + ': boete en schadeclaims ' + IT.eur(fine) + '.', 'bad');
    } else if (kind === 'theft' || kind === 'insider') {
      var sec = Object.keys(S.tech.secret);
      var c = IT.pick(S, S.comps.filter(function (x) { return !x.dead && x.sectors.indexOf('ai') >= 0; }));
      if (sec.length && c) { var id = IT.pick(S, sec); delete S.tech.secret[id]; c.techLevel += 0.3; IT.news(S, (kind === 'insider' ? 'Een vertrekkende medewerker nam' : 'Bij een beveiligingsincident lekte') + ' vertrouwelijk onderzoek naar ' + c.name + '.', 'bad'); }
      else if (c) { c.techLevel += 0.1; IT.news(S, 'Beveiligingsincident: onderzoeksresultaten mogelijk gestolen.', 'bad'); }
    } else if (kind === 'plans') {
      S.comps.forEach(function (c) { if (!c.dead) c.alert = (c.alert || 0) + 0.3; });
      IT.news(S, 'Uitgelekte productplannen: concurrenten zijn gewaarschuwd.', 'warn');
    } else {
      var lost = S.datasets.length && !S.security.backups ? IT.pick(S, S.datasets) : null;
      if (lost) { S.datasets = S.datasets.filter(function (d) { return d !== lost; }); IT.news(S, 'Beveiligingsincident zonder back-ups: dataset "' + lost.name + '" verloren.', 'bad'); }
      else IT.news(S, 'Beveiligingsincident ingedamd' + (S.security.backups ? ' dankzij back-ups.' : '.'), 'info');
    }
  };
  IT.secCosts = { access: 1500, audit: 4000, infra: 12000, backups: 800 };
  IT.monthlySecurity = function (S) { for (var k in IT.secCosts) if (S.security[k]) IT.spend(S, 'security', IT.secCosts[k] * Math.max(1, Math.sqrt(IT.staffCount(S) / 10))); };
})();

/* Industry engine: chip design, manufacturing (foundry & own fabs), binning, inventory, GPU sales, datacenters, cloud, energy */
(function () {
  var D = IT.D;
  IT.nodeAvail = function (S) {
    var y = IT.yearFrac(S.day), out = D.nodes.filter(function (n) { return n.yr <= y; });
    // future nodes generated logically: density +45%/gen with slowing cadence, costs rise
    var last = D.nodes[D.nodes.length - 1], gy = last.yr, nm = last.nm, k = 0;
    while (true) {
      k++; gy += 2.5 + k * 0.4; nm = +(nm * 0.72).toFixed(2);
      if (gy > y) break;
      out.push({ nm: nm, yr: Math.round(gy), dens: Math.round(last.dens * Math.pow(1.42, k)), wafer: Math.round(last.wafer * Math.pow(1.35, k)), mask: last.mask * Math.pow(1.4, k), d0: 0.16 + 0.01 * k, pw: last.pw * Math.pow(0.84, k), design: last.design * Math.pow(1.45, k), future: true });
    }
    return out;
  };
  IT.nodeByNm = function (S, nm) { return IT.nodeAvail(S).find(function (n) { return n.nm === nm; }); };
  IT.defaultChip = function (S) {
    var nodes = IT.nodeAvail(S), n = nodes[nodes.length - 1];
    var mem = D.memTypes.filter(function (m) { return m.yr <= IT.yearFrac(S.day) && (!m.pack || IT.has(S, m.pack)); }).pop();
    return { name: S.company.name.split(' ')[0] + ' X1', type: 'gpu', nm: n.nm, die: 400, cus: 60, clock: 1.4, cache: 16, mem: mem.id, stacks: mem.pack ? 4 : 8, chiplets: 1, pack: mem.pack ? '25d' : 'std', precs: ['fp32', 'fp16'], tdp: 350, verif: 'normal', cls: 'datacenter' };
  };
  // full physical/economic evaluation of a chip design
  IT.evalChip = function (S, c) {
    var err = [], warn = [];
    var node = IT.nodeByNm(S, c.nm); if (!node) { err.push('Process node niet beschikbaar.'); node = D.nodes[0]; }
    var t = D.chipTypes[c.type] || D.chipTypes.gpu;
    if (!IT.has(S, t.tech)) err.push(t.name + ' vereist onderzoek.');
    var mem = D.memTypes.find(function (m) { return m.id === c.mem; }) || D.memTypes[0];
    if (mem.yr > IT.yearFrac(S.day)) err.push(mem.name + ' is nog niet beschikbaar.');
    if (mem.pack && !IT.has(S, 'pack_25d')) err.push(mem.name + ' vereist 2.5D packaging-onderzoek.');
    if (c.pack === '3d' && !IT.has(S, 'pack_3d')) err.push('3D stacking vereist onderzoek.');
    if (c.chiplets > 1 && !IT.has(S, 'chiplets')) err.push('Chiplets vereisen onderzoek.');
    if (c.chiplets > 1 && c.pack === 'std') err.push('Meerdere chiplets vereisen 2.5D/3D packaging.');
    if (mem.pack && c.pack === 'std') err.push(mem.name + ' vereist 2.5D/3D packaging.');
    var precs = c.precs || [];
    if (precs.indexOf('fp8') >= 0 && IT.yearFrac(S.day) < 2021) err.push('FP8-ondersteuning is nog niet gestandaardiseerd.');
    if (precs.indexOf('fp4') >= 0 && IT.yearFrac(S.day) < 2023.5) err.push('FP4-ondersteuning is nog niet gestandaardiseerd.');
    var gen = 1 + (S.chips.exp || 0) * 0.04 + (S.tech.mult.chipPerf || 1) - 1;
    var tPerCU = 300 * (1 + (precs.indexOf('fp16') >= 0 ? 0.35 : 0) + (precs.indexOf('bf16') >= 0 ? 0.05 : 0) + (precs.indexOf('fp8') >= 0 ? 0.12 : 0) + (precs.indexOf('fp4') >= 0 ? 0.08 : 0) + (precs.indexOf('int8') >= 0 ? 0.04 : 0));
    var cuArea = tPerCU / node.dens;
    var cacheArea = c.cache * 50 / (node.dens * 0.55);
    var memArea = mem.pack ? c.stacks * 11 : c.stacks * 4;
    var ioArea = 45 + (c.chiplets > 1 ? 20 * c.chiplets : 0);
    var need = c.cus * cuArea + cacheArea + memArea + ioArea;
    var avail = c.die * c.chiplets;
    if (c.die > 830) err.push('Die groter dan de reticle-limiet (830 mm²).');
    if (need > avail) err.push('Ontwerp past niet: ' + Math.round(need) + ' mm² nodig, ' + Math.round(avail) + ' mm² beschikbaar.');
    if (need < avail * 0.7) warn.push('Veel ongebruikt siliciumoppervlak (' + IT.pct(1 - need / avail) + ') verhoogt kosten.');
    var transistors = (c.cus * tPerCU + c.cache * 50) * 1e6 + ioArea * node.dens * 1e6 * 0.3;
    // power & throttling
    var pCU = 1.15 * Math.pow(c.clock / 1.5, 2.6) * node.pw * (tPerCU / 300);
    var power = c.cus * pCU + c.stacks * mem.w + avail * 0.05 + 25;
    var effClock = c.clock, throttle = 1;
    if (power > c.tdp) { throttle = Math.pow(c.tdp / power, 1 / 2.6); effClock = c.clock * throttle; warn.push('Thermische throttling: kloksnelheid effectief ' + effClock.toFixed(2) + ' GHz.'); power = c.tdp; }
    if (c.clock > 2.6 + (node.nm <= 5 ? 0.6 : 0)) err.push('Kloksnelheid onhaalbaar op deze node.');
    var chipletPen = c.chiplets > 1 ? Math.pow(0.97, c.chiplets - 1) : 1;
    var cuGhz = c.cus * effClock * chipletPen * gen;
    var fp32 = cuGhz * 0.128 * (t.fp32Mul == null ? 1 : t.fp32Mul) * (precs.indexOf('fp32') >= 0 ? 1 : 0.25);
    var fp16 = precs.indexOf('fp16') >= 0 ? cuGhz * 3.2 * (t.tensorMul || 1) : fp32 * 2;
    var fp8 = precs.indexOf('fp8') >= 0 ? fp16 * 2 : 0, fp4 = precs.indexOf('fp4') >= 0 ? (fp8 || fp16) * 2 : 0;
    var vram = c.stacks * mem.gbPer, bw = c.stacks * mem.bwPer * (S.tech.mult.memTech || 1);
    // yield & cost
    var y = IT.yearFrac(S.day), age = y - node.yr;
    var d0 = node.d0 * (age < 1 ? 2 : age < 2 ? 1.4 : 1) / (S.tech.mult.fabYield || 1);
    var Y = Math.exp(-d0 * c.die / 100);
    var dpw = Math.max(1, Math.floor(Math.PI * 150 * 150 / c.die - Math.PI * 300 / Math.sqrt(2 * c.die)));
    var wafer = node.wafer * (S.world.waferIdx || 1);
    var dieCost = wafer / (dpw * Y);
    var memCost = c.stacks * mem.cost * (S.hw.idx.memory || 1);
    var packCost = c.pack === '3d' ? 450 : c.pack === '25d' ? 160 + 35 * c.stacks : 25;
    var unit = dieCost * c.chiplets + memCost + packCost + 15 + (c.cls === 'consumer' ? 120 : 700);
    var salvage = (1 - Y) * 0.45;
    var complexity = Math.pow(transistors / 1e10, 0.45) * (c.chiplets > 1 ? 1.15 : 1) * (t.edge ? 0.7 : 1);
    var designCost = node.design * complexity * (S.diff.priceMult || 1);
    var verifMul = { light: 0.6, normal: 1, thorough: 1.6 }[c.verif || 'normal'];
    var link = c.link || (c.cls === 'consumer' ? 'pcie' : (IT.has(S, 'chip_net') ? 'xlink' + Math.min(7, 2 + Math.floor((y - 2016) / 2)) : 'pcie'));
    if (power > 1100) warn.push('Boven 1100 W is vloeistofkoeling vereist.');
    var rel = 0.02 + (c.verif === 'light' ? 0.015 : 0) + Math.max(0, (power - 700) / 40000);
    return { ok: !err.length, err: err, warn: warn, node: node, area: need, avail: avail, transistors: transistors, power: power, effClock: effClock, throttle: throttle,
      fp32: fp32, fp16: fp16, fp8: fp8, fp4: fp4, vram: vram, bw: bw, yield: Y, salvage: salvage, dpw: dpw, dieCost: dieCost, unit: unit, designCost: designCost, mask: node.mask, verifMul: verifMul, link: link, rel: rel, perfW: fp16 / power, needLiquid: power > 1100 };
  };
  IT.chipPhases = [
    { id: 'arch', name: 'Architectuurontwerp', role: 'chip', share: 0.15 },
    { id: 'eng', name: 'Engineering (RTL)', role: 'hw', share: 0.4 },
    { id: 'verif', name: 'Verificatie', role: 'hw', share: 0.25 },
    { id: 'tape', name: 'Tape-out', role: null, days: 45 },
    { id: 'proto', name: 'Prototypeproductie', role: null, days: 75 },
    { id: 'valid', name: 'Validatie', role: 'hw', share: 0.2 },
    { id: 'mass', name: 'Massaproductie', role: null }
  ];
  IT.startChip = function (S, spec) {
    var e = IT.evalChip(S, spec); if (!e.ok) return { ok: false, msg: e.err[0] };
    var first = e.designCost * 0.05;
    if (S.cash < first) return { ok: false, msg: 'Startbudget ' + IT.eur(first) + ' nodig.' };
    var chip = { id: IT.uid(S, 'ch'), spec: JSON.parse(JSON.stringify(spec)), ev: e, phase: 0, started: S.day, spent: 0, respins: 0, bugs: 0, status: 'design' };
    S.chips.designs.push(chip);
    IT.chipNextPhase(S, chip, true);
    return { ok: true, chip: chip };
  };
  IT.chipNextPhase = function (S, chip, first) {
    if (!first) chip.phase++;
    var ph = IT.chipPhases[chip.phase];
    if (!ph) return;
    if (ph.id === 'mass') { IT.chipToProduct(S, chip); return; }
    if (ph.role) {
      var need = chip.ev.designCost / 1e6 * 14 * ph.share * (ph.id === 'verif' ? chip.ev.verifMul : 1);
      S.projects.push({ id: IT.uid(S, 'p'), kind: 'chip', ref: chip.id, name: chip.spec.name + ': ' + ph.name, role: ph.role, need: Math.max(20, need), done: 0, prio: 3, costDay: chip.ev.designCost * ph.share * (ph.id === 'verif' ? chip.ev.verifMul : 1) / Math.max(20, need) * 0.9, started: S.day });
      chip.status = ph.name;
    } else {
      var cost = ph.id === 'tape' ? chip.ev.mask : chip.ev.node.wafer * 25 * (S.world.waferIdx || 1);
      IT.spend(S, 'chipdev', cost); chip.spent += cost;
      chip.wait = S.day + ph.days; chip.status = ph.name;
    }
  };
  IT.chipPhaseDone = function (S, p) {
    var chip = S.chips.designs.find(function (c) { return c.id === p.ref; }); if (!chip) return;
    var ph = IT.chipPhases[chip.phase];
    IT.founderXp(S, 'hw', 3);
    if (ph.id === 'valid') {
      var bugP = 0.55 * Math.exp(-chip.ev.verifMul * 1.2) * S.diff.fail;
      if (IT.chance(S, bugP)) {
        if (IT.chance(S, 0.45)) { chip.phase = 2; chip.respins++; IT.news(S, 'Kritieke bug in ' + chip.spec.name + ': respin nodig (nieuwe tape-out).', 'bad'); IT.chipNextPhase(S, chip, true); return; }
        chip.errata = true; chip.ev.fp16 *= 0.93; chip.ev.fp8 *= 0.93; IT.news(S, 'Kleine hardwarebug in ' + chip.spec.name + ': errata, ~7% prestatieverlies.', 'warn');
      }
    }
    IT.chipNextPhase(S, chip);
  };
  IT.tickChips = function (S) {
    S.projects.forEach(function (p) { if (p.kind === 'chip' && !p.paused) { var c = p.costDay * (p.rate || 0); IT.spend(S, 'chipdev', c); var ch = S.chips.designs.find(function (x) { return x.id === p.ref; }); if (ch) ch.spent += c; } });
    S.chips.designs.forEach(function (chip) { if (chip.wait && S.day >= chip.wait) { chip.wait = 0; IT.chipNextPhase(S, chip); } });
    // production orders arriving
    S.chips.orders.slice().forEach(function (o) {
      if (S.day < o.arrive) return;
      S.chips.orders = S.chips.orders.filter(function (x) { return x !== o; });
      var pr = S.chips.products.find(function (x) { return x.id === o.product; }); if (!pr) return;
      var ev = pr.ev, n = o.wafers * ev.dpw / pr.spec.chiplets;
      var shortage = Math.min(1, S.world.materials || 1);
      var good = Math.floor(n * Math.pow(ev.yield, pr.spec.chiplets) * shortage), salv = Math.floor(n * ev.salvage * shortage);
      pr.stock += good; pr.salvage += salv; pr.made += good + salv;
      IT.news(S, 'Productie ' + pr.name + ': ' + good + ' chips (top-bin) + ' + salv + ' salvage-bin uit ' + o.wafers + ' wafers.', 'good');
      var allUnits = IT.sum(S.chips.products, function (x) { return x.stock + x.salvage; });
      if (allUnits > IT.warehouseCap(S)) { var lost = allUnits - IT.warehouseCap(S); var ls = Math.min(pr.salvage, lost); pr.salvage -= ls; pr.stock = Math.max(0, pr.stock - (lost - ls)); IT.spend(S, 'writeoff', lost * pr.ev.unit * 0.3); IT.news(S, 'Magazijn vol: ' + lost + ' chips afgeschreven. Huur een logistiek centrum.', 'bad'); }
    });
    IT.tickGpuSales(S);
  };
  IT.chipToProduct = function (S, chip) {
    var e = chip.ev, sp = chip.spec;
    chip.status = 'productie'; S.chips.exp = (S.chips.exp || 0) + 1;
    var gid = 'own_' + chip.id;
    var g = { id: gid, name: sp.name, brand: S.company.name, cls: sp.cls === 'consumer' ? 'consumer' : 'datacenter', year: IT.yearOf(S.day), day: S.day, fp32: e.fp32, fp16: e.fp16, fp8: e.fp8, fp4: e.fp4, vram: e.vram, bw: e.bw, w: e.power, price: e.unit, link: e.link, rel: e.rel, bf16: (sp.precs || []).indexOf('bf16') >= 0, own: true, needLiquid: e.needLiquid };
    var pr = { id: IT.uid(S, 'pr'), chip: chip.id, name: sp.name, spec: sp, ev: e, gpu: g, price: Math.round(e.unit * 2.2), stock: 0, salvage: 0, made: 0, sold: 0, launched: S.day };
    S.chips.products.push(pr);
    S._gpuCache = null;
    IT.news(S, 'Chip ' + sp.name + ' gaat in massaproductie: ' + IT.fmtFlops(e.fp16 * 1e12) + ' FP16, ' + e.vram + ' GB, ' + Math.round(e.power) + ' W, unit cost ' + IT.eur(e.unit) + '.', 'good');
    IT.milestone(S, 'chip', 'Eerste eigen chip: ' + sp.name);
  };
  // foundry options: competitor foundries + own fabs
  IT.foundryQuotes = function (S, pr) {
    var out = [];
    S.comps.forEach(function (c) { if (!c.dead && c.sectors.indexOf('foundry') >= 0 && (c.node || 99) <= pr.spec.nm) out.push({ id: c.id, name: c.name, price: pr.ev.node.wafer * (S.world.waferIdx || 1) * c.price * (S.supplier.foundry === c.id ? 0.92 : 1), lead: Math.round(70 + 60 * Math.max(0, 1.1 - S.world.chipSupply) * (c.booked || 1)), cap: c.cap || 20000 }); });
    S.fabs.forEach(function (f) { if (S.day >= f.ready && f.nm <= pr.spec.nm) out.push({ id: f.id, name: f.name + ' (eigen)', price: IT.fabVarCost(S, f), lead: 60, cap: f.wpm - IT.fabUsed(S, f), own: true }); });
    return out;
  };
  IT.orderWafers = function (S, pr, qid, wafers) {
    wafers = Math.max(1, wafers | 0);
    var q = IT.foundryQuotes(S, pr).find(function (x) { return x.id === qid; });
    if (!q) return { ok: false, msg: 'Foundry kan deze node niet produceren.' };
    if (q.own && wafers > q.cap) return { ok: false, msg: 'Onvoldoende fabcapaciteit deze maand (' + Math.round(q.cap) + ' wafers).' };
    var cost = wafers * q.price + wafers * pr.ev.dpw * (pr.ev.unit - pr.ev.dieCost * pr.spec.chiplets) / pr.spec.chiplets * 0.9;
    if (S.cash < cost) return { ok: false, msg: 'Kost ' + IT.eur(cost) + '.' };
    IT.spend(S, 'production', cost);
    var o = { id: IT.uid(S, 'wo'), product: pr.id, wafers: wafers, arrive: S.day + q.lead, cost: cost, fab: q.own ? q.id : null };
    S.chips.orders.push(o);
    if (q.own) { var f = S.fabs.find(function (x) { return x.id === q.id; }); f.monthUse = (f.monthUse || 0) + wafers; f.cum = (f.cum || 0) + wafers; }
    return { ok: true, cost: cost, arrive: o.arrive };
  };
  IT.warehouseCap = function (S) { return 5000 + S.buildings.filter(function (b) { return b.type === 'warehouse'; }).length * 200000; };
  IT.inventoryValue = function (S) { return IT.sum(S.chips.products, function (p) { return (p.stock + p.salvage * 0.7) * p.ev.unit; }); };
  // GPU market: player chips compete with vendor GPUs on perf/€, perf/W and ecosystem
  IT.gpuMarketSize = function (S) { var y = IT.yearFrac(S.day); return (3e7 * IT.grow(S, 1.12, 2012, 25) + 2.2e8 * Math.pow(S.world.adopt.dev || 0, 1.5) * IT.grow(S, 1.1, 2025, 10)) * (0.6 + S.world.hype * 0.8) * (S.world.econ || 1); };
  IT.tickGpuSales = function (S) {
    var avail = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g) && !g.own && S.day - IT.releaseDay(g) < 365 * 3; });
    var U = function (perf, price, w, eco) { return 2.2 * Math.log(perf / price * 1000) + 0.6 * Math.log(perf / w) + eco; };
    var vendors = avail.map(function (g) { return { g: g, u: U(IT.flopsAt(g, 'fp16') + g.vram * 3, IT.gpuPrice(S, g), g.w, 1.5) }; });
    var mine = S.chips.products.filter(function (p) { return p.stock > 0 && p.forSale !== false; }).map(function (p) { var g = p.gpu; return { p: p, u: U(IT.flopsAt(g, 'fp16') + g.vram * 3, p.price, g.w, 0.2 + (S.tech.mult.chipEco || 1) - 1 + S.rep.quality / 200 + (S.software.driver ? S.software.driver.v * 0.25 : 0) - (p.errata ? 0.2 : 0)) }; });
    var den = IT.sum(vendors, function (x) { return Math.exp(x.u); }) + IT.sum(mine, function (x) { return Math.exp(x.u); });
    var spend = IT.gpuMarketSize(S);
    S.chips.share = 0;
    mine.forEach(function (x) {
      var sh = Math.exp(x.u) / den; S.chips.share += sh;
      var units = Math.min(x.p.stock, spend * sh / x.p.price * (0.7 + IT.rnd(S) * 0.6));
      var u = Math.floor(units) + (IT.rnd(S) < units % 1 ? 1 : 0);
      if (u <= 0) return;
      x.p.stock -= u; x.p.sold += u;
      IT.earn(S, 'hardware', u * x.p.price);
      if (x.p.salvage > 0 && IT.chance(S, 0.5)) { var sv = Math.min(x.p.salvage, Math.ceil(u * 0.4)); x.p.salvage -= sv; IT.earn(S, 'hardware', sv * x.p.price * 0.7); x.p.sold += sv; }
    });
  };
  IT.monthlyInventory = function (S) {
    var units = IT.sum(S.chips.products, function (p) { return p.stock + p.salvage; });
    IT.spend(S, 'storage', units * 0.6);
    S.chips.products.forEach(function (p) { p.ev.unit *= 0.985; if (p.gpu) p.gpu.price = p.ev.unit; });
  };

  // ---------- fabs ----------
  IT.fabCapexPer1k = function (S, nm) { var n = IT.nodeByNm(S, nm) || D.nodes[0]; return 2.2e8 * Math.pow(n.dens / 15, 0.55) * S.diff.priceMult; };
  IT.buildFab = function (S, nm, wpm, loc) {
    if (!IT.has(S, 'fab_build')) return { ok: false, msg: 'Vereist onderzoek: Fabricage-expertise.' };
    if (nm <= 7 && !IT.has(S, 'fab_euv')) return { ok: false, msg: 'Nodes ≤7 nm vereisen EUV-onderzoek.' };
    var n = IT.nodeByNm(S, nm); if (!n) return { ok: false, msg: 'Node niet beschikbaar.' };
    var l = D.locations.find(function (x) { return x.id === loc; }) || D.locations[0];
    var capex = IT.fabCapexPer1k(S, nm) * wpm / 1000 * Math.pow(l.land, 0.2);
    if (S.cash < capex * 0.25) return { ok: false, msg: 'Aanbetaling van 25% (' + IT.eur(capex * 0.25) + ') nodig; rest tijdens bouw.' };
    IT.capex(S, capex * 0.25);
    var f = { id: IT.uid(S, 'f'), name: 'Fab ' + l.name + ' ' + nm + 'nm', nm: nm, wpm: wpm, loc: loc, capex: capex, paid: capex * 0.25, book: capex, ready: S.day + Math.round(700 + wpm / 100), start: S.day, cum: 0, monthUse: 0, ext: [] };
    S.fabs.push(f);
    IT.news(S, 'Bouw van ' + f.name + ' gestart (' + IT.eur(capex) + ', klaar ' + IT.fmtMonth(f.ready) + ').', 'info');
    return { ok: true, fab: f };
  };
  IT.fabUsed = function (S, f) { return (f.monthUse || 0) + IT.sum(f.ext, function (e) { return e.wpm; }); };
  IT.fabVarCost = function (S, f) { var n = IT.nodeByNm(S, f.nm) || D.nodes[0]; return n.wafer * 0.28 + 1500 * IT.bLoc({ loc: f.loc }).energy * S.world.energyIdx; };
  IT.tickFabsMonthly = function (S) {
    S.fabs.forEach(function (f) {
      var l = D.locations.find(function (x) { return x.id === f.loc; }) || D.locations[0];
      if (S.day < f.ready) { var pay = Math.min(f.capex - f.paid, f.capex * 0.75 / ((f.ready - f.start) / 30)); if (pay > 0) { IT.capex(S, pay); f.paid += pay; } return; }
      if (!f.live) { f.live = true; IT.news(S, f.name + ' is operationeel.', 'good'); IT.milestone(S, 'fab', 'Eerste eigen chipfabriek'); }
      var fixed = f.capex * 0.012 * l.wage;
      IT.spend(S, 'fab', fixed);
      // external foundry contracts: revenue
      f.ext = f.ext.filter(function (e) { return e.until > S.day; });
      var extRev = IT.sum(f.ext, function (e) { return e.wpm * e.price; });
      IT.earn(S, 'foundry', extRev);
      IT.spend(S, 'fab', IT.sum(f.ext, function (e) { return e.wpm; }) * IT.fabVarCost(S, f));
      f.util = Math.min(1, IT.fabUsed(S, f) / f.wpm);
      f.water = IT.fabUsed(S, f) * 8; // m³
      f.lastFixed = fixed; f.lastExt = extRev;
      // yield learning
      S.tech.mult.fabYield = Math.max(S.tech.mult.fabYield || 1, 1 + Math.log10(1 + (f.cum || 0) / 5000) * 0.08);
      f.monthUse = 0;
      // new contract offers when there is spare capacity
      var free = f.wpm - IT.fabUsed(S, f);
      var n = IT.nodeByNm(S, f.nm) || D.nodes[0];
      if (free > 100 && IT.chance(S, 0.5)) {
        var wpm = Math.round(free * IT.rrange(S, 0.2, 0.7));
        f.offer = { client: IT.pick(S, ['Lumen Mobile', 'Crimson Micro', 'Verdant Systems', 'AutoChip', 'Edge Devices Inc', 'Nimbus Cloud']), wpm: wpm, price: Math.round(n.wafer * IT.rrange(S, 0.75, 1.05) * (S.world.waferIdx || 1)), months: IT.rint(S, 6, 36) };
      }
    });
  };
  IT.acceptFabOffer = function (S, f) { var o = f.offer; if (!o) return { ok: false }; f.ext.push({ client: o.client, wpm: o.wpm, price: o.price, until: S.day + o.months * 30 }); f.offer = null; IT.news(S, o.client + ' boekt ' + o.wpm + ' wafers/maand in ' + f.name + '.', 'good'); return { ok: true }; };

  // ---------- buildings & datacenters ----------
  IT.rentBuilding = function (S, type, loc) {
    var t = D.buildings.find(function (b) { return b.id === type; });
    var l = D.locations.find(function (x) { return x.id === loc; }) || D.locations[0];
    var dep = (t.deposit || 0) * l.land;
    if (S.cash < dep + t.rent * l.land) return { ok: false, msg: 'Borg + eerste huur: ' + IT.eur(dep + t.rent * l.land) + '.' };
    S.cash -= dep; S.fin.m.capex = (S.fin.m.capex || 0) + dep;
    var b = { id: IT.uid(S, 'b'), type: type, loc: l.id, name: t.name + ' ' + l.name, rent: t.rent * l.land, deposit: dep, since: S.day };
    S.buildings.push(b);
    IT.spend(S, 'rent', b.rent);
    IT.news(S, 'Nieuw gebouw: ' + b.name + '.', 'good');
    if (type !== 'home') IT.milestone(S, 'office', 'Eerste kantoor');
    return { ok: true, b: b };
  };
  IT.leaveBuilding = function (S, b) {
    if (b.type === 'home' && S.buildings.length === 1) return { ok: false, msg: 'Je hebt minstens één locatie nodig.' };
    if (S.systems.some(function (s) { return s.bld === b.id; })) return { ok: false, msg: 'Verplaats of verkoop eerst de systemen.' };
    var cap = IT.officeCap(S) - IT.bCaps(S, b).staff;
    if (IT.staffCount(S) > cap) return { ok: false, msg: 'Te weinig werkplekken voor je personeel na vertrek.' };
    S.cash += (b.deposit || 0) * 0.8 + (b.type === 'dc' ? (b.book || 0) * 0.5 : 0);
    S.buildings = S.buildings.filter(function (x) { return x !== b; });
    return { ok: true };
  };
  IT.dcCapex = function (S, mw, cool, loc, backup) { var l = D.locations.find(function (x) { return x.id === loc; }) || D.locations[0]; return mw * D.cooling[cool].capexMW * Math.pow(l.land, 0.3) * (backup ? 1.08 : 1) * S.diff.priceMult; };
  IT.buildDC = function (S, mw, cool, loc, backup) {
    if (!IT.has(S, 'dc_build')) return { ok: false, msg: 'Vereist onderzoek: Datacenterontwerp.' };
    var c = D.cooling[cool]; if (c.research && !IT.has(S, c.research)) return { ok: false, msg: c.name + ' vereist onderzoek.' };
    var cap = IT.dcCapex(S, mw, cool, loc, backup);
    if (S.cash < cap) return { ok: false, msg: 'Kost ' + IT.eur(cap) + '.' };
    IT.capex(S, cap);
    var l = D.locations.find(function (x) { return x.id === loc; });
    var b = { id: IT.uid(S, 'b'), type: 'dc', loc: loc, name: 'DC ' + l.name + ' ' + mw + 'MW', mw: mw, cool: cool, backup: !!backup, capex: cap, book: cap, ready: S.day + Math.round(Math.min(600, 120 + mw * 2)), since: S.day };
    S.buildings.push(b);
    IT.news(S, 'Bouw van ' + b.name + ' (' + c.name + ') gestart; klaar ' + IT.fmtMonth(b.ready) + '.', 'info');
    IT.milestone(S, 'dc', 'Eerste eigen datacenter');
    return { ok: true, b: b };
  };
  IT.addEnergy = function (S, b, kind) {
    var size = b.type === 'dc' ? b.mw : IT.bCaps(S, b).kw / 1000;
    var cost = { solar: 1.1e6, battery: 0.6e6, smr: 9e6 }[kind] * Math.max(0.01, size);
    var tech = { solar: 'energy_solar', battery: 'energy_battery', smr: 'energy_smr' }[kind];
    if (!IT.has(S, tech)) return { ok: false, msg: 'Vereist onderzoek.' };
    if (b[kind]) return { ok: false, msg: 'Al aanwezig.' };
    if (S.cash < cost) return { ok: false, msg: 'Kost ' + IT.eur(cost) + '.' };
    IT.capex(S, cost); b[kind] = true; b.book = (b.book || 0) + cost; b.capex = (b.capex || 0) + cost;
    S.rep.environment = Math.min(100, S.rep.environment + (kind === 'battery' ? 1 : 4));
    return { ok: true, cost: cost };
  };
  IT.monthlyBuildings = function (S) {
    S.buildings.forEach(function (b) {
      if (b.type === 'dc') { if (S.day >= b.ready) { IT.spend(S, 'maintenance', b.capex * 0.0015); if (!b.live) { b.live = true; IT.news(S, b.name + ' is operationeel.', 'good'); } } }
      else if (b.rent) IT.spend(S, 'rent', b.rent);
    });
  };

  // ---------- cloud ----------
  IT.cloudDemand = function (S) { var y = IT.yearFrac(S.day); return (4e4 * IT.grow(S, 1.35, 2012, 16) + 3e7 * Math.pow(S.world.adopt.dev || 0, 1.3) * IT.grow(S, 1.15, 2025, 10)) * (0.6 + S.world.hype * 0.7) * (S.world.econ || 1); }; // € per day worldwide GPU rental demand
  IT.tickCloud = function (S) {
    var c = S.cloud;
    var rented = S.systems.filter(function (s) { return s.assign === 'rent' && IT.sysUsable(S, s); });
    var spotSys = c.spot ? S.systems.filter(function (s) { return s.assign === 'idle' && IT.sysUsable(S, s) && IT.sysGpu(S, s); }) : [];
    var listVal = function (s) { var g = IT.sysGpu(S, s); return g ? IT.rentPrice(S, g) * s.spec.ngpu * 24 : 0; };
    var capOnDemand = IT.sum(rented, listVal), capSpot = IT.sum(spotSys, listVal) * 0.55;
    var demand = IT.cloudDemand(S);
    var platform = c.platform || IT.has(S, 'cloud_platform');
    var mult = platform ? c.priceMul : 1;
    var compU = 0;
    S.comps.forEach(function (x) { if (!x.dead && x.sectors.indexOf('cloud') >= 0) compU += Math.exp(1.5 - 2.2 * Math.log(x.cloudPrice || 1)) ; });
    var myU = Math.exp((platform ? 1.0 : -0.6) - 2.2 * Math.log(mult) + (S.rep.reliability - 50) / 60 + (S.software.cloudos ? S.software.cloudos.v * 0.1 : 0));
    var share = myU / (compU + myU + Math.exp(0.5));
    var want = demand * share * (1 + (c.reservedBoost || 0));
    var revOD = Math.min(capOnDemand * mult, want);
    var util = capOnDemand > 0 ? revOD / (capOnDemand * mult) : 0;
    var spill = Math.max(0, want - revOD);
    var revSpot = Math.min(capSpot, spill * 0.6);
    var fee = platform ? 0 : 0.2;
    IT.earn(S, 'cloud', (revOD + revSpot) * (1 - fee));
    // reserved contracts
    c.reserved = c.reserved.filter(function (r) {
      if (S.day >= r.end) { S.systems.forEach(function (s) { if (s.assign === 'resv:' + r.id) s.assign = 'idle'; }); IT.news(S, 'Gereserveerd contract met ' + r.client + ' afgelopen.', 'info'); return false; }
      var ok = r.sys.map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(function (s) { return s && IT.sysUsable(S, s); }).length;
      IT.earn(S, 'cloud', r.perDay * ok / r.sys.length);
      if (ok < r.sys.length && IT.chance(S, 0.2)) IT.spend(S, 'penalties', r.perDay * 0.3);
      return true;
    });
    c.util = util; c.revDay = (revOD + revSpot) * (1 - fee); c.share = share; c.capDay = capOnDemand; c.spotRev = revSpot;
    // spot interruptions annoy customers when the player grabs idle machines
    if (c.offers.length < 2 && platform && IT.chance(S, 0.02)) {
      var gs = S.systems.filter(function (s) { return IT.sysGpu(S, s); });
      if (gs.length) { var n = IT.rint(S, 1, Math.max(1, Math.min(20, gs.length))); var g = IT.sysGpu(S, IT.pick(S, gs)); c.offers.push({ id: IT.uid(S, 'co'), client: IT.pick(S, ['GenoLab', 'StudioFX', 'AutoDrive', 'FinQuant', 'BioFold', 'GameForge']), n: n, perDay: IT.rentPrice(S, g) * 24 * 8 * n * 0.7, months: IT.rint(S, 3, 24), exp: S.day + 30, cls: g.cls }); }
    }
    c.offers = c.offers.filter(function (o) { return o.exp > S.day; });
  };
  IT.acceptReserved = function (S, o, ids) {
    var sys = ids.map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(function (s) { return s && s.assign === 'idle' && IT.sysGpu(S, s); });
    if (sys.length < o.n) return { ok: false, msg: 'Kies ' + o.n + ' vrije GPU-systemen.' };
    sys = sys.slice(0, o.n);
    var perDay = IT.sum(sys, function (s) { var g = IT.sysGpu(S, s); return IT.rentPrice(S, g) * s.spec.ngpu * 24 * 0.75; });
    var r = { id: IT.uid(S, 'rv'), client: o.client, sys: sys.map(function (s) { return s.id; }), perDay: perDay, end: S.day + o.months * 30 };
    sys.forEach(function (s) { s.assign = 'resv:' + r.id; });
    S.cloud.reserved.push(r); S.cloud.offers = S.cloud.offers.filter(function (x) { return x !== o; });
    return { ok: true };
  };
})();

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

/* UI base: React + htm helpers, shared components */
var h = React.createElement;
var html = htm.bind(h);
var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef, useMemo = React.useMemo;
var UI = window.UI = { screens: {}, S: null, refresh: function () { }, toast: function () { }, modal: function () { } };
var E = IT.eur, N = IT.fmtNum, P = IT.pct;

// run a game action, show its message, re-render
function act(fn, okMsg) {
  var r;
  try { r = fn(); } catch (err) { console.error(err); UI.toast('Fout: ' + err.message, 'bad'); return; }
  if (r && r.ok === false) UI.toast(r.msg || 'Niet mogelijk', 'bad');
  else if (r && r.msg) UI.toast(r.msg, 'good');
  else if (okMsg) UI.toast(okMsg, 'good');
  UI.refresh();
  return r;
}
function cls() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }

function Btn(p) {
  return html`<button class=${cls('btn', p.kind, p.small && 'sm', p.full && 'full')} disabled=${p.disabled} title=${p.title || ''} onClick=${function (e) { e.stopPropagation(); p.onClick && p.onClick(e); }}>${p.children}</button>`;
}
function Stat(p) {
  return html`<div class=${cls('stat', p.tone)}><div class="stat-l">${p.label}</div><div class="stat-v">${p.value}</div>${p.sub != null && html`<div class="stat-s">${p.sub}</div>`}</div>`;
}
function Sec(p) {
  var st = useState(p.open !== false); var open = st[0];
  return html`<section class=${cls('sec', p.flat && 'flat')}>
    <header class="sec-h" onClick=${function () { st[1](!open); }}><span class="sec-t">${p.title}</span>${p.right && html`<span class="sec-r" onClick=${function (e) { e.stopPropagation(); }}>${p.right}</span>`}<span class="chev">${open ? '▾' : '▸'}</span></header>
    ${open && html`<div class="sec-b">${p.children}</div>`}
  </section>`;
}
function Adv(p) { // collapsed-by-default advanced settings
  var st = useState(!!p.open);
  return html`<div class="adv"><button class="adv-t" onClick=${function () { st[1](!st[0]); }}>${st[0] ? '▾' : '▸'} ${p.title || 'Geavanceerd'}</button>${st[0] && html`<div class="adv-b">${p.children}</div>`}</div>`;
}
function Field(p) { return html`<label class=${cls('field', p.wide && 'wide')}><span class="fl">${p.label}${p.tip && html`<i class="tip" title=${p.tip}>?</i>`}</span>${p.children}${p.hint && html`<span class="fh">${p.hint}</span>`}</label>`; }
function Num(p) {
  var st = useState(null);
  var shown = st[0] != null ? st[0] : (p.value == null ? '' : String(p.value));
  return html`<input class="inp" type="text" inputmode="decimal" id=${p.id} value=${shown}
    onInput=${function (e) { st[1](e.target.value); var v = parseFloat(String(e.target.value).replace(',', '.')); if (isFinite(v)) p.onChange(p.int ? Math.round(v) : v); }}
    onBlur=${function () { st[1](null); }} />`;
}
function Txt(p) { return html`<input class="inp" type="text" id=${p.id} value=${p.value || ''} placeholder=${p.ph || ''} onInput=${function (e) { p.onChange(e.target.value); }} />`; }
function Sel(p) {
  return html`<select class="inp" id=${p.id} value=${p.value} onChange=${function (e) { p.onChange(e.target.value); }}>
    ${p.options.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return html`<option value=${v} disabled=${Array.isArray(o) && o[2]}>${l}</option>`; })}
  </select>`;
}
function Tog(p) { return html`<button class=${cls('tog', p.value && 'on')} onClick=${function () { p.onChange(!p.value); }} aria-pressed=${!!p.value}><span class="knob"></span>${p.label && html`<span class="tl">${p.label}</span>`}</button>`; }
function Slider(p) { return html`<input class="rng" type="range" min=${p.min} max=${p.max} step=${p.step || 1} value=${p.value} onInput=${function (e) { p.onChange(+e.target.value); }} />`; }
function Bar(p) { var v = IT.clamp(IT.safe(p.value), 0, 1); return html`<div class=${cls('bar', p.tone)}><div class="bar-f" style=${{ width: (v * 100).toFixed(1) + '%' }}></div>${p.label && html`<span class="bar-l">${p.label}</span>`}</div>`; }
function Pill(p) { return html`<span class=${cls('pill', p.tone)}>${p.children}</span>`; }
function Empty(p) { return html`<div class="empty">${p.children}</div>`; }
function Row(p) { return html`<div class=${cls('row', p.wrap !== false && 'wrap')}>${p.children}</div>`; }
function Grid(p) { return html`<div class="grid">${p.children}</div>`; }
function KV(p) { return html`<div class="kv">${p.items.filter(Boolean).map(function (it) { return html`<div class="kv-i"><span>${it[0]}</span><b>${it[1]}</b></div>`; })}</div>`; }

// simple table with optional sort & search
function Table(p) {
  var st = useState({ k: p.sort || null, d: -1, q: '' }); var s = st[0];
  var rows = p.rows || [];
  if (s.q) { var q = s.q.toLowerCase(); rows = rows.filter(function (r) { return JSON.stringify(p.search ? p.search(r) : r).toLowerCase().indexOf(q) >= 0; }); }
  if (s.k != null) { var col = p.cols.find(function (c) { return c.k === s.k; }); if (col && col.v) rows = rows.slice().sort(function (a, b) { var x = col.v(a), y = col.v(b); return (x > y ? 1 : x < y ? -1 : 0) * s.d; }); }
  var lim = p.limit || 200;
  return html`<div class="tblw">
    ${p.searchable && html`<input class="inp search" placeholder="Zoeken…" value=${s.q} onInput=${function (e) { st[1](Object.assign({}, s, { q: e.target.value })); }} />`}
    <div class="tbl-scroll"><table class="tbl">
      <thead><tr>${p.cols.map(function (c) { return html`<th class=${cls(c.num && 'num', c.v && 'sortable')} onClick=${function () { if (c.v) st[1](Object.assign({}, s, { k: c.k, d: s.k === c.k ? -s.d : -1 })); }}>${c.l}${s.k === c.k ? (s.d > 0 ? ' ↑' : ' ↓') : ''}</th>`; })}</tr></thead>
      <tbody>${rows.slice(0, lim).map(function (r, i) { return html`<tr key=${(r && r.id) || i} class=${p.rowCls ? p.rowCls(r) : ''} onClick=${p.onRow ? function () { p.onRow(r); } : null}>${p.cols.map(function (c) { return html`<td class=${c.num ? 'num' : ''}>${c.r ? c.r(r) : r[c.k]}</td>`; })}</tr>`; })}</tbody>
    </table></div>
    ${!rows.length && html`<${Empty}>${p.empty || 'Niets om te tonen.'}</${Empty}>`}
    ${rows.length > lim && html`<div class="muted small">… ${rows.length - lim} meer</div>`}
  </div>`;
}

// sparkline / small chart (SVG, scaled to data)
function Spark(p) {
  var d = (p.data || []).filter(function (x) { return isFinite(x); });
  var w = p.w || 300, hh = p.h || 60;
  if (d.length < 2) return html`<div class="spark-empty muted small">Nog te weinig data</div>`;
  var min = p.zero ? Math.min(0, Math.min.apply(null, d)) : Math.min.apply(null, d), max = Math.max.apply(null, d);
  if (max === min) max = min + 1;
  var x = function (i) { return 4 + i / (d.length - 1) * (w - 8); }, y = function (v) { return hh - 4 - (v - min) / (max - min) * (hh - 8); };
  var pts = d.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ');
  var area = 'M' + x(0) + ',' + (hh - 4) + ' L' + pts.split(' ').join(' L') + ' L' + x(d.length - 1) + ',' + (hh - 4) + ' Z';
  var d2 = p.data2;
  return html`<div class="spark"><svg viewBox=${'0 0 ' + w + ' ' + hh} preserveAspectRatio="none" style=${{ width: '100%', height: hh + 'px' }}>
    <line x1="0" x2=${w} y1=${y(min)} y2=${y(min)} class="sp-grid" />
    ${min < 0 && max > 0 && html`<line x1="0" x2=${w} y1=${y(0)} y2=${y(0)} class="sp-zero" />`}
    <path d=${area} class="sp-area" />
    <polyline points=${pts} class="sp-line" fill="none" />
    ${d2 && d2.length === d.length && html`<polyline points=${d2.map(function (v, i) { return x(i).toFixed(1) + ',' + y(IT.clamp(v, min, max)).toFixed(1); }).join(' ')} class="sp-line2" fill="none" />`}
    <circle cx=${x(d.length - 1)} cy=${y(d[d.length - 1])} r="3" class="sp-dot" />
  </svg><div class="sp-lbl"><span>${p.fmt ? p.fmt(min) : N(min)}</span><span>${p.label || ''}</span><span>${p.fmt ? p.fmt(max) : N(max)}</span></div></div>`;
}
function Bars(p) { // horizontal bar list
  var max = Math.max.apply(null, p.items.map(function (i) { return Math.abs(i[1]); }).concat([1e-9]));
  return html`<div class="hbars">${p.items.map(function (i) { return html`<div class="hb"><span class="hb-l">${i[0]}</span><div class="hb-t"><div class=${cls('hb-f', i[1] < 0 && 'neg')} style=${{ width: (Math.abs(i[1]) / max * 100).toFixed(1) + '%' }}></div></div><span class="hb-v">${p.fmt ? p.fmt(i[1]) : N(i[1])}</span></div>`; })}</div>`;
}
function Tabs(p) {
  var ref = useRef(null);
  useEffect(function () { var c = ref.current, el = c && c.querySelector('.st.on'); if (el) c.scrollLeft = Math.max(0, el.offsetLeft - (c.clientWidth - el.offsetWidth) / 2); }, [p.value]);
  return html`<div class="subtabs" role="tablist" ref=${ref}>${p.tabs.map(function (t) { return html`<button role="tab" class=${cls('st', p.value === t[0] && 'on')} onClick=${function () { p.onChange(t[0]); }}>${t[1]}${t[2] ? html`<span class="badge">${t[2]}</span>` : ''}</button>`; })}</div>`;
}
function Modal(p) {
  return html`<div class="ovl" onClick=${p.onClose}><div class=${cls('modal', p.wide && 'wide')} onClick=${function (e) { e.stopPropagation(); }} role="dialog" aria-modal="true">
    <div class="m-h"><b>${p.title}</b><span class="row nowrap">${p.headAction}<button class="x" onClick=${p.onClose} aria-label="Sluiten">✕</button></span></div>
    <div class="m-b">${p.children}</div>
    ${p.footer && html`<div class="m-f">${p.footer}</div>`}
  </div></div>`;
}
function scoreTone(v) { return v == null ? '' : v >= 75 ? 'good' : v >= 45 ? '' : v >= 20 ? 'warn' : 'bad'; }
function fmtScore(v) { return v == null ? 'n.v.t.' : v.toFixed(1); }
function sysAssignLabel(S, a) {
  if (a === 'idle') return 'Vrij';
  if (a === 'infer') return 'Inferentie';
  if (a === 'rent') return 'Cloudverhuur';
  if (a === 'research') return 'Onderzoek';
  if (a.indexOf('job:') === 0) { var j = S.jobs.find(function (x) { return 'job:' + x.id === a; }); return 'Training' + (j ? ': ' + IT.jobLabel(S, j) : ''); }
  if (a.indexOf('contract:') === 0) return 'Contract';
  if (a.indexOf('resv:') === 0) return 'Gereserveerd';
  return a;
}
function modelLabel(m) { return m ? m.name + ' v' + m.version : '—'; }

/* UI: AI section — models, designer & training, jobs, datasets, benchmarks/arena, chat */
(function () {
  var D = IT.D;
  UI.draft = null;
  function draft(S) { if (!UI.draft) UI.draft = { d: IT.defaultDesign(S), t: IT.defaultTrain(S) }; return UI.draft; }

  // ---------- Models ----------
  function Models() {
    var S = UI.S, st = useState(null), sel = st[0] && S.models.find(function (m) { return m.id === st[0]; });
    var list = S.models.filter(function (m) { return m.status !== 'cancelled'; });
    return html`<div>
      <${Sec} title=${'Modellen (' + list.length + ')'} right=${html`<${Btn} small kind="pri" onClick=${function () { UI.go('ai', 'design'); }}>+ Nieuw model</${Btn}>`}>
        <${Table} searchable rows=${list.slice().reverse()} onRow=${function (m) { st[1](m.id); }} empty="Nog geen modellen. Ontwerp je eerste model onder ‘Ontwerp’."
          cols=${[
            { l: 'Model', k: 'name', r: function (m) { return html`<b>${modelLabel(m)}</b><div class="muted small">${IT.arch(m.arch).name}</div>`; } },
            { l: 'Status', k: 'status', r: function (m) { return html`<${Pill} tone=${{ ready: 'good', released: 'acc', training: 'warn', failed: 'bad', retired: '' }[m.status]}>${statusName(m)}</${Pill}>`; } },
            { l: 'Params', k: 'params', num: 1, v: function (m) { return m.params; }, r: function (m) { return IT.fmtParams(m.params); } },
            { l: 'Score', k: 'sc', num: 1, v: function (m) { return m.skills ? IT.modelOverall(S, m) : -1; }, r: function (m) { return m.skills ? fmtScore(IT.modelOverall(S, m)) : '—'; } },
            { l: '', k: 'act', r: function (m) { return (m.status === 'ready' || m.status === 'released') ? html`<div class="row nowrap">
              ${m.status === 'ready' && IT.arch(m.arch).gen && html`<${Btn} small kind="pri" onClick=${function () { act(function () { return IT.releaseModel(S, m, 'full', 0); }, 'Gepubliceerd!'); }}>Publiceer</${Btn}>`}
              ${!m.licensed && html`<${Btn} small onClick=${function () { act(function () { return IT.sellLicense(S, m); }); }}>Licentie ${E(IT.licenseValue(S, m))}</${Btn}>`}</div>` : ''; } }
          ]} />
        <p class="muted small">Geld verdienen met een model: verkoop een licentie (eenmalig), lever het op bij een opdracht (Bedrijf → Opdrachten), of publiceer het en start een API of platform (Product).</p>
      </${Sec}>
      ${sel && html`<${ModelDetail} m=${sel} onClose=${function () { st[1](null); }} />`}
    </div>`;
  }
  function statusName(m) { return { ready: 'Klaar', released: m.rel ? IT.releaseStages[m.rel.stage] : 'Gepubliceerd', training: 'Training', failed: 'Mislukt', retired: 'Uitgefaseerd' }[m.status] || m.status; }
  function ModelDetail(p) {
    var S = UI.S, m = p.m, st = useState(null);
    var scores = m.skills ? IT.modelScores(S, m) : null;
    var job = S.jobs.find(function (j) { return j.model === m.id; });
    return html`<${Modal} title=${modelLabel(m)} onClose=${p.onClose} wide footer=${html`
      ${(m.status === 'ready' || m.status === 'released') && html`<${Btn} kind="pri" onClick=${function () { st[1]('release'); }}>${m.status === 'ready' ? 'Publiceren' : 'Releasefase'}</${Btn}>`}
      ${(m.status === 'ready' || m.status === 'released') && html`<${Btn} onClick=${function () { st[1]('post'); }}>Verbeteren</${Btn}>`}
      ${(m.status === 'ready' || m.status === 'released') && html`<${Btn} onClick=${function () { UI.chatModel = m.id; p.onClose(); UI.go('ai', 'chat'); }}>Chat-test</${Btn}>`}
      ${(m.status === 'ready' || m.status === 'released') && !m.licensed && html`<${Btn} onClick=${function () { act(function () { return IT.sellLicense(S, m); }); }}>Licentie verkopen (${E(IT.licenseValue(S, m))})</${Btn}>`}
      ${m.status === 'released' && html`<${Btn} kind="warn" onClick=${function () { act(function () { return IT.retireModel(S, m); }); p.onClose(); }}>Uitfaseren</${Btn}>`}
      ${m.status === 'released' && !m.legacy && html`<${Btn} onClick=${function () { act(function () { return IT.retireModel(S, m, true); }, 'Gemarkeerd als legacy.'); }}>Legacy</${Btn}>`}
    `}>
      ${m.failMsg && html`<div class="alert bad">${m.failMsg}</div>`}
      <${KV} items=${[['Architectuur', IT.arch(m.arch).name], ['Parameters', IT.fmtParams(m.params) + (m.active !== m.params ? ' (' + IT.fmtParams(m.active) + ' actief)' : '')], ['Context', N(m.ctx)], ['Training tokens', IT.fmtTok(m.tokens || 0)],
        ['Modaliteiten', m.mods.join(', ')], ['Post-training', m.post.length ? m.post.join(', ') : '—'], m.econ && ['Kosten / M tokens', '€' + m.econ.costPerM.toPrecision(3)], m.econ && ['Snelheid', N(m.econ.speed) + ' tok/s'],
        m.finalLoss && ['Loss (train/val)', m.finalLoss.toFixed(3) + ' / ' + m.valLoss.toFixed(3)], m.trainCost != null && ['Trainingskosten', E(m.trainCost)], m.elo && ['Arena Elo', Math.round(m.elo)], ['Reasoning', m.reason ? 'ja' : 'nee'], ['Vervuiling', P(m.contam || 0)]]} />
      ${job && html`<div class="mt"><${JobCard} j=${job} /></div>`}
      ${scores && html`<${Sec} title="Benchmarks (huidige generatie)"><div class="bench-grid">${D.benchCats.map(function (c) { var v = scores[c.id]; return html`<div class="bg"><span>${c.name}<small> ${IT.benchGenName(IT.benchGen(S, c.id))}</small></span><${Bar} value=${(v || 0) / 100} tone=${scoreTone(v)} label=${fmtScore(v)} /></div>`; })}</div>
        <p class="muted small">Benchmarks zijn inclusief effect van datavervuiling (${P(m.contam || 0)}). De arena en echte gebruikers merken dat niet.</p></${Sec}>`}
      ${st[0] === 'release' && html`<${ReleaseModal} m=${m} onClose=${function () { st[1](null); }} />`}
      ${st[0] === 'post' && html`<${PostModal} m=${m} onClose=${function () { st[1](null); }} />`}
    </${Modal}>`;
  }
  function ReleaseModal(p) {
    var S = UI.S, m = p.m, st = useState(m.rel ? m.rel.stage : 'beta'), mk = useState(0);
    var lead = IT.perceived(S, m) - S.world.frontierQ;
    return html`<${Modal} title=${'Release: ' + modelLabel(m)} onClose=${p.onClose} footer=${html`<${Btn} kind="pri" onClick=${function () { act(function () { return IT.releaseModel(S, m, st[0], mk[0]); }, 'Gepubliceerd.'); p.onClose(); }}>Bevestigen</${Btn}>`}>
      <${Field} label="Releasefase"><${Sel} value=${st[0]} onChange=${st[1]} options=${Object.keys(IT.releaseStages).map(function (k) { return [k, IT.releaseStages[k]]; })} /></${Field}>
      <p class="muted small">Alpha/closed beta: alleen voor early-access-abonnementen, test bugs weg. Volledige release zonder testtijd verhoogt het risico op bugs. Open source: +reputatie en ontwikkelaars, maar gratis alternatief voor je eigen klanten.</p>
      <${Field} label="Marketingcampagne (€)"><${Num} value=${mk[0]} onChange=${mk[1]} /></${Field}>
      <${KV} items=${[['Voorsprong op frontier', (lead >= 0 ? '+' : '') + lead.toFixed(2)], ['Testdagen', (m.rel && m.rel.tested) || 0], ['Verwachte hype', lead > 0.08 ? 'Viraal mogelijk' : lead > 0 ? 'Positief' : 'Beperkt']]} />
    </${Modal}>`;
  }
  function PostModal(p) {
    var S = UI.S, m = p.m;
    var st = useState({ kind: 'sft', datasets: [], systems: [], cloud: { gpu: '', count: 0 }, quant: 'int8', frac: 0.2, other: '', tokens: 2e9, name: m.name + ' Mini', size: 0.15 });
    var o = st[0], set = function (k, v) { var n = Object.assign({}, o); n[k] = v; st[1](n); };
    var k = IT.postKinds.find(function (x) { return x.id === o.kind; });
    var student = null;
    if (o.kind === 'distill') { student = JSON.parse(JSON.stringify(m.design)); student.layers = Math.max(2, Math.round(m.design.layers * Math.sqrt(o.size) * 1.2)); student.hidden = Math.max(64, Math.round(m.design.hidden * Math.sqrt(o.size) / 64) * 64); student.heads = Math.max(1, Math.round(student.hidden / 128)); if (student.arch === 'moe') student.arch = IT.has(S, 'arch_decoder') ? 'dec' : student.arch; }
    var opts = { datasets: o.datasets, systems: o.systems, cloud: o.cloud, quant: o.quant, frac: o.frac, other: o.other, tokens: o.tokens, name: o.name, student: student };
    return html`<${Modal} title=${'Verbeteren: ' + modelLabel(m)} onClose=${p.onClose} wide footer=${html`<${Btn} kind="pri" onClick=${function () { var r = act(function () { return IT.startPost(S, m, o.kind, opts); }, 'Gestart.'); if (r && r.ok) p.onClose(); }}>Start</${Btn}>`}>
      <${Field} label="Methode"><${Sel} value=${o.kind} onChange=${function (v) { set('kind', v); }} options=${IT.postKinds.map(function (x) { return [x.id, x.name + (x.tech && !IT.has(S, x.tech) ? ' (onderzoek nodig)' : ''), x.tech && !IT.has(S, x.tech)]; })} /></${Field}>
      <p class="muted small">${k.desc}</p>
      ${(k.data) && html`<${Field} label="Data" wide><${DataPick} value=${o.datasets} onChange=${function (v) { set('datasets', v); }} /></${Field}>`}
      ${o.kind === 'quant' && html`<${Field} label="Niveau"><${Sel} value=${o.quant} onChange=${function (v) { set('quant', v); }} options=${[['int8', 'INT8 (−0,5% kwaliteit, ~1,7× sneller)'], ['int4', 'INT4 (−2,5%, ~2,8× sneller)']]} /></${Field}>`}
      ${o.kind === 'prune' && html`<${Field} label=${'Verwijder ' + P(o.frac)}><${Slider} min="0.05" max="0.6" step="0.05" value=${o.frac} onChange=${function (v) { set('frac', v); }} /></${Field}>`}
      ${(o.kind === 'merge' || o.kind === 'specdec') && html`<${Field} label=${o.kind === 'merge' ? 'Tweede model (zelfde basis)' : 'Draft-model (klein)'}><${Sel} value=${o.other} onChange=${function (v) { set('other', v); }} options=${[['', '— kies —']].concat(S.models.filter(function (x) { return x !== m && x.skills; }).map(function (x) { return [x.id, modelLabel(x) + ' (' + IT.fmtParams(x.params) + ')']; }))} /></${Field}>`}
      ${o.kind === 'distill' && html`<div class="row wrap"><${Field} label="Naam student"><${Txt} value=${o.name} onChange=${function (v) { set('name', v); }} /></${Field}>
        <${Field} label=${'Studentgrootte ≈ ' + P(o.size)}><${Slider} min="0.02" max="0.6" step="0.01" value=${o.size} onChange=${function (v) { set('size', v); }} /></${Field}>
        <${Field} label="Tokens"><${Num} value=${o.tokens} onChange=${function (v) { set('tokens', v); }} /></${Field}></div>
        <p class="muted small">Student: ${IT.fmtParams(IT.designStats(S, student).params)} parameters.</p>`}
      <${Field} label="Hardware" wide><${HwPick} value=${o.systems} onChange=${function (v) { set('systems', v); }} cloud=${o.cloud} onCloud=${function (v) { set('cloud', v); }} /></${Field}>
    </${Modal}>`;
  }

  // ---------- Designer ----------
  function QuickTrain() {
    var S = UI.S, sz = useState('m'), plan = IT.autoTrain(S, sz[0]);
    return html`<${Sec} title="Model trainen">
      <p class="muted small">Kies hoe lang de training mag duren. De game zoekt automatisch het beste model voor je vrije hardware, data en budget.</p>
      <${Tabs} value=${sz[0]} onChange=${sz[1]} tabs=${[['s', 'Snel (≤5 dagen)'], ['m', 'Normaal (≤20 dagen)'], ['l', 'Groot (≤60 dagen)']]} />
      ${plan.ok ? html`<div class="stats">
          <${Stat} label="Modelgrootte" value=${IT.fmtParams(plan.plan.e.params)} sub=${IT.arch(plan.plan.d.arch).name} />
          <${Stat} label="Duur" value=${IT.fmtDays(plan.plan.e.days)} />
          <${Stat} label="Kosten" value=${E(plan.plan.e.cost)} />
          <${Stat} label="Verwachte score" value=${fmtScore(IT.scoreFor(S, plan.plan.e.predCap, 'general', Math.max(0, IT.benchGen(S, 'general') - 2)))} sub="op klantbenchmarks" />
        </div>
        <${Btn} kind="pri" full onClick=${function () { var r = act(function () { return IT.startAutoTrain(S, sz[0]); }); if (r && r.ok) UI.go('ai', 'jobs'); }}>Start training</${Btn}>`
      : html`<div class="alert warn">${plan.msg}</div>`}
      <p class="muted small">Betere modellen krijg je met meer data (AI → Data), betere GPU’s (Infra) en onderzoek (Bedrijf → Onderzoek).</p>
    </${Sec}>`;
  }
  function DesignerTab() {
    var S = UI.S, adv = useState(S.flags.simple === false);
    return html`<div>
      <${QuickTrain} />
      <${Btn} onClick=${function () { adv[1](!adv[0]); }}>${adv[0] ? '▾ Geavanceerd ontwerp verbergen' : '▸ Zelf ontwerpen (geavanceerd)'}</${Btn}>
      ${adv[0] && html`<${Designer} />`}
    </div>`;
  }
  function Designer() {
    var S = UI.S, dr = draft(S), d = dr.d, t = dr.t;
    var _ = useState(0), force = function () { _[1](_[0] + 1); };
    var setD = function (k, v) { d[k] = v; force(); }, setT = function (k, v) { t[k] = v; force(); };
    var a = IT.arch(d.arch);
    var est = IT.estimateTraining(S, d, t);
    var opt = function (obj) { return Object.keys(obj).map(function (k) { var o = obj[k]; var av = IT.optAvail(S, o); return [k, o.name + (av ? '' : ' 🔒'), !av]; }); };
    var preset = function (sz) {
      var rec = d.arch === 'lstm' || d.arch === 'gru' || d.arch === 'rnn', pr = { s: rec ? [2, 256] : [6, 384], m: rec ? [3, 768] : [12, 768], l: rec ? [4, 1536] : [24, 2048], xl: rec ? [6, 2048] : [48, 6144], xxl: [96, 16384] }[sz];
      d.layers = pr[0]; d.hidden = pr[1]; d.heads = Math.max(1, Math.round(pr[1] / 128)); force();
    };
    var lossPts = []; for (var i = 1; i <= 24; i++) lossPts.push(est.lossAt(i / 24));
    return html`<div>
      <${Sec} title="1. Architectuur">
        <div class="formgrid">
          <${Field} label="Modelnaam"><${Txt} value=${d.name} onChange=${function (v) { setD('name', v); }} /></${Field}>
          <${Field} label="Versie"><${Txt} value=${d.version} onChange=${function (v) { setD('version', v); }} /></${Field}>
          <${Field} label="Architectuur"><${Sel} value=${d.arch} onChange=${function (v) { setD('arch', v); }} options=${D.archs.map(function (x) { var av = IT.archAvail(S, x); return [x.id, x.name + (av ? '' : ' 🔒'), !av]; })} /></${Field}>
          <${Field} label="Lagen"><${Num} int value=${d.layers} onChange=${function (v) { setD('layers', Math.max(1, v)); }} /></${Field}>
          <${Field} label="Hidden dimension"><${Num} int value=${d.hidden} onChange=${function (v) { setD('hidden', Math.max(16, v)); }} /></${Field}>
          <${Field} label="Context"><${Num} int value=${d.ctx} onChange=${function (v) { setD('ctx', Math.max(16, v)); }} /></${Field}>
        </div>
        <div class="row wrap">${['s', 'm', 'l', 'xl', 'xxl'].map(function (s) { return html`<${Btn} small onClick=${function () { preset(s); }}>${s.toUpperCase()}</${Btn}>`; })}</div>
        <${Adv} title="Geavanceerde architectuur">
          <div class="formgrid">
            <${Field} label="Attention heads"><${Num} int value=${d.heads} onChange=${function (v) { setD('heads', Math.max(1, v)); }} /></${Field}>
            <${Field} label="Vocabulary size"><${Num} int value=${d.vocab} onChange=${function (v) { setD('vocab', Math.max(64, v)); }} /></${Field}>
            ${a.moe && html`<${Field} label="Experts"><${Num} int value=${d.experts} onChange=${function (v) { setD('experts', Math.max(2, v)); }} /></${Field}>`}
            ${a.moe && html`<${Field} label="Actieve experts"><${Num} int value=${d.topk} onChange=${function (v) { setD('topk', Math.max(1, v)); }} /></${Field}>`}
            <${Field} label="Attention type"><${Sel} value=${d.attn} onChange=${function (v) { setD('attn', v); }} options=${opt(D.attn)} /></${Field}>
            <${Field} label="Positional encoding"><${Sel} value=${d.pos} onChange=${function (v) { setD('pos', v); }} options=${opt(D.posenc)} /></${Field}>
            <${Field} label="Activatie"><${Sel} value=${d.act} onChange=${function (v) { setD('act', v); }} options=${opt(D.acts)} /></${Field}>
            <${Field} label="Precisie"><${Sel} value=${d.prec} onChange=${function (v) { setD('prec', v); }} options=${opt(D.precisions)} /></${Field}>
            <${Field} label="Quantization (inferentie)"><${Sel} value=${d.quant} onChange=${function (v) { setD('quant', v); }} options=${opt(D.quants)} /></${Field}>
            <${Field} label="Tokenizer"><${Sel} value=${d.tok} onChange=${function (v) { setD('tok', v); }} options=${opt(D.tokenizers)} /></${Field}>
          </div>
          <${Field} label="Modaliteiten" wide><div class="row wrap">${['text', 'image', 'audio', 'video'].map(function (mo) { var on = d.mods.indexOf(mo) >= 0; return html`<${Tog} label=${mo} value=${on} onChange=${function (v) { d.mods = v ? d.mods.concat([mo]) : d.mods.filter(function (x) { return x !== mo; }); force(); }} />`; })}</div></${Field}>
        </${Adv}>
        <${KV} items=${[['Parameters', IT.fmtParams(est.params)], ['Actief', IT.fmtParams(est.active)], ['Head dim', Math.round(est.st.head)], ['Vormkwaliteit', P(est.st.shapeQ)], ['KV-cache/token', N(est.st.kvPerTok / 1024) + ' KB']]} />
      </${Sec}>
      <${Sec} title="2. Data">
        <${DataPick} value=${t.datasets} onChange=${function (v) { setT('datasets', v); }} />
        <div class="formgrid">
          <${Field} label="Epochs" tip="Aantal keer door de data. Boven ~4 dreigt overfitting."><${Num} value=${t.epochs} onChange=${function (v) { setT('epochs', IT.clamp(v, 0.05, 50)); }} /></${Field}>
        </div>
        <${KV} items=${[['Unieke tokens', IT.fmtTok(est.unique)], ['Totaal', IT.fmtTok(est.tokens)], ['Kwaliteit', P(est.mix.q)], ['Diversiteit', P(est.mix.div)], ['Vervuiling', P(est.mix.con)], ['Tokens/param', (est.tokens / Math.max(1, est.active)).toFixed(1)]]} />
      </${Sec}>
      <${Sec} title="3. Hardware">
        <${HwPick} value=${t.systems} onChange=${function (v) { setT('systems', v); }} cloud=${t.cloud} onCloud=${function (v) { setT('cloud', v); }} />
      </${Sec}>
      <${Sec} title="4. Trainingsinstellingen">
        <div class="formgrid">
          <${Field} label="Learning rate" hint=${'Optimum ≈ ' + est.lrOpt.toExponential(1)}><${Num} value=${t.lr} onChange=${function (v) { setT('lr', v); }} /></${Field}>
          <${Field} label="Batch (tokens)" hint=${'Optimum ≈ ' + IT.fmtTok(est.batchOpt)}><${Num} int value=${t.batch} onChange=${function (v) { setT('batch', Math.max(256, v)); }} /></${Field}>
          <${Field} label="Optimizer"><${Sel} value=${t.opt} onChange=${function (v) { setT('opt', v); }} options=${opt(D.optimizers)} /></${Field}>
          <${Field} label="Scheduler"><${Sel} value=${t.sched} onChange=${function (v) { setT('sched', v); }} options=${opt(D.schedulers)} /></${Field}>
          <${Field} label="Checkpoint elke (dagen)" tip="0 = geen checkpoints: bij een storing ben je alles kwijt."><${Num} value=${t.ckptEvery} onChange=${function (v) { setT('ckptEvery', Math.max(0, v)); }} /></${Field}>
          <${Field} label="Budgetlimiet (€, 0=geen)"><${Num} value=${t.budget || 0} onChange=${function (v) { setT('budget', Math.max(0, v)); }} /></${Field}>
        </div>
        <${Adv} title="Geavanceerde training & parallelisme">
          <div class="formgrid">
            <${Field} label="Gradient accumulation"><${Num} int value=${t.accum} onChange=${function (v) { setT('accum', Math.max(1, v)); }} /></${Field}>
            <${Field} label="Warmup (fractie)"><${Num} value=${t.warmup} onChange=${function (v) { setT('warmup', IT.clamp(v, 0, 0.3)); }} /></${Field}>
            <${Field} label="Weight decay"><${Num} value=${t.wd} onChange=${function (v) { setT('wd', IT.clamp(v, 0, 1)); }} /></${Field}>
            <${Field} label="Dropout"><${Num} value=${t.dropout} onChange=${function (v) { setT('dropout', IT.clamp(v, 0, 0.5)); }} /></${Field}>
            <${Field} label="Tensor parallel"><${Num} int value=${t.par.tp} onChange=${function (v) { t.par.tp = Math.max(1, v); force(); }} /></${Field}>
            <${Field} label="Pipeline parallel"><${Num} int value=${t.par.pp} onChange=${function (v) { t.par.pp = Math.max(1, v); force(); }} /></${Field}>
            <${Field} label="Expert parallel"><${Num} int value=${t.par.ep} onChange=${function (v) { t.par.ep = Math.max(1, v); force(); }} /></${Field}>
          </div>
          <div class="row wrap">
            <${Tog} label="Gradient clipping" value=${t.clip} onChange=${function (v) { setT('clip', v); }} />
            <${Tog} label="Mixed precision" value=${t.mixed} onChange=${function (v) { setT('mixed', v); }} />
            <${Tog} label="Activation checkpointing" value=${t.ckptAct} onChange=${function (v) { setT('ckptAct', v); }} />
            <${Tog} label="Sharded optimizer (ZeRO)" value=${t.par.zero} onChange=${function (v) { t.par.zero = v; force(); }} />
            <${Tog} label="CPU-offloading" value=${t.offload} onChange=${function (v) { setT('offload', v); }} />
          </div>
        </${Adv}>
      </${Sec}>
      <${Sec} title="5. Schatting vooraf">
        ${est.err.map(function (e) { return html`<div class="alert bad">${e}</div>`; })}
        ${est.warn.map(function (e) { return html`<div class="alert warn">${e}</div>`; })}
        <div class="stats">
          <${Stat} label="Trainingsduur" value=${IT.fmtDays(est.days)} sub=${IT.fmtTok(est.tps) + ' tok/s'} />
          <${Stat} label="Kosten" value=${E(est.cost)} sub=${E(est.costDay) + '/dag'} />
          <${Stat} label="VRAM per GPU" value=${est.memGpu.toFixed(1) + ' GB'} sub=${'van ' + est.minVram + ' GB'} tone=${est.fits ? '' : 'bad'} />
          <${Stat} label="GPU-utilisatie (MFU)" value=${P(est.mfu)} sub=${est.nG + ' GPU’s, DP ' + est.dp} />
          <${Stat} label="Compute" value=${est.flops.toExponential(1)} sub="FLOPs" />
          <${Stat} label="Divergentierisico" value=${P(est.risk)} tone=${est.risk > 0.25 ? 'bad' : est.risk > 0.1 ? 'warn' : ''} />
          <${Stat} label="Verwachte kwaliteit" value=${est.predCap.toFixed(2)} sub=${'≈ score ' + fmtScore(IT.scoreFor(S, est.predCap, 'general')) + ' algemeen'} />
          <${Stat} label="Inferentie" value=${est.ok ? '€' + IT.modelEcon(S, { params: est.params, active: est.active, design: d, quant: d.quant, ctxCost: est.st.ctxCost, speedMul: 1 }).costPerM.toPrecision(2) + '/M' : '—'} sub="op referentie-GPU" />
        </div>
        <${Spark} data=${lossPts} label="Verwachte losscurve" fmt=${function (v) { return v.toFixed(2); }} />
        <div class="row">
          <${Btn} kind="pri" disabled=${!est.ok} onClick=${function () { var r = act(function () { return IT.startTraining(S, d, t, { queue: true, budget: t.budget }); }); if (r && r.ok) { UI.toast(r.queued ? 'In wachtrij gezet.' : 'Training gestart!', 'good'); UI.draft.d = JSON.parse(JSON.stringify(d)); UI.draft.d.version = String((+d.version || 1) + 1); UI.go('ai', 'jobs'); } }}>Start training</${Btn}>
          <${Btn} onClick=${function () { UI.draft = null; force(); }}>Reset</${Btn}>
        </div>
      </${Sec}>
    </div>`;
  }
  UI.DataPick = DataPick;
  function DataPick(p) {
    var S = UI.S;
    if (!S.datasets.length) return html`<${Empty}>Geen datasets. Koop of verzamel data onder AI → Data.</${Empty}>`;
    return html`<div class="pick">${S.datasets.map(function (ds) {
      var on = p.value.indexOf(ds.id) >= 0;
      return html`<label class=${cls('pk', on && 'on', ds.busy && 'dis')}><input type="checkbox" checked=${on} disabled=${ds.busy} onChange=${function () { p.onChange(on ? p.value.filter(function (x) { return x !== ds.id; }) : p.value.concat([ds.id])); }} />
        <span><b>${ds.name}</b><small>${D.domainNames[ds.dom]} · ${IT.fmtTok(ds.tokens)} · q ${P(ds.q)}${ds.busy ? ' · bezig' : ''}</small></span></label>`;
    })}</div>`;
  }
  UI.HwPick = HwPick;
  function HwPick(p) {
    var S = UI.S;
    var gs = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g) && !g.own && (g.cls === 'datacenter' || g.cls === 'accel' || IT.yearOf(S.day) < 2016); });
    var c = p.cloud || { gpu: '', count: 0 };
    var cg = c.gpu && IT.gpu(S, c.gpu);
    return html`<div>
      <div class="pick">${S.systems.map(function (s) {
        var on = p.value.indexOf(s.id) >= 0, g = IT.sysGpu(S, s);
        return html`<label class=${cls('pk', on && 'on')}><input type="checkbox" checked=${on} onChange=${function () { p.onChange(on ? p.value.filter(function (x) { return x !== s.id; }) : p.value.concat([s.id])); }} />
          <span><b>${s.name}</b><small>${g ? s.spec.ngpu + '× ' + g.name + ' · ' + s.vram + ' GB' : 'CPU'} · ${sysAssignLabel(S, s.assign)}${s.broken ? ' · defect' : ''}${S.day < s.ready ? ' · in levering' : ''}</small></span></label>`;
      })}</div>
      <${Adv} title="Cloud-GPU’s huren" open=${c.count > 0}>
        <div class="formgrid">
          <${Field} label="GPU-type"><${Sel} value=${c.gpu} onChange=${function (v) { p.onCloud(Object.assign({}, c, { gpu: v })); }} options=${[['', '— geen —']].concat(gs.map(function (g) { return [g.id, g.name + ' (' + E(IT.rentPrice(S, g), 2) + '/u)']; }))} /></${Field}>
          <${Field} label="Aantal"><${Num} int value=${c.count} onChange=${function (v) { p.onCloud(Object.assign({}, c, { count: Math.max(0, v) })); }} /></${Field}>
        </div>
        ${cg && c.count > 0 && html`<p class="muted small">≈ ${E(IT.rentPrice(S, cg) * 24 * c.count)} per dag${IT.futuresGpus(S) ? ' (minus ' + IT.futuresGpus(S) + ' vooruitgekochte GPU’s)' : ''}.</p>`}
      </${Adv}>
    </div>`;
  }

  // ---------- Jobs ----------
  function JobCard(p) {
    var S = UI.S, j = p.j, e = j.est || {};
    var f = j.done / j.total, last = j.loss[j.loss.length - 1];
    var left = e.tps ? (j.total - j.done) / (e.tps * 86400 * 1.5 * S.diff.train * (j.design ? IT.designStats(S, j.design).fpt : 1)) : Infinity;
    var st = { running: 'Loopt', queued: 'Wachtrij', paused: 'Gepauzeerd', failed_ckpt: 'Gedivergeerd' }[j.status];
    return html`<div class="card">
      <div class="row between"><b>${IT.jobLabel(S, j)} <small class="muted">${j.kind === 'pretrain' ? 'pretraining' : j.kind}</small></b><${Pill} tone=${j.status === 'running' ? 'good' : j.status === 'failed_ckpt' ? 'bad' : 'warn'}>${st}</${Pill}></div>
      <${Bar} value=${f} label=${P(f, 1)} />
      ${j.kind === 'pretrain' && j.loss.length > 1 && html`<${Spark} data=${j.loss.map(function (x) { return x.t; })} data2=${j.loss.map(function (x) { return x.v; })} label="train / val loss" fmt=${function (v) { return v.toFixed(2); }} />`}
      <${KV} items=${[last && ['Loss (train/val)', last.t.toFixed(3) + ' / ' + last.v.toFixed(3)], ['Tokens/s', IT.fmtTok(e.tps || 0)], ['GPU-utilisatie', P(e.mfu || 0)], ['VRAM', (e.memGpu || 0).toFixed(1) + ' / ' + (e.minVram || 0) + ' GB'], ['Energie', N((e.watts || 0) / 1000) + ' kW'], ['Resterend', j.status === 'running' ? IT.fmtDays(left) : '—'], ['Kosten tot nu', E(j.cost)], ['Checkpoint', P(j.ckpt / j.total)]]} />
      <div class="row wrap">
        ${j.status === 'running' && html`<${Btn} small onClick=${function () { act(function () { IT.pauseJob(S, j); }, 'Gepauzeerd.'); }}>Pauzeer</${Btn}>`}
        ${j.status === 'paused' && html`<${Btn} small onClick=${function () { act(function () { return IT.resumeJob(S, j); }); }}>Hervat</${Btn}>`}
        ${j.status === 'failed_ckpt' && html`<${Btn} small kind="pri" onClick=${function () { act(function () { return IT.resumeJob(S, j, j.cfg.lr * 0.5); }, 'Hervat met LR ×0,5.'); }}>Hervat (LR ×0,5)</${Btn}>`}
        <${Btn} small kind="warn" onClick=${function () { act(function () { IT.cancelJob(S, j); }, 'Geannuleerd.'); }}>Annuleer</${Btn}>
      </div>
    </div>`;
  }
  function Jobs() {
    var S = UI.S;
    return html`<div>
      <${Sec} title=${'Trainingen (' + S.jobs.length + ')'}>${S.jobs.length ? S.jobs.map(function (j) { return html`<${JobCard} key=${j.id} j=${j} />`; }) : html`<${Empty}>Geen actieve trainingen.</${Empty}>`}</${Sec}>
      <${Sec} title=${'Dataverwerking (' + S.dataJobs.length + ')'}>${S.dataJobs.length ? S.dataJobs.map(function (j) { return html`<div class="card"><b>${j.label}</b><${Bar} value=${j.done / j.days} label=${IT.fmtDays(j.days - j.done) + ' resterend'} /></div>`; }) : html`<${Empty}>Geen dataverwerking.</${Empty}>`}</${Sec}>
    </div>`;
  }

  // ---------- Data ----------
  function Data() {
    var S = UI.S, st = useState(null), mg = useState([]), op = useState({ op: 'collect', dom: 'text', tokens: 1e9, kind: 'instruct', model: '' });
    var o = op[0], so = function (k, v) { var n = Object.assign({}, o); n[k] = v; op[1](n); };
    var models = S.models.filter(function (m) { return m.skills && IT.arch(m.arch).gen; });
    return html`<div>
      <${Sec} title=${'Eigen datasets (' + S.datasets.length + ')'}>
        <${Table} rows=${S.datasets} searchable cols=${[
          { l: 'Dataset', k: 'name', r: function (d) { return html`<b>${d.name}</b><div class="muted small">${D.domainNames[d.dom]} · ${d.source}${d.busy ? ' · bezig' : ''}</div>`; } },
          { l: 'Tokens', k: 'tokens', num: 1, v: function (d) { return d.tokens; }, r: function (d) { return IT.fmtTok(d.tokens); } },
          { l: 'Kwal.', k: 'q', num: 1, v: function (d) { return d.q; }, r: function (d) { return P(d.q); } },
          { l: 'Div.', k: 'div', num: 1, r: function (d) { return P(d.div); } },
          { l: 'Vervuil.', k: 'con', num: 1, r: function (d) { return P(d.con); } },
          { l: '', k: 'a', r: function (d) { return html`<div class="row nowrap">
            ${['clean', 'dedupe', 'filter'].map(function (k) { var def = IT.dataOps[k]; return html`<${Btn} small disabled=${d.busy || (def.tech && !IT.has(S, def.tech))} title=${def.desc} onClick=${function () { act(function () { return IT.startDataJob(S, k, { ds: d.id }); }, def.name + ' gestart.'); }}>${def.name.split(' ')[0]}</${Btn}>`; })}
            <${Btn} small disabled=${!d.resellable} onClick=${function () { act(function () { var r = IT.sellDataset(S, d, true); return r.ok ? { ok: true, msg: 'Licentie verkocht: ' + E(r.value) } : r; }); }}>Licentie</${Btn}>
            <${Btn} small kind="warn" disabled=${!d.resellable} onClick=${function () { act(function () { var r = IT.sellDataset(S, d); return r.ok ? { ok: true, msg: 'Verkocht: ' + E(r.value) } : r; }); }}>Verkoop</${Btn}>
          </div>`; } }]} />
        <${Adv} title="Datasets samenvoegen">
          <${DataPick} value=${mg[0]} onChange=${mg[1]} />
          <${Btn} small onClick=${function () { act(function () { return IT.mergeDatasets(S, mg[0]); }, 'Samengevoegd.'); mg[1]([]); }}>Samenvoegen</${Btn}>
        </${Adv}>
        <p class="muted small">Opslag: ${E(IT.sum(S.datasets, function (d) { return IT.dsStorageTB(d); }) * 22 * Math.pow(0.88, IT.yearFrac(S.day) - 2012))}/mnd · Licenties: ${E(IT.sum(S.datasets, function (d) { return d.monthly || 0; }))}/mnd</p>
      </${Sec}>
      <${Sec} title="Data maken">
        <div class="formgrid">
          <${Field} label="Methode"><${Sel} value=${o.op} onChange=${function (v) { so('op', v); }} options=${[['collect', 'Verzamelen (crawlen)'], ['annotate', 'Annoteren' + (IT.has(S, 'data_annot') ? '' : ' 🔒'), !IT.has(S, 'data_annot')], ['synth', 'Synthetisch' + (IT.has(S, 'data_synth') ? '' : ' 🔒'), !IT.has(S, 'data_synth')]]} /></${Field}>
          ${o.op !== 'annotate' && html`<${Field} label="Domein"><${Sel} value=${o.dom} onChange=${function (v) { so('dom', v); }} options=${D.domains.filter(function (x) { return x !== 'pref'; }).map(function (x) { return [x, D.domainNames[x]]; })} /></${Field}>`}
          ${o.op === 'annotate' && html`<${Field} label="Soort"><${Sel} value=${o.kind} onChange=${function (v) { so('kind', v); }} options=${[['instruct', 'Instructiedata (voor SFT)'], ['pref', 'Voorkeursdata (voor DPO)']]} /></${Field}>`}
          ${o.op === 'synth' && html`<${Field} label="Generatormodel"><${Sel} value=${o.model} onChange=${function (v) { so('model', v); }} options=${[['', '— kies —']].concat(models.map(function (m) { return [m.id, modelLabel(m)]; }))} /></${Field}>`}
          <${Field} label="Tokens"><${Num} value=${o.tokens} onChange=${function (v) { so('tokens', v); }} /></${Field}>
        </div>
        <p class="muted small">${IT.dataOps[o.op].desc} Annotatie gaat sneller en goedkoper met eigen annotators.</p>
        <${Btn} kind="pri" onClick=${function () { act(function () { return IT.startDataJob(S, o.op, { dom: o.dom, tokens: o.tokens, kind: o.kind, model: o.model }); }, 'Gestart.'); }}>Start</${Btn}>
      </${Sec}>
      <${Sec} title=${'Datamarkt (' + S.dataMarket.length + ')'}>
        <${Table} rows=${S.dataMarket} searchable sort="price" cols=${[
          { l: 'Aanbod', k: 'name', r: function (d) { return html`<b>${d.name}</b><div class="muted small">${D.domainNames[d.dom]} · ${d.seller} · ${d.license === 'monthly' ? 'maandlicentie' : 'eenmalig'}</div>`; } },
          { l: 'Tokens', k: 'tokens', num: 1, v: function (d) { return d.tokens; }, r: function (d) { return IT.fmtTok(d.tokens); } },
          { l: 'Kwal.', k: 'q', num: 1, v: function (d) { return d.q; }, r: function (d) { return P(d.q); } },
          { l: 'Vervuil.', k: 'con', num: 1, r: function (d) { return P(d.con); } },
          { l: 'Prijs', k: 'price', num: 1, v: function (d) { return d.price; }, r: function (d) { return d.license === 'monthly' ? E(d.price * 0.12) + '/mnd' : E(d.price); } },
          { l: '', k: 'b', r: function (d) { return html`<${Btn} small kind="pri" onClick=${function () { act(function () { return IT.buyDataset(S, d); }, 'Gekocht.'); }}>Koop</${Btn}>`; } }]} />
      </${Sec}>
    </div>`;
  }

  // ---------- Benchmarks & Arena ----------
  function Bench() {
    var S = UI.S, st = useState('general'), cat = st[0];
    var all = IT.allReleasedModels(S).concat(S.models.filter(function (m) { return m.status === 'ready'; }).map(function (m) { return { owner: S.company.name + ' (intern)', m: m, player: true }; }));
    var rows = all.map(function (x) { return { id: x.m.id, x: x, sc: IT.scoreFor(S, x.m.skills[cat], cat, null, x.m.contam) }; }).filter(function (r) { return r.sc != null; }).sort(function (a, b) { return b.sc - a.sc; });
    var arena = IT.allReleasedModels(S).filter(function (x) { return !x.legacy && x.m.elo; }).sort(function (a, b) { return b.m.elo - a.m.elo; });
    var c = D.benchCats.find(function (x) { return x.id === cat; });
    return html`<div>
      <${Sec} title="Ranglijst">
        <${Field} label="Categorie"><${Sel} value=${cat} onChange=${st[1]} options=${D.benchCats.map(function (b) { return [b.id, b.name + ' — ' + IT.benchGenName(IT.benchGen(S, b.id))]; })} /></${Field}>
        <p class="muted small">Generatie ${IT.benchGen(S, cat) + 1}: ${IT.benchGenName(IT.benchGen(S, cat))}. Zodra een model ≥92 scoort, verschijnt een moeilijkere generatie.</p>
        <${Table} rows=${rows} limit=${30} rowCls=${function (r) { return r.x.player ? 'mine' : ''; }} cols=${[
          { l: '#', k: 'i', r: function (r) { return rows.indexOf(r) + 1; } },
          { l: 'Model', k: 'm', r: function (r) { return html`<b>${modelLabel(r.x.m)}</b><div class="muted small">${r.x.owner}${r.x.legacy ? ' · legacy' : ''}</div>`; } },
          { l: 'Score', k: 'sc', num: 1, r: function (r) { return html`<${Pill} tone=${scoreTone(r.sc)}>${r.sc.toFixed(1)}</${Pill}>`; } },
          { l: '€/M', k: 'c', num: 1, r: function (r) { return r.x.m.econ ? '€' + r.x.m.econ.costPerM.toPrecision(2) : '—'; } }]} />
      </${Sec}>
      <${Sec} title="Model Arena (Elo)">
        <p class="muted small">Anonieme gebruikersvergelijkingen. Goede benchmarks garanderen geen hoge arena-score: instructievolgen, voorkeurstraining en hallucinaties tellen zwaar.</p>
        <${Table} rows=${arena.map(function (x) { return { id: x.m.id, x: x }; })} limit=${25} rowCls=${function (r) { return r.x.player ? 'mine' : ''; }} cols=${[
          { l: '#', k: 'i', r: function (r) { return arena.indexOf(r.x) + 1; } },
          { l: 'Model', k: 'm', r: function (r) { return html`<b>${modelLabel(r.x.m)}</b><div class="muted small">${r.x.owner}</div>`; } },
          { l: 'Elo', k: 'e', num: 1, r: function (r) { return Math.round(r.x.m.elo); } }]} empty="De arena start zodra er minstens twee gepubliceerde modellen zijn." />
      </${Sec}>
      <${Sec} title="Records" open=${false}>
        <${Table} rows=${D.benchCats.map(function (b) { return Object.assign({ id: b.id, name: b.name }, S.bench.rec[b.id] || {}); })} cols=${[
          { l: 'Categorie', k: 'name' }, { l: 'Gen', k: 'gen', r: function (r) { return r.gen != null ? IT.benchGenName(r.gen) : '—'; } }, { l: 'Record', k: 'score', num: 1, r: function (r) { return r.score ? r.score.toFixed(1) : '—'; } }, { l: 'Model', k: 'model', r: function (r) { return r.model ? r.model + ' (' + r.owner + ')' : '—'; } }]} />
      </${Sec}>
    </div>`;
  }

  // ---------- Chat ----------
  function Chat() {
    var S = UI.S;
    var ms = S.models.filter(function (m) { return m.skills && (m.status === 'ready' || m.status === 'released'); });
    var st = useState(UI.chatModel || (ms[ms.length - 1] || {}).id || ''), lv = useState('standard'), q = useState(''), log = useState([]);
    var m = ms.find(function (x) { return x.id === st[0]; });
    var send = function (txt) {
      if (!m || !txt) return;
      var r = IT.chatReply(S, m, txt, lv[0]);
      log[1]([{ q: txt, r: r, m: modelLabel(m) }].concat(log[0]).slice(0, 20)); q[1]('');
    };
    var samples = ['Wat is 37 * 24?', 'Schrijf een Python-functie die een lijst sorteert', 'Waarom is de lucht blauw?', 'Vertaal "goedemorgen" naar het Engels', 'Los dit raadsel op: als alle A B zijn en sommige B C, zijn dan sommige A C?', 'Leg DNA-replicatie stap voor stap uit'];
    return html`<div>
      <${Sec} title="Gesimuleerde chat">
        ${!ms.length ? html`<${Empty}>Train eerst een model.</${Empty}>` : html`<div>
          <div class="formgrid">
            <${Field} label="Model"><${Sel} value=${st[0]} onChange=${st[1]} options=${ms.map(function (x) { return [x.id, modelLabel(x)]; })} /></${Field}>
            <${Field} label="Intelligentieniveau"><${Sel} value=${lv[0]} onChange=${lv[1]} options=${D.levels.map(function (l) { return [l.id, l.name + (l.reason && !(m && m.reason) ? ' (vereist reasoningmodel)' : '')]; })} /></${Field}>
          </div>
          <div class="row"><input class="inp grow" id="chatq" value=${q[0]} placeholder="Stel een vraag…" onInput=${function (e) { q[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter') send(q[0]); }} /><${Btn} kind="pri" onClick=${function () { send(q[0]); }}>Verstuur</${Btn}></div>
          <div class="row wrap">${samples.map(function (s) { return html`<${Btn} small onClick=${function () { send(s); }}>${s.slice(0, 28)}…</${Btn}>`; })}</div>
          <p class="muted small">Antwoorden worden gesimuleerd uit de werkelijke vaardigheden van het model per categorie (geen echt AI-model).</p>
          ${log[0].map(function (x) { return html`<div class="chat"><div class="cq">${x.q}</div><div class="ca"><small class="muted">${x.m} · ${x.r.cat} · kwaliteit ${P(x.r.q)}${x.r.correct != null ? (x.r.correct ? ' · ✓ correct' : ' · ✗ fout (juist: ' + (+x.r.truth.toFixed(4)) + ')') : ''}</small><pre>${x.r.text}</pre></div></div>`; })}
        </div>`}
      </${Sec}>
    </div>`;
  }

  UI.screens.ai = { label: 'AI', tabs: [['models', 'Modellen'], ['design', 'Trainen'], ['jobs', 'Voortgang'], ['data', 'Data'], ['bench', 'Benchmarks'], ['chat', 'Chat']], views: { models: Models, design: DesignerTab, jobs: Jobs, data: Data, bench: Bench, chat: Chat },
    badge: function (S) { return { jobs: S.jobs.length + S.dataJobs.length || 0, models: S.models.filter(function (m) { return m.status === 'ready'; }).length || 0 }; } };
  UI.JobCard = JobCard;
})();

/* UI: Product section — platform, subscriptions, router & levels, API, capacity */
(function () {
  var D = IT.D;
  function NoPlatform() {
    var S = UI.S, st = useState(S.company.name + ' Chat');
    var can = S.models.some(function (m) { return m.status === 'released' && IT.arch(m.arch).gen; });
    return html`<${Sec} title="Eigen AI-platform oprichten">
      <p>Met een eigen platform verkoop je abonnementen aan consumenten, studenten, programmeurs en bedrijven. Kosten: €3k ontwikkeling + doorlopend onderhoud en compute.</p>
      ${!can && html`<div class="alert warn">Vereist: een gepubliceerd generatief model (AI → Modellen → Publiceren).</div>`}
      <${Field} label="Platformnaam"><${Txt} value=${st[0]} onChange=${st[1]} /></${Field}>
      <${Btn} kind="pri" disabled=${!can} onClick=${function () { act(function () { return IT.foundPlatform(S, st[0]); }, 'Platform opgericht!'); }}>Oprichten</${Btn}>
    </${Sec}>`;
  }
  function Platform() {
    var S = UI.S, p = S.platform;
    if (!p.founded) return html`<${NoPlatform} />`;
    var stt = p.stats || {};
    var segs = D.segments.map(function (sg) { return [sg.name, stt.bySeg ? stt.bySeg[sg.id] || 0 : 0]; });
    return html`<div>
      <div class="stats">
        <${Stat} label="Gebruikers" value=${N(stt.users || 0)} sub=${N(stt.paid || 0) + ' betalend'} />
        <${Stat} label="Omzet/dag" value=${E(stt.rev || 0)} sub=${'kosten ' + E((stt.cost || 0) + (stt.upkeep || 0))} />
        <${Stat} label="Tevredenheid" value=${P(p.satAvg || 0)} tone=${(p.satAvg || 0) < 0.5 ? 'warn' : ''} />
        <${Stat} label="Bezetting" value=${P(p.util || 0)} tone=${(p.util || 0) > 1 ? 'bad' : (p.util || 0) > 0.85 ? 'warn' : ''} sub=${'TTFT ' + (p.ttft || 0).toFixed(2) + ' s'} />
        <${Stat} label="Signups/dag" value=${N(stt.signups || 0)} sub=${'opzeggingen ' + N(stt.cancels || 0)} />
        <${Stat} label="CAC" value=${E(stt.cac || 0, 2)} />
      </div>
      <${Spark} data=${p.hist.map(function (x) { return x.users; })} label="gebruikers (wekelijks)" />
      <${Sec} title="Marketing">
        <${Field} label=${'Budget per dag: ' + E(p.marketing)}><${Num} value=${p.marketing} onChange=${function (v) { p.marketing = Math.max(0, v); UI.refresh(); }} /></${Field}>
        <${Adv} title="Verdeling per doelgroep">
          <div class="formgrid">${D.segments.map(function (sg) { var v = p.mktSeg ? p.mktSeg[sg.id] : 1 / D.segments.length; return html`<${Field} label=${sg.name + ' (' + P(v) + ')'}><${Slider} min="0" max="1" step="0.01" value=${v} onChange=${function (x) { if (!p.mktSeg) { p.mktSeg = {}; D.segments.forEach(function (s) { p.mktSeg[s.id] = 1 / D.segments.length; }); } p.mktSeg[sg.id] = x; var tot = IT.sum(Object.values(p.mktSeg)); for (var k in p.mktSeg) p.mktSeg[k] /= tot || 1; UI.refresh(); }} /></${Field}>`; })}</div>
        </${Adv}>
        <${Bars} items=${D.segments.map(function (sg) { return [sg.name, p.aware[sg.id] || 0]; })} fmt=${function (v) { return P(v); }} />
        <p class="muted small">Naamsbekendheid per doelgroep. Groeit met marketing, mond-tot-mondreclame en releases.</p>
      </${Sec}>
      <${Sec} title="Gebruikers per doelgroep"><${Bars} items=${segs} /></${Sec}>
      <${Sec} title="Platformfuncties">
        <${Table} rows=${D.features} cols=${[
          { l: 'Functie', k: 'name', r: function (f) { return html`<b>${f.name}</b>`; } },
          { l: 'Status', k: 's', r: function (f) { var pr = S.projects.find(function (x) { return x.ref === f.id && x.kind === 'feature'; }); return p.feats[f.id] ? html`<${Pill} tone="good">Live</${Pill}>` : pr ? html`<${Bar} value=${pr.done / pr.need} label=${P(pr.done / pr.need)} />` : f.tech && !IT.has(S, f.tech) ? html`<${Pill}>🔒 onderzoek</${Pill}>` : html`<${Btn} small onClick=${function () { act(function () { return IT.startFeature(S, f.id); }, 'Ontwikkeling gestart.'); }}>Bouwen</${Btn}>`; } },
          { l: 'Ontwikkeling', k: 'dev', num: 1, r: function (f) { return f.dev + ' pt'; } },
          { l: 'Onderhoud', k: 'u', num: 1, r: function (f) { return E(f.upkeep) + '/mnd'; } }]} />
        <p class="muted small">Functies worden gebouwd door software-engineers (Bedrijf → Personeel). Onderhoud schaalt met het aantal gebruikers.</p>
      </${Sec}>
      <${Sec} title="Capaciteitsbeleid">
        <div class="row wrap">
          <${Tog} label="Nieuwe registraties beperken" value=${p.regLimit} onChange=${function (v) { p.regLimit = v; UI.refresh(); }} />
          <${Tog} label="Gratis gebruikers lagere prioriteit" value=${p.freeThrottle} onChange=${function (v) { p.freeThrottle = v; UI.refresh(); }} />
          <${Tog} label="Externe compute huren bij overbelasting" value=${p.extRent} onChange=${function (v) { p.extRent = v; UI.refresh(); }} />
          ${IT.has(S, 'autolevel') && html`<${Tog} label="Automatische intelligentieselectie" value=${p.autoLevel} onChange=${function (v) { p.autoLevel = v; UI.refresh(); }} />`}
        </div>
        ${p.extRent && html`<${Field} label="Max. externe compute per dag (€)"><${Num} value=${p.extMax} onChange=${function (v) { p.extMax = Math.max(0, v); UI.refresh(); }} /></${Field}>`}
      </${Sec}>
    </div>`;
  }

  // ---------- Tiers ----------
  function Tiers() {
    var S = UI.S, p = S.platform, st = useState(null), ab = useState(null);
    if (!p.founded) return html`<${NoPlatform} />`;
    var bt = (p.stats && p.stats.byTier) || {};
    var editing = st[0] && p.tiers.find(function (t) { return t.id === st[0]; });
    return html`<div>
      <${Sec} title=${'Abonnementen (' + p.tiers.length + ')'} right=${html`<${Btn} small kind="pri" onClick=${function () { var t = IT.newTier(S, 'Nieuw', 10); p.tiers.push(t); IT.resolveAll(S, true); st[1](t.id); UI.refresh(); }}>+ Nieuw</${Btn}>`}>
        ${p.tiers.map(function (t) {
          var b = bt[t.id] || {}, loss = t.price > 0 && (b.margin || 0) < 0 && b.users > 10;
          var ms = t.resolved.map(function (id) { return modelLabel(S.models.find(function (m) { return m.id === id; })); }).join(', ');
          return html`<div class=${cls('card', loss && 'loss')} key=${t.id}>
            <div class="row between"><b>${t.name} — ${t.price ? E(t.price, 2) + '/mnd' : 'Gratis'}${t.kind !== 'consumer' ? ' · ' + IT.tierKinds[t.kind] : ''}</b>
              <span class="row nowrap">${loss && html`<${Pill} tone="bad">Verliesgevend</${Pill}>`}${!t.active && html`<${Pill}>Inactief</${Pill}>`}${t.pending && html`<${Pill} tone="warn">Update uitgesteld</${Pill}>`}<${Btn} small onClick=${function () { st[1](t.id); }}>Bewerken</${Btn}></span></div>
            <div class="muted small">Modellen (${IT.assignModes[t.assign.mode]}): ${ms || html`<b class="bad">geen geschikt model</b>`} · limiet ${t.unlimited ? 'onbeperkt' : (t.lim.msgs ? t.lim.msgs + ' ber. ' + IT.periods[t.lim.period] : '') + (t.lim.tokens ? ' ' + IT.fmtTok(t.lim.tokens) + ' tok' : '')} · niveaus: ${t.levels.join(', ')}</div>
            <${KV} items=${[['Gebruikers', N(b.users || 0)], ['Omzet/dag', E(b.rev || 0)], ['Kosten/dag', E(b.cost || 0)], ['Marge/dag', html`<span class=${(b.margin || 0) < 0 ? 'bad' : 'good'}>${E(b.margin || 0)}</span>`], ['ARPU/mnd', E(b.arpu || 0, 2)], ['Kosten/gebr./mnd', E(b.cpu || 0, 2)], ['LTV', E(b.ltv || 0)], ['Tevredenheid', P(b.sat || 0)]]} />
            ${t.pending && html`<div class="row"><span class="muted small">Wachtende update: ${t.pending.why}</span><${Btn} small onClick=${function () { act(function () { IT.applyPending(S, t); }, 'Toegepast.'); }}>Toch toepassen</${Btn}></div>`}
          </div>`;
        })}
      </${Sec}>
      <${Sec} title="A/B-tests">
        ${p.ab.length ? html`<${Table} rows=${p.ab.slice().reverse()} cols=${[
          { l: 'Test', k: 't', r: function (x) { var t = p.tiers.find(function (y) { return y.id === x.tier; }); return (t ? t.name : '?') + ': ' + (x.field === 'price' ? 'prijs ' + E(x.base, 2) + ' → ' + E(x.value, 2) : 'berichten ' + x.base + ' → ' + x.value); } },
          { l: 'Resultaat', k: 'r', r: function (x) { if (!x.result) return 'loopt (' + Math.max(0, x.days - (S.day - x.start)) + ' d)'; if (x.result.err) return '—'; return html`<span>A: ${E(x.result.a.profit)} · B: ${E(x.result.b.profit)} <small class="muted">(${P(x.result.conf)} betrouwbaar)</small></span>`; } }]} />` : html`<${Empty}>Nog geen tests.</${Empty}>`}
        <${ABForm} />
      </${Sec}>
      ${editing && html`<${TierEdit} t=${editing} onClose=${function () { st[1](null); }} />`}
    </div>`;
  }
  function ABForm() {
    var S = UI.S, p = S.platform, st = useState({ tier: p.tiers[0] && p.tiers[0].id, field: 'price', value: 15, days: 14 }), o = st[0];
    var set = function (k, v) { var n = Object.assign({}, o); n[k] = v; st[1](n); };
    return html`<div class="formgrid">
      <${Field} label="Abonnement"><${Sel} value=${o.tier} onChange=${function (v) { set('tier', v); }} options=${p.tiers.map(function (t) { return [t.id, t.name]; })} /></${Field}>
      <${Field} label="Variabele"><${Sel} value=${o.field} onChange=${function (v) { set('field', v); }} options=${[['price', 'Prijs'], ['msgs', 'Berichtenlimiet']]} /></${Field}>
      <${Field} label="Variant B"><${Num} value=${o.value} onChange=${function (v) { set('value', v); }} /></${Field}>
      <${Field} label="Dagen"><${Num} int value=${o.days} onChange=${function (v) { set('days', Math.max(3, v)); }} /></${Field}>
      <${Btn} onClick=${function () { var t = p.tiers.find(function (x) { return x.id === o.tier; }); act(function () { return IT.startAB(S, t, o.field, o.value, o.days); }, 'Test gestart.'); }}>Start test</${Btn}>
    </div>`;
  }
  function TierEdit(p) {
    // every change is applied to the subscription immediately
    var S = UI.S, t = p.t, _ = useState(0), force = function () { IT.resolveAll(S, true); UI.refresh(); _[1](_[0] + 1); };
    var set = function (k, v) { t[k] = v; force(); }, setL = function (k, v) { t.lim[k] = v; force(); }, setA = function (k, v) { t.assign[k] = v; force(); }, setR = function (k, v) { t.assign.rules[k] = v; force(); };
    var models = IT.playerModels(S, true);
    var preview = IT.resolveTier(S, t);
    var pv = preview.join() !== t.resolved.join() ? IT.previewAssign(S, t, preview) : null;
    var feats = D.features.filter(function (f) { return S.platform.feats[f.id]; });
    var close = function () { IT.resolveAll(S, true); p.onClose(); UI.refresh(); UI.toast('Abonnement opgeslagen.', 'good'); };
    return html`<${Modal} title=${'Abonnement: ' + t.name} wide onClose=${close} headAction=${html`<${Btn} small kind="pri" onClick=${close}>Opslaan & sluiten</${Btn}>`} footer=${html`
      <${Btn} kind="pri" onClick=${function () { IT.resolveAll(S, true); p.onClose(); UI.refresh(); UI.toast('Opgeslagen.', 'good'); }}>Opslaan</${Btn}>
      <${Btn} onClick=${function () { act(function () { return IT.rollbackTier(S, t) ? { ok: true, msg: 'Teruggezet naar vorige modellen.' } : { ok: false, msg: 'Geen eerdere toewijzing.' }; }); }}>Rollback</${Btn}>
      <${Btn} kind="warn" onClick=${function () { S.platform.tiers = S.platform.tiers.filter(function (x) { return x !== t; }); p.onClose(); UI.refresh(); }}>Verwijderen</${Btn}>`}>
      <p class="muted small">Wijzigingen worden direct toegepast.</p>
      <div class="formgrid">
        <${Field} label="Naam"><${Txt} value=${t.name} onChange=${function (v) { set('name', v); }} /></${Field}>
        <${Field} label="Soort"><${Sel} value=${t.kind} onChange=${function (v) { set('kind', v); }} options=${Object.keys(IT.tierKinds).map(function (k) { return [k, IT.tierKinds[k]]; })} /></${Field}>
        <${Field} label="Prijs per maand (€)"><${Num} value=${t.price} onChange=${function (v) { set('price', Math.max(0, v)); }} /></${Field}>
        <${Field} label="Jaarkorting"><${Num} value=${t.yearlyDisc} onChange=${function (v) { set('yearlyDisc', IT.clamp(v, 0, 0.6)); }} /></${Field}>
        <${Field} label="Proefperiode (dagen)"><${Num} int value=${t.trial} onChange=${function (v) { set('trial', Math.max(0, v)); }} /></${Field}>
        <${Field} label="Actief"><${Tog} value=${t.active} onChange=${function (v) { set('active', v); }} /></${Field}>
      </div>
      <${Sec} title="Gebruikslimieten">
        <div class="row wrap"><${Tog} label="Onbeperkt gebruik (risico!)" value=${t.unlimited} onChange=${function (v) { set('unlimited', v); }} /></div>
        ${!t.unlimited && html`<div class="formgrid">
          <${Field} label="Berichten"><${Num} int value=${t.lim.msgs} onChange=${function (v) { setL('msgs', Math.max(0, v)); }} /></${Field}>
          <${Field} label="Tokens (0 = geen)"><${Num} int value=${t.lim.tokens} onChange=${function (v) { setL('tokens', Math.max(0, v)); }} /></${Field}>
          <${Field} label="Periode"><${Sel} value=${t.lim.period} onChange=${function (v) { setL('period', v); }} options=${Object.keys(IT.periods).map(function (k) { return [k, IT.periods[k]]; })} /></${Field}>
          <${Field} label="Extra gebruik (€/M tokens, 0=uit)"><${Num} value=${t.overage} onChange=${function (v) { set('overage', Math.max(0, v)); }} /></${Field}>
        </div>`}
        <${Adv} title="Meer limieten">
          <div class="formgrid">
            <${Field} label="Reasoning per dag"><${Num} int value=${t.lim.reason} onChange=${function (v) { setL('reason', Math.max(0, v)); }} /></${Field}>
            <${Field} label="Agentic coding per dag"><${Num} int value=${t.lim.agent} onChange=${function (v) { setL('agent', Math.max(0, v)); }} /></${Field}>
            <${Field} label="Max. context (0=model)"><${Num} int value=${t.lim.ctx} onChange=${function (v) { setL('ctx', Math.max(0, v)); }} /></${Field}>
            <${Field} label="Bestanden per dag"><${Num} int value=${t.lim.files} onChange=${function (v) { setL('files', Math.max(0, v)); }} /></${Field}>
            <${Field} label="Afbeeldingen per dag"><${Num} int value=${t.lim.images} onChange=${function (v) { setL('images', Math.max(0, v)); }} /></${Field}>
            <${Field} label="Gelijktijdige verzoeken"><${Num} int value=${t.conc} onChange=${function (v) { set('conc', Math.max(1, v)); }} /></${Field}>
            <${Field} label="Prioriteit bij drukte"><${Sel} value=${String(t.priority)} onChange=${function (v) { set('priority', +v); }} options=${[['0', 'Laag'], ['1', 'Normaal'], ['2', 'Hoog'], ['3', 'Maximaal']]} /></${Field}>
            <${Field} label="Support"><${Sel} value=${String(t.support)} onChange=${function (v) { set('support', +v); }} options=${[['0', 'Community'], ['1', 'E-mail'], ['2', 'Dedicated']]} /></${Field}>
          </div>
          <div class="row wrap">
            <${Tog} label="Voice" value=${t.lim.voice} onChange=${function (v) { setL('voice', v); }} />
            <${Tog} label="Experimentele modellen" value=${t.experimental} onChange=${function (v) { set('experimental', v); }} />
            <${Tog} label="Zakelijke privacy" value=${t.privacy} onChange=${function (v) { set('privacy', v); }} />
            <${Tog} label="Advertenties" value=${t.ads} onChange=${function (v) { set('ads', v); }} />
          </div>
        </${Adv}>
        <p class="muted small">Gebruik per klant volgt een lognormale verdeling: een paar power users verbruiken het meeste compute. Onbeperkt gebruik trekt juist die zware gebruikers aan.</p>
      </${Sec}>
      <${Sec} title="Functies & intelligentieniveaus">
        <div class="row wrap">${feats.map(function (f) { var on = t.feats.indexOf(f.id) >= 0; return html`<${Tog} label=${f.name} value=${on} onChange=${function (v) { set('feats', v ? t.feats.concat([f.id]) : t.feats.filter(function (x) { return x !== f.id; })); }} />`; })}</div>
        <div class="row wrap mt">${D.levels.map(function (l) { var lock = l.reason && !IT.has(S, 'levels'); var on = t.levels.indexOf(l.id) >= 0; return html`<${Tog} label=${l.name + ' (' + l.tok + '× tokens)' + (lock ? ' 🔒' : '')} value=${on} onChange=${function (v) { if (lock) return; set('levels', v ? t.levels.concat([l.id]) : t.levels.filter(function (x) { return x !== l.id; })); }} />`; })}</div>
      </${Sec}>
      <${Sec} title="Modeltoewijzing">
        <div class="formgrid">
          <${Field} label="Modus"><${Sel} value=${t.assign.mode} onChange=${function (v) { setA('mode', v); }} options=${Object.keys(IT.assignModes).map(function (k) { return [k, IT.assignModes[k]]; })} /></${Field}>
          <${Field} label="Alleen modelserie (optioneel)"><${Sel} value=${t.assign.series} onChange=${function (v) { setA('series', v); }} options=${[['', 'Alle series']].concat(Array.from(new Set(S.models.map(function (m) { return m.series; }))).map(function (x) { return [x, x]; }))} /></${Field}>
        </div>
        <${Field} label=${t.assign.mode === 'manual' ? 'Modellen' : 'Altijd vastgepind (optioneel)'} wide><div class="pick">${models.map(function (m) { var on = t.assign.models.indexOf(m.id) >= 0; return html`<label class=${cls('pk', on && 'on')}><input type="checkbox" checked=${on} onChange=${function () { setA('models', on ? t.assign.models.filter(function (x) { return x !== m.id; }) : t.assign.models.concat([m.id])); }} /><span><b>${modelLabel(m)}</b><small>${IT.releaseStages[m.rel.stage]} · score ${fmtScore(IT.modelOverall(S, m))} · €${(m.econ || IT.modelEcon(S, m)).costPerM.toPrecision(2)}/M</small></span></label>`; })}</div></${Field}>
        ${t.assign.mode === 'rules' && html`<div class="formgrid">
          <${Field} label="Min. codingscore"><${Num} value=${t.assign.rules.minCode} onChange=${function (v) { setR('minCode', v); }} /></${Field}>
          <${Field} label="Max. €/M tokens"><${Num} value=${t.assign.rules.maxCost} onChange=${function (v) { setR('maxCost', v); }} /></${Field}>
          <${Field} label="Min. context"><${Num} int value=${t.assign.rules.minCtx} onChange=${function (v) { setR('minCtx', v); }} /></${Field}>
          <${Field} label="Max. dagen na release"><${Num} int value=${t.assign.rules.maxAge} onChange=${function (v) { setR('maxAge', v); }} /></${Field}>
          <${Tog} label="Alleen stabiel" value=${t.assign.rules.stableOnly} onChange=${function (v) { setR('stableOnly', v); }} />
          <${Tog} label="Vereist vision" value=${t.assign.rules.needVision} onChange=${function (v) { setR('needVision', v); }} />
          <${Tog} label="Alleen met servercapaciteit" value=${t.assign.rules.capacity} onChange=${function (v) { setR('capacity', v); }} />
        </div>`}
        <div class="row wrap"><${Tog} label="Veiligheidslimiet: stel update uit bij hoge kosten" value=${t.guard.on} onChange=${function (v) { t.guard.on = v; force(); }} />${t.guard.on && html`<${Field} label="Max. kostenstijging"><${Num} value=${t.guard.maxInc} onChange=${function (v) { t.guard.maxInc = Math.max(0, v); force(); }} /></${Field}>`}</div>
        <div class="card"><b>Resultaat:</b> ${preview.map(function (id) { return modelLabel(S.models.find(function (m) { return m.id === id; })); }).join(', ') || html`<span class="bad">geen model voldoet</span>`}
          ${pv && html`<div><p class="muted small">Verwachte gevolgen van deze wijziging:</p><${KV} items=${[['Computekosten/dag', E(pv.costBefore) + ' → ' + E(pv.costAfter) + ' (' + (pv.costInc >= 0 ? '+' : '') + P(pv.costInc) + ')'], ['Extra stroomkosten/dag', E(pv.energyCost)], ['Tevredenheid', (pv.satChange >= 0 ? '+' : '') + (pv.satChange * 100).toFixed(1) + ' pt'], ['Nieuwe abonnees', N(pv.newSubs)], ['Opzeggingen', N(pv.cancels)], ['Winst/mnd', E(pv.profitChange)], ['Capaciteit nodig', IT.fmtTok(pv.capNeedTps) + ' tok/s']]} /></div>`}
        </div>
      </${Sec}>
    </${Modal}>`;
  }

  // ---------- Router ----------
  function Router() {
    var S = UI.S, p = S.platform, r = p.router;
    var pr = S.projects.find(function (x) { return x.kind === 'software' && x.ref === 'router'; });
    var md = useState('normal');
    return html`<div>
      <${Sec} title="Modelrouter">
        <p>De router stuurt eenvoudige verzoeken naar goedkope modellen en moeilijke naar sterke modellen. Een slechte router stuurt moeilijke vragen naar zwakke modellen.</p>
        ${!IT.has(S, 'router') && html`<div class="alert warn">Vereist onderzoek: Modelrouter (Platform).</div>`}
        <${KV} items=${[['Status', r.built ? 'v' + r.version + ' actief' : 'niet gebouwd'], ['Routeringskwaliteit', P(r.quality)], ['Strategie', r.strategy]]} />
        ${pr ? html`<${Bar} value=${pr.done / pr.need} label=${'Ontwikkeling ' + P(pr.done / pr.need)} />` : html`<div class="row"><${Sel} value=${md[0]} onChange=${md[1]} options=${Object.keys(IT.devModes).map(function (k) { return [k, IT.devModes[k].name]; })} /><${Btn} kind="pri" disabled=${!IT.has(S, 'router')} onClick=${function () { act(function () { return IT.startSoftware(S, 'router', md[0]); }, 'Ontwikkeling gestart.'); }}>${r.built ? 'Nieuwe versie' : 'Router bouwen'}</${Btn}></div>`}
        ${r.built && html`<div class="formgrid mt">
          <${Field} label="Strategie"><${Sel} value=${r.strategy} onChange=${function (v) { r.strategy = v; UI.refresh(); }} options=${[['quality', 'Maximale kwaliteit'], ['cost', 'Minimale kosten'], ['speed', 'Maximale snelheid'], ['balanced', 'Gebalanceerd'], ['customer', 'Klantafhankelijk'], ['tier', 'Abonnementsafhankelijk'], ['load', 'Dynamisch (serverbelasting)']]} /></${Field}>
          <${Tog} label="Gratis gebruikers naar goedkoopste model bij piek" value=${r.freeCheap} onChange=${function (v) { r.freeCheap = v; UI.refresh(); }} />
        </div>`}
      </${Sec}>
      ${p.founded && p.stats && html`<${Sec} title="Routering per abonnement">
        ${p.tiers.filter(function (t) { return t.resolved.length; }).map(function (t) {
          var sg = D.segments.find(function (s) { return s.id === 'consumer'; });
          var o = IT.playerOffer(S, t, sg); if (!o) return null;
          return html`<div class="card"><b>${t.name}</b> — ${P(o.rs.fBest)} naar ${modelLabel(o.rs.best)}${o.rs.cheap !== o.rs.best ? ', rest naar ' + modelLabel(o.rs.cheap) : ''} · kwaliteitsverlies ${P(o.rs.loss)} · tokenfactor ${o.lm.tok.toFixed(2)}×</div>`;
        })}</${Sec}>`}
    </div>`;
  }

  // ---------- API ----------
  function Api() {
    var S = UI.S, a = S.platform.api;
    if (!a.launched) {
      var can = S.models.some(function (m) { return m.status === 'released' && IT.arch(m.arch).gen; });
      return html`<${Sec} title="API-platform">
        <p>Verkoop toegang tot je modellen per token aan ontwikkelaars die er eigen producten op bouwen. Kosten: €1,5k.</p>
        ${!can && html`<div class="alert warn">Vereist een gepubliceerd generatief model.</div>`}
        <${Btn} kind="pri" disabled=${!can} onClick=${function () { act(function () { return IT.launchApi(S); }, 'API gelanceerd!'); }}>API lanceren</${Btn}>
      </${Sec}>`;
    }
    var ms = IT.playerModels(S, true);
    var best = a.models.map(function (id) { return S.models.find(function (m) { return m.id === id; }); }).filter(Boolean)[0];
    var cost = best ? (best.econ || IT.modelEcon(S, best)).costPerM : 0;
    var pf = function (k, l) { return html`<${Field} label=${l}><${Num} value=${a.prices[k]} onChange=${function (v) { a.prices[k] = Math.max(0, v); UI.refresh(); }} /></${Field}>`; };
    return html`<div>
      <div class="stats">
        <${Stat} label="Omzet/dag" value=${E(a.revDay || 0)} />
        <${Stat} label="Tokens/dag" value=${IT.fmtTok(a.tokensDay || 0)} />
        <${Stat} label="Ontwikkelaars" value=${N(a.devs || 0)} />
        <${Stat} label="Marktaandeel" value=${P(a.share || 0, 1)} />
        <${Stat} label="Marktprijs (mediaan)" value=${'€' + IT.apiRefPrice(S).toPrecision(3) + '/M'} />
        <${Stat} label="Misbruik" value=${P(a.abuse || 0, 1)} tone=${(a.abuse || 0) > 0.03 ? 'warn' : ''} />
      </div>
      <${Sec} title="Prijzen (€ per miljoen tokens)">
        <div class="formgrid">${pf('in', 'Input')}${pf('out', 'Output')}${pf('cached', 'Cached input')}${pf('reason', 'Reasoning')}${pf('batch', 'Batch')}</div>
        <${Adv} title="Overige prijzen">
          <div class="formgrid">${pf('image', 'Afbeelding (per stuk)')}${pf('audio', 'Audio (per minuut)')}${pf('ft', 'Fine-tuning (/M tok)')}${pf('dedicated', 'Dedicated (€/GPU-uur)')}</div>
        </${Adv}>
        <p class="muted small">Inferentiekosten van je beste API-model: €${cost.toPrecision(3)}/M. Marge op output: ${P(a.prices.out > 0 ? 1 - cost / a.prices.out : 0)}.</p>
      </${Sec}>
      <${Sec} title="Modellen & voorwaarden">
        <div class="pick">${ms.map(function (m) { var on = a.models.indexOf(m.id) >= 0; return html`<label class=${cls('pk', on && 'on')}><input type="checkbox" checked=${on} onChange=${function () { a.models = on ? a.models.filter(function (x) { return x !== m.id; }) : a.models.concat([m.id]); UI.refresh(); }} /><span><b>${modelLabel(m)}</b><small>score ${fmtScore(IT.modelOverall(S, m))}</small></span></label>`; })}</div>
        <div class="row wrap mt">
          <${Tog} label="Nieuwe stabiele modellen automatisch toevoegen" value=${a.autoAdd} onChange=${function (v) { a.autoAdd = v; UI.refresh(); }} />
          <${Tog} label="Alleen prepaid credits (minder wanbetaling)" value=${a.prepaid} onChange=${function (v) { a.prepaid = v; UI.refresh(); }} />
          <${Tog} label="Zakelijke SLA" value=${a.sla} onChange=${function (v) { a.sla = v; UI.refresh(); }} />
        </div>
        <${Field} label=${'Rate limits: niveau ' + a.rate}><${Slider} min="1" max="5" value=${a.rate} onChange=${function (v) { a.rate = v; UI.refresh(); }} /></${Field}>
      </${Sec}>
    </div>`;
  }

  // ---------- Capacity ----------
  function Capacity() {
    var S = UI.S, p = S.platform, cap = p.cap || { perModel: {} };
    var infer = S.systems.filter(function (s) { return s.assign === 'infer'; });
    var rows = Object.keys(cap.perModel || {}).map(function (id) { var x = cap.perModel[id]; return { id: id, m: S.models.find(function (m) { return m.id === id; }), d: x.demand, c: x.cap }; });
    return html`<div>
      <div class="stats">
        <${Stat} label="Bezetting (piek)" value=${P(p.util || 0)} tone=${(p.util || 0) > 1 ? 'bad' : (p.util || 0) > 0.85 ? 'warn' : ''} />
        <${Stat} label="Mislukte verzoeken" value=${P(cap.fail || 0, 1)} tone=${(cap.fail || 0) > 0.02 ? 'bad' : ''} sub=${'gratis ' + P(p.failFree || 0) + ' · betaald ' + P(p.failPaid || 0)} />
        <${Stat} label="Time to first token" value=${(p.ttft || 0).toFixed(2) + ' s'} />
        <${Stat} label="Externe compute/dag" value=${E(cap.extCost || 0)} />
        <${Stat} label="Inferentiesystemen" value=${infer.length} sub=${N(IT.sum(infer, function (s) { return s.spec.ngpu || 0; })) + ' GPU’s'} />
        <${Stat} label="Tokens/dag" value=${IT.fmtTok(cap.tokens || 0)} />
      </div>
      <${Sec} title="Per model (piek tokens/s)">
        <${Table} rows=${rows} cols=${[{ l: 'Model', k: 'm', r: function (r) { return modelLabel(r.m); } }, { l: 'Vraag', k: 'd', num: 1, r: function (r) { return IT.fmtTok(r.d); } }, { l: 'Capaciteit', k: 'c', num: 1, r: function (r) { return r.c > 0 ? IT.fmtTok(r.c) : html`<span class="bad">past nergens</span>`; } }, { l: 'Bezetting', k: 'u', r: function (r) { return html`<${Bar} value=${r.c ? r.d / r.c : 1} tone=${r.c && r.d / r.c < 0.85 ? '' : 'bad'} label=${r.c ? P(r.d / r.c) : '∞'} />`; } }]} empty="Nog geen verkeer." />
        <p class="muted small">Wijs systemen toe aan ‘Inferentie’ onder Infra → Systemen. Een model moet in het VRAM van één systeem passen. Bij overbelasting: koop servers, huur extern, beperk registraties, geef gratis gebruikers lagere prioriteit, gebruik een goedkoper (gedistilleerd) model of verbeter de router.</p>
      </${Sec}>
      <${Spark} data=${p.hist.map(function (x) { return x.util; })} label="bezetting (wekelijks)" fmt=${function (v) { return P(v); }} />
    </div>`;
  }

  UI.screens.product = { label: 'Product', tabs: [['platform', 'Platform'], ['tiers', 'Abonnementen'], ['router', 'Router'], ['api', 'API'], ['cap', 'Capaciteit']], views: { platform: Platform, tiers: Tiers, router: Router, api: Api, cap: Capacity },
    badge: function (S) { var bt = S.platform.stats && S.platform.stats.byTier; return { tiers: bt ? S.platform.tiers.filter(function (t) { return t.price > 0 && bt[t.id] && bt[t.id].margin < 0 && bt[t.id].users > 10; }).length || 0 : 0, cap: (S.platform.util || 0) > 1 ? '!' : 0 }; } };
})();

/* UI: Infra section — hardware market & builder, systems, buildings/datacenters/energy, cloud, chips, fabs */
(function () {
  var D = IT.D;
  function bldOptions(S) { return S.buildings.map(function (b) { var c = IT.bCaps(S, b), u = IT.bUse(S, b); return [b.id, b.name + ' (' + u.space + '/' + c.space + ' plek, ' + N(u.kw) + '/' + N(c.kw) + ' kW)' + (c.built ? '' : ' — in aanbouw')]; }); }

  function Market() {
    var S = UI.S;
    var tpl = IT.templates(S);
    var st = useState(null), bld = useState(S.buildings[0] && S.buildings[0].id);
    var gs = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g); });
    return html`<div>
      <${Sec} title="Snel kopen">
        <${Field} label="Plaatsen in"><${Sel} value=${bld[0]} onChange=${bld[1]} options=${bldOptions(S)} /></${Field}>
        ${tpl.map(function (t) { var v = IT.validateBuild(S, t.spec, bld[0]); return html`<div class="card"><div class="row between"><b>${t.label}</b><span>${E(v.cost)}</span></div>
          <div class="muted small">${N(v.watts)} W · ${v.vram} GB VRAM${v.err.length ? ' · ' : ''}${v.err.length ? html`<span class="bad">${v.err[0]}</span>` : ''}</div>
          <div class="row"><${Btn} small kind="pri" disabled=${!v.ok} onClick=${function () { act(function () { var r = IT.buildSystem(S, t.spec, bld[0]); return r.ok ? { ok: true, msg: 'Gekocht: ' + r.sys.name } : r; }); }}>Kopen</${Btn}>
          <${Btn} small disabled=${!v.ok} onClick=${function () { act(function () { var r = IT.buildSystem(S, t.spec, bld[0], { used: true }); return r.ok ? { ok: true, msg: 'Tweedehands gekocht (40% korting, conditie 75%).' } : r; }); }}>Tweedehands</${Btn}>
          <${Btn} small onClick=${function () { st[1](JSON.parse(JSON.stringify(t.spec))); }}>Aanpassen</${Btn}></div></div>`; })}
        <${Btn} onClick=${function () { st[1]({ chassis: 'tower', cpu: 'c4', ram: 16, gpu: gs[0] && gs[0].id, ngpu: 1, storage: 'hdd2', nstorage: 1, psu: 'p650', nic: 'n1' }); }}>Zelf samenstellen</${Btn}>
      </${Sec}>
      ${st[0] && html`<${Builder} spec=${st[0]} bld=${bld[0]} onClose=${function () { st[1](null); }} />`}
      <${Sec} title="GPU-catalogus">
        <${Table} searchable rows=${gs} sort="year" cols=${[
          { l: 'GPU', k: 'name', r: function (g) { return html`<b>${g.name}</b><div class="muted small">${g.brand} · ${g.cls} · ${g.year}</div>`; } },
          { l: 'FP16', k: 'fp16', num: 1, v: function (g) { return g.fp16; }, r: function (g) { return N(g.fp16) + ' TF'; } },
          { l: 'FP8', k: 'fp8', num: 1, v: function (g) { return g.fp8; }, r: function (g) { return g.fp8 ? N(g.fp8) + ' TF' : '—'; } },
          { l: 'VRAM', k: 'vram', num: 1, v: function (g) { return g.vram; }, r: function (g) { return g.vram + ' GB'; } },
          { l: 'BW', k: 'bw', num: 1, v: function (g) { return g.bw; }, r: function (g) { return N(g.bw) + ' GB/s'; } },
          { l: 'W', k: 'w', num: 1, v: function (g) { return g.w; }, r: function (g) { return Math.round(g.w); } },
          { l: 'Prijs', k: 'p', num: 1, v: function (g) { return IT.gpuPrice(S, g); }, r: function (g) { return E(IT.gpuPrice(S, g)); } },
          { l: 'TF/€k', k: 'pe', num: 1, v: function (g) { return g.fp16 / IT.gpuPrice(S, g); }, r: function (g) { return (g.fp16 / IT.gpuPrice(S, g) * 1000).toFixed(1); } }]} />
        <p class="muted small">Prijsindex: consumer ${P(S.hw.idx.consumer)} · datacenter ${P(S.hw.idx.datacenter)} · chipaanbod ${P(S.world.chipSupply)}${S.supplier.discount < 1 ? ' · leverancierskorting ' + P(1 - S.supplier.discount) : ''}</p>
      </${Sec}>
    </div>`;
  }
  function Builder(p) {
    var S = UI.S, sp = p.spec, _ = useState(0), set = function (k, v) { sp[k] = v; _[1](_[0] + 1); };
    var b = useState(p.bld);
    var v = IT.validateBuild(S, sp, b[0]);
    var av = function (arr) { return arr.map(function (x) { var ok = IT.partAvail(S, x); return [x.id, x.name + (ok ? '' : ' (' + x.year + ')'), !ok]; }); };
    var gpus = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g); });
    return html`<${Modal} title="Systeem samenstellen" wide onClose=${p.onClose} footer=${html`<${Btn} kind="pri" disabled=${!v.ok} onClick=${function () { var r = act(function () { var x = IT.buildSystem(S, sp, b[0]); return x.ok ? { ok: true, msg: 'Gebouwd: ' + x.sys.name } : x; }); if (r && r.ok) p.onClose(); }}>Bouwen voor ${E(v.cost)}</${Btn}>`}>
      <div class="formgrid">
        <${Field} label="Naam"><${Txt} value=${sp.name} onChange=${function (x) { set('name', x); }} /></${Field}>
        <${Field} label="Locatie"><${Sel} value=${b[0]} onChange=${b[1]} options=${bldOptions(S)} /></${Field}>
        <${Field} label="Behuizing/moederbord"><${Sel} value=${sp.chassis} onChange=${function (x) { set('chassis', x); }} options=${av(D.chassis)} /></${Field}>
        <${Field} label="CPU"><${Sel} value=${sp.cpu} onChange=${function (x) { set('cpu', x); }} options=${D.cpus.map(function (c) { var ok = IT.partAvail(S, c); return [c.id, c.name + ' · ' + c.socket + ' · ' + c.lanes + ' lanes', !ok]; })} /></${Field}>
        <${Field} label="RAM (GB)"><${Num} int value=${sp.ram} onChange=${function (x) { set('ram', x); }} /></${Field}>
        <${Field} label="GPU"><${Sel} value=${sp.gpu} onChange=${function (x) { set('gpu', x); }} options=${gpus.map(function (g) { return [g.id, g.name + ' (' + E(IT.gpuPrice(S, g)) + ')' + (g.own ? ' — eigen, voorraad ' + ((S.chips.products.find(function (pp) { return pp.gpu === g; }) || {}).stock || 0) : '')]; })} /></${Field}>
        <${Field} label="Aantal GPU’s"><${Num} int value=${sp.ngpu} onChange=${function (x) { set('ngpu', Math.max(0, x)); }} /></${Field}>
        <${Field} label="Opslag"><${Sel} value=${sp.storage} onChange=${function (x) { set('storage', x); }} options=${av(D.storage)} /></${Field}>
        <${Field} label="Aantal schijven"><${Num} int value=${sp.nstorage} onChange=${function (x) { set('nstorage', Math.max(1, x)); }} /></${Field}>
        <${Field} label="Voeding"><${Sel} value=${sp.psu} onChange=${function (x) { set('psu', x); }} options=${D.psus.map(function (q) { return [q.id, q.name]; })} /></${Field}>
        <${Field} label="Netwerk"><${Sel} value=${sp.nic} onChange=${function (x) { set('nic', x); }} options=${av(D.nics)} /></${Field}>
      </div>
      ${v.err.map(function (e) { return html`<div class="alert bad">${e}</div>`; })}
      ${v.warn.map(function (e) { return html`<div class="alert warn">${e}</div>`; })}
      <${KV} items=${[['Prijs', E(v.cost || 0)], ['Stroom', N(v.watts || 0) + ' W'], ['VRAM totaal', (v.vram || 0) + ' GB'], ['Interconnect', (D.links[v.link] || D.links.pcie).name], ['Ruimte', (v.space || 0) + ' plek'], ['Max. RAM-module', IT.ramModuleGB(S) + ' GB']]} />
    </${Modal}>`;
  }

  function Systems() {
    var S = UI.S, f = useState('all');
    var rows = S.systems.filter(function (s) { return f[0] === 'all' || (f[0] === 'idle' ? s.assign === 'idle' : f[0] === 'broken' ? s.broken : s.assign.indexOf(f[0]) === 0); });
    var counts = {}; S.systems.forEach(function (s) { var k = s.assign.split(':')[0]; counts[k] = (counts[k] || 0) + (s.spec.ngpu || 0); });
    return html`<div>
      <div class="stats">${Object.keys(counts).map(function (k) { return html`<${Stat} label=${sysAssignLabel(S, k === 'job' ? 'job:x' : k === 'contract' ? 'contract:x' : k === 'resv' ? 'resv:x' : k).split(':')[0]} value=${counts[k] + ' GPU'} />`; })}</div>
      <${Tabs} value=${f[0]} onChange=${f[1]} tabs=${[['all', 'Alle'], ['idle', 'Vrij'], ['infer', 'Inferentie'], ['job', 'Training'], ['rent', 'Verhuur'], ['broken', 'Defect']]} />
      <${Table} rows=${rows} searchable cols=${[
        { l: 'Systeem', k: 'name', r: function (s) { var g = IT.sysGpu(S, s); return html`<b>${s.name}</b><div class="muted small">${g ? s.spec.ngpu + '× ' + g.name : 'CPU'} · ${(S.buildings.find(function (b) { return b.id === s.bld; }) || {}).name || '?'}${S.day < s.ready ? ' · levering ' + IT.fmtDate(s.ready) : ''}</div>`; } },
        { l: 'Conditie', k: 'cond', num: 1, v: function (s) { return s.cond; }, r: function (s) { return s.broken ? html`<${Pill} tone="bad">defect ${s.broken}d</${Pill}>` : html`<${Bar} value=${s.cond} tone=${s.cond < 0.6 ? 'bad' : s.cond < 0.8 ? 'warn' : ''} label=${P(s.cond)} />`; } },
        { l: 'Taak', k: 'assign', r: function (s) { var busy = s.assign.indexOf('job:') === 0 || s.assign.indexOf('contract:') === 0 || s.assign.indexOf('resv:') === 0; return busy ? sysAssignLabel(S, s.assign) : html`<${Sel} value=${s.assign} onChange=${function (v) { s.assign = v; UI.refresh(); }} options=${[['idle', 'Vrij'], ['infer', 'Inferentie'], ['rent', 'Cloudverhuur'], ['research', 'Onderzoek']]} />`; } },
        { l: 'Waarde', k: 'v', num: 1, r: function (s) { return E(IT.sysValue(S, s)); } },
        { l: '', k: 'a', r: function (s) { return html`<div class="row nowrap"><${Btn} small disabled=${s.cond > 0.93} onClick=${function () { act(function () { var r = IT.repairSystem(S, s); return r.ok ? { ok: true, msg: 'Onderhouden: ' + E(r.cost) } : r; }); }}>Onderhoud</${Btn}><${Btn} small kind="warn" onClick=${function () { act(function () { var r = IT.sellSystem(S, s); return r.ok ? { ok: true, msg: 'Verkocht voor ' + E(r.value) } : r; }); }}>Verkoop</${Btn}></div>`; } }]} empty="Geen systemen." />
      <p class="muted small">Elk systeem heeft precies één taak: compute wordt nooit dubbel toegewezen. Systemen in ‘Onderzoek’ leveren extra onderzoekspunten.</p>
    </div>`;
  }

  function Buildings() {
    var S = UI.S, bt = useState('small'), loc = useState('nl'), dc = useState({ mw: 1, cool: 'air', loc: 'no', backup: true });
    var o = dc[0], so = function (k, v) { var n = Object.assign({}, o); n[k] = v; dc[1](n); };
    var t = D.buildings.find(function (b) { return b.id === bt[0]; }), l = D.locations.find(function (x) { return x.id === loc[0]; });
    return html`<div>
      <${Sec} title=${'Locaties (' + S.buildings.length + ')'}>
        <${Table} rows=${S.buildings} cols=${[
          { l: 'Gebouw', k: 'name', r: function (b) { var c = IT.bCaps(S, b); return html`<b>${b.name}</b><div class="muted small">${IT.bLoc(b).name}${!c.built ? ' · klaar ' + IT.fmtMonth(b.ready) : ''}${b.solar ? ' · ☀' : ''}${b.battery ? ' · 🔋' : ''}${b.smr ? ' · ⚛' : ''}</div>`; } },
          { l: 'Ruimte', k: 's', r: function (b) { var c = IT.bCaps(S, b), u = IT.bUse(S, b); return html`<${Bar} value=${c.space ? u.space / c.space : 0} label=${u.space + '/' + c.space} />`; } },
          { l: 'Stroom', k: 'k', r: function (b) { var c = IT.bCaps(S, b), u = IT.bUse(S, b); return html`<${Bar} value=${u.kw / c.kw} tone=${u.kw / c.kw > 0.9 ? 'bad' : ''} label=${N(u.kw) + '/' + N(c.kw) + ' kW'} />`; } },
          { l: 'PUE', k: 'p', num: 1, r: function (b) { return IT.bCaps(S, b).pue.toFixed(2); } },
          { l: '€/kWh', k: 'e', num: 1, r: function (b) { return '€' + IT.energyPrice(S, b).toFixed(3); } },
          { l: 'Kosten', k: 'r', num: 1, r: function (b) { return b.rent ? E(b.rent) + '/mnd' : b.capex ? E(b.capex * 0.0015) + '/mnd' : '—'; } },
          { l: '', k: 'a', r: function (b) { return html`<div class="row nowrap">${['solar', 'battery', 'smr'].map(function (k) { return IT.has(S, { solar: 'energy_solar', battery: 'energy_battery', smr: 'energy_smr' }[k]) && !b[k] ? html`<${Btn} small onClick=${function () { act(function () { var r = IT.addEnergy(S, b, k); return r.ok ? { ok: true, msg: 'Geïnstalleerd: ' + E(r.cost) } : r; }); }}>+${{ solar: 'Zon', battery: 'Accu', smr: 'SMR' }[k]}</${Btn}>` : null; })}${b.type !== 'home' && html`<${Btn} small kind="warn" onClick=${function () { act(function () { return IT.leaveBuilding(S, b); }, 'Opgezegd.'); }}>${b.type === 'dc' ? 'Verkopen' : 'Opzeggen'}</${Btn}>`}</div>`; } }]} />
        <p class="muted small">Werkplekken: ${IT.staffCount(S)} / ${IT.officeCap(S)}.</p>
      </${Sec}>
      <${Sec} title="Kantoor of lab huren">
        <div class="formgrid">
          <${Field} label="Type"><${Sel} value=${bt[0]} onChange=${bt[1]} options=${D.buildings.filter(function (b) { return b.id !== 'home'; }).map(function (b) { return [b.id, b.name]; })} /></${Field}>
          <${Field} label="Land"><${Sel} value=${loc[0]} onChange=${loc[1]} options=${D.locations.map(function (x) { return [x.id, x.name]; })} /></${Field}>
        </div>
        <${KV} items=${[['Huur', E(t.rent * l.land) + '/mnd'], ['Borg', E((t.deposit || 0) * l.land)], ['Werkplekken', t.staff], ['Systeemruimte', t.space], ['Stroom', t.kw + ' kW'], ['Racks', t.racks ? 'ja' : 'nee'], ['Energieprijs', '€' + l.energy + '/kWh'], ['Lonen', P(l.wage)], ['Belasting', P(l.tax)]]} />
        <${Btn} kind="pri" onClick=${function () { act(function () { return IT.rentBuilding(S, bt[0], loc[0]); }); }}>Huren</${Btn}>
      </${Sec}>
      <${Sec} title="Datacenter bouwen">
        ${!IT.has(S, 'dc_build') && html`<div class="alert warn">Vereist onderzoek: Datacenterontwerp.</div>`}
        <div class="formgrid">
          <${Field} label="Vermogen (MW)"><${Sel} value=${String(o.mw)} onChange=${function (v) { so('mw', +v); }} options=${['0.5', '1', '5', '20', '100', '500', '2000'].map(function (x) { return [x, x + ' MW']; })} /></${Field}>
          <${Field} label="Koeling"><${Sel} value=${o.cool} onChange=${function (v) { so('cool', v); }} options=${Object.keys(D.cooling).map(function (k) { var c = D.cooling[k]; return [k, c.name + ' (PUE ' + c.pue + ')' + (c.research && !IT.has(S, c.research) ? ' 🔒' : ''), c.research && !IT.has(S, c.research)]; })} /></${Field}>
          <${Field} label="Land"><${Sel} value=${o.loc} onChange=${function (v) { so('loc', v); }} options=${D.locations.map(function (x) { return [x.id, x.name + ' (€' + x.energy + '/kWh)']; })} /></${Field}>
          <${Tog} label="Noodstroom" value=${o.backup} onChange=${function (v) { so('backup', v); }} />
        </div>
        <${KV} items=${[['Investering', E(IT.dcCapex(S, o.mw, o.cool, o.loc, o.backup))], ['Bouwtijd', IT.fmtDays(Math.min(600, 120 + o.mw * 2))], ['Systeemruimte', N(o.mw * 1200)], ['Energie per jaar (vol)', E(o.mw * 1000 * 8760 * D.locations.find(function (x) { return x.id === o.loc; }).energy * S.world.energyIdx * D.cooling[o.cool].pue)]]} />
        <${Btn} kind="pri" disabled=${!IT.has(S, 'dc_build')} onClick=${function () { act(function () { return IT.buildDC(S, o.mw, o.cool, o.loc, o.backup); }); }}>Bouwen</${Btn}>
      </${Sec}>
      <${Sec} title="Energiecontract">
        <p>Huidig: <b>${{ variable: 'Variabel', fixed: 'Vast', green: 'Groen' }[S.energy.type]}</b>${S.energy.type === 'fixed' ? ' tot ' + IT.fmtDate(S.energy.until) : ''}. Energie-index: ${P(S.world.energyIdx)}.</p>
        <div class="row wrap">
          <${Btn} onClick=${function () { act(function () { S.energy = { type: 'fixed', price: 0.15 * S.world.energyIdx * 1.06, until: S.day + 730 }; }, 'Vast contract voor 2 jaar.'); }}>Vast 2 jaar (huidige prijs +6%)</${Btn}>
          <${Btn} onClick=${function () { act(function () { S.energy = { type: 'green', price: 0, until: 0 }; S.rep.environment = Math.min(100, S.rep.environment + 6); }, 'Groene stroom (+12% prijs).'); }}>Groene stroom</${Btn}>
          <${Btn} onClick=${function () { act(function () { S.energy = { type: 'variable', price: 0, until: 0 }; }, 'Variabel.'); }}>Variabel</${Btn}>
        </div>
      </${Sec}>
    </div>`;
  }

  function Cloud() {
    var S = UI.S, c = S.cloud, pick = useState(null), sel = useState([]);
    var platform = c.platform || IT.has(S, 'cloud_platform');
    return html`<div>
      <div class="stats">
        <${Stat} label="Omzet/dag" value=${E(c.revDay || 0)} />
        <${Stat} label="Bezetting" value=${P(c.util || 0)} />
        <${Stat} label="Marktaandeel" value=${P(c.share || 0, 2)} />
        <${Stat} label="Spot-omzet/dag" value=${E(c.spotRev || 0)} />
      </div>
      <${Sec} title="Verhuurinstellingen">
        <p class="muted small">${platform ? 'Eigen cloudplatform: je bepaalt prijzen, zonder marktplaatscommissie.' : 'Zonder eigen cloudplatform verhuur je via een marktplaats (20% commissie, marktprijs). Onderzoek ‘Cloudplatform’ voor eigen prijzen.'} Wijs systemen toe aan ‘Cloudverhuur’ onder Systemen.</p>
        ${platform && html`<${Field} label=${'Prijs t.o.v. markt: ' + P(c.priceMul)}><${Slider} min="0.5" max="2" step="0.05" value=${c.priceMul} onChange=${function (v) { c.priceMul = v; UI.refresh(); }} /></${Field}>`}
        <${Tog} label="Spot instances (verhuur vrije systemen goedkoop, onderbreekbaar)" value=${c.spot} onChange=${function (v) { c.spot = v; UI.refresh(); }} />
      </${Sec}>
      <${Sec} title="Gereserveerde contracten">
        ${c.reserved.map(function (r) { return html`<div class="card"><b>${r.client}</b> · ${r.sys.length} systemen · ${E(r.perDay)}/dag · tot ${IT.fmtDate(r.end)}</div>`; })}
        ${c.offers.map(function (o) { return html`<div class="card"><div class="row between"><b>${o.client}</b><span>${o.months} mnd</span></div><div class="muted small">${o.n} GPU-systemen gevraagd</div><${Btn} small onClick=${function () { pick[1](o); sel[1]([]); }}>Systemen kiezen</${Btn}></div>`; })}
        ${!c.offers.length && !c.reserved.length && html`<${Empty}>Geen aanvragen. Grote klanten melden zich zodra je een cloudplatform hebt.</${Empty}>`}
      </${Sec}>
      ${pick[0] && html`<${Modal} title=${'Reservering: ' + pick[0].client} onClose=${function () { pick[1](null); }} footer=${html`<${Btn} kind="pri" onClick=${function () { act(function () { return IT.acceptReserved(S, pick[0], sel[0]); }, 'Contract getekend.'); pick[1](null); }}>Tekenen</${Btn}>`}>
        <p>Kies ${pick[0].n} vrije systemen.</p>
        <div class="pick">${S.systems.filter(function (s) { return s.assign === 'idle' && IT.sysGpu(S, s); }).map(function (s) { var on = sel[0].indexOf(s.id) >= 0; return html`<label class=${cls('pk', on && 'on')}><input type="checkbox" checked=${on} onChange=${function () { sel[1](on ? sel[0].filter(function (x) { return x !== s.id; }) : sel[0].concat([s.id])); }} /><span><b>${s.name}</b></span></label>`; })}</div>
      </${Modal}>`}
      <${Sec} title="Compute futures">
        <p class="muted small">Reserveer toekomstige GPU-capaciteit tegen een vaste prijs. Cloudtrainingen gebruiken deze GPU’s zonder extra kosten. Je betaalt ook als je ze niet gebruikt.</p>
        ${S.futures.map(function (f) { return html`<div class="card">${f.gpus} GPU’s · ${E(f.priceH, 2)}/u · tot ${IT.fmtDate(f.end)}</div>`; })}
        <${FuturesForm} />
      </${Sec}>
    </div>`;
  }
  function FuturesForm() { var S = UI.S, st = useState({ gpus: 8, years: 1 }), o = st[0]; var ref = IT.refInferGpu(S);
    return html`<div class="formgrid"><${Field} label="GPU’s"><${Num} int value=${o.gpus} onChange=${function (v) { st[1]({ gpus: Math.max(1, v), years: o.years }); }} /></${Field}><${Field} label="Jaren"><${Sel} value=${String(o.years)} onChange=${function (v) { st[1]({ gpus: o.gpus, years: +v }); }} options=${[['1', '1 jaar'], ['2', '2 jaar'], ['3', '3 jaar']]} /></${Field}>
      <div class="muted small">≈ ${E(IT.rentPrice(S, ref) * (1 - 0.08 * o.years) * 24 * o.gpus)}/dag (${ref.name})</div><${Btn} onClick=${function () { act(function () { var r = IT.buyFutures(S, o.gpus, o.years); return { ok: true, msg: 'Futures gekocht: ' + E(r.price, 2) + '/GPU-uur.' }; }); }}>Kopen</${Btn}></div>`; }

  function Chips() {
    var S = UI.S, st = useState(null), ord = useState(null);
    var can = IT.has(S, 'chip_gpu');
    return html`<div>
      ${!can && html`<div class="alert warn">Vereist onderzoek: GPU-ontwerp (Halfgeleiders). Chipontwikkeling kost tientallen tot honderden miljoenen.</div>`}
      <${Sec} title="Ontwerpen in ontwikkeling" right=${html`<${Btn} small kind="pri" disabled=${!can} onClick=${function () { st[1](IT.defaultChip(S)); }}>+ Nieuwe chip</${Btn}>`}>
        ${S.chips.designs.filter(function (c) { return c.status !== 'productie'; }).map(function (c) {
          var pr = S.projects.find(function (p) { return p.kind === 'chip' && p.ref === c.id; });
          return html`<div class="card"><div class="row between"><b>${c.spec.name}</b><${Pill} tone="warn">${c.status}</${Pill}></div>
            ${pr ? html`<${Bar} value=${pr.done / pr.need} label=${P(pr.done / pr.need)} />` : c.wait ? html`<div class="muted small">Klaar op ${IT.fmtDate(c.wait)}</div>` : ''}
            <div class="muted small">Fase ${c.phase + 1}/${IT.chipPhases.length} · uitgegeven ${E(c.spent)} · respins ${c.respins}</div></div>`;
        })}
        ${!S.chips.designs.filter(function (c) { return c.status !== 'productie'; }).length && html`<${Empty}>Geen chips in ontwikkeling.</${Empty}>`}
      </${Sec}>
      <${Sec} title=${'Producten (' + S.chips.products.length + ')'}>
        ${S.chips.products.map(function (pr) { var g = pr.gpu; return html`<div class="card">
          <div class="row between"><b>${pr.name}</b><span>${E(pr.price)} · kostprijs ${E(pr.ev.unit)}</span></div>
          <${KV} items=${[['FP16', N(g.fp16) + ' TF'], ['FP8', g.fp8 ? N(g.fp8) + ' TF' : '—'], ['VRAM', g.vram + ' GB'], ['Stroom', Math.round(g.w) + ' W'], ['Yield', P(pr.ev.yield)], ['Voorraad', pr.stock + ' (+' + pr.salvage + ' salvage)'], ['Verkocht', N(pr.sold)], ['Marktaandeel', P(S.chips.share || 0, 2)]]} />
          <div class="formgrid"><${Field} label="Verkoopprijs"><${Num} value=${pr.price} onChange=${function (v) { pr.price = Math.max(1, v); UI.refresh(); }} /></${Field}><${Tog} label="Te koop op de markt" value=${pr.forSale !== false} onChange=${function (v) { pr.forSale = v; UI.refresh(); }} /></div>
          <${Btn} small kind="pri" onClick=${function () { ord[1](pr); }}>Wafers bestellen</${Btn}>
          ${S.chips.orders.filter(function (o) { return o.product === pr.id; }).map(function (o) { return html`<div class="muted small">${o.wafers} wafers onderweg — ${IT.fmtDate(o.arrive)}</div>`; })}
        </div>`; })}
        ${!S.chips.products.length && html`<${Empty}>Nog geen chips in productie.</${Empty}>`}
        <p class="muted small">Eigen chips verschijnen in de hardwarecatalogus voor eigen gebruik (tegen kostprijs, uit voorraad). Magazijn: ${N(IT.warehouseCap(S))} chips.</p>
      </${Sec}>
      ${st[0] && html`<${ChipDesigner} spec=${st[0]} onClose=${function () { st[1](null); }} />`}
      ${ord[0] && html`<${OrderModal} pr=${ord[0]} onClose=${function () { ord[1](null); }} />`}
    </div>`;
  }
  function OrderModal(p) {
    var S = UI.S, qs = IT.foundryQuotes(S, p.pr), st = useState(qs[0] && qs[0].id), n = useState(25);
    var q = qs.find(function (x) { return x.id === st[0]; });
    return html`<${Modal} title=${'Productie: ' + p.pr.name} onClose=${p.onClose} footer=${html`<${Btn} kind="pri" disabled=${!q} onClick=${function () { act(function () { var r = IT.orderWafers(S, p.pr, st[0], n[0]); return r.ok ? { ok: true, msg: 'Besteld: ' + E(r.cost) + ', levering ' + IT.fmtDate(r.arrive) } : r; }); p.onClose(); }}>Bestellen</${Btn}>`}>
      <${Field} label="Foundry"><${Sel} value=${st[0]} onChange=${st[1]} options=${qs.map(function (x) { return [x.id, x.name + ' — ' + E(x.price) + '/wafer, ' + x.lead + ' d']; })} /></${Field}>
      <${Field} label="Wafers"><${Num} int value=${n[0]} onChange=${function (v) { n[1](Math.max(1, v)); }} /></${Field}>
      ${q && html`<${KV} items=${[['Dies per wafer', p.pr.ev.dpw], ['Verwachte goede chips', N(n[0] * p.pr.ev.dpw / p.pr.spec.chiplets * Math.pow(p.pr.ev.yield, p.pr.spec.chiplets))], ['Salvage-bin', N(n[0] * p.pr.ev.dpw * p.pr.ev.salvage)], ['Kosten (incl. geheugen/packaging)', E(n[0] * q.price + n[0] * p.pr.ev.dpw * (p.pr.ev.unit - p.pr.ev.dieCost * p.pr.spec.chiplets) / p.pr.spec.chiplets * 0.9)]]} />`}
      ${!qs.length && html`<div class="alert bad">Geen foundry kan deze node leveren.</div>`}
    </${Modal}>`;
  }
  function ChipDesigner(p) {
    var S = UI.S, c = p.spec, _ = useState(0), set = function (k, v) { c[k] = v; _[1](_[0] + 1); };
    var e = IT.evalChip(S, c);
    var nodes = IT.nodeAvail(S);
    var mems = D.memTypes.filter(function (m) { return m.yr <= IT.yearFrac(S.day); });
    return html`<${Modal} title="Chip ontwerpen" wide onClose=${p.onClose} footer=${html`<${Btn} kind="pri" disabled=${!e.ok} onClick=${function () { var r = act(function () { return IT.startChip(S, c); }, 'Chipontwikkeling gestart.'); if (r && r.ok) p.onClose(); }}>Ontwikkeling starten</${Btn}>`}>
      <div class="formgrid">
        <${Field} label="Naam"><${Txt} value=${c.name} onChange=${function (v) { set('name', v); }} /></${Field}>
        <${Field} label="Type"><${Sel} value=${c.type} onChange=${function (v) { set('type', v); }} options=${Object.keys(D.chipTypes).map(function (k) { var t = D.chipTypes[k]; return [k, t.name + (IT.has(S, t.tech) ? '' : ' 🔒'), !IT.has(S, t.tech)]; })} /></${Field}>
        <${Field} label="Markt"><${Sel} value=${c.cls} onChange=${function (v) { set('cls', v); }} options=${[['datacenter', 'Datacenter'], ['consumer', 'Consument']]} /></${Field}>
        <${Field} label="Process node"><${Sel} value=${String(c.nm)} onChange=${function (v) { set('nm', +v); }} options=${nodes.map(function (n) { return [String(n.nm), n.nm + ' nm (' + n.dens + ' MTr/mm²)']; })} /></${Field}>
        <${Field} label="Die size (mm²)"><${Num} int value=${c.die} onChange=${function (v) { set('die', Math.max(20, v)); }} /></${Field}>
        <${Field} label="Compute units"><${Num} int value=${c.cus} onChange=${function (v) { set('cus', Math.max(1, v)); }} /></${Field}>
        <${Field} label="Kloksnelheid (GHz)"><${Num} value=${c.clock} onChange=${function (v) { set('clock', Math.max(0.3, v)); }} /></${Field}>
        <${Field} label="Cache (MB)"><${Num} int value=${c.cache} onChange=${function (v) { set('cache', Math.max(0, v)); }} /></${Field}>
        <${Field} label="Geheugen"><${Sel} value=${c.mem} onChange=${function (v) { set('mem', v); }} options=${mems.map(function (m) { return [m.id, m.name]; })} /></${Field}>
        <${Field} label="Stacks/kanalen"><${Num} int value=${c.stacks} onChange=${function (v) { set('stacks', Math.max(1, v)); }} /></${Field}>
        <${Field} label="Chiplets"><${Num} int value=${c.chiplets} onChange=${function (v) { set('chiplets', IT.clamp(v, 1, 8)); }} /></${Field}>
        <${Field} label="Packaging"><${Sel} value=${c.pack} onChange=${function (v) { set('pack', v); }} options=${[['std', 'Standaard'], ['25d', '2.5D interposer'], ['3d', '3D stacking']]} /></${Field}>
        <${Field} label="TDP-doel (W)"><${Num} int value=${c.tdp} onChange=${function (v) { set('tdp', Math.max(10, v)); }} /></${Field}>
        <${Field} label="Verificatie"><${Sel} value=${c.verif} onChange=${function (v) { set('verif', v); }} options=${[['light', 'Licht (goedkoop, riskant)'], ['normal', 'Normaal'], ['thorough', 'Grondig']]} /></${Field}>
      </div>
      <${Field} label="Precisie-ondersteuning" wide><div class="row wrap">${['fp32', 'fp16', 'bf16', 'fp8', 'fp4', 'int8'].map(function (pr) { var on = c.precs.indexOf(pr) >= 0; return html`<${Tog} label=${pr.toUpperCase()} value=${on} onChange=${function (v) { set('precs', v ? c.precs.concat([pr]) : c.precs.filter(function (x) { return x !== pr; })); }} />`; })}</div></${Field}>
      ${e.err.map(function (x) { return html`<div class="alert bad">${x}</div>`; })}
      ${e.warn.map(function (x) { return html`<div class="alert warn">${x}</div>`; })}
      <div class="stats">
        <${Stat} label="FP16" value=${N(e.fp16) + ' TF'} sub=${'FP8 ' + N(e.fp8) + ' · FP32 ' + N(e.fp32)} />
        <${Stat} label="Geheugen" value=${e.vram + ' GB'} sub=${N(e.bw) + ' GB/s'} />
        <${Stat} label="Stroom" value=${Math.round(e.power) + ' W'} sub=${'perf/W ' + e.perfW.toFixed(2)} />
        <${Stat} label="Oppervlak" value=${Math.round(e.area) + ' / ' + Math.round(e.avail) + ' mm²'} tone=${e.area > e.avail ? 'bad' : ''} />
        <${Stat} label="Transistors" value=${IT.fmtParams(e.transistors)} />
        <${Stat} label="Yield" value=${P(e.yield)} sub=${e.dpw + ' dies/wafer'} />
        <${Stat} label="Kostprijs/chip" value=${E(e.unit)} />
        <${Stat} label="Ontwikkelkosten" value=${E(e.designCost)} sub=${'+ maskers ' + E(e.mask)} />
      </div>
      <p class="muted small">Fasen: architectuur → engineering → verificatie → tape-out → prototype → validatie → massaproductie. Bugs bij validatie kunnen een dure respin veroorzaken; grondige verificatie verkleint dat risico.</p>
    </${Modal}>`;
  }

  function Fabs() {
    var S = UI.S, st = useState({ nm: 28, wpm: 10000, loc: 'tw' }), o = st[0], so = function (k, v) { var n = Object.assign({}, o); n[k] = v; st[1](n); };
    var nodes = IT.nodeAvail(S);
    var capex = IT.fabCapexPer1k(S, o.nm) * o.wpm / 1000;
    return html`<div>
      <${Sec} title=${'Eigen fabrieken (' + S.fabs.length + ')'}>
        ${S.fabs.map(function (f) { return html`<div class="card"><div class="row between"><b>${f.name}</b><${Pill} tone=${S.day >= f.ready ? 'good' : 'warn'}>${S.day >= f.ready ? 'Operationeel' : 'Bouw tot ' + IT.fmtMonth(f.ready)}</${Pill}></div>
          <${KV} items=${[['Capaciteit', N(f.wpm) + ' wafers/mnd'], ['Bezetting', P(f.util || 0)], ['Vaste kosten', E(f.lastFixed || 0) + '/mnd'], ['Externe omzet', E(f.lastExt || 0) + '/mnd'], ['Contracten', f.ext.length], ['Water', N(f.water || 0) + ' m³/mnd'], ['Cumulatief', N(f.cum || 0) + ' wafers']]} />
          ${f.offer && html`<div class="row"><span class="small">${f.offer.client}: ${f.offer.wpm} wafers/mnd × ${f.offer.months} mnd à ${E(f.offer.price)}</span><${Btn} small kind="pri" onClick=${function () { act(function () { return IT.acceptFabOffer(S, f); }); }}>Accepteren</${Btn}></div>`}
        </div>`; })}
        ${!S.fabs.length && html`<${Empty}>Je besteedt productie uit aan foundries.</${Empty}>`}
        <p class="muted small">Een fab met lage bezetting is verliesgevend: vaste kosten lopen door. Verkoop vrije capaciteit aan andere bedrijven.</p>
      </${Sec}>
      <${Sec} title="Fabriek bouwen">
        ${!IT.has(S, 'fab_build') && html`<div class="alert warn">Vereist onderzoek: Fabricage-expertise.</div>`}
        <div class="formgrid">
          <${Field} label="Node"><${Sel} value=${String(o.nm)} onChange=${function (v) { so('nm', +v); }} options=${nodes.map(function (n) { return [String(n.nm), n.nm + ' nm']; })} /></${Field}>
          <${Field} label="Wafers per maand"><${Num} int value=${o.wpm} onChange=${function (v) { so('wpm', Math.max(1000, v)); }} /></${Field}>
          <${Field} label="Land"><${Sel} value=${o.loc} onChange=${function (v) { so('loc', v); }} options=${D.locations.map(function (x) { return [x.id, x.name]; })} /></${Field}>
        </div>
        <${KV} items=${[['Investering', E(capex)], ['Aanbetaling', E(capex * 0.25)], ['Bouwtijd', IT.fmtDays(700 + o.wpm / 100)], ['Vaste kosten (vol)', E(capex * 0.012) + '/mnd']]} />
        <${Btn} kind="pri" disabled=${!IT.has(S, 'fab_build')} onClick=${function () { act(function () { return IT.buildFab(S, o.nm, o.wpm, o.loc); }); }}>Bouwen</${Btn}>
      </${Sec}>
    </div>`;
  }

  UI.screens.infra = { label: 'Infra', tabs: [['market', 'Hardware'], ['systems', 'Systemen'], ['buildings', 'Gebouwen'], ['cloud', 'Cloud'], ['chips', 'Chips'], ['fabs', 'Fabrieken']], views: { market: Market, systems: Systems, buildings: Buildings, cloud: Cloud, chips: Chips, fabs: Fabs },
    badge: function (S) { return { systems: S.systems.filter(function (s) { return s.broken; }).length || 0 }; } };
})();

/* UI: Company section — staff & founder, research & patents, contracts, finance, investors & stock, competitors, automation, world */
(function () {
  var D = IT.D;
  function Staff() {
    var S = UI.S, f = S.founder, off = useState({}), bulk = useState({ role: 'res', n: 5 });
    return html`<div>
      <${Sec} title="Oprichter">
        <${Field} label="Taak van de oprichter"><${Sel} value=${f.task} onChange=${function (v) { f.task = v; UI.refresh(); }} options=${Object.keys(IT.founderTasks).map(function (k) { return [k, IT.founderTasks[k]]; })} /></${Field}>
        <div class="bench-grid">${Object.keys(f.sk).map(function (k) { return html`<div class="bg"><span>${IT.founderSkillNames[k]}</span><${Bar} value=${f.sk[k] / 100} label=${Math.floor(f.sk[k])} /></div>`; })}</div>
        <p class="muted small">Vaardigheden groeien door relevante activiteiten: trainen (AI), hardware kopen (Hardware), onderhandelen, financieren en onderzoek.</p>
      </${Sec}>
      <${Sec} title=${'Personeel (' + IT.staffCount(S) + ' / ' + IT.officeCap(S) + ' werkplekken)'}>
        ${S._mgmtF < 0.95 && html`<div class="alert warn">Te weinig managers: productiviteit ${P(S._mgmtF)}. Managementcapaciteit ${Math.round(S._mgrCap)} medewerkers.</div>`}
        <${Table} rows=${S.staff} searchable cols=${[
          { l: 'Naam', k: 'name', r: function (e) { return html`<b>${e.name}${e.rare ? ' ★' : ''}</b><div class="muted small">${IT.roleName(e.role)}${e.count > 1 ? ' · ' + e.count + ' pers.' : ''} · ${e.trait}</div>`; } },
          { l: 'Skill', k: 'skill', num: 1, v: function (e) { return e.skill; }, r: function (e) { return Math.round(e.skill); } },
          { l: 'Moraal', k: 'morale', num: 1, v: function (e) { return e.morale; }, r: function (e) { return html`<${Bar} value=${e.morale / 100} tone=${e.morale < 40 ? 'bad' : e.morale < 60 ? 'warn' : ''} label=${Math.round(e.morale)} />`; } },
          { l: 'Salaris', k: 'sal', num: 1, v: function (e) { return e.sal; }, r: function (e) { return E(e.sal) + '/jr'; } },
          { l: '', k: 'a', r: function (e) { return html`<div class="row nowrap"><${Btn} small onClick=${function () { act(function () { var r = IT.trainStaff(S, e); return r.ok ? { ok: true, msg: 'Training: ' + E(r.cost) } : r; }); }}>Train</${Btn}><${Btn} small onClick=${function () { act(function () { return IT.promote(S, e); }, 'Gepromoveerd (+15% salaris).'); }}>Promotie</${Btn}><${Btn} small kind="warn" onClick=${function () { act(function () { var r = IT.fire(S, e, e.count > 1 ? Math.ceil(e.count / 2) : 1); return { ok: true, msg: 'Ontslag: ' + E(r.sev) + ' vergoeding.' }; }); }}>Ontslaan</${Btn}></div>`; } }]} empty="Nog geen personeel. Jij doet alles zelf." />
      </${Sec}>
      <${Sec} title=${'Sollicitanten (' + S.candidates.length + ')'}>
        <${Table} rows=${S.candidates} cols=${[
          { l: 'Kandidaat', k: 'name', r: function (c) { return html`<b>${c.name}${c.rare ? ' ★' : ''}</b><div class="muted small">${IT.roleName(c.role)} · ${c.exp} jr ervaring · ${c.trait}</div>`; } },
          { l: 'Skill', k: 'skill', num: 1, v: function (c) { return c.skill; } },
          { l: 'Vraagt', k: 'ask', num: 1, v: function (c) { return c.ask; }, r: function (c) { return E(c.ask) + '/jr'; } },
          { l: 'Bod', k: 'o', r: function (c) { var v = off[0][c.id] || c.ask; return html`<div class="row nowrap"><${Num} int value=${Math.round(v)} onChange=${function (x) { var n = Object.assign({}, off[0]); n[c.id] = x; off[1](n); }} /><${Btn} small kind="pri" onClick=${function () { act(function () { var r = IT.hire(S, c, v); return r.ok ? { ok: true, msg: c.name + ' aangenomen!' } : r; }); }}>Bied</${Btn}></div>`; } }]} empty="Nieuwe sollicitanten verschijnen elke twee maanden." />
      </${Sec}>
      <${Sec} title="Wervingsbureau (teams)">
        <div class="formgrid"><${Field} label="Rol"><${Sel} value=${bulk[0].role} onChange=${function (v) { bulk[1]({ role: v, n: bulk[0].n }); }} options=${D.roles.map(function (r) { return [r.id, r.name]; })} /></${Field}>
          <${Field} label="Aantal"><${Num} int value=${bulk[0].n} onChange=${function (v) { bulk[1]({ role: bulk[0].role, n: Math.max(1, v) }); }} /></${Field}>
          <${Btn} onClick=${function () { act(function () { var r = IT.bulkHire(S, bulk[0].role, bulk[0].n); return r.ok ? { ok: true, msg: bulk[0].n + ' aangenomen (skill ' + r.skill + ', fee ' + E(r.fee) + ').' } : r; }); }}>Werven (15% fee)</${Btn}></div>
        <p class="muted small">Marktsalaris ${IT.roleName(bulk[0].role)}: ${E(IT.marketSalary(S, bulk[0].role, 45))}/jr.</p>
      </${Sec}>
      <${Sec} title="Productiviteit per rol" open=${false}><${Bars} items=${D.roles.map(function (r) { return [r.name, IT.staffPower(S, r.id)]; })} fmt=${function (v) { return v.toFixed(1); }} /></${Sec}>
    </div>`;
  }

  function Research() {
    var S = UI.S, q = useState(''), cat = useState(''), sec = useState(false);
    var cats = Array.from(new Set(D.research.map(function (r) { return r.cat; })));
    var avail = IT.availableResearch(S);
    var list = D.research.filter(function (r) { return (!cat[0] || r.cat === cat[0]) && (!q[0] || (r.name + r.desc).toLowerCase().indexOf(q[0].toLowerCase()) >= 0); });
    var rpMult = 1.4 * S.diff.research * (S.tech.mult.researchSpeed || 1);
    return html`<div>
      <${Sec} title=${'Lopende projecten (' + S.projects.length + ')'}>
        ${S.projects.map(function (p) { return html`<div class="card"><div class="row between"><b>${p.name}</b><span class="muted small">${IT.roleName(p.role)} · ${(p.rate || 0).toFixed(2)} pt/d${p.secret ? ' · geheim' : ''}</span></div>
          <${Bar} value=${p.done / p.need} label=${N(p.done) + ' / ' + N(p.need) + ' — ' + (p.rate > 0 ? IT.fmtDays((p.need - p.done) / p.rate) : '∞')} />
          <div class="row"><${Field} label="Prioriteit"><${Sel} value=${String(p.prio)} onChange=${function (v) { p.prio = +v; UI.refresh(); }} options=${[['1', 'Laag'], ['2', 'Lager'], ['3', 'Normaal'], ['4', 'Hoog'], ['5', 'Maximaal']]} /></${Field}>
            <${Btn} small onClick=${function () { p.paused = !p.paused; UI.refresh(); }}>${p.paused ? 'Hervat' : 'Pauzeer'}</${Btn}>
            <${Btn} small kind="warn" onClick=${function () { S.projects = S.projects.filter(function (x) { return x !== p; }); UI.refresh(); }}>Annuleer</${Btn}></div></div>`; })}
        ${!S.projects.length && html`<${Empty}>Geen lopende projecten.</${Empty}>`}
        <p class="muted small">Te veel projecten per rol verdelen de capaciteit en verlagen het moraal.</p>
      </${Sec}>
      <${Sec} title="Onderzoeksboom">
        <div class="row wrap"><input class="inp grow" placeholder="Zoeken…" value=${q[0]} onInput=${function (e) { q[1](e.target.value); }} /><${Sel} value=${cat[0]} onChange=${cat[1]} options=${[['', 'Alle categorieën']].concat(cats.map(function (c) { return [c, c]; }))} /><${Tog} label="Geheim onderzoek" value=${sec[0]} onChange=${sec[1]} /></div>
        <${Table} rows=${list} limit=${300} rowCls=${function (r) { return S.tech.has[r.id] ? 'done' : avail.indexOf(r) >= 0 ? 'avail' : 'locked'; }} cols=${[
          { l: 'Technologie', k: 'name', r: function (r) { return html`<b>${r.name}</b><div class="muted small">${r.cat} · vanaf ~${r.yr}${r.desc ? ' · ' + r.desc : ''}</div>${r.pre.length ? html`<div class="muted small">Vereist: ${r.pre.map(function (p) { var n = D.research.find(function (x) { return x.id === p; }); return (S.tech.has[p] ? '✓ ' : '✗ ') + (n ? n.name : p); }).join(', ')}</div>` : ''}`; } },
          { l: 'Kosten', k: 'cost', num: 1, v: function (r) { return r.cost; }, r: function (r) { return N(r.cost) + ' RP'; } },
          { l: '', k: 's', r: function (r) {
            if (S.tech.has[r.id]) return html`<div><${Pill} tone="good">${{ small: 'Klein', expected: 'Gelukt', breakthrough: 'Doorbraak', discovery: 'Ontdekking' }[S.tech.out[r.id]] || 'Bekend'}</${Pill}>${S.tech.secret[r.id] && html`<${Btn} small onClick=${function () { act(function () { return IT.announceSecret(S, r.id); }, 'Aangekondigd.'); }}>Onthullen</${Btn}>`}${!S.patents.some(function (p) { return p.tech === r.id; }) && S.tech.when[r.id] && html`<${Btn} small onClick=${function () { act(function () { return IT.filePatent(S, r.id); }, 'Patent aangevraagd.'); }}>Patent (${E(IT.patentCost(S, r.id))})</${Btn}>`}</div>`;
            if (S.projects.some(function (p) { return p.ref === r.id; })) return html`<${Pill} tone="warn">Bezig</${Pill}>`;
            if (avail.indexOf(r) >= 0) return html`<${Btn} small kind="pri" onClick=${function () { act(function () { return IT.startResearch(S, r.id, sec[0]); }, 'Onderzoek gestart.'); }}>Start${S.tech.dead[r.id] ? ' (+50%)' : ''}</${Btn}>`;
            return html`<${Pill}>🔒</${Pill}>`; } }]} />
        <p class="muted small">Onderzoek wordt uitgevoerd door de oprichter en onderzoekers; systemen op ‘Onderzoek’ helpen mee. Snelheidsfactor ${rpMult.toFixed(2)}×. Uitkomsten variëren: mislukking, doodlopend, klein, verwacht, doorbraak of ontdekking.</p>
      </${Sec}>
      <${Sec} title=${'Patenten (' + S.patents.length + ')'} open=${S.patents.length > 0}>
        <${Table} rows=${S.patents} cols=${[{ l: 'Technologie', k: 't', r: function (p) { return (D.research.find(function (r) { return r.id === p.tech; }) || {}).name; } }, { l: 'Status', k: 's', r: function (p) { return p.void ? 'Ongeldig' : S.day < p.granted ? 'Aangevraagd' : 'Verleend'; } }, { l: 'Licenties', k: 'lic', num: 1 }, { l: 'Inkomsten/jr', k: 'fee', num: 1, r: function (p) { return E(p.fee || 0); } }, { l: '', k: 'a', r: function (p) { return html`<${Btn} small disabled=${S.day < p.granted || p.void} onClick=${function () { act(function () { var r = IT.licensePatent(S, p); return r.ok ? { ok: true, msg: 'Licentie: ' + E(r.fee) + '/jr' } : r; }); }}>Licentiëren</${Btn}>`; } }]} />
      </${Sec}>
    </div>`;
  }

  function Contracts() {
    var S = UI.S, st = useState(null), sel = useState([]);
    var c = S.contracts;
    var desc = function (o) { return o.kind === 'model' || o.kind === 'enterprise' ? (D.benchCats.find(function (b) { return b.id === o.cat; }) || {}).name + ' ≥ ' + o.req + ' (' + IT.benchGenName(o.gen || 0) + ')' : o.kind === 'data' ? D.domainNames[o.dom] + ' ≥ ' + IT.fmtTok(o.tokens) + ', kwaliteit ≥ ' + P(o.q) : o.kind === 'compute' ? o.tflops + ' TFLOPS FP32, ' + o.days + ' dagen' : o.kind === 'optimize' ? 'Algemeen ≥ ' + o.req + ', ≤ €' + o.maxCost + '/M' : o.days + ' dagen werk door de oprichter'; };
    return html`<div>
      <${Sec} title="Freelance werk">
        <p class="muted small">Altijd beschikbaar: werk als oprichter voor klanten. Tarief ${E(IT.freelanceRate(S))}/dag (stijgt met je AI-vaardigheid). Onderzoek staat zolang stil.</p>
        <div class="row wrap">${[7, 14, 30].map(function (d) { return html`<${Btn} kind=${d === 7 ? 'pri' : ''} onClick=${function () { act(function () { return IT.startFreelance(S, d); }); }}>${d} dagen · ${E(IT.freelanceRate(S) * d)}</${Btn}>`; })}</div>
      </${Sec}>
      <${Sec} title=${'Lopend (' + c.active.length + ')'}>
        ${c.active.map(function (o) { return html`<div class="card"><div class="row between"><b>${o.name}</b><span>${o.monthly ? E(o.monthly) + '/mnd' : E(o.pay)}</span></div><div class="muted small">${o.client} · ${desc(o)} · ${o.running ? 'loopt tot ' + IT.fmtDate(o.end) : o.kind === 'consult' ? o.left + ' dagen resterend' : 'deadline ' + IT.fmtDate(o.due) + ' (boete ' + E(o.pen) + ')'}</div>
          ${!o.running && o.kind !== 'consult' && html`<${Btn} small kind="pri" onClick=${function () { st[1](o); sel[1]([]); }}>Opleveren</${Btn}>`}</div>`; })}
        ${!c.active.length && html`<${Empty}>Geen lopende opdrachten.</${Empty}>`}
      </${Sec}>
      <${Sec} title=${'Opdrachtenmarkt (' + c.offers.length + ')'}>
        ${c.offers.map(function (o) { return html`<div class="card"><div class="row between"><b>${o.name}</b><span>${o.monthly ? E(o.monthly) + '/mnd × ' + o.months : E(o.pay)}</span></div>
          <div class="muted small">${o.client} · ${desc(o)} · ${o.deadline} dagen · boete ${E(o.pen)} · verloopt ${IT.fmtDate(o.expires)}</div>
          <${Btn} small onClick=${function () { act(function () { return IT.acceptContract(S, o); }, 'Geaccepteerd.'); }}>Accepteren</${Btn}></div>`; })}
        <p class="muted small">Afgerond: ${c.done} · mislukt: ${c.failed}. Grotere en meerjarige opdrachten verschijnen naarmate je reputatie groeit.</p>
      </${Sec}>
      ${st[0] && html`<${Modal} title=${'Opleveren: ' + st[0].name} onClose=${function () { st[1](null); }} footer=${html`<${Btn} kind="pri" onClick=${function () { var r = act(function () { return IT.deliverContract(S, st[0], sel[0]); }); if (r && r.ok) st[1](null); }}>Opleveren</${Btn}>`}>
        <p>${desc(st[0])}</p>
        ${(function () { var el = IT.contractEligible(S, st[0]); if (!el.length) return html`<div class="alert warn">Nog niets dat voldoet. ${st[0].kind === 'model' ? 'Train of verbeter een model.' : st[0].kind === 'data' ? 'Koop/verzamel en schoon een passende dataset op.' : 'Zorg voor vrije systemen.'}</div>`;
          return html`<div class="pick">${el.map(function (x) { var on = sel[0].indexOf(x.id) >= 0; var lbl = x.skills ? modelLabel(x) + ' — ' + fmtScore(IT.scoreFor(S, x.skills[st[0].cat || 'general'], st[0].cat || 'general', st[0].gen || 0)) : x.tokens ? x.name : x.name + ' (' + N(IT.sysFlops(S, x, 'fp32') / 1e12) + ' TF)'; return html`<label class=${cls('pk', on && 'on')}><input type=${st[0].kind === 'compute' ? 'checkbox' : 'radio'} name="del" checked=${on} onChange=${function () { sel[1](st[0].kind === 'compute' ? (on ? sel[0].filter(function (y) { return y !== x.id; }) : sel[0].concat([x.id])) : [x.id]); }} /><span><b>${lbl}</b></span></label>`; })}</div>`; })()}
      </${Modal}>`}
    </div>`;
  }

  function Finance() {
    var S = UI.S, f = S.fin, per = useState('m'), ln = useState({ amt: 5000, months: 24 });
    var hist = f.hist;
    var agg = function (n) { var out = []; for (var i = hist.length; i > 0; i -= n) { var g = hist.slice(Math.max(0, i - n), i); var o = { d: g[g.length - 1].d, rev: 0, cost: 0, dep: 0, profit: 0, cash: g[g.length - 1].cash, revCat: {}, costCat: {} }; g.forEach(function (h) { o.rev += h.rev; o.cost += h.cost; o.dep += h.dep; o.profit += h.profit; for (var k in h.revCat) o.revCat[k] = (o.revCat[k] || 0) + h.revCat[k]; for (var k2 in h.costCat) o.costCat[k2] = (o.costCat[k2] || 0) + h.costCat[k2]; }); out.push(o); } return out; };
    var rows = per[0] === 'm' ? hist.slice().reverse() : agg(per[0] === 'q' ? 3 : 12);
    var last = rows[0];
    var catNames = { subs: 'Abonnementen', ads: 'Advertenties', api: 'API', cloud: 'Cloud', contracts: 'Opdrachten', hardware: 'Hardwareverkoop', foundry: 'Foundry', licensing: 'Licenties', data: 'Data', subsidiaries: 'Dochters', salaries: 'Salarissen', energy: 'Energie', rent: 'Huur', maintenance: 'Onderhoud', cloudRent: 'Externe compute', marketing: 'Marketing', research: 'Onderzoek', software: 'Software', storage: 'Opslag', support: 'Support', chipdev: 'Chipontwikkeling', production: 'Productie', fab: 'Fabrieken', legal: 'Juridisch', tax: 'Belasting', interest: 'Rente', penalties: 'Boetes', recruiting: 'Werving', training: 'Opleiding', security: 'Security', consulting: 'Advies', integration: 'Integratie', compute: 'Intern AI', suppliers: 'Leveranciers', fees: 'Fees' };
    var lim = IT.creditLimit(S), rate = IT.loanRate(S, ln[0].months);
    var runway = f.profitRun < 0 ? S.cash / -f.profitRun : Infinity;
    return html`<div>
      <div class="stats">
        <${Stat} label="Liquide middelen" value=${E(S.cash)} tone=${S.cash < 0 ? 'bad' : ''} />
        <${Stat} label="Bedrijfswaarde" value=${E(IT.valuation(S))} />
        <${Stat} label="Activa / passiva" value=${E(IT.totalAssets(S))} sub=${'schuld ' + E(IT.liabilities(S))} />
        <${Stat} label="Omzet (3m gem.)" value=${E(f.revRun) + '/mnd'} sub=${'groei ' + P(f.growth || 0)} />
        <${Stat} label="Winst (3m gem.)" value=${E(f.profitRun) + '/mnd'} tone=${f.profitRun < 0 ? 'warn' : 'good'} />
        <${Stat} label="Runway" value=${isFinite(runway) ? IT.fmtDays(runway * 30) : '∞'} tone=${runway < 6 ? 'bad' : ''} />
        <${Stat} label="Kredietscore" value=${Math.round(f.credit)} />
        <${Stat} label="Verliescompensatie" value=${E(f.lossCarry || 0)} />
      </div>
      <${Spark} data=${f.daily} label="saldo (laatste 180 dagen)" fmt=${function (v) { return E(v); }} zero />
      <${Sec} title="Resultatenrekening">
        <${Tabs} value=${per[0]} onChange=${per[1]} tabs=${[['m', 'Maand'], ['q', 'Kwartaal'], ['y', 'Jaar']]} />
        <${Table} rows=${rows.slice(0, 24)} cols=${[{ l: 'Periode', k: 'd', r: function (h) { return per[0] === 'y' ? IT.yearOf(h.d) : IT.fmtMonth(h.d); } }, { l: 'Omzet', k: 'rev', num: 1, r: function (h) { return E(h.rev); } }, { l: 'Kosten', k: 'cost', num: 1, r: function (h) { return E(h.cost); } }, { l: 'Afschrijving', k: 'dep', num: 1, r: function (h) { return E(h.dep); } }, { l: 'Nettowinst', k: 'profit', num: 1, r: function (h) { return html`<span class=${h.profit < 0 ? 'bad' : 'good'}>${E(h.profit)}</span>`; } }, { l: 'Kas', k: 'cash', num: 1, r: function (h) { return E(h.cash); } }]} empty="Het eerste maandrapport verschijnt op de 1e van volgende maand." />
        ${last && html`<div class="two"><div><b class="small">Omzet</b><${Bars} items=${Object.keys(last.revCat).map(function (k) { return [catNames[k] || k, last.revCat[k]]; }).sort(function (a, b) { return b[1] - a[1]; })} fmt=${E} /></div><div><b class="small">Kosten</b><${Bars} items=${Object.keys(last.costCat).map(function (k) { return [catNames[k] || k, last.costCat[k]]; }).sort(function (a, b) { return b[1] - a[1]; })} fmt=${E} /></div></div>`}
      </${Sec}>
      <${Sec} title=${'Leningen (' + f.loans.length + ')'}>
        ${f.loans.map(function (l) { return html`<div class="card"><div class="row between"><b>${E(l.bal)} openstaand</b><span>${P(l.rate, 1)} · ${l.left} mnd · ${E(l.pay)}/mnd</span></div>${l.missed ? html`<div class="bad small">${l.missed} termijn(en) gemist</div>` : ''}<div class="row"><${Btn} small onClick=${function () { act(function () { return IT.repayLoan(S, l, Math.min(l.bal, S.cash * 0.5)); }, 'Afgelost.'); }}>Deel aflossen</${Btn}><${Btn} small onClick=${function () { act(function () { return IT.repayLoan(S, l); }, 'Volledig afgelost.'); }}>Volledig</${Btn}></div></div>`; })}
        <div class="formgrid"><${Field} label="Bedrag"><${Num} value=${ln[0].amt} onChange=${function (v) { ln[1]({ amt: v, months: ln[0].months }); }} /></${Field}><${Field} label="Looptijd"><${Sel} value=${String(ln[0].months)} onChange=${function (v) { ln[1]({ amt: ln[0].amt, months: +v }); }} options=${[['12', '12 mnd'], ['24', '24 mnd'], ['36', '36 mnd'], ['60', '60 mnd'], ['120', '120 mnd']]} /></${Field}>
          <${Btn} kind="pri" onClick=${function () { act(function () { var r = IT.takeLoan(S, ln[0].amt, ln[0].months); return r.ok ? { ok: true, msg: 'Lening: ' + E(r.pay) + '/mnd tegen ' + P(r.rate, 1) } : r; }); }}>Lenen</${Btn}></div>
        <p class="muted small">Kredietlimiet: ${E(lim)} · rente ${P(rate, 1)}. Drie gemiste termijnen leiden tot faillissement.</p>
      </${Sec}>
      <${Sec} title="Noodplan" open=${S.cash < 0 || f.profitRun < 0}>
        <p class="muted small">Gebruik bij liquiditeitsproblemen. Elke maatregel heeft gevolgen voor reputatie, moraal of eigendom.</p>
        <div class="row wrap">${[['layoff', 'Personeel −30%'], ['sellhw', 'Vrije hardware verkopen'], ['stopresearch', 'Onderzoek stoppen'], ['raiseprices', 'Prijzen +25%'], ['cutmkt', 'Marketing stoppen'], ['closedc', 'Datacenter verkopen'], ['distress', 'Noodfinanciering'], ['restructure', 'Schulden herstructureren']].map(function (a) { return html`<${Btn} kind="warn" onClick=${function () { act(function () { return IT.emergency(S, a[0]); }); }}>${a[1]}</${Btn}>`; })}</div>
      </${Sec}>
      <${Sec} title="Prognoses (analisten)" open=${false}>
        <${Btn} onClick=${function () { act(function () { return IT.buyForecast(S); }, 'Rapport ontvangen.'); }}>Analistenrapport kopen</${Btn}>
        ${S.forecasts.map(function (x) { return html`<div class="card"><b>${IT.fmtDate(x.d)}</b> · onzekerheid ±${P(x.err * 0.15)}<${KV} items=${[['Frontierkwaliteit over 1 jaar', x.frontier.v.toFixed(2) + ' (' + x.frontier.lo.toFixed(2) + '–' + x.frontier.hi.toFixed(2) + ')'], ['Hardwareprijzen', x.gpuPrice.txt + ' (' + P(x.gpuPrice.v - 1) + ')'], ['Vraaggroei', P(x.demand.v - 1)], ['Hype', P(x.hype.v)], ['Kans op recessie', P(x.recession)]]} /></div>`; })}
      </${Sec}>
    </div>`;
  }

  function Investors() {
    var S = UI.S, f = S.fin, bump = useState(0.15), sh = useState(0.05), dv = useState(f.dividend || 0), bb = useState(100000);
    var ipo = IT.canIPO(S);
    return html`<div>
      <div class="stats">
        <${Stat} label="Eigendom oprichter" value=${P(IT.founderShare(S), 1)} />
        <${Stat} label="Aandelen" value=${N(f.shares)} />
        <${Stat} label="Bestuursvertrouwen" value=${f.boardSeats ? Math.round(f.boardConf) : '—'} tone=${f.boardConf < 30 && f.boardSeats ? 'bad' : ''} sub=${f.boardSeats + ' zetels'} />
        ${f.public && html`<${Stat} label="Koers" value=${E(f.price, 2)} sub=${'beurswaarde ' + E(f.price * f.shares)} />`}
      </div>
      <${Sec} title=${'Investeringsaanbiedingen (' + (f.offers || []).length + ')'}>
        ${(f.offers || []).map(function (o) { return html`<div class="card"><div class="row between"><b>${o.investor} — ${o.round}</b><span>${E(o.amount)}</span></div>
          <div class="muted small">Pre-money ${E(o.pre)} · ${P(o.pct, 1)} aandelen${o.board ? ' · bestuurszetel' : ''} · groeidoel ${P(o.target)}/jr · geldig tot ${IT.fmtDate(o.exp)}</div>
          <div class="row wrap"><${Btn} small kind="pri" onClick=${function () { act(function () { return IT.acceptInvestment(S, o); }, 'Investering ontvangen!'); }}>Accepteren</${Btn}>
          <${Btn} small onClick=${function () { act(function () { return IT.negotiateInvestment(S, o, bump[0]); }); }}>Onderhandel +${P(bump[0])}</${Btn}><${Slider} min="0.05" max="0.6" step="0.05" value=${bump[0]} onChange=${bump[1]} /></div></div>`; })}
        ${!(f.offers || []).length && html`<${Empty}>Investeerders melden zich bij voldoende tractie (omzet, gebruikers, modellen) en hype. Je kunt ook volledig zelfstandig blijven.</${Empty}>`}
      </${Sec}>
      <${Sec} title="Aandeelhouders">
        <${Table} rows=${[{ id: 'f', name: 'Oprichter (jij)', shares: f.founderShares }].concat(f.investors.map(function (i, k) { return { id: 'i' + k, name: i.name + ' (' + i.round + ')', shares: i.shares, board: i.board }; }))} cols=${[{ l: 'Houder', k: 'name' }, { l: 'Aandelen', k: 'shares', num: 1, r: function (r) { return N(r.shares); } }, { l: '%', k: 'p', num: 1, r: function (r) { return P(r.shares / f.shares, 1); } }, { l: 'Bestuur', k: 'board', r: function (r) { return r.board ? '✓' : ''; } }]} />
      </${Sec}>
      <${Sec} title="Beurs">
        ${!f.public ? html`<div>${ipo.map(function (r) { return html`<div class="muted small">✗ ${r}</div>`; })}<${Btn} kind="pri" disabled=${ipo.length > 0} onClick=${function () { act(function () { var r = IT.doIPO(S); return r.ok ? { ok: true, msg: 'Beursgang! Opbrengst ' + E(r.raised) } : r; }); }}>Beursgang (IPO)</${Btn}></div>` : html`<div>
          <${Spark} data=${f.priceHist} label="koers (wekelijks)" fmt=${function (v) { return E(v, 2); }} />
          <div class="formgrid">
            <${Field} label="Dividend per aandeel per kwartaal"><${Num} value=${dv[0]} onChange=${function (v) { dv[1](v); f.dividend = Math.max(0, v); }} /></${Field}>
            <${Field} label="Inkoopbedrag"><${Num} value=${bb[0]} onChange=${bb[1]} /></${Field}>
            <${Btn} onClick=${function () { act(function () { var r = IT.buyback(S, bb[0]); return r.ok ? { ok: true, msg: N(r.n) + ' aandelen ingekocht.' } : r; }); }}>Aandelen inkopen</${Btn}>
            <${Field} label=${'Nieuwe aandelen: ' + P(sh[0])}><${Slider} min="0.01" max="0.2" step="0.01" value=${sh[0]} onChange=${sh[1]} /></${Field}>
            <${Btn} onClick=${function () { act(function () { var r = IT.issueShares(S, sh[0]); return r.ok ? { ok: true, msg: 'Opgehaald: ' + E(r.raised) } : r; }); }}>Uitgeven</${Btn}>
          </div>
          <p class="muted small">Dividend aan jou totaal: ${E(S.founder.wealth || 0)}. Verwachte kwartaalwinst: ${E(f.expProfit || 0)}.</p></div>`}
      </${Sec}>
    </div>`;
  }

  function Comps() {
    var S = UI.S, st = useState(null);
    var rows = S.comps.filter(function (c) { return c.alive || c.dead; });
    var c = st[0] && S.comps.find(function (x) { return x.id === st[0]; });
    return html`<div>
      <${Table} rows=${rows} sort="val" onRow=${function (r) { st[1](r.id); }} rowCls=${function (r) { return r.dead ? 'locked' : r.owner === 'player' ? 'mine' : ''; }} cols=${[
        { l: 'Bedrijf', k: 'name', r: function (r) { return html`<b>${r.name}</b><div class="muted small">${r.sectors.join(', ')}${r.dead ? (r.acquiredBy ? ' · overgenomen' : r.integrated ? ' · geïntegreerd' : ' · failliet') : r.owner === 'player' ? ' · dochter' : ''}</div>`; } },
        { l: 'Model', k: 'm', r: function (r) { return r.model ? html`${r.model.name}<div class="muted small">score ${fmtScore(IT.modelOverall(S, r.model))}</div>` : '—'; } },
        { l: 'Plus', k: 'p', num: 1, r: function (r) { return r.tiers && r.tiers[1] ? E(r.tiers[1].price) : '—'; } },
        { l: 'Gebruikers', k: 'u', num: 1, v: function (r) { return IT.sum(Object.values(r.users || {})); }, r: function (r) { return N(IT.sum(Object.values(r.users || {}))); } },
        { l: 'Waarde', k: 'val', num: 1, v: function (r) { return r.dead ? -1 : r.val; }, r: function (r) { return r.dead ? '—' : E(r.val); } }]} />
      ${c && html`<${Modal} title=${c.name} onClose=${function () { st[1](null); }} footer=${!c.dead && c.owner !== 'player' && html`<${Btn} kind="pri" onClick=${function () { act(function () { var r = IT.acquire(S, c, false); return r.ok ? { ok: true, msg: 'Overgenomen! Technologie: ' + (r.gained.join(', ') || 'geen nieuwe') } : r; }); st[1](null); }}>Overnemen (${E(IT.acqPrice(S, c))})</${Btn}><${Btn} onClick=${function () { act(function () { return IT.acquire(S, c, true); }); st[1](null); }}>Overnemen & integreren</${Btn}>`}>
        <${KV} items=${[['Strategie', c.focus], ['Kas', E(c.cash)], ['Omzet/mnd', E(c.rev || 0)], ['Winst/mnd', E(c.profit || 0)], ['Personeel', N(c.staff)], ['Compute', IT.fmtFlops(c.fleet)], ['Techniekniveau', c.techLevel.toFixed(1)], c.apiPrice && ['API-prijs', '€' + c.apiPrice.toPrecision(3) + '/M'], ['Reputatie', Math.round(c.rep)], c.training && ['Traint nieuw model', 'klaar ~' + IT.fmtDate(c.training.end)]]} />
        ${c.tiers && html`<${Table} rows=${c.tiers} cols=${[{ l: 'Abonnement', k: 'name' }, { l: 'Prijs', k: 'price', num: 1, r: function (t) { return E(t.price); } }, { l: 'Limiet/dag', k: 'lim', num: 1, r: function (t) { return IT.fmtTok(t.lim) + ' tok'; } }]} />`}
        <${Spark} data=${c.hist.map(function (x) { return x.val; })} label="waarde" fmt=${E} />
      </${Modal}>`}
    </div>`;
  }

  function Automation() {
    var S = UI.S, ty = useState('buyGpu');
    var labels = { util: 'Bezetting >', days: 'Dagen', maxMonth: 'Max €/mnd', tpl: 'Template #', to: 'Toewijzen aan', cond: 'Conditie <', margin: 'Marge <', step: 'Stap', maxPrice: 'Max prijs', maxDay: 'Max €/dag', budget: 'Budget €', min: 'Min. projecten', cat: 'Categorie', below: 'Voorraad <', wafers: 'Wafers', pct: '% van omzet', max: 'Max €/dag', reserve: 'Min. kasreserve' };
    return html`<div>
      <${Sec} title=${'Regels (' + S.auto.length + ')'}>
        ${S.auto.map(function (r) { var t = IT.autoTypes[r.type]; return html`<div class="card"><div class="row between"><b>${t.name}</b><${Tog} value=${r.on} onChange=${function (v) { r.on = v; UI.refresh(); }} /></div>
          <div class="formgrid">${Object.keys(r.p).map(function (k) { return html`<${Field} label=${labels[k] || k}>${k === 'to' ? html`<${Sel} value=${r.p[k]} onChange=${function (v) { r.p[k] = v; UI.refresh(); }} options=${[['infer', 'Inferentie'], ['rent', 'Cloudverhuur'], ['research', 'Onderzoek']]} />` : k === 'cat' ? html`<${Txt} value=${r.p[k]} onChange=${function (v) { r.p[k] = v; }} />` : html`<${Num} value=${r.p[k]} onChange=${function (v) { r.p[k] = v; }} />`}</${Field}>`; })}</div>
          <div class="muted small">Uitgevoerd ${r.cnt}× · deze maand ${E(r.spent)}${r.log ? ' · ' + r.log : ''}</div>
          <${Btn} small kind="warn" onClick=${function () { S.auto = S.auto.filter(function (x) { return x !== r; }); UI.refresh(); }}>Verwijderen</${Btn}></div>`; })}
        ${!S.auto.length && html`<${Empty}>Nog geen automatisering. Regels nemen herhalend werk over binnen jouw financiële limieten.</${Empty}>`}
      </${Sec}>
      <${Sec} title="Nieuwe regel">
        <div class="row"><${Sel} value=${ty[0]} onChange=${ty[1]} options=${Object.keys(IT.autoTypes).map(function (k) { return [k, IT.autoTypes[k].name]; })} /><${Btn} kind="pri" onClick=${function () { act(function () { IT.addAuto(S, ty[0]); }, 'Regel toegevoegd.'); }}>Toevoegen</${Btn}></div>
        <p class="muted small">Automatische abonnementsupdates stel je per abonnement in (Product → Abonnementen → Modeltoewijzing).</p>
      </${Sec}>
    </div>`;
  }

  function World() {
    var S = UI.S, w = S.world, sup = useState({ v: 'Verdant', c: 100000 });
    var it = S.internal, ms = S.models.filter(function (m) { return m.skills && IT.arch(m.arch).gen; });
    return html`<div>
      ${S.events.pending.map(function (p, i) { var e = IT.EVENTS.find(function (x) { return x.id === p.id; }); return html`<div class="card event"><b>⚡ ${e.title}</b><p>${e.text}</p><div class="row wrap">${e.choices.map(function (c, ci) { return html`<${Btn} kind=${ci === 0 ? 'pri' : ''} onClick=${function () { var msg = IT.resolveEvent(S, i, ci); UI.toast(msg, 'good'); UI.refresh(); }}>${c.l}</${Btn}>`; })}</div></div>`; })}
      <div class="stats">
        <${Stat} label="AI-hype" value=${P(w.hype)} />
        <${Stat} label="Economie" value=${P(w.econ)} />
        <${Stat} label="Energieprijs" value=${P(w.energyIdx)} />
        <${Stat} label="Chipaanbod" value=${P(w.chipSupply)} />
        <${Stat} label="Basisrente" value=${P(w.rate, 1)} />
        <${Stat} label="Frontierkwaliteit" value=${w.frontierQ.toFixed(2)} />
      </div>
      <${Sec} title="AI-adoptie per doelgroep"><${Bars} items=${D.segments.map(function (s) { return [s.name, w.adopt[s.id] || 0]; })} fmt=${function (v) { return P(v); }} /></${Sec}>
      <${Sec} title="Reputatie"><${Bars} items=${[['Productkwaliteit', S.rep.quality], ['Innovatie', S.rep.innovation], ['Betrouwbaarheid', S.rep.reliability], ['Klanttevredenheid', S.rep.satisfaction], ['Werkgever', S.rep.employer], ['Financieel', S.rep.financial], ['Open source', S.rep.openSource], ['Milieu', S.rep.environment]]} fmt=${function (v) { return Math.round(v); }} /></${Sec}>
      <${Sec} title="Beveiliging" open=${false}>
        <div class="row wrap">${Object.keys(IT.secCosts).map(function (k) { return html`<${Tog} label=${{ access: 'Toegangsbeheer', audit: 'Audits', infra: 'Beveiligde infrastructuur', backups: 'Back-ups' }[k] + ' (' + E(IT.secCosts[k]) + '/mnd+)'} value=${S.security[k]} onChange=${function (v) { S.security[k] = v; UI.refresh(); }} />`; })}</div>
        <p class="muted small">Beveiligingsniveau ${IT.secLevel(S).toFixed(1)}. Incidenten: datalekken, gestolen onderzoek, uitgelekte plannen. Securityspecialisten verhogen het niveau.</p>
      </${Sec}>
      <${Sec} title="Intern AI-gebruik" open=${false}>
        <${Field} label="Intern model"><${Sel} value=${it.model || ''} onChange=${function (v) { it.model = v; UI.refresh(); }} options=${[['', '— geen —']].concat(ms.map(function (m) { return [m.id, modelLabel(m)]; }))} /></${Field}>
        <div class="row wrap">${['code', 'support', 'research', 'admin'].map(function (k) { return html`<${Tog} label=${{ code: 'Softwareontwikkeling', support: 'Klantenservice', research: 'Onderzoek', admin: 'Administratie' }[k]} value=${it[k]} onChange=${function (v) { it[k] = v; UI.refresh(); }} />`; })}</div>
        <p class="muted small">Huidig effect: ${P(it.gain || 0)} productiviteit · kosten ${E(it.cost || 0)}/mnd. Zwakke modellen maken fouten.</p>
      </${Sec}>
      <${Sec} title="Leveranciers & partnerschappen" open=${false}>
        <p>${S.supplier.vendor ? 'Contract met ' + S.supplier.vendor + ': ' + P(1 - S.supplier.discount) + ' korting tot ' + IT.fmtDate(S.supplier.until) + ' (afname ' + E(S.supplier.commit) + ')' : 'Geen leverancierscontract.'}${S.supplier.priority ? ' · voorrang bij levering' : ''}</p>
        <div class="formgrid"><${Field} label="Leverancier"><${Sel} value=${sup[0].v} onChange=${function (v) { sup[1]({ v: v, c: sup[0].c }); }} options=${['Verdant', 'Crimson', 'Tensora']} /></${Field}><${Field} label="Afnameverplichting/jaar"><${Num} value=${sup[0].c} onChange=${function (v) { sup[1]({ v: sup[0].v, c: v }); }} /></${Field}><${Btn} onClick=${function () { act(function () { return IT.negotiateSupplier(S, sup[0].v, sup[0].c); }); }}>Onderhandelen</${Btn}></div>
        ${S.partners.map(function (p) { var c = S.comps.find(function (x) { return x.id === p.comp; }); return html`<div class="card">${c ? c.name : '?'} · ${p.kind === 'research' ? 'gezamenlijk onderzoek' : 'cloudpartner (−25% cloud, 15% API-omzetdeling)'} · tot ${IT.fmtDate(p.until)}</div>`; })}
      </${Sec}>
      <${Sec} title="Gebeurtenissen" open=${false}>${S.events.log.map(function (l) { return html`<div class="small"><b>${IT.fmtDate(l.d)}</b> ${l.t}: ${l.r}</div>`; })}${!S.events.log.length && html`<${Empty}>Nog geen gebeurtenissen.</${Empty}>`}</${Sec}>
    </div>`;
  }
  function History() {
    var S = UI.S;
    return html`<div><${Sec} title="Bedrijfsgeschiedenis">${S.history.slice().reverse().map(function (h) { return html`<div class="hist"><b>${IT.fmtDate(h.d)}</b><span>${h.t}</span></div>`; })}</${Sec}>
      <${Sec} title="Nieuws">${S.news.slice(0, 120).map(function (n) { return html`<div class=${cls('news', n.k)}><small>${IT.fmtDate(n.d)}</small> ${n.t}</div>`; })}</${Sec}></div>`;
  }

  UI.screens.company = { label: 'Bedrijf', tabs: [['staff', 'Personeel'], ['research', 'Onderzoek'], ['contracts', 'Opdrachten'], ['finance', 'Financiën'], ['investors', 'Investeerders'], ['comps', 'Concurrenten'], ['auto', 'Automatisering'], ['world', 'Wereld'], ['history', 'Geschiedenis']],
    views: { staff: Staff, research: Research, contracts: Contracts, finance: Finance, investors: Investors, comps: Comps, auto: Automation, world: World, history: History },
    badge: function (S) { return { world: S.events.pending.length || 0, investors: (S.fin.offers || []).length || 0, contracts: S.contracts.active.filter(function (o) { return !o.running && o.due - S.day < 10 && o.kind !== 'consult'; }).length || 0 }; } };
})();

/* UI: overview, menu (saves/settings), start screen, tutorial, top bar, navigation, game loop */
(function () {
  var D = IT.D;
  // ---------- tutorial ----------
  var TUT = [
    { t: 'Welkom! Je bent een AI-startup met €5.000 en één pc. Bovenin zie je saldo, datum, maandwinst en bedrijfswaarde. Tijd staat stil tot je op 1× drukt.', go: null },
    { t: 'Stap 1: train je eerste model. Ga naar AI → Trainen en druk op ‘Start training’. De game kiest zelf de instellingen.', go: ['ai', 'design'], done: function (S) { return S.models.length > 0; } },
    { t: 'Training loopt. Onder AI → Training zie je loss, tokens/s, VRAM en kosten. Zet de tijd op 1× of 2×.', go: ['ai', 'jobs'], done: function (S) { return S.models.some(function (m) { return m.skills; }); } },
    { t: 'Je model is klaar! Onder AI → Modellen kun je een licentie verkopen (direct geld) of het publiceren. Grotere modellen hebben ook meer data nodig.', go: ['ai', 'models'] },
    { t: 'Meer geld: Bedrijf → Opdrachten. Doe freelance werk (altijd beschikbaar) of accepteer een opdracht waarvoor je model goed genoeg is.', go: ['company', 'contracts'], done: function (S) { return S.contracts.done > 0 || S.contracts.active.length > 0; } },
    { t: 'Onderzoek ontgrendelt LSTM, Adam, transformers en veel meer. Start onderzoek onder Bedrijf → Onderzoek. Als oprichter doe je dat zelf tot je researchers aanneemt.', go: ['company', 'research'], done: function (S) { return S.projects.length > 0 || Object.keys(S.tech.has).length > 0; } },
    { t: 'Meer compute: Infra → Hardware. Let op voeding, koeling, VRAM en ruimte. Krap bij kas? Bedrijf → Financiën biedt leningen — maar mis geen termijnen.', go: ['infra', 'market'] },
    { t: 'Later: publiceer modellen, richt een platform op met abonnementen, bouw datacenters en eigen chips. Slechte beslissingen hebben echte gevolgen. Veel succes!', go: ['home', 'home'] }
  ];
  function Tutorial() {
    var S = UI.S, i = S.flags.tutorial;
    if (i == null || i < 0 || i >= TUT.length) return null;
    var st = TUT[i];
    if (st.done && st.done(S) && !S.flags['tutAuto' + i]) { S.flags['tutAuto' + i] = 1; S.flags.tutorial = i + 1; }
    return html`<div class="tut"><div class="tut-t"><b>Tutorial ${i + 1}/${TUT.length}</b> ${st.t}</div><div class="row">
      ${st.go && html`<${Btn} small onClick=${function () { UI.go(st.go[0], st.go[1]); }}>Ga erheen</${Btn}>`}
      <${Btn} small kind="pri" onClick=${function () { S.flags.tutorial = i + 1; UI.refresh(); }}>${i === TUT.length - 1 ? 'Klaar' : 'Volgende'}</${Btn}>
      <${Btn} small onClick=${function () { S.flags.tutorial = -1; UI.refresh(); }}>Overslaan</${Btn}></div></div>`;
  }

  // ---------- overview ----------
  function alerts(S) {
    var a = [], p = S.platform;
    if (S.cash < 0) a.push(['bad', 'Negatief saldo (' + S.fin.negDays + ' dagen). Faillissement dreigt.', ['company', 'finance']]);
    if (S.events.pending.length) a.push(['warn', S.events.pending.length + ' gebeurtenis(sen) wachten op een beslissing.', ['company', 'world']]);
    if ((p.util || 0) > 1) a.push(['bad', 'Servers overbelast (' + P(p.util) + '): verzoeken falen.', ['product', 'cap']]);
    var bt = p.stats && p.stats.byTier;
    if (bt) p.tiers.forEach(function (t) { if (t.price > 0 && bt[t.id] && bt[t.id].margin < 0 && bt[t.id].users > 10) a.push(['warn', 'Abonnement ' + t.name + ' is verliesgevend (' + E(bt[t.id].margin) + '/dag).', ['product', 'tiers']]); });
    p.tiers.forEach(function (t) { if (t.active && !t.resolved.length) a.push(['warn', 'Abonnement ' + t.name + ' heeft geen model.', ['product', 'tiers']]); });
    S.jobs.forEach(function (j) { if (j.status === 'failed_ckpt') a.push(['bad', 'Training ' + IT.jobLabel(S, j) + ' is gedivergeerd.', ['ai', 'jobs']]); });
    var broken = S.systems.filter(function (s) { return s.broken; }).length; if (broken) a.push(['warn', broken + ' systeem/systemen defect.', ['infra', 'systems']]);
    S.contracts.active.forEach(function (o) { if (!o.running && o.kind !== 'consult' && o.due - S.day < 14) a.push(['warn', 'Deadline "' + o.name + '" over ' + (o.due - S.day) + ' dagen.', ['company', 'contracts']]); });
    if (S.fin.loans.some(function (l) { return l.missed; })) a.push(['bad', 'Je hebt een leningtermijn gemist.', ['company', 'finance']]);
    if (IT.staffCount(S) > IT.officeCap(S)) a.push(['warn', 'Te weinig werkplekken.', ['infra', 'buildings']]);
    if ((S.fin.offers || []).length) a.push(['good', (S.fin.offers || []).length + ' investeringsaanbod(en).', ['company', 'investors']]);
    if (S.models.some(function (m) { return m.status === 'ready'; })) a.push(['good', 'Er zijn modellen klaar om te publiceren.', ['ai', 'models']]);
    var idle = S.systems.filter(function (s) { return s.assign === 'idle' && IT.sysUsable(S, s) && IT.sysGpu(S, s); }).length; if (idle && S.day > 30) a.push(['info', idle + ' systeem/systemen staan ongebruikt.', ['infra', 'systems']]);
    return a;
  }
  function nextStep(S) {
    var go = function (a, b) { return function () { UI.go(a, b); }; };
    var ready = S.models.find(function (m) { return m.status === 'ready'; });
    if (S.cash < 1500 && !S.contracts.active.some(function (o) { return o.kind === 'consult'; })) return ['Je kas is laag. Doe freelance werk om geld te verdienen.', [['Freelance 7 dagen', function () { act(function () { return IT.startFreelance(S, 7); }); }]]];
    if (!S.models.length && !S.jobs.length) return ['Train je eerste AI-model. De game kiest automatisch de beste instellingen voor je pc.', [['Model trainen', go('ai', 'design')]]];
    if (S.jobs.length && !ready) return ['Je model wordt getraind. Zet de tijd op 2× of 5× en wacht tot het klaar is.', [['Voortgang bekijken', go('ai', 'jobs')]]];
    if (ready && !ready.licensed) return ['Je model is klaar! Verkoop een licentie voor directe inkomsten, of publiceer het.', [['Licentie verkopen (' + E(IT.licenseValue(S, ready)) + ')', function () { act(function () { return IT.sellLicense(S, ready); }); }], ['Naar modellen', go('ai', 'models')]]];
    if (!S.projects.length) return ['Start onderzoek: betere architecturen maken je modellen veel sterker.', [['Onderzoek', go('company', 'research')]]];
    if (S.contracts.offers.some(function (o) { return IT.contractEligible(S, o).length; })) return ['Er is een opdracht waar je model goed genoeg voor is. Accepteer en lever op voor geld.', [['Opdrachten', go('company', 'contracts')]]];
    if (S.models.some(function (m) { return m.status === 'released'; }) && !S.platform.api.launched && S.cash > 2000) return ['Lanceer een API: ontwikkelaars betalen per gebruik van je gepubliceerde model.', [['API', go('product', 'api')]]];
    if (S.cash > 3000 && !S.jobs.length) return ['Train een beter model met je nieuwe kennis en data, of koop een snellere GPU.', [['Model trainen', go('ai', 'design')], ['Hardware', go('infra', 'market')]]];
    return ['Laat de tijd lopen, verdien met opdrachten en freelance werk, en investeer in data, GPU’s en onderzoek.', [['Opdrachten', go('company', 'contracts')], ['Data kopen', go('ai', 'data')]]];
  }
  // simple mode: only show screens once they become relevant
  function tabVisible(S, sc, t) {
    var p = S.platform, has = function (x) { return IT.has(S, x); };
    var rules = {
      product: { tiers: p.founded, router: p.founded && has('router'), cap: p.founded || p.api.launched },
      infra: { cloud: has('dc_build') || has('cloud_platform') || S.systems.length > 3, chips: has('chip_gpu'), fabs: has('fab_build') },
      company: { investors: (S.fin.offers || []).length > 0 || S.fin.rounds.length > 0, auto: (S.stats.phase || 0) >= 2, comps: S.day > 365 },
      ai: { bench: S.models.some(function (m) { return m.skills; }), chat: S.models.some(function (m) { return m.skills; }) }
    };
    var r = rules[sc] && rules[sc][t];
    return r === undefined ? true : !!r;
  }
  function Home() {
    var S = UI.S, f = S.fin, p = S.platform, last = f.hist[f.hist.length - 1];
    var al = alerts(S);
    var ns = nextStep(S);
    return html`<div>
      <div class="card nextstep"><b>Volgende stap</b><span>${ns[0]}</span><div class="row wrap">${ns[1].map(function (b) { return html`<${Btn} small kind="pri" onClick=${b[1]}>${b[0]}</${Btn}>`; })}</div></div>
      <div class="phase"><span class="muted small">Fase</span> <b>${IT.phases[S.stats.phase || 0].name}</b> · ${S.diff.name || S.diffName} · ${IT.fmtDate(S.day)}</div>
      <div class="stats">
        <${Stat} label="Saldo" value=${E(S.cash)} tone=${S.cash < 0 ? 'bad' : ''} />
        <${Stat} label="Vorige maand" value=${E(last ? last.profit : 0)} tone=${last && last.profit < 0 ? 'warn' : 'good'} sub=${last ? 'omzet ' + E(last.rev) : 'nog geen rapport'} />
        <${Stat} label="Bedrijfswaarde" value=${E(IT.valuation(S))} sub=${'jij bezit ' + P(IT.founderShare(S))} />
        <${Stat} label="Gebruikers" value=${N(p.stats ? p.stats.users : 0)} sub=${p.founded ? N(p.stats ? p.stats.paid : 0) + ' betalend' : 'geen platform'} />
        <${Stat} label="Modellen" value=${S.models.filter(function (m) { return m.skills; }).length} sub=${S.jobs.length + ' in training'} />
        <${Stat} label="Personeel" value=${IT.staffCount(S)} sub=${S.systems.length + ' systemen'} />
      </div>
      <${Spark} data=${f.daily} label="saldo" fmt=${E} zero />
      ${al.length > 0 && html`<${Sec} title=${'Aandacht (' + al.length + ')'}>${al.map(function (x) { return html`<button class=${cls('alert', x[0], 'clk')} onClick=${function () { UI.go(x[2][0], x[2][1]); }}>${x[1]} ›</button>`; })}</${Sec}>`}
      ${S.jobs.length > 0 && html`<${Sec} title="Trainingen">${S.jobs.slice(0, 3).map(function (j) { return html`<div class="mini"><span>${IT.jobLabel(S, j)}</span><${Bar} value=${j.done / j.total} label=${P(j.done / j.total)} /></div>`; })}</${Sec}>`}
      <${Sec} title="Nieuws">${S.news.slice(0, 25).map(function (n) { return html`<div class=${cls('news', n.k)}><small>${IT.fmtDate(n.d)}</small> ${n.t}</div>`; })}</${Sec}>
    </div>`;
  }

  // ---------- menu: saves, settings, debug ----------
  function Menu() {
    var S = UI.S, ex = useState(''), im = useState(''), slots = IT.listSlots(), conf = useState(null);
    return html`<div>
      <${Sec} title="Opslaan">
        <div class="row wrap">${['1', '2', '3'].map(function (k) { var s = slots[k]; return html`<div class="card slot"><b>Slot ${k}</b><div class="muted small">${s ? s.name + ' · ' + IT.fmtDate(s.day) + ' · ' + E(s.cash) : 'leeg'}</div><div class="row"><${Btn} small kind="pri" onClick=${function () { act(function () { return IT.saveSlot(S, k) ? { ok: true, msg: 'Opgeslagen in slot ' + k + '.' } : { ok: false, msg: 'Opslag niet beschikbaar in deze browser: gebruik export.' }; }); }}>Opslaan</${Btn}>${s && html`<${Btn} small onClick=${function () { conf[1]({ k: k }); }}>Laden</${Btn}>`}</div></div>`; })}</div>
        <p class="muted small">Automatisch opslaan: elke 30 dagen in “auto” ${slots.auto ? '(laatst ' + IT.fmtDate(slots.auto.day) + ')' : ''}. Elke save houdt een back-up; een beschadigde save valt automatisch terug op de back-up.</p>
        ${conf[0] && html`<div class="alert warn">Huidige voortgang gaat verloren als je niet opslaat. <${Btn} small kind="pri" onClick=${function () { try { var L = IT.loadSlot(conf[0].k); if (L) UI.setGame(L); else UI.toast('Slot leeg.', 'bad'); } catch (e) { UI.toast('Laden mislukt: ' + e.message, 'bad'); } conf[1](null); }}>Toch laden</${Btn}><${Btn} small onClick=${function () { conf[1](null); }}>Annuleren</${Btn}></div>`}
      </${Sec}>
      <${Sec} title="Exporteren / importeren">
        <p class="muted small">Opslag in de browser kan verdwijnen. Kopieer de exportcode naar Notities of bestanden om je voortgang veilig te stellen.</p>
        <div class="row wrap"><${Btn} onClick=${function () { ex[1](IT.exportSave(S)); }}>Exportcode maken</${Btn}>${ex[0] && html`<${Btn} onClick=${function () { try { navigator.clipboard.writeText(ex[0]).then(function () { UI.toast('Gekopieerd.', 'good'); }, function () { UI.toast('Kopiëren geweigerd: selecteer de tekst handmatig.', 'bad'); }); } catch (e) { UI.toast('Selecteer de tekst handmatig.', 'bad'); } }}>Kopiëren</${Btn}>`}</div>
        ${ex[0] && html`<textarea class="inp code" id="exportbox" readonly value=${ex[0]} onFocus=${function (e) { e.target.select(); }}></textarea><div class="muted small">${N(ex[0].length)} tekens</div>`}
        <textarea class="inp code" id="importbox" placeholder="Plak hier een exportcode…" value=${im[0]} onInput=${function (e) { im[1](e.target.value); }}></textarea>
        <div class="row wrap"><${Btn} kind="pri" onClick=${function () { try { var L = IT.importSave(im[0]); UI.setGame(L); UI.toast('Geïmporteerd.', 'good'); } catch (e) { UI.toast(e.message, 'bad'); } }}>Importeren</${Btn}>
          <label class="btn">Bestand…<input type="file" accept=".txt,.json" hidden onChange=${function (e) { var fl = e.target.files[0]; if (!fl) return; var r = new FileReader(); r.onload = function () { im[1](String(r.result)); }; r.readAsText(fl); }} /></label></div>
      </${Sec}>
      <${Sec} title="Spel">
        <${Tog} label="Eenvoudige modus (verbergt geavanceerde schermen tot je ze nodig hebt)" value=${S.flags.simple !== false} onChange=${function (v) { S.flags.simple = v; UI.refresh(); }} />
        <div class="row wrap"><${Btn} onClick=${function () { S.flags.tutorial = 0; UI.go('home', 'home'); }}>Tutorial opnieuw</${Btn}><${Btn} kind="warn" onClick=${function () { UI.setGame(null); }}>Nieuw spel / hoofdmenu</${Btn}></div>
        <${KV} items=${[['Moeilijkheid', S.diff.name || S.diffName], ['Seed', S.seed], ['Saveversie', S.v], ['Speeldag', S.day]]} />
      </${Sec}>
      ${S.flags.debug && html`<${Sec} title="Debugmodus">
        <div class="row wrap"><${Btn} onClick=${function () { act(function () { IT.debug.cash(S, 1e6); }, '+€1 mln'); }}>+€1 mln</${Btn}><${Btn} onClick=${function () { act(function () { IT.debug.cash(S, 1e9); }, '+€1 mld'); }}>+€1 mld</${Btn}><${Btn} onClick=${function () { act(function () { IT.debug.allResearch(S); }, 'Alle onderzoek voltooid.'); }}>Alle onderzoek</${Btn}><${Btn} onClick=${function () { act(function () { IT.debug.jump(S, 365); }, '+1 jaar'); }}>+1 jaar</${Btn}><${Btn} onClick=${function () { act(function () { S.flags.noBankrupt = !S.flags.noBankrupt; }, 'Faillissement ' + (S.flags.noBankrupt ? 'uit' : 'aan')); }}>Faillissement aan/uit</${Btn}></div>
      </${Sec}>`}
    </div>`;
  }
  UI.screens.home = { label: 'Overzicht', tabs: [['home', 'Overzicht']], views: { home: Home }, badge: function (S) { return { home: S.events.pending.length || 0 }; } };
  UI.screens.menu = { label: 'Menu', tabs: [['menu', 'Opslaan & instellingen']], views: { menu: Menu } };

  // ---------- start screen ----------
  function Start(p) {
    var st = useState({ name: 'Nova Intelligence', series: 'Nova', diff: 'normal', seed: Math.floor(Math.random() * 1e6), tutorial: true, debug: false, custom: { cash: 25000, research: 1, compStr: 1, train: 1, fail: 1, demand: 1 }, startYear: 2012 });
    var o = st[0], set = function (k, v) { var n = Object.assign({}, o); n[k] = v; st[1](n); }, setC = function (k, v) { var n = Object.assign({}, o); n.custom = Object.assign({}, o.custom); n.custom[k] = v; st[1](n); };
    var slots = IT.listSlots(), im = useState('');
    var start = function () { var S = IT.newGame({ name: o.name, series: o.series, diff: o.diff, seed: o.seed, tutorial: o.tutorial, debug: o.debug, custom: o.diff === 'custom' ? o.custom : null, startYear: o.diff === 'custom' ? o.startYear : 2012 }); p.onStart(S); };
    return html`<div class="start"><div class="start-in">
      <h1>Intelligence Tycoon</h1>
      <p class="muted">Bouw vanuit een thuiskantoor in 2012 een technologie-imperium: modellen, data, platformen, chips, datacenters en markten.</p>
      <${Sec} title="Nieuw spel">
        <div class="formgrid">
          <${Field} label="Bedrijfsnaam"><${Txt} id="cname" value=${o.name} onChange=${function (v) { set('name', v); }} /></${Field}>
          <${Field} label="Naam modelserie"><${Txt} value=${o.series} onChange=${function (v) { set('series', v); }} /></${Field}>
          <${Field} label="Moeilijkheid"><${Sel} value=${o.diff} onChange=${function (v) { set('diff', v); }} options=${[['casual', 'Casual'], ['normal', 'Normal (uitdagend)'], ['realistic', 'Realistic'], ['hardcore', 'Hardcore'], ['custom', 'Custom sandbox']]} /></${Field}>
          <${Field} label="Seed"><${Num} int value=${o.seed} onChange=${function (v) { set('seed', v); }} /></${Field}>
        </div>
        ${o.diff === 'custom' && html`<div class="formgrid">
          <${Field} label="Startkapitaal"><${Num} value=${o.custom.cash} onChange=${function (v) { setC('cash', v); }} /></${Field}>
          <${Field} label="Startjaar"><${Sel} value=${String(o.startYear)} onChange=${function (v) { set('startYear', +v); }} options=${['2012', '2016', '2020', '2023', '2026'].map(function (y) { return [y, y]; })} /></${Field}>
          <${Field} label="Onderzoekssnelheid"><${Num} value=${o.custom.research} onChange=${function (v) { setC('research', v); }} /></${Field}>
          <${Field} label="Concurrentiesterkte"><${Num} value=${o.custom.compStr} onChange=${function (v) { setC('compStr', v); }} /></${Field}>
          <${Field} label="Trainingssnelheid"><${Num} value=${o.custom.train} onChange=${function (v) { setC('train', v); }} /></${Field}>
          <${Field} label="Storingsfactor"><${Num} value=${o.custom.fail} onChange=${function (v) { setC('fail', v); }} /></${Field}>
          <${Field} label="Marktvraag"><${Num} value=${o.custom.demand} onChange=${function (v) { setC('demand', v); }} /></${Field}>
        </div>`}
        <div class="row wrap"><${Tog} label="Tutorial" value=${o.tutorial} onChange=${function (v) { set('tutorial', v); }} /><${Tog} label="Debugmodus" value=${o.debug} onChange=${function (v) { set('debug', v); }} /></div>
        <${Btn} kind="pri" full onClick=${start}>Start in januari ${o.diff === 'custom' ? o.startYear : 2012}</${Btn}>
      </${Sec}>
      ${Object.keys(slots).length > 0 && html`<${Sec} title="Doorgaan">${Object.keys(slots).map(function (k) { var s = slots[k]; return html`<div class="card slot"><b>${k === 'auto' ? 'Automatisch' : 'Slot ' + k}: ${s.name}</b><div class="muted small">${IT.fmtDate(s.day)} · ${E(s.cash)} · ${s.diff}</div><div class="row"><${Btn} small kind="pri" onClick=${function () { try { var L = IT.loadSlot(k); if (L) p.onStart(L); } catch (e) { UI.toast('Laden mislukt: ' + e.message, 'bad'); } }}>Laden</${Btn}><${Btn} small onClick=${function () { IT.deleteSlot(k); UI.refresh(); }}>Verwijderen</${Btn}></div></div>`; })}</${Sec}>`}
      <${Sec} title="Importeren" open=${false}>
        <textarea class="inp code" placeholder="Plak een exportcode…" value=${im[0]} onInput=${function (e) { im[1](e.target.value); }}></textarea>
        <${Btn} onClick=${function () { try { p.onStart(IT.importSave(im[0])); } catch (e) { UI.toast(e.message, 'bad'); } }}>Importeren</${Btn}>
      </${Sec}>
    </div></div>`;
  }

  // ---------- app shell ----------
  var NAV = [['home', 'Overzicht', '◎'], ['ai', 'AI', '◇'], ['product', 'Product', '▤'], ['infra', 'Infra', '▦'], ['company', 'Bedrijf', '◈'], ['menu', 'Menu', '≡']];
  function App() {
    var gs = useState(null), ver = useState(0), toasts = useState([]);
    var scr = useState('home'), sub = useState({});
    var S = gs[0];
    UI.S = S;
    UI.refresh = function () { ver[1](function (v) { return v + 1; }); };
    UI.toast = function (msg, kind) { var id = Math.random(); toasts[1](function (t) { return t.concat([{ id: id, msg: msg, kind: kind }]).slice(-3); }); setTimeout(function () { toasts[1](function (t) { return t.filter(function (x) { return x.id !== id; }); }); }, 3200); };
    UI.go = function (s, t) { scr[1](s); if (t) { var n = Object.assign({}, sub[0]); n[s] = t; sub[1](n); } var m = document.querySelector('main'); if (m) m.scrollTop = 0; };
    UI.setGame = function (x) { if (x) x.speed = 0; gs[1](x); scr[1]('home'); };
    var speedRef = useRef(0);
    // fixed-timestep simulation decoupled from frame rate; UI re-renders throttled for battery life
    useEffect(function () {
      if (!S) return;
      var acc = 0, last = performance.now(), lastRender = 0, raf, lastSave = Date.now();
      function frame(now) {
        var dt = Math.min(0.25, (now - last) / 1000); last = now;
        var spd = D.speeds[S.speed || 0];
        if (spd > 0 && !(S.flags.gameOver && !S.flags.continueAfter)) {
          acc += dt * spd;
          var n = 0, t0 = performance.now();
          while (acc >= 1 && n < 60 && performance.now() - t0 < 12) { IT.tick(S); acc -= 1; n++; if (S.flags.gameOver && !S.flags.continueAfter) { S.speed = 0; break; } if (S.events.pending.length && S.flags.pauseOnEvent !== false && S._evCount !== S.events.pending.length) { S._evCount = S.events.pending.length; S.speed = 0; UI.toast('Gebeurtenis: beslissing nodig (Bedrijf → Wereld).', 'warn'); break; } }
          if (acc > 5) acc = 5;
          if (n && now - lastRender > (spd > 2 ? 250 : 400)) { lastRender = now; UI.refresh(); }
          if (n && S.day - (S._lastSaveDay || 0) >= 30 && Date.now() - lastSave > 15000) { lastSave = Date.now(); S._lastSaveDay = S.day; IT.saveSlot(S, 'auto'); }
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      var onHide = function () { if (document.hidden && S) IT.saveSlot(S, 'auto'); };
      document.addEventListener('visibilitychange', onHide);
      if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(function () { return { save: IT.serialize(S) }; });
      return function () { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onHide); };
    }, [S]);
    if (!S) return html`<div><${Start} onStart=${function (x) { UI.setGame(x); }} /><${Toasts} items=${toasts[0]} /></div>`;
    var screen = UI.screens[scr[0]] || UI.screens.home;
    var visTabs = S.flags.simple !== false ? screen.tabs.filter(function (t) { return tabVisible(S, scr[0], t[0]); }) : screen.tabs;
    var tab = sub[0][scr[0]] || visTabs[0][0];
    if (!visTabs.some(function (t) { return t[0] === tab; })) tab = visTabs[0][0];
    if (!screen.views[tab]) tab = screen.tabs[0][0];
    var View = screen.views[tab];
    var badges = screen.badge ? screen.badge(S) : {};
    var last = S.fin.hist[S.fin.hist.length - 1];
    var maxSpeed = (S.stats.phase || 0) >= 3 || S.flags.debug ? 6 : (S.stats.phase || 0) >= 2 ? 5 : 4;
    var setSpeed = function (i) { S.speed = i; UI.refresh(); };
    return html`<div class="app">
      <header class="top">
        <div class="top-a"><b class="co">${S.company.name}</b><span class="date">${IT.fmtDate(S.day)}</span></div>
        <div class="top-b">
          <span class=${cls('kpi', S.cash < 0 && 'bad')}><small>Saldo</small>${E(S.cash)}</span>
          <span class=${cls('kpi', last && last.profit < 0 && 'bad')}><small>Mnd-winst</small>${E(last ? last.profit : 0)}</span>
          <span class="kpi"><small>Waarde</small>${E(S.fin.val || IT.valuation(S))}</span>
        </div>
        <div class="speeds" role="group" aria-label="Tijd">${D.speedLabels.slice(0, maxSpeed + 1).map(function (l, i) { return html`<button class=${cls('sp', (S.speed || 0) === i && 'on')} onClick=${function () { setSpeed(i); }}>${l}</button>`; })}</div>
      </header>
      <main>
        ${visTabs.length > 1 && html`<${Tabs} value=${tab} onChange=${function (t) { var n = Object.assign({}, sub[0]); n[scr[0]] = t; sub[1](n); }} tabs=${visTabs.map(function (t) { return [t[0], t[1], badges[t[0]]]; })} />`}
        <div class="view"><${View} key=${scr[0] + tab} /></div>
      </main>
      <${Tutorial} />
      <nav class="nav">${NAV.map(function (n) { var b = UI.screens[n[0]] && UI.screens[n[0]].badge ? UI.screens[n[0]].badge(S) : {}; var cnt = Object.values(b).filter(Boolean).length; return html`<button class=${cls('nb', scr[0] === n[0] && 'on')} onClick=${function () { UI.go(n[0]); }}><span class="ni">${n[2]}</span><span>${n[1]}</span>${cnt ? html`<i class="dot"></i>` : ''}</button>`; })}</nav>
      ${S.flags.gameOver && !S.flags.continueAfter && html`<${Modal} title=${S.flags.gameOver.kind === 'fired' ? 'Ontslagen' : 'Failliet'} onClose=${function () { }}>
        <p>${S.flags.gameOver.why}</p><p class="muted">${S.company.name} · ${IT.fmtDate(S.flags.gameOver.d)} · piekwaarde ${E(Math.max.apply(null, S.fin.hist.map(function (h) { return h.val || 0; }).concat([0])))}</p>
        <div class="row wrap"><${Btn} kind="pri" onClick=${function () { UI.setGame(null); }}>Nieuw spel</${Btn}><${Btn} onClick=${function () { S.flags.continueAfter = true; S.cash = Math.max(S.cash, 0); S.fin.negDays = 0; UI.refresh(); }}>Doorspelen (sandbox)</${Btn}></div>
      </${Modal}>`}
      <${Toasts} items=${toasts[0]} />
    </div>`;
  }
  function Toasts(p) { return html`<div class="toasts">${p.items.map(function (t) { return html`<div class=${cls('toast', t.kind)} key=${t.id}>${t.msg}</div>`; })}</div>`; }

  function boot(data) {
    var root = ReactDOM.createRoot(document.getElementById('root'));
    root.render(h(App));
    if (data && data.save) setTimeout(function () { try { UI.setGame(IT.deserialize(data.save)); } catch (e) { } }, 0);
  }
  window.ITboot = boot;
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot); else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
