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
