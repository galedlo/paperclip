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
    UI.go = function (s, t) { scr[1](s); if (t) { var n = Object.assign({}, sub[0]); n[s] = t; sub[1](n); } var m = document.querySelector('main'); if (m) m.scrollTop = 0; window.scrollTo(0, 0); };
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
