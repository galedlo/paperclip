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
