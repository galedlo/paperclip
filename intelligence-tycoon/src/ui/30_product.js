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
