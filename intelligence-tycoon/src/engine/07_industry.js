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
