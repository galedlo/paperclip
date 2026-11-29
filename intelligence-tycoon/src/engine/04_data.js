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
