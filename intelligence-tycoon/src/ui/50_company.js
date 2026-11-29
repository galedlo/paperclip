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
