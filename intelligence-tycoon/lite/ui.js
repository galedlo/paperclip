/* Intelligence Tycoon (simpele versie) — interface */
(function () {
  var h = React.createElement, html = htm.bind(h), useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var E = T.eur, N = T.num;
  var SPEEDS = [0, 0.5, 1.5, 5]; var SPEED_L = ['❚❚', '1×', '3×', '10×'];
  var ui = { refresh: function () { }, toast: function () { } };
  function act(fn) { var r = fn(); if (r && r.msg) ui.toast(r.msg, r.ok === false ? 'bad' : 'good'); ui.refresh(); return r; }
  function Btn(p) { return html`<button class=${'btn ' + (p.kind || '') + (p.full ? ' full' : '')} disabled=${p.disabled} onClick=${p.onClick}>${p.children}</button>`; }
  function Card(p) { return html`<section class=${'card ' + (p.cls || '')}>${p.title && html`<h3>${p.title}</h3>`}${p.children}</section>`; }
  function Stat(p) { return html`<div class="stat"><small>${p.l}</small><b class=${p.tone || ''}>${p.v}</b>${p.s && html`<span>${p.s}</span>`}</div>`; }
  function Bar(p) { return html`<div class="bar"><i style=${{ width: Math.min(100, p.v * 100) + '%' }}></i><span>${p.label}</span></div>`; }
  function Seg(p) { return html`<div class="seg">${p.items.map(function (it) { return html`<button class=${p.value === it[0] ? 'on' : ''} onClick=${function () { p.onChange(it[0]); }}>${it[1]}</button>`; })}</div>`; }

  // ---------- next step ----------
  function tip(G, go) {
    var best = T.bestModel(G);
    if (G.money < 0) return ['Je saldo is negatief! Lever opdrachten op, verkoop een licentie of leen geld.', 'Markt', 'markt'];
    if (!G.models.length && !G.training) return ['Train je eerste AI-model: kies “Klein” en druk op Start.', 'Naar Trainen', 'train'];
    if (G.training && !best) return ['Je model wordt getraind. Zet de tijd op 3× en wacht even.', null];
    if (best && !best.sold) return ['Je model is klaar! Verkoop een licentie voor snel geld.', 'Naar Trainen', 'train'];
    if (G.jobs.some(function (j) { return best && best.q >= j.req; })) return ['Er is een opdracht die je kunt opleveren. Dat levert geld op!', 'Naar Markt', 'markt'];
    if (G.rp >= 30 && T.RESEARCH.some(function (r) { return T.canResearch(G, r) && G.rp >= r.cost; })) return ['Je hebt genoeg onderzoekspunten voor een nieuwe ontdekking.', 'Naar Onderzoek', 'research'];
    if (G.has.chat && !G.app.on) return ['Je kunt nu een eigen AI-app starten met betalende gebruikers.', 'Naar Markt', 'markt'];
    if (G.app.on && G.app.overload > 0) return ['Je app is overbelast! Koop GPU’s of geef de app meer rekenkracht.', 'Naar Markt', 'markt'];
    if (T.gpuCount(G) < T.bld(G).gpus && G.money > 2000) return ['Koop extra GPU’s: dan train je grotere modellen sneller.', 'Naar Bedrijf', 'bedrijf'];
    if (!G.training) return ['Train een beter model. Grotere modellen hebben ook meer data nodig.', 'Naar Trainen', 'train'];
    return ['Laat de tijd lopen, lever opdrachten op en groei.', null];
  }

  // ---------- screens ----------
  function Home(p) {
    var G = p.G, best = T.bestModel(G), t = tip(G), last = G.hist[G.hist.length - 2] || G.hist[G.hist.length - 1];
    return html`<div class="col">
      <${Card} cls="tip"><b>Volgende stap</b><p>${t[0]}</p>${t[1] && html`<${Btn} kind="pri" onClick=${function () { p.go(t[2]); }}>${t[1]}</${Btn}>`}</${Card}>
      <div class="stats">
        <${Stat} l="Rekenkracht" v=${N(T.computeTF(G)) + ' TF'} s=${T.gpuCount(G) + ' / ' + T.bld(G).gpus + ' GPU’s'} />
        <${Stat} l="Data" v=${N(G.data)} s="tokens" />
        <${Stat} l="Jouw beste model" v=${best ? best.q : '—'} s=${'concurrentie: ' + Math.round(T.frontier(G))} tone=${best && best.q >= T.frontier(G) ? 'good' : ''} />
        <${Stat} l="Onderzoek" v=${Math.floor(G.rp) + ' punten'} s=${'+' + T.rpPerDay(G).toFixed(1) + ' per dag'} />
        <${Stat} l="Vorige maand" v=${last ? E(last.inc - last.cost) : '€0'} tone=${last && last.inc < last.cost ? 'bad' : 'good'} s=${last ? 'inkomsten ' + E(last.inc) : ''} />
        <${Stat} l="App-gebruikers" v=${G.app.on ? N(G.app.users) : '—'} />
      </div>
      <${Card} title="Nieuws">${G.news.slice(0, 15).map(function (n) { return html`<div class=${'news ' + n.k}><small>${T.date(n.d)}</small> ${n.t}</div>`; })}</${Card}>
    </div>`;
  }
  function Train(p) {
    var G = p.G, tr = G.training, pack = T.dataPack(G);
    return html`<div class="col">
      ${tr && html`<${Card} title="Training bezig"><p>${tr.name} model · verwachte kwaliteit ${Math.round(tr.q)}</p><${Bar} v=${tr.done / tr.days} label=${Math.round(tr.done / tr.days * 100) + '%'} /></${Card}>`}
      <${Card} title="Nieuw model trainen">
        <p class="muted">Groter = slimmer, maar alleen met genoeg data en rekenkracht. Concurrentie zit nu op kwaliteit ${Math.round(T.frontier(G))}.</p>
        ${T.SIZES.map(function (s) {
          var locked = s.need && !G.has[s.need], pl = T.planTrain(G, s);
          var need = locked ? T.RESEARCH.find(function (r) { return r.id === s.need; }).name : null;
          return html`<div class="row-item">
            <div><b>${s.name}</b><small>${locked ? '🔒 onderzoek: ' + need : 'kwaliteit ' + Math.round(pl.q) + ' · ' + (isFinite(pl.days) ? T.days(pl.days) : '—') + (pl.dataShort ? ' · ⚠ te weinig data' : '')}</small></div>
            <${Btn} kind="pri" disabled=${locked || !!tr || pl.days > 365} onClick=${function () { act(function () { return T.startTrain(G, s); }); }}>${pl.days > 365 ? 'Te traag' : 'Start'}</${Btn}>
          </div>`;
        })}
        <div class="row-item"><div><b>Data kopen</b><small>Je hebt ${N(G.data)} tokens</small></div>
          <div class="row"><${Btn} onClick=${function () { act(function () { return T.buyData(G, 1); }); }}>${N(pack.size)} · ${E(pack.price)}</${Btn}><${Btn} onClick=${function () { act(function () { return T.buyData(G, 10); }); }}>×10 · ${E(pack.price * 8)}</${Btn}></div></div>
      </${Card}>
      <${Card} title=${'Jouw modellen (' + G.models.length + ')'}>
        ${G.models.length ? G.models.slice().reverse().map(function (m) { return html`<div class="row-item">
          <div><b>${m.name}</b><small>${m.size} · kwaliteit ${m.q}</small></div>
          ${m.sold ? html`<span class="muted">Licentie verkocht</span>` : html`<${Btn} onClick=${function () { act(function () { return T.sellLicence(G, m); }); }}>Licentie ${E(T.licence(G, m))}</${Btn}>`}
        </div>`; }) : html`<p class="muted">Nog geen modellen.</p>`}
        <p class="muted small">Een licentie levert alleen veel op als het model beter is dan wat je eerder verkocht.</p>
      </${Card}>
    </div>`;
  }
  function Company(p) {
    var G = p.G, st = useState(p.sub || 'hw'), tab = st[0];
    var b = T.bld(G), bi = T.BUILDINGS.indexOf(b), nb = T.BUILDINGS[bi + 1];
    return html`<div class="col">
      <${Seg} value=${tab} onChange=${st[1]} items=${[['hw', 'Hardware'], ['staff', 'Personeel'], ['research', 'Onderzoek']]} />
      ${tab === 'hw' && html`<div class="col">
        <${Card} title=${b.name}>
          <p>${T.gpuCount(G)} / ${b.gpus} GPU’s · ${T.staffCount(G)} / ${b.staff} werkplekken · huur ${E(b.rent)}/maand</p>
          ${nb && html`<div class="row-item"><div><b>Verhuizen naar ${nb.name}</b><small>${nb.gpus} GPU’s · ${nb.staff} werkplekken · ${E(nb.rent)}/maand${nb.need && !G.has[nb.need] ? ' · 🔒 onderzoek nodig' : ''}</small></div><${Btn} disabled=${nb.need && !G.has[nb.need]} onClick=${function () { act(function () { return T.move(G, nb); }); }}>Verhuis</${Btn}></div>`}
        </${Card}>
        <${Card} title="GPU’s kopen">
          ${T.gpus(G).filter(function (g) { return T.gpuAvailable(G, g) || G.gpus[g.id]; }).map(function (g) { return html`<div class="row-item">
            <div><b>${g.name}</b><small>${N(g.tf)} TF · ${E(T.gpuPrice(G, g))} · je hebt ${G.gpus[g.id] || 0}</small></div>
            <div class="row">${G.gpus[g.id] ? html`<${Btn} onClick=${function () { act(function () { return T.sellGpu(G, g); }); }}>Verkoop</${Btn}>` : ''}<${Btn} kind="pri" disabled=${!T.gpuAvailable(G, g)} onClick=${function () { act(function () { return T.buyGpu(G, g); }); }}>Koop</${Btn}></div>
          </div>`; })}
          <p class="muted small">Stroom: ${E(T.powerKW(G) * 24 * 0.2)} per dag. Nieuwe GPU’s verschijnen door de jaren heen.</p>
        </${Card}>
      </div>`}
      ${tab === 'staff' && html`<${Card} title="Personeel">
        ${Object.keys(T.STAFF).map(function (k) { var s = T.STAFF[k]; return html`<div class="row-item">
          <div><b>${s.name}: ${G.staff[k]}</b><small>${s.desc} · ${E(T.salary(G, k))}/maand p.p.</small></div>
          <div class="row"><${Btn} onClick=${function () { act(function () { return T.hire(G, k, -1); }); }}>−</${Btn}><${Btn} kind="pri" onClick=${function () { act(function () { return T.hire(G, k, 1); }); }}>+</${Btn}></div>
        </div>`; })}
        <p class="muted small">Salarissen gaan elke maand van je saldo af. Neem alleen mensen aan als je inkomsten dat dragen.</p>
      </${Card}>`}
      ${tab === 'research' && html`<${Card} title=${'Onderzoek · ' + Math.floor(G.rp) + ' punten (+' + T.rpPerDay(G).toFixed(1) + '/dag)'}>
        ${T.RESEARCH.map(function (r) { var done = G.has[r.id], can = T.canResearch(G, r); return html`<div class=${'row-item' + (done ? ' done' : '')}>
          <div><b>${done ? '✓ ' : ''}${r.name}</b><small>${r.desc}${!done && !can ? (T.year(G) < r.year ? ' · vanaf ' + r.year : ' · eerst ' + T.RESEARCH.find(function (x) { return x.id === r.pre; }).name) : ''}</small></div>
          ${done ? '' : html`<${Btn} kind="pri" disabled=${!can || G.rp < r.cost} onClick=${function () { act(function () { return T.research(G, r); }); }}>${r.cost}</${Btn}>`}
        </div>`; })}
      </${Card}>`}
    </div>`;
  }
  function Market(p) {
    var G = p.G, st = useState('jobs'), tab = st[0], best = T.bestModel(G), loan = useState(5000);
    return html`<div class="col">
      <${Seg} value=${tab} onChange=${st[1]} items=${[['jobs', 'Opdrachten'], ['app', 'AI-app'], ['rivals', 'Concurrenten'], ['money', 'Lening']]} />
      ${tab === 'jobs' && html`<${Card} title="Opdrachten">
        <p class="muted">Je beste model: kwaliteit ${best ? best.q : 0}. Nieuwe opdrachten komen elke 10 dagen.</p>
        ${G.jobs.map(function (j) { var ok = best && best.q >= j.req; return html`<div class="row-item">
          <div><b>${j.name}</b><small>${j.client} · kwaliteit ≥ ${j.req} · verloopt ${T.date(j.until)}</small></div>
          <${Btn} kind=${ok ? 'pri' : ''} disabled=${!ok} onClick=${function () { act(function () { return T.deliver(G, j); }); }}>${E(j.pay)}</${Btn}>
        </div>`; })}
      </${Card}>`}
      ${tab === 'app' && (G.app.on ? html`<${Card} title="Jouw AI-app">
          <div class="stats"><${Stat} l="Gebruikers" v=${N(G.app.users)} /><${Stat} l="Inkomsten/maand" v=${E(G.app.users * G.app.price)} /><${Stat} l="Kwaliteit" v=${Math.round(T.appQ(G))} s=${'concurrentie ' + Math.round(T.frontier(G))} /><${Stat} l="Tevredenheid" v=${Math.round(G.app.happy * 100) + '%'} tone=${G.app.happy < 0.5 ? 'bad' : ''} /></div>
          ${G.app.overload > 0 && html`<p class="bad">Overbelast: ${Math.round(G.app.overload * 100)}% van de verzoeken faalt. Koop GPU’s of schuif de verdeling naar de app.</p>`}
          <label class="lbl">Prijs per maand: <b>${E(G.app.price)}</b></label>
          <input type="range" min="0" max="60" step="1" value=${G.app.price} onInput=${function (e) { G.app.price = +e.target.value; ui.refresh(); }} />
          <label class="lbl">Rekenkracht: <b>${Math.round(G.app.share * 100)}% training · ${Math.round((1 - G.app.share) * 100)}% app</b> (app heeft ${N(T.appNeedTF(G))} TF nodig, krijgt ${N(T.appTF(G))} TF)</label>
          <input type="range" min="0" max="1" step="0.05" value=${G.app.share} onInput=${function (e) { G.app.share = +e.target.value; ui.refresh(); }} />
          <label class="lbl">Model in de app</label>
          <select value=${G.app.model || ''} onChange=${function (e) { G.app.model = e.target.value; ui.refresh(); }}>${G.models.map(function (m) { return html`<option value=${m.id}>${m.name} (kwaliteit ${m.q})</option>`; })}</select>
          <p class="muted small">Grotere modellen kosten meer rekenkracht per gebruiker. Lagere prijs = meer gebruikers.</p>
        </${Card}>` : html`<${Card} title="Eigen AI-app">
          <p>Verkoop abonnementen op je eigen AI-chat. Gebruikers kiezen tussen jou en de concurrentie op kwaliteit en prijs.</p>
          <${Btn} kind="pri" full disabled=${!G.has.chat} onClick=${function () { act(function () { return T.startApp(G); }); }}>${G.has.chat ? 'App starten (€3.000)' : '🔒 Onderzoek eerst Chat-AI'}</${Btn}>
        </${Card}>`)}
      ${tab === 'rivals' && html`<${Card} title="Concurrenten">
        ${T.rivals(G).map(function (r) { return html`<div class="row-item"><div><b>${r.name}</b><small>kwaliteit ${r.q} · ${E(r.price)}/maand</small></div></div>`; })}
        <div class="row-item mine"><div><b>${G.name} (jij)</b><small>kwaliteit ${best ? best.q : 0}${G.app.on ? ' · ' + E(G.app.price) + '/maand' : ''}</small></div></div>
      </${Card}>`}
      ${tab === 'money' && html`<${Card} title="Lening">
        <p>Schuld: <b>${E(G.debt)}</b> · rente 1% per maand · je kunt nog ${E(Math.max(0, T.loanLimit(G)))} lenen.</p>
        <input type="range" min="1000" max=${Math.max(1000, Math.round(T.loanLimit(G)))} step="500" value=${Math.min(loan[0], Math.max(1000, T.loanLimit(G)))} onInput=${function (e) { loan[1](+e.target.value); }} />
        <div class="row"><${Btn} kind="pri" onClick=${function () { act(function () { return T.borrow(G, loan[0]); }); }}>Leen ${E(loan[0])}</${Btn}><${Btn} onClick=${function () { act(function () { return T.repay(G); }); }}>Aflossen</${Btn}></div>
        <p class="muted small">Ben je 30 dagen achter elkaar negatief, dan ga je failliet.</p>
      </${Card}>`}
    </div>`;
  }
  function Menu(p) {
    var G = p.G, code = useState(''), inp = useState('');
    return html`<div class="col">
      <${Card} title="Opslaan">
        <p class="muted">Het spel slaat automatisch op. Maak voor de zekerheid af en toe een exportcode.</p>
        <div class="row"><${Btn} kind="pri" onClick=${function () { ui.toast(T.save(G) ? 'Opgeslagen.' : 'Opslaan niet beschikbaar: gebruik export.', 'good'); }}>Nu opslaan</${Btn}><${Btn} onClick=${function () { code[1](T.exportCode(G)); }}>Exportcode maken</${Btn}></div>
        ${code[0] && html`<textarea id="exportbox" readOnly value=${code[0]} onFocus=${function (e) { e.target.select(); }}></textarea><${Btn} onClick=${function () { try { navigator.clipboard.writeText(code[0]).then(function () { ui.toast('Gekopieerd.', 'good'); }, function () { ui.toast('Selecteer de tekst en kopieer handmatig.', 'bad'); }); } catch (e) { ui.toast('Selecteer de tekst en kopieer handmatig.', 'bad'); } }}>Kopiëren</${Btn}>`}
        <textarea placeholder="Plak hier een exportcode…" value=${inp[0]} onInput=${function (e) { inp[1](e.target.value); }}></textarea>
        <${Btn} onClick=${function () { try { p.setGame(T.importCode(inp[0])); ui.toast('Geladen.', 'good'); } catch (e) { ui.toast(e.message, 'bad'); } }}>Importeren</${Btn}>
      </${Card}>
      <${Card} title="Nieuw spel"><${Btn} onClick=${function () { p.setGame(null); }}>Naar startscherm</${Btn}></${Card}>
    </div>`;
  }
  function Start(p) {
    var nm = useState('Nova AI'), saved = T.load();
    return html`<div class="start"><div class="col">
      <h1>Intelligence Tycoon</h1>
      <p class="muted">Begin in 2012 met €5.000 en één pc. Train AI-modellen, verdien geld en bouw een techimperium.</p>
      ${saved && html`<${Card} title="Doorgaan"><p>${saved.name} · ${T.date(saved.day)} · ${E(saved.money)}</p><${Btn} kind="pri" full onClick=${function () { p.setGame(saved); }}>Verder spelen</${Btn}></${Card}>`}
      <${Card} title="Nieuw spel">
        <label class="lbl">Bedrijfsnaam</label><input id="cname" value=${nm[0]} onInput=${function (e) { nm[1](e.target.value); }} />
        <${Btn} kind="pri" full onClick=${function () { p.setGame(T.newGame(nm[0], Date.now())); }}>Start</${Btn}>
      </${Card}>
    </div></div>`;
  }

  // ---------- app shell ----------
  function App() {
    var gs = useState(null), G = gs[0], v = useState(0), tab = useState('home'), sub = useState(null), toasts = useState([]);
    ui.refresh = function () { v[1](function (x) { return x + 1; }); };
    ui.toast = function (m, k) { var id = Math.random(); toasts[1](function (t) { return t.concat([{ id: id, m: m, k: k }]).slice(-2); }); setTimeout(function () { toasts[1](function (t) { return t.filter(function (x) { return x.id !== id; }); }); }, 2600); };
    var setGame = function (g) { if (g) g.speed = 0; gs[1](g); tab[1]('home'); };
    var mainRef = useRef(null);
    var go = function (t) { if (t === 'research') { sub[1]('research'); tab[1]('bedrijf'); } else { sub[1](null); tab[1](t); } if (mainRef.current) mainRef.current.scrollTop = 0; };
    useEffect(function () {
      if (!G) return;
      var acc = 0, last = performance.now(), lastR = 0, raf, saved = Date.now();
      function frame(now) {
        var dt = Math.min(0.25, (now - last) / 1000); last = now;
        var sp = SPEEDS[G.speed || 0];
        if (sp && !G.over && G.event == null) {
          acc += dt * sp; var n = 0;
          while (acc >= 1 && n < 20) { T.tick(G); acc -= 1; n++; if (G.event != null || G.over) { G.speed = 0; break; } }
          if (n && now - lastR > 300) { lastR = now; ui.refresh(); }
          if (Date.now() - saved > 15000) { saved = Date.now(); T.save(G); }
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      var hide = function () { if (document.hidden) T.save(G); };
      document.addEventListener('visibilitychange', hide);
      return function () { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); T.save(G); };
    }, [G]);
    if (!G) return html`<div><${Start} setGame=${setGame} /><${Toasts} items=${toasts[0]} /></div>`;
    var last = G.hist[G.hist.length - 1];
    var ev = G.event != null ? T.EVENTS[G.event] : null;
    var screens = { home: Home, train: Train, bedrijf: Company, markt: Market, menu: Menu };
    var View = screens[tab[0]];
    var nav = [['home', 'Overzicht', '◎'], ['train', 'Trainen', '◇'], ['bedrijf', 'Bedrijf', '▦'], ['markt', 'Markt', '€'], ['menu', 'Menu', '≡']];
    return html`<div class="app">
      <header class="top">
        <div class="tl"><b>${G.name}</b><span>${T.date(G.day)}</span></div>
        <div class="tm"><b class=${G.money < 0 ? 'bad' : ''}>${E(G.money)}</b><span class=${last && last.inc < last.cost ? 'bad' : 'good'}>${last ? (last.inc - last.cost >= 0 ? '+' : '') + E(last.inc - last.cost) + ' deze maand' : ''}</span></div>
        <div class="speeds">${SPEED_L.map(function (l, i) { return html`<button class=${(G.speed || 0) === i ? 'on' : ''} onClick=${function () { G.speed = i; ui.refresh(); }}>${l}</button>`; })}</div>
      </header>
      <main ref=${mainRef}><${View} key=${tab[0]} G=${G} go=${go} sub=${sub[0]} setGame=${setGame} /></main>
      <nav class="nav">${nav.map(function (n) { return html`<button class=${tab[0] === n[0] ? 'on' : ''} onClick=${function () { go(n[0]); }}><i>${n[2]}</i><span>${n[1]}</span></button>`; })}</nav>
      ${ev && html`<div class="ovl"><div class="modal"><h3>${ev.t}</h3><p>${ev.d}</p><div class="col">${ev.a.map(function (a, i) { return html`<${Btn} kind=${i === 0 ? 'pri' : ''} full onClick=${function () { var r = T.answer(G, i); if (r) ui.toast(r, 'good'); ui.refresh(); }}>${a[0]}</${Btn}>`; })}</div></div></div>`}
      ${G.over && html`<div class="ovl"><div class="modal"><h3>Failliet</h3><p>${G.over}</p><${Btn} kind="pri" full onClick=${function () { try { localStorage.removeItem('itlite_save'); } catch (e) { } setGame(null); }}>Nieuw spel</${Btn}></div></div>`}
      <${Toasts} items=${toasts[0]} />
    </div>`;
  }
  function Toasts(p) { return html`<div class="toasts">${p.items.map(function (t) { return html`<div class=${'toast ' + (t.k || '')} key=${t.id}>${t.m}</div>`; })}</div>`; }
  window.TUI = { ui: ui };
  ReactDOM.createRoot(document.getElementById('root')).render(h(App));
})();
