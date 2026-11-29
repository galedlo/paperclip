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
