/* Hardware engine: catalog, market prices, system builder, compute capacity, wear, energy */
(function () {
  var D = IT.D;

  // ---------- catalog ----------
  IT.allGpus = function (S) {
    var out = D.gpus.concat(S.hw.future || []);
    (S.chips.products || []).forEach(function (p) { if (p.gpu) out.push(p.gpu); });
    return out;
  };
  IT.gpu = function (S, id) {
    var c = S._gpuCache;
    if (!c || c.n !== (S.hw.future.length + S.chips.products.length)) {
      c = S._gpuCache = { n: S.hw.future.length + S.chips.products.length, m: {} };
      IT.allGpus(S).forEach(function (g) { c.m[g.id] = g; });
    }
    return c.m[id];
  };
  IT.releaseDay = function (g) { return g.day != null ? g.day : IT.dayOfYear(g.year) + 80; };
  IT.gpuAvailable = function (S, g) {
    if (g.own) return true;
    var rd = IT.releaseDay(g);
    return S.day >= rd && S.day < rd + 365 * 7;
  };
  IT.flopsAt = function (g, prec) {
    if (prec === 'fp32') return g.fp32 || g.fp16 * 0.25;
    if (prec === 'fp16') return g.fp16;
    if (prec === 'bf16') return g.bf16 ? g.fp16 : g.fp16 * 0.5; // emulated
    if (prec === 'fp8') return g.fp8 || g.fp16;
    if (prec === 'fp4') return g.fp4 || g.fp8 || g.fp16;
    return g.fp16;
  };
  IT.precSupported = function (g, prec) {
    if (prec === 'bf16') return !!g.bf16;
    if (prec === 'fp8') return g.fp8 > 0;
    if (prec === 'fp4') return g.fp4 > 0;
    return true;
  };

  // Future hardware: generated logically from the last generation, with diminishing returns
  IT.genFutureHardware = function (S) {
    var y = IT.yearOf(S.day);
    if (y <= 2026) return;
    S.hw.lastGen = S.hw.lastGen || 2026;
    while (S.hw.lastGen < y) {
      var ny = S.hw.lastGen + 1; S.hw.lastGen = ny;
      var all = IT.allGpus(S).filter(function (g) { return !g.own; });
      ['datacenter', 'consumer'].forEach(function (cls) {
        if (cls === 'consumer' && ny % 2) return;
        var prev = IT.maxBy(all.filter(function (g) { return g.cls === cls; }), function (g) { return g.year * 1000 + g.fp16; });
        var t = ny - 2026;
        var gain = 1 + 0.42 * Math.exp(-t / 22) * (S.tech.mult.chipPerf || 1) + (S.tech.has.photonic ? 0.06 : 0) + (S.tech.has.neuromorphic ? 0.03 : 0);
        var bwGain = 1 + 0.3 * Math.exp(-t / 25) * (S.tech.mult.memTech || 1);
        var gen = (S.hw.future.length / 2 | 0) + 1;
        var brand = IT.pick(S, ['Verdant', 'Verdant', 'Crimson', 'Tensora']);
        var g = {
          id: 'fut' + ny + cls[0], name: brand + (cls === 'consumer' ? ' GX ' + (60 + gen) + '90' : ' DC-' + String.fromCharCode(83 + (gen % 7)) + (100 * gen)),
          brand: brand, cls: cls, year: ny, fp32: prev.fp32 * gain, fp16: prev.fp16 * gain, fp8: prev.fp8 * gain, fp4: (prev.fp4 || prev.fp8 * 2) * gain,
          vram: Math.round(prev.vram * (cls === 'consumer' ? 1.15 : 1.25)), bw: prev.bw * bwGain,
          w: prev.w * (1.06 + 0.04 * Math.exp(-t / 10)) / (S.tech.mult.energyEff || 1), price: prev.price * (cls === 'consumer' ? 1.05 : 1.09),
          link: cls === 'consumer' ? 'pcie' : 'xlink7', rel: cls === 'consumer' ? 0.05 : 0.022, bf16: true, future: true
        };
        // new physical constraint: power density rises; above 3kW cards require liquid-cooled racks
        if (g.w > 2600) g.needLiquid = true;
        S.hw.future.push(g);
        IT.news(S, brand + ' kondigt ' + g.name + ' aan: ' + IT.fmtFlops(g.fp8 * 1e12) + ' FP8, ' + g.vram + ' GB.', 'info');
      });
    }
  };

  IT.priceIdx = function (S, cls) { return (S.hw.idx[cls === 'workstation' ? 'consumer' : cls === 'accel' ? 'datacenter' : cls] || 1); };
  IT.gpuPrice = function (S, g) {
    if (g.own) return g.price;
    var age = (S.day - IT.releaseDay(g)) / 365;
    var ageF = Math.max(0.42, 1 - Math.max(0, age) * 0.11);
    return g.price * ageF * IT.priceIdx(S, g.cls) * S.diff.priceMult * (S.supplier.discount || 1);
  };
  IT.usedPrice = function (S, g, cond) { return IT.gpuPrice(S, g) * 0.55 * (cond == null ? 1 : cond) * Math.max(0.25, 1 - Math.max(0, (S.day - IT.releaseDay(g)) / 365) * 0.06); };
  IT.ramModuleGB = function (S) { var y = IT.yearOf(S.day); return y < 2016 ? 16 : y < 2019 ? 32 : y < 2023 ? 64 : 128; };
  IT.ramPricePerGB = function (S) { return 7.5 * Math.pow(0.86, IT.yearFrac(S.day) - 2012) * (S.hw.idx.memory || 1); };
  IT.partAvail = function (S, p) { return !p.year || IT.yearOf(S.day) >= p.year; };
  // cloud rental price for one GPU-hour (market)
  IT.rentPrice = function (S, g) { return IT.gpuPrice(S, g) / (365 * 24 * 1.5) * 2.2 * (S.world.cloudIdx || 1) + g.w / 1000 * 0.12; };

  // ---------- building helpers ----------
  IT.bType = function (b) { return b.type === 'dc' ? { name: 'Datacenter', racks: true } : D.buildings.find(function (x) { return x.id === b.type; }); };
  IT.bLoc = function (b) { return D.locations.find(function (l) { return l.id === b.loc; }) || D.locations[0]; };
  IT.bCaps = function (S, b) {
    if (b.type === 'dc') {
      var c = D.cooling[b.cool];
      return { space: b.mw * 1200, kw: b.mw * 1000, racks: true, pue: c.pue, liquid: b.cool !== 'air', outage: b.backup ? 0.00004 : 0.0004, staff: 40 * b.mw, built: S.day >= b.ready };
    }
    var t = IT.bType(b);
    return { space: t.space, kw: t.kw, racks: t.racks, pue: b.type === 'home' ? 1.0 : 1.35, liquid: false, outage: t.outage, staff: t.staff, built: true };
  };
  IT.bUse = function (S, b) {
    var sp = 0, kw = 0;
    S.systems.forEach(function (s) { if (s.bld === b.id) { sp += s.space; kw += s.watts / 1000; } });
    return { space: sp, kw: kw };
  };

  // ---------- system builder ----------
  IT.validateBuild = function (S, spec, bldId) {
    var err = [], warn = [];
    var ch = D.chassis.find(function (c) { return c.id === spec.chassis; });
    var cpu = D.cpus.find(function (c) { return c.id === spec.cpu; });
    var g = spec.gpu ? IT.gpu(S, spec.gpu) : null;
    var n = spec.gpu ? Math.max(0, spec.ngpu | 0) : 0;
    var psu = D.psus.find(function (p) { return p.id === spec.psu; });
    var nic = D.nics.find(function (p) { return p.id === spec.nic; }) || D.nics[0];
    var st = D.storage.find(function (p) { return p.id === spec.storage; });
    if (!ch || !cpu || !psu || !st) { err.push('Kies behuizing/moederbord, CPU, voeding en opslag.'); return { ok: false, err: err, warn: warn, cost: 0 }; }
    [ch, cpu, nic, st].forEach(function (p) { if (!IT.partAvail(S, p)) err.push(p.name + ' is nog niet verkrijgbaar.'); });
    if (g && !IT.gpuAvailable(S, g)) err.push(g.name + ' is niet (meer) nieuw verkrijgbaar.');
    if (ch.sockets.indexOf(cpu.socket) < 0) err.push('Socket ' + cpu.socket + ' past niet op ' + ch.name + ' (' + ch.sockets.join('/') + ').');
    if (n > ch.slots) err.push(ch.name + ' heeft maar ' + ch.slots + ' GPU-slots.');
    if (g && (g.cls === 'datacenter' || g.cls === 'accel' || g.dcOnly) && ch.ff !== 'rack') err.push(g.name + ' vereist een serverbehuizing (passieve koeling, rack).');
    var lanesNeed = n * 16;
    if (n && !ch.xlinkBoard && cpu.lanes < n * 8) err.push('Te weinig PCIe-lanes: ' + cpu.lanes + ' beschikbaar, minimaal ' + n * 8 + ' nodig.');
    else if (n && !ch.xlinkBoard && cpu.lanes < lanesNeed) warn.push('PCIe-lanes beperkt (x8 per GPU): ~12% minder bandbreedte.');
    var modGB = IT.ramModuleGB(S);
    var ramMax = Math.min(cpu.ramMax, ch.ram * modGB);
    var ram = Math.max(8, spec.ram | 0);
    if (ram > ramMax) err.push('Maximaal ' + ramMax + ' GB RAM met deze CPU/behuizing.');
    var nst = Math.max(1, spec.nstorage | 0);
    var gw = g ? g.w * n : 0;
    var watts = gw + cpu.w + ram / 16 * 5 + st.w * nst + 60;
    if (psu.w < watts * 1.1) err.push('Voeding te zwak: ' + Math.round(watts) + ' W nodig (+10% marge), ' + psu.w + ' W beschikbaar.');
    else if (psu.w < watts * 1.3) warn.push('Voeding heeft weinig marge; hogere slijtage.');
    if (watts > ch.cool) err.push('Koeling onvoldoende: ' + Math.round(watts) + ' W warmte, behuizing koelt ' + ch.cool + ' W.');
    var link = g ? (ch.xlinkBoard || n <= 2 ? g.link : 'pcie') : 'pcie';
    if (g && g.link !== 'pcie' && link === 'pcie') warn.push('Zonder X-Board valt ' + g.name + ' terug op PCIe-communicatie.');
    if (g && n > 1 && g.cls === 'consumer' && n > 4) warn.push('Consumer-GPU’s schalen slecht boven 4 kaarten.');
    if (spec.chassis === 'hgx' && g && g.cls === 'consumer') err.push('X-Board accepteert alleen datacenter-GPU’s.');
    if (ram < (g ? g.vram * n : 8) * 0.5) warn.push('Weinig RAM t.o.v. VRAM: CPU-offloading en data-loading worden traag.');
    // building checks
    if (bldId) {
      var b = S.buildings.find(function (x) { return x.id === bldId; });
      if (!b) err.push('Locatie onbekend.');
      else {
        var cap = IT.bCaps(S, b), use = IT.bUse(S, b);
        if (!cap.built) err.push('Datacenter is nog in aanbouw.');
        if (ch.ff === 'rack' && !cap.racks) err.push(IT.bType(b).name + ' heeft geen serverracks.');
        if ((ch.needLiquid || (g && g.needLiquid)) && !cap.liquid) err.push('Dit systeem vereist vloeistofkoeling in een datacenter.');
        if (use.space + ch.space > cap.space) err.push('Geen fysieke ruimte meer in ' + b.name + '.');
        if (use.kw + watts / 1000 > cap.kw) err.push('Stroomlimiet van ' + b.name + ' (' + IT.fmtNum(cap.kw) + ' kW) overschreden.');
      }
    }
    var gpuCost = g ? IT.gpuPrice(S, g) * n : 0;
    var cost = gpuCost + ch.price + cpu.price * (ch.ff === 'rack' && ch.slots >= 8 ? 2 : 1) + ram * IT.ramPricePerGB(S) + st.price * nst + psu.price + nic.price;
    var vram = g ? g.vram * n : 0;
    return { ok: err.length === 0, err: err, warn: warn, cost: cost, watts: watts, link: link, vram: vram, ram: ram, space: ch.space, gpuCost: gpuCost, laneF: (n && !ch.xlinkBoard && cpu.lanes < lanesNeed) ? 0.88 : 1 };
  };

  IT.buildSystem = function (S, spec, bldId, opts) {
    var v = IT.validateBuild(S, spec, bldId);
    if (!v.ok) return { ok: false, msg: v.err[0] };
    var price = v.cost * (opts && opts.used ? 0.6 : 1);
    if (S.cash < price) return { ok: false, msg: 'Onvoldoende saldo (' + IT.eur(price) + ').' };
    var g = spec.gpu ? IT.gpu(S, spec.gpu) : null;
    // supply: datacenter GPUs may have lead times during shortages
    var lead = 0;
    if (g && !g.own && (g.cls === 'datacenter' || g.cls === 'accel')) lead = Math.round(7 + 50 * Math.max(0, 1.1 - S.world.chipSupply) * (S.supplier.priority ? 0.4 : 1));
    if (g && g.own) {
      var prod = S.chips.products.find(function (p) { return p.gpu === g; });
      if (!prod || prod.stock < spec.ngpu) return { ok: false, msg: 'Onvoldoende eigen chips op voorraad.' };
      prod.stock -= spec.ngpu;
    }
    IT.capex(S, price);
    var sys = {
      id: IT.uid(S, 's'), name: spec.name || ((g ? g.name.split(' ').slice(-2).join(' ') : 'CPU') + ' ×' + (spec.ngpu || 0)),
      spec: JSON.parse(JSON.stringify(spec)), bld: bldId, cond: opts && opts.used ? 0.75 : 1, bought: S.day, cost: price, book: price,
      watts: v.watts, vram: v.vram, link: v.link, space: v.space, laneF: v.laneF, assign: 'idle', broken: 0, ready: S.day + lead, used: !!(opts && opts.used)
    };
    S.systems.push(sys);
    S.stats.hwBought = (S.stats.hwBought || 0) + price;
    IT.founderXp(S, 'hw', 2 + Math.log10(1 + price / 1000));
    if (lead > 0) IT.news(S, sys.name + ' besteld — levering over ' + lead + ' dagen (chipaanbod ' + IT.pct(S.world.chipSupply) + ').', 'info');
    return { ok: true, sys: sys };
  };

  IT.sysGpu = function (S, s) { return s.spec.gpu ? IT.gpu(S, s.spec.gpu) : null; };
  IT.sysUsable = function (S, s) { return !s.broken && S.day >= s.ready; };
  IT.intraScale = function (S, n, link) {
    if (n <= 1) return 1;
    var o = (D.links[link] || D.links.pcie).ovh / (S.tech.mult.scale || 1);
    return 1 / (1 + o * (n - 1));
  };
  // peak FLOPS of a system at precision (no MFU)
  IT.sysFlops = function (S, s, prec) {
    var g = IT.sysGpu(S, s); if (!g) return 0.05e12;
    var n = s.spec.ngpu;
    var condF = s.cond > 0.6 ? 1 : 0.6 + (s.cond - 0.3) * 1.33;
    return IT.flopsAt(g, prec || 'fp16') * 1e12 * n * IT.intraScale(S, n, s.link) * s.laneF * Math.max(0.3, condF);
  };
  // multi-node scaling efficiency for distributed training
  IT.interScale = function (S, systems, comm) {
    if (systems.length <= 1) return 1;
    var nic = Math.min.apply(null, systems.map(function (s) { var x = D.nics.find(function (n) { return n.id === s.spec.nic; }); return x ? x.gbps : 1; }));
    var k = 0.25 / Math.sqrt(nic) * (comm || 1) / (S.tech.mult.scale || 1);
    return 1 / (1 + k * Math.pow(systems.length - 1, 0.6));
  };

  // inference throughput (tokens/s) of a system for a model; 0 if it does not fit
  IT.sysInferTps = function (S, s, m) {
    var g = IT.sysGpu(S, s); if (!g || !IT.sysUsable(S, s)) return 0;
    var bytes = IT.modelInferBytes(m);
    var need = m.params * bytes * 1.25 + 2e9;
    if (need > s.vram * 1e9) return 0;
    var n = s.spec.ngpu;
    var prec = bytes <= 0.5 ? 'fp4' : bytes <= 1 ? 'fp8' : 'fp16';
    var comp = IT.flopsAt(g, prec) * 1e12 * n * IT.intraScale(S, n, s.link) * 0.38 / (2 * m.active * (m.ctxCost || 1));
    var batch = Math.max(1, Math.min(96, (s.vram * 1e9 - m.params * bytes) / Math.max(1e6, m.kvPerTok * 2048)));
    var mem = g.bw * 1e9 * n * 0.75 / (m.active * bytes) * batch;
    return Math.min(comp, mem) * (S.tech.mult.inferEff || 1) * (m.speedMul || 1) * Math.max(0.4, s.cond);
  };

  // ---------- daily wear, failures, energy ----------
  IT.energyPrice = function (S, b) {
    var loc = IT.bLoc(b);
    var base = loc.energy * S.world.energyIdx;
    var c = S.energy;
    if (c.type === 'fixed' && S.day < c.until) base = c.price * loc.energy / 0.15;
    if (c.type === 'green') base *= 1.12;
    if (b.solar) base *= 0.82;
    if (b.battery) base *= 0.93;
    if (b.smr) base = Math.min(base, 0.035);
    return base * (b.type === 'home' ? 1.3 : 1);
  };
  IT.tickHardware = function (S) {
    var dct = IT.staffPower(S, 'dct'), maint = Math.min(1, 0.35 + dct * 0.08 / Math.max(1, S.systems.length / 20));
    var energyCost = 0, outageB = {};
    S.buildings.forEach(function (b) {
      var cap = IT.bCaps(S, b);
      if (cap.built && IT.chance(S, cap.outage * S.diff.fail * (S.world.gridStress || 1))) {
        outageB[b.id] = true;
        IT.news(S, 'Stroomuitval in ' + b.name + '.', 'bad');
      }
    });
    S.systems.forEach(function (s) {
      var b = S.buildings.find(function (x) { return x.id === s.bld; });
      if (!b) return;
      var cap = IT.bCaps(S, b), use = IT.bUse(S, b);
      var load = s.assign === 'idle' ? 0.15 : 1;
      if (s.broken) { s.broken--; load = 0.05; if (!s.broken) IT.news(S, s.name + ' is gerepareerd.', 'info'); }
      energyCost += s.watts * load * 24 / 1000 * IT.energyPrice(S, b) * cap.pue;
      if (!IT.sysUsable(S, s)) return;
      // wear
      var heat = use.kw > cap.kw * 0.9 ? 1.6 : 1;
      if (b.type === 'home' && use.kw > 1.6) heat *= 1.3;
      s.cond = Math.max(0.2, s.cond - 0.00028 * load * heat * (1.25 - maint * 0.6));
      var g = IT.sysGpu(S, s);
      var pf = (g ? g.rel : 0.03) / 365 * Math.max(1, s.spec.ngpu * 0.6) * (1.6 - s.cond) * heat * S.diff.fail * load;
      if (outageB[s.bld] && s.assign !== 'idle') { s.outage = true; }
      if (IT.chance(S, pf)) {
        s.broken = Math.round(IT.rrange(S, 4, 14) * (1.3 - maint * 0.6));
        var rc = (g ? IT.gpuPrice(S, g) * 0.3 : 200);
        IT.spend(S, 'maintenance', rc);
        S.stats.failures = (S.stats.failures || 0) + 1;
        IT.news(S, 'Hardwaredefect: ' + s.name + ' (' + IT.eur(rc) + ' reparatie, ' + s.broken + ' dagen).', 'bad');
      }
    });
    IT.spend(S, 'energy', energyCost);
    S.stats.energyDay = energyCost;
    // deliveries
    S.systems.forEach(function (s) { if (s.ready === S.day) IT.news(S, s.name + ' is geleverd en geïnstalleerd.', 'good'); });
    // market price indices drift towards demand
    var hype = S.world.hype;
    S.hw.idx.datacenter = IT.lerp(S.hw.idx.datacenter, (0.75 + 0.45 * hype) / Math.max(0.5, S.world.chipSupply), 0.01);
    S.hw.idx.consumer = IT.lerp(S.hw.idx.consumer, (0.9 + 0.15 * hype) / Math.max(0.6, Math.sqrt(S.world.chipSupply)), 0.01);
    S.hw.idx.memory = IT.lerp(S.hw.idx.memory || 1, 1 / Math.max(0.5, S.world.chipSupply), 0.01);
  };
  IT.repairSystem = function (S, s) { // pay to repair a worn system back to 0.95
    var g = IT.sysGpu(S, s); var c = (g ? IT.gpuPrice(S, g) * s.spec.ngpu : 300) * 0.25 * Math.max(0, 0.95 - s.cond);
    if (S.cash < c) return { ok: false, msg: 'Onvoldoende saldo.' };
    IT.spend(S, 'maintenance', c); s.cond = Math.max(s.cond, 0.95); return { ok: true, cost: c };
  };
  IT.sysValue = function (S, s) {
    var g = IT.sysGpu(S, s);
    return ((g ? (g.own ? g.price * 0.5 : IT.usedPrice(S, g, s.cond)) * s.spec.ngpu : 0) + s.cost * 0.08 * Math.max(0.2, 1 - (S.day - s.bought) / 1460));
  };
  IT.sellSystem = function (S, s) {
    if (s.assign !== 'idle') return { ok: false, msg: 'Systeem is in gebruik (' + s.assign + ').' };
    var v = IT.sysValue(S, s);
    S.cash += v; S.fin.m.assetSales = (S.fin.m.assetSales || 0) + v;
    var loss = s.book - v; if (loss > 0) IT.spend(S, 'writeoff', 0); // book loss handled via book value removal
    S.fin.m.bookLoss = (S.fin.m.bookLoss || 0) + (s.book - v);
    S.systems = S.systems.filter(function (x) { return x !== s; });
    return { ok: true, value: v };
  };
  IT.monthlyDepreciation = function (S) {
    var tot = 0;
    S.systems.forEach(function (s) { var d = Math.min(s.book - s.cost * 0.1, s.cost * 0.9 / 48); if (d > 0) { s.book -= d; tot += d; } });
    S.buildings.forEach(function (b) { if (b.capex && b.book > 0) { var d = Math.min(b.book, b.capex / 240); b.book -= d; tot += d; } });
    (S.fabs || []).forEach(function (f) { if (f.book > 0 && S.day >= f.ready) { var d = Math.min(f.book, f.capex / 180); f.book -= d; tot += d; } });
    return tot;
  };

  // quick templates for convenient buying
  IT.templates = function (S) {
    var y = IT.yearOf(S.day), out = [];
    var avail = IT.allGpus(S).filter(function (g) { return IT.gpuAvailable(S, g) && !g.own; });
    var bestBy = function (cls) { return IT.maxBy(avail.filter(function (g) { return cls.indexOf(g.cls) >= 0; }), function (g) { return g.fp16 / IT.gpuPrice(S, g) + g.year * 0.001; }); };
    var cons = bestBy(['consumer', 'workstation']);
    var dc = IT.maxBy(avail.filter(function (g) { return g.cls === 'datacenter'; }), function (g) { return g.fp16 + g.vram * 3; });
    var srvCpu = y >= 2023 ? 'cs128' : y >= 2020 ? 'cs64' : y >= 2017 ? 'cs32' : 'cs16';
    var deskCpu = y >= 2017 ? 'c16d' : 'c4';
    var nicBest = D.nics.filter(function (n) { return IT.partAvail(S, n); }).pop().id;
    var stor = y >= 2020 ? 'nvme8' : y >= 2018 ? 'hdd16' : 'hdd2';
    if (cons) {
      out.push({ label: 'Desktop + 1× ' + cons.name, spec: { chassis: y >= 2017 ? 'tower' : 'tower', cpu: deskCpu, ram: 32, gpu: cons.id, ngpu: 1, storage: stor, nstorage: 1, psu: cons.w > 400 ? 'p1200' : 'p650', nic: 'n1' } });
      if (y >= 2012) out.push({ label: 'Workstation + 4× ' + cons.name, spec: { chassis: 'wtower', cpu: y >= 2017 ? 'c16d' : 'c8', ram: 128, gpu: cons.id, ngpu: 4, storage: stor, nstorage: 2, psu: cons.w * 4 > 1500 ? 'p3600' : cons.w * 4 > 900 ? 'p2000' : 'p1200', nic: y >= 2012 ? 'n10' : 'n1' } });
    }
    if (dc && y >= 2014) {
      var big = y >= 2020 ? 'hgx' : y >= 2016 ? 'srv4u' : 'srv2u';
      var ch = D.chassis.find(function (c) { return c.id === big; });
      var n = ch.slots;
      var w = dc.w * n + 800;
      var psu = D.psus.find(function (p) { return p.w >= w * 1.25; }) || D.psus[D.psus.length - 1];
      out.push({ label: ch.name + ' + ' + n + '× ' + dc.name, spec: { chassis: big, cpu: srvCpu, ram: Math.min(2048, dc.vram * n * 2), gpu: dc.id, ngpu: n, storage: stor, nstorage: 4, psu: psu.id, nic: nicBest }, rack: true });
      if (y >= 2024 && dc.cls === 'datacenter' && dc.vram >= 140) {
        out.push({ label: 'Rack-scale 72× ' + dc.name, spec: { chassis: 'rackscale', cpu: 'cs128', ram: 18432 > 6144 * 2 ? 6144 : 6144, gpu: dc.id, ngpu: 72, storage: 'nvme8', nstorage: 16, psu: 'p150k', nic: nicBest }, rack: true });
      }
    }
    return out;
  };
})();
