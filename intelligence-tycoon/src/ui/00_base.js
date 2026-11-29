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
