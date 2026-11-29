/* Company engine: founder, staff, projects & research, contracts, finance (loans, tax, investors, IPO, stock, board), patents, security */
(function () {
  var D = IT.D;

  // ---------- founder ----------
  IT.founderXp = function (S, sk, x) {
    var f = S.founder; f.xp[sk] = (f.xp[sk] || 0) + x;
    var nv = 8 + 92 * (1 - Math.exp(-f.xp[sk] / 600));
    if (Math.floor(nv / 10) > Math.floor(f.sk[sk] / 10)) IT.news(S, 'Oprichtersvaardigheid ' + IT.founderSkillNames[sk] + ' gestegen naar ' + Math.floor(nv) + '.', 'good');
    f.sk[sk] = nv;
  };
  IT.founderSkillNames = { ai: 'AI', hw: 'Hardware', mgmt: 'Management', fin: 'Financiën', neg: 'Onderhandelen', res: 'Onderzoek' };
  IT.founderTasks = { research: 'Onderzoek doen', engineer: 'Software bouwen', consult: 'Freelance consultancy', manage: 'Team leiden', sales: 'Sales & netwerken', data: 'Data verwerken' };

  // ---------- staff ----------
  IT.marketSalary = function (S, role, skill) {
    var r = D.roles.find(function (x) { return x.id === role; });
    var y = IT.yearFrac(S.day);
    var boom = role === 'res' || role === 'ml' ? 1 + Math.max(0, (S.world.hype - 0.5)) * 1.2 : 1;
    return r.sal * Math.pow(1.03, y - 2012) * (0.55 + skill / 70) * boom * IT.hqLoc(S).wage;
  };
  IT.hqLoc = function (S) { var b = IT.hqBuilding(S); return IT.bLoc(b); };
  IT.hqBuilding = function (S) { var order = ['campus', 'hq', 'lab', 'large', 'small', 'home']; for (var i = 0; i < order.length; i++) { var b = S.buildings.find(function (x) { return x.type === order[i]; }); if (b) return b; } return S.buildings[0]; };
  IT.staffCount = function (S) { return IT.sum(S.staff, function (e) { return e.count; }); };
  IT.officeCap = function (S) { return IT.sum(S.buildings, function (b) { return IT.bCaps(S, b).staff; }); };
  IT.genCandidate = function (S, role, rare) {
    var skill = IT.clamp(Math.round(25 + IT.rnd(S) * 45 + S.rep.employer * 0.15 + (rare ? 30 : 0)), 5, 99);
    var name = IT.pick(S, D.firstNames) + ' ' + IT.pick(S, D.lastNames);
    var traits = ['Snelle leerling', 'Teamspeler', 'Perfectionist', 'Visionair', 'Pragmaticus', 'Netwerker', 'Workaholic', 'Rustig'];
    return { id: IT.uid(S, 'c'), name: name, role: role, skill: skill, exp: Math.round(skill / 10 + IT.rnd(S) * 4), ask: Math.round(IT.marketSalary(S, role, skill) * (rare ? 1.6 : 1) * (0.9 + IT.rnd(S) * 0.25)), rare: !!rare, trait: IT.pick(S, traits) };
  };
  IT.refreshCandidates = function (S) {
    var n = 5 + Math.min(10, Math.floor(S.rep.employer / 10));
    S.candidates = [];
    for (var i = 0; i < n; i++) {
      var role = IT.pick(S, D.roles).id;
      S.candidates.push(IT.genCandidate(S, role, IT.chance(S, 0.03 + S.rep.employer / 2500)));
    }
  };
  IT.hire = function (S, cand, offer) {
    offer = offer || cand.ask;
    if (IT.staffCount(S) + 1 > IT.officeCap(S)) return { ok: false, msg: 'Geen werkplekken meer: huur een groter kantoor.' };
    var ratio = offer / cand.ask;
    var p = IT.clamp(0.25 + (ratio - 0.85) * 2.4 + (S.rep.employer - 50) / 150 + S.founder.sk.neg / 400, 0.02, 0.98);
    S.candidates = S.candidates.filter(function (c) { return c !== cand; });
    IT.founderXp(S, 'neg', 1); IT.founderXp(S, 'mgmt', 1);
    if (!IT.chance(S, p)) return { ok: false, msg: cand.name + ' wijst het aanbod af (kans was ' + IT.pct(p) + ').' };
    var e = { id: IT.uid(S, 'e'), name: cand.name, role: cand.role, skill: cand.skill, exp: cand.exp, sal: offer, morale: IT.clamp(60 + (ratio - 1) * 60, 20, 95), loyalty: 50, count: 1, rare: cand.rare, trait: cand.trait, hired: S.day };
    S.staff.push(e);
    IT.spend(S, 'recruiting', offer * 0.05);
    if (cand.rare) IT.news(S, 'Toptalent aangenomen: ' + cand.name + ' (' + IT.roleName(cand.role) + ', skill ' + cand.skill + ').', 'good');
    return { ok: true, e: e };
  };
  IT.roleName = function (id) { var r = D.roles.find(function (x) { return x.id === id; }); return r ? r.name : id; };
  IT.bulkHire = function (S, role, count) {
    count = Math.max(1, count | 0);
    if (IT.staffCount(S) + count > IT.officeCap(S)) return { ok: false, msg: 'Onvoldoende werkplekken (' + IT.staffCount(S) + '/' + IT.officeCap(S) + ').' };
    var skill = IT.clamp(Math.round(30 + S.rep.employer * 0.3 + IT.rnd(S) * 10), 10, 75);
    var sal = IT.marketSalary(S, role, skill);
    var fee = sal * count * 0.15;
    if (S.cash < fee) return { ok: false, msg: 'Wervingsbureau kost ' + IT.eur(fee) + '.' };
    IT.spend(S, 'recruiting', fee);
    var grp = S.staff.find(function (e) { return e.count > 1 && e.role === role && Math.abs(e.skill - skill) < 8; });
    if (grp) { grp.skill = (grp.skill * grp.count + skill * count) / (grp.count + count); grp.count += count; grp.sal = (grp.sal * (grp.count - count) + sal * count) / grp.count; }
    else S.staff.push({ id: IT.uid(S, 'e'), name: 'Team ' + IT.roleName(role), role: role, skill: skill, exp: 3, sal: sal, morale: 62, loyalty: 40, count: count, rare: false, trait: 'Team', hired: S.day });
    return { ok: true, fee: fee, skill: skill };
  };
  IT.fire = function (S, e, n) {
    n = Math.min(e.count, Math.max(1, n || e.count));
    var sev = e.sal / 12 * 2 * n;
    IT.spend(S, 'salaries', sev);
    e.count -= n;
    if (e.count <= 0) S.staff = S.staff.filter(function (x) { return x !== e; });
    S.staff.forEach(function (x) { x.morale = Math.max(0, x.morale - Math.min(10, 2 + n * 0.1)); });
    S.rep.employer = Math.max(0, S.rep.employer - Math.min(8, 0.3 + n * 0.05));
    return { ok: true, sev: sev };
  };
  IT.promote = function (S, e) { e.sal *= 1.15; e.morale = Math.min(100, e.morale + 15); e.loyalty = Math.min(100, e.loyalty + 12); e.skill = Math.min(100, e.skill + 1); e.title = (e.title || 0) + 1; return { ok: true }; };
  IT.trainStaff = function (S, e) {
    var c = 2500 * e.count * Math.pow(1.02, IT.yearFrac(S.day) - 2012);
    if (S.cash < c) return { ok: false, msg: 'Training kost ' + IT.eur(c) + '.' };
    IT.spend(S, 'training', c); e.skill = Math.min(100, e.skill + Math.max(0.5, 4 * (1 - e.skill / 110))); e.morale = Math.min(100, e.morale + 5); e.loyalty = Math.min(100, e.loyalty + 3);
    return { ok: true, cost: c };
  };
  IT.raise = function (S, e, pct) { e.sal *= 1 + pct; e.morale = Math.min(100, e.morale + pct * 80); return { ok: true }; };

  // aggregated productive power per role (recomputed daily)
  IT.computeStaffPower = function (S) {
    var pw = {}, cnt = IT.staffCount(S);
    var mgrCap = 6 * (1 + S.founder.sk.mgmt / 40) + (S.founder.task === 'manage' ? 10 : 0);
    S.staff.forEach(function (e) { if (e.role === 'mgr') mgrCap += e.count * 9 * e.skill / 50; });
    var mgmtF = cnt > mgrCap ? Math.pow(mgrCap / cnt, 0.5) : 1;
    var crowd = cnt > IT.officeCap(S) ? 0.7 : 1;
    var aiAssist = S.internal && S.internal.code ? (S.internal.gain || 0) : 0;
    S.staff.forEach(function (e) {
      var p = e.count * (e.skill / 50) * (0.5 + e.morale / 100) * mgmtF * crowd;
      if (e.role === 'sw' || e.role === 'ml') p *= 1 + aiAssist;
      pw[e.role] = (pw[e.role] || 0) + p;
    });
    var f = S.founder, fp = 0.9 + f.sk[{ research: 'res', engineer: 'ai', data: 'ai', manage: 'mgmt', sales: 'neg', consult: 'ai' }[f.task] || 'ai'] / 40;
    var roleOf = { research: 'res', engineer: 'sw', data: 'data', sales: 'sales' }[f.task];
    if (roleOf) pw[roleOf] = (pw[roleOf] || 0) + fp;
    S._founderRP = f.task === 'research' ? fp : 0; // the founder is a generalist researcher
    S._sp = pw; S._mgmtF = mgmtF; S._mgrCap = mgrCap;
  };
  IT.staffPower = function (S, role) { return (S._sp && S._sp[role]) || 0; };
  IT.staffSkill = function (S, role) { var es = S.staff.filter(function (e) { return e.role === role; }); var c = IT.sum(es, function (e) { return e.count; }); return c ? IT.sum(es, function (e) { return e.skill * e.count; }) / c : 0; };

  IT.tickStaff = function (S) {
    var wage = IT.hqLoc(S).wage, tot = 0;
    var overload = S._overload || {};
    var success = IT.clamp((S.fin.growth || 0) * 2, -1, 1);
    S.staff.slice().forEach(function (e) {
      tot += e.sal / 365 * e.count;
      var mkt = IT.marketSalary(S, e.role, e.skill) / wage;
      var target = 62 + (e.sal / Math.max(1, mkt * wage) - 1) * 70 + (S.rep.employer - 50) / 3 - (overload[e.role] || 0) * 25 + success * 6 - (S.fin.negDays > 0 ? 25 : 0) + (S._mgmtF < 0.8 ? -10 : 0);
      e.morale = IT.clamp(IT.lerp(e.morale, target, 0.02), 0, 100);
      e.loyalty = IT.clamp(e.loyalty + 0.01, 0, 100);
      var pq = 0.00025 * (1 + Math.max(0, 55 - e.morale) / 12) * (1 - e.loyalty / 160) * (e.rare ? 1.4 : 1);
      if (IT.chance(S, pq * Math.min(e.count, 50))) {
        var n = e.count > 1 ? Math.max(1, Math.round(e.count * 0.02)) : 1;
        e.count -= n;
        if (e.count <= 0) S.staff = S.staff.filter(function (x) { return x !== e; });
        if (e.rare || n > 3 || e.count === 0 && e.skill > 60) IT.news(S, (e.count > 0 ? n + ' medewerkers van ' + e.name : e.name) + ' (' + IT.roleName(e.role) + ') vertrekt.', 'warn');
        if (e.rare && e.role === 'res') { S.projects.forEach(function (p) { if (p.kind === 'research') p.done *= 0.9; }); IT.news(S, 'Vertrek van hoofdonderzoeker vertraagt lopende onderzoeksprojecten.', 'bad'); }
      }
    });
    IT.spend(S, 'salaries', tot * wage / IT.hqLoc(S).wage);
    S.rep.employer = IT.lerp(S.rep.employer, IT.clamp(40 + IT.sum(S.staff, function (e) { return e.morale * e.count; }) / Math.max(1, IT.staffCount(S)) * 0.4 + IT.bType(IT.hqBuilding(S)).prestige * 3, 0, 100), 0.003);
  };

  // ---------- projects (research, features, router, software) ----------
  IT.startResearch = function (S, id, secret) {
    var n = D.research.find(function (r) { return r.id === id; });
    if (!n) return { ok: false, msg: '?' };
    if (S.tech.has[id]) return { ok: false, msg: 'Al onderzocht.' };
    if (S.projects.some(function (p) { return p.ref === id; })) return { ok: false, msg: 'Al in uitvoering.' };
    if (n.pre.some(function (p) { return !S.tech.has[p]; })) return { ok: false, msg: 'Vereisten ontbreken.' };
    if (IT.yearFrac(S.day) < n.yr - 2) return { ok: false, msg: 'Wetenschap is hier nog niet aan toe (vanaf ~' + (n.yr - 2) + ').' };
    var early = Math.max(0, n.yr - IT.yearFrac(S.day));
    var cost = n.cost * (1 + early * 0.6) * (S.tech.dead[id] ? 1.5 : 1);
    S.projects.push({ id: IT.uid(S, 'p'), kind: 'research', ref: id, name: n.name, role: n.role, need: cost, done: 0, prio: 3, secret: !!secret, started: S.day, mat: n.cost * 4 });
    return { ok: true };
  };
  IT.startFeature = function (S, fid) {
    var f = D.features.find(function (x) { return x.id === fid; });
    if (!f || S.platform.feats[fid]) return { ok: false, msg: 'Al gebouwd.' };
    if (f.tech && !IT.has(S, f.tech)) return { ok: false, msg: 'Vereist onderzoek: ' + f.tech };
    if (S.projects.some(function (p) { return p.ref === fid; })) return { ok: false, msg: 'Al in ontwikkeling.' };
    S.projects.push({ id: IT.uid(S, 'p'), kind: 'feature', ref: fid, name: f.name, role: 'sw', need: f.dev, done: 0, prio: 3, mode: 'normal', started: S.day });
    return { ok: true };
  };
  IT.devModes = { fast: { name: 'Snel', speed: 1.6, debt: 0.35, cost: 1 }, normal: { name: 'Normaal', speed: 1, debt: 0.12, cost: 1 }, thorough: { name: 'Grondig', speed: 0.65, debt: 0.02, cost: 1.15 }, cheap: { name: 'Goedkoop', speed: 0.85, debt: 0.25, cost: 0.6 } };
  IT.startSoftware = function (S, kind, mode) {
    var defs = IT.softwareDefs;
    var d = defs[kind]; if (!d) return { ok: false, msg: '?' };
    if (d.tech && !IT.has(S, d.tech)) return { ok: false, msg: 'Vereist onderzoek.' };
    if (S.projects.some(function (p) { return p.ref === kind && p.kind === 'software'; })) return { ok: false, msg: 'Al in ontwikkeling.' };
    var cur = S.software[kind] || { v: 0 };
    S.projects.push({ id: IT.uid(S, 'p'), kind: 'software', ref: kind, name: d.name + ' v' + (cur.v + 1), role: 'sw', need: d.dev * Math.pow(1.4, cur.v), done: 0, prio: 3, mode: mode || 'normal', started: S.day });
    return { ok: true };
  };
  IT.softwareDefs = {
    router: { name: 'Modelrouter', dev: 90, tech: 'router', desc: 'Routeert verzoeken naar het goedkoopste geschikte model.' },
    infer: { name: 'Inference engine', dev: 140, tech: 'sw_inference', desc: '+6% inferentie-efficiëntie per versie.', fx: { inferEff: 0.06 } },
    train: { name: 'Training engine', dev: 160, tech: 'sw_engine', desc: '+5% trainingsefficiëntie per versie.', fx: { trainEff: 0.05 } },
    driver: { name: 'GPU-drivers & compiler', dev: 220, tech: 'sw_driver', desc: 'Ecosysteem voor eigen chips (+marktaandeel).', fx: { chipEco: 0.15 } },
    dcos: { name: 'Datacenter-OS', dev: 180, tech: 'sw_dcos', desc: 'Minder downtime, hogere bezetting.', fx: { uptime: 0.1 } },
    agentfw: { name: 'Agent framework', dev: 200, tech: 'f_agents', desc: 'Developer-ecosysteem: +API-aantrekkingskracht.', fx: { apiEco: 0.1 } },
    devtools: { name: 'Developer tools/SDK', dev: 80, tech: 'sw_framework', desc: 'Meer API-ontwikkelaars.', fx: { apiEco: 0.06 } },
    cloudos: { name: 'Cloudplatform-software', dev: 250, tech: 'cloud_platform', desc: 'Vereist voor grootschalige cloudverkoop.', fx: { cloudEff: 0.1 } }
  };
  IT.tickProjects = function (S) {
    var byRole = {};
    S.projects.forEach(function (p) { if (!p.paused) byRole[p.role] = (byRole[p.role] || 0) + p.prio; });
    var overload = {};
    var rpMult = 1.4 * S.diff.research * (S.tech.mult.researchSpeed || 1) * (IT.bType(IT.hqBuilding(S)).research || 1) * (1 + (S.internal && S.internal.research ? S.internal.gain || 0 : 0));
    var computeRP = IT.sum(S.systems.filter(function (s) { return s.assign === 'research' && IT.sysUsable(S, s); }), function (s) { return Math.sqrt(IT.sysFlops(S, s, 'fp16') / 1e15) * 3; });
    S.projects.slice().forEach(function (p) {
      if (p.paused) return;
      var pw = IT.staffPower(S, p.role) + (p.kind === 'research' && p.role !== 'res' ? (S._founderRP || 0) * 0.8 + IT.staffPower(S, 'res') * 0.25 : 0);
      if (p.role === 'hpc' && !IT.staffPower(S, 'hpc')) pw = IT.staffPower(S, 'hw') * 0.5 + IT.staffPower(S, 'res') * 0.2;
      var share = pw * p.prio / Math.max(1, byRole[p.role]);
      var rate = share * (p.kind === 'research' ? rpMult : 1) * (p.mode ? IT.devModes[p.mode].speed : 1);
      if (p.kind === 'research') rate += computeRP * p.prio / Math.max(1, byRole[p.role]);
      if (p.kind === 'research') { var mat = p.mat / Math.max(30, p.need / Math.max(0.1, rate)); IT.spend(S, 'research', mat); }
      p.done += rate; p.rate = rate;
      overload[p.role] = Math.max(overload[p.role] || 0, (byRole[p.role] - 6) / 10);
      if (p.done >= p.need) { S.projects = S.projects.filter(function (x) { return x !== p; }); IT.finishProject(S, p); }
    });
    S._overload = overload;
  };
  IT.finishProject = function (S, p) {
    if (p.kind === 'research') {
      var n = D.research.find(function (r) { return r.id === p.ref; });
      var roll = IT.rnd(S) * (1 + S.founder.sk.res / 200);
      var outcome;
      if (roll < 0.07) { outcome = 'fail'; p.done = p.need * 0.45; S.projects.push(p); IT.news(S, 'Onderzoek "' + n.name + '" mislukt; een deel van het werk blijft bruikbaar.', 'bad'); return; }
      if (roll < 0.1 && !S.tech.dead[p.ref]) { S.tech.dead[p.ref] = true; IT.news(S, 'Onderzoekslijn "' + n.name + '" bleek doodlopend. Een nieuwe aanpak kost 50% meer.', 'bad'); return; }
      outcome = roll < 0.25 ? 'small' : roll > 1.07 ? 'discovery' : roll > 0.95 ? 'breakthrough' : 'expected';
      IT.applyTech(S, n, outcome === 'small' ? 0.6 : outcome === 'breakthrough' ? 1.5 : 1);
      S.tech.out[p.ref] = outcome; S.tech.when[p.ref] = S.day;
      if (p.secret) S.tech.secret[p.ref] = true; else { S.rep.innovation = Math.min(100, S.rep.innovation + 0.6 + (outcome === 'breakthrough' ? 3 : 0)); S.world.spill = (S.world.spill || 0) + 0.002; }
      var lbl = { small: 'kleine verbetering', expected: 'verwacht resultaat', breakthrough: 'grote doorbraak!', discovery: 'onverwachte ontdekking!' }[outcome];
      IT.news(S, 'Onderzoek afgerond: ' + n.name + ' — ' + lbl + (p.secret ? ' (geheim)' : ''), outcome === 'small' ? 'info' : 'good');
      if (outcome === 'discovery') { var other = S.projects.find(function (x) { return x.kind === 'research'; }); if (other) other.done += other.need * 0.35; S.tech.mult.paramEff = (S.tech.mult.paramEff || 1) * 1.015; }
      IT.founderXp(S, 'res', 3 + Math.log10(n.cost));
      if (n.id === 'agi') IT.milestone(S, 'agi', 'AGI bereikt — de simulatie gaat door; nieuwe grenzen wachten.');
      if (n.id === 'arch_selfdesign') S.archGen = (S.archGen || 0) + 1;
    } else if (p.kind === 'feature') {
      S.platform.feats[p.ref] = true;
      S.software.debt = (S.software.debt || 0) + IT.devModes[p.mode || 'normal'].debt * 20;
      IT.news(S, 'Platformfunctie live: ' + p.name + '.', 'good');
    } else if (p.kind === 'software') {
      var cur = S.software[p.ref] || { v: 0 };
      cur.v++; cur.mode = p.mode; S.software[p.ref] = cur;
      S.software.debt = (S.software.debt || 0) + IT.devModes[p.mode || 'normal'].debt * 30;
      var d = IT.softwareDefs[p.ref];
      if (d.fx) for (var k in d.fx) S.tech.mult[k] = (S.tech.mult[k] || 1) * (1 + d.fx[k]);
      if (p.ref === 'router') { S.platform.router.built = true; S.platform.router.version = cur.v; S.platform.router.quality = IT.clamp(0.55 + 0.1 * cur.v - (p.mode === 'fast' ? 0.06 : 0) + (p.mode === 'thorough' ? 0.04 : 0), 0.5, 0.97); }
      if (p.ref === 'cloudos') S.cloud.platform = true;
      IT.news(S, 'Software opgeleverd: ' + p.name + '.', 'good');
    } else if (p.kind === 'refactor') {
      S.software.debt = Math.max(0, (S.software.debt || 0) - 40); IT.news(S, 'Refactoring afgerond: technische schuld verlaagd.', 'good');
    } else if (p.kind === 'chip') IT.chipPhaseDone(S, p);
  };
  IT.applyTech = function (S, n, strength) {
    S.tech.has[n.id] = true;
    if (n.fx.mult) for (var k in n.fx.mult) S.tech.mult[k] = (S.tech.mult[k] || 1) * (1 + (n.fx.mult[k] - 1) * strength);
    if (n.fx.robotics) S.world.robotics = true;
    // tokenizer techs unlock implicitly
    if (n.id === 'arch_attn') { S.tech.has.tok_bpe = true; }
    if (n.id === 'arch_transformer') { S.tech.has.tok_sp = true; }
    if (n.id === 'arch_decoder') { S.tech.has.tok_byte = true; }
  };
  IT.announceSecret = function (S, id) {
    if (!S.tech.secret[id]) return { ok: false };
    delete S.tech.secret[id];
    var lead = S.comps.filter(function (c) { return !c.dead && c.tech && c.tech[id]; }).length === 0;
    S.rep.innovation = Math.min(100, S.rep.innovation + (lead ? 4 : 1));
    S.world.spill = (S.world.spill || 0) + 0.003;
    IT.news(S, S.company.name + ' onthult geheim onderzoek: ' + D.research.find(function (r) { return r.id === id; }).name + (lead ? ' — de industrie is verrast.' : '.'), 'good');
    return { ok: true };
  };
  // patents
  IT.patentCost = function (S, id) { var n = D.research.find(function (r) { return r.id === id; }); return 15000 + Math.sqrt(n.cost) * 600; };
  IT.filePatent = function (S, id) {
    if (!S.tech.has[id]) return { ok: false, msg: 'Nog niet ontwikkeld.' };
    if (S.patents.some(function (p) { return p.tech === id; })) return { ok: false, msg: 'Al gepatenteerd.' };
    var rival = S.comps.find(function (c) { return !c.dead && c.tech && c.tech[id]; });
    var c = IT.patentCost(S, id); if (S.cash < c) return { ok: false, msg: 'Kost ' + IT.eur(c) + '.' };
    IT.spend(S, 'legal', c);
    S.patents.push({ id: IT.uid(S, 'pt'), tech: id, filed: S.day, granted: S.day + 240, contested: !!rival && IT.chance(S, 0.4), lic: 0 });
    if (S.tech.secret[id]) { delete S.tech.secret[id]; }
    return { ok: true };
  };
  IT.licensePatent = function (S, p) {
    if (S.day < p.granted) return { ok: false, msg: 'Nog niet verleend.' };
    var n = D.research.find(function (r) { return r.id === p.tech; });
    var takers = S.comps.filter(function (c) { return !c.dead && c.sectors.indexOf('ai') >= 0 || c.sectors.indexOf('gpu') >= 0; }).length;
    var fee = Math.sqrt(n.cost) * 140 * (1 + S.founder.sk.neg / 100);
    p.lic = (p.lic || 0) + 1; p.fee = (p.fee || 0) + fee;
    S.world.spill = (S.world.spill || 0) + 0.001;
    return { ok: true, fee: fee, takers: takers };
  };

  // ---------- contracts ----------
  var contractKinds = [
    { k: 'model', w: 5, names: ['Spamfilter', 'Klantenservice-AI', 'Sentimentanalyse', 'Documentclassificatie', 'Beeldherkenningsmodel', 'Programmeerassistent', 'Vertaalmodel', 'Medisch triagemodel', 'Juridische zoekassistent', 'Fraudedetectie'] },
    { k: 'data', w: 2, names: ['Dataset opschonen', 'Datalevering', 'Annotatiepakket'] },
    { k: 'compute', w: 2, names: ['Servercapaciteit verhuren', 'Renderfarm', 'Trainingscluster huren'] },
    { k: 'optimize', w: 1.5, names: ['Model optimaliseren', 'Inferentiekosten verlagen'] },
    { k: 'consult', w: 1.5, names: ['AI-adviesopdracht', 'Workshop machine learning'] },
    { k: 'enterprise', w: 1, names: ['Enterprise-licentie', 'Overheidsopdracht', 'Meerjarige samenwerking'] }
  ];
  var catFor = { 'Spamfilter': 'lang', 'Klantenservice-AI': 'instruct', 'Sentimentanalyse': 'lang', 'Documentclassificatie': 'lang', 'Beeldherkenningsmodel': 'vision', 'Programmeerassistent': 'code', 'Vertaalmodel': 'lang', 'Medisch triagemodel': 'science', 'Juridische zoekassistent': 'reliab', 'Fraudedetectie': 'reason' };
  IT.companyScale = function (S) { return Math.max(1, (S.fin.revRun || 0) / 3000 + IT.staffCount(S) * 0.5 + S.rep.innovation / 10); };
  IT.genContracts = function (S) {
    var scale = IT.companyScale(S), y = IT.yearFrac(S.day);
    var best = IT.maxBy(S.models.filter(function (m) { return m.status === 'ready' || m.status === 'released'; }), function (m) { return m.skills.general; });
    S.contracts.offers = S.contracts.offers.filter(function (o) { return o.expires > S.day; });
    var n = 3 + Math.min(4, Math.floor(scale / 20)) - S.contracts.offers.length;
    for (var i = 0; i < n; i++) {
      var kd = IT.weighted(S, contractKinds, function (x) { return x.w * (x.k === 'enterprise' ? (S.rep.reliability > 40 && scale > 40 ? 1 : 0) : 1) * (x.k === 'compute' ? (S.systems.length ? 1 : 0.2) : 1); });
      var name = IT.pick(S, kd.names);
      var mag = Math.pow(10, 0.08 * (y - 2012)) * Math.pow(scale, 0.55) * (0.6 + IT.rnd(S));
      var o = { id: IT.uid(S, 'k'), kind: kd.k, name: name, client: IT.pick(S, ['Brightbank', 'MediCore', 'Logistix', 'Gemeente Noordstad', 'RetailHub', 'Telcon', 'Insura', 'EduNet', 'AgriData', 'Shipwise', 'NovaPharma', 'CityGrid']), expires: S.day + 30, deadline: 0, pay: 0, pen: 0 };
      if (kd.k === 'model') {
        var cat = catFor[name] || 'lang';
        // clients judge on a task-appropriate benchmark generation, not on the frontier one
        var gen = IT.clamp(Math.round(IT.rrange(S, -0.4, 0.9) + Math.log10(scale) * 0.8 + (y - 2012) * 0.08), 0, Math.max(0, IT.benchGen(S, cat) - 2));
        var bs = best ? (IT.scoreFor(S, best.skills[cat], cat, gen) || 0) : 25;
        var req = IT.clamp(Math.round(bs + IT.rrange(S, -15, 22)), 15, 97);
        if (!best) req = IT.rint(S, 20, 40);
        else if (scale < 15 && gen <= 1 && IT.chance(S, 0.4)) req = IT.clamp(Math.min(req, Math.round(bs - IT.rint(S, 1, 10))), 10, 97);
        o.cat = cat; o.req = req; o.gen = gen; o.deadline = IT.rint(S, 40, 150); o.pay = Math.round(1200 * mag * (1 + req / 50)); o.pen = Math.round(o.pay * 0.3);
        if (cat === 'vision') o.pay = Math.round(o.pay * 1.3);
      } else if (kd.k === 'data') {
        o.dom = IT.pick(S, ['text', 'code', 'science', 'business', 'multi']); o.tokens = Math.round(2e8 * Math.pow(10, 0.18 * (y - 2012)) * (0.5 + IT.rnd(S))); o.q = IT.clamp(0.55 + IT.rnd(S) * 0.3, 0.5, 0.9);
        o.deadline = IT.rint(S, 30, 90); o.pay = Math.round(o.tokens / 1e9 * 900 * mag * o.q + 600); o.pen = Math.round(o.pay * 0.25);
      } else if (kd.k === 'compute') {
        o.tflops = Math.round(4 * Math.pow(10, 0.3 * (y - 2012)) * (0.5 + IT.rnd(S) * 2)); o.days = IT.rint(S, 20, 120);
        o.pay = Math.round(o.tflops * o.days * 0.06 * (1 + (S.world.cloudIdx || 1)) / Math.pow(1.25, y - 2012) * 3); o.deadline = 14; o.pen = Math.round(o.pay * 0.4);
      } else if (kd.k === 'optimize') {
        o.cat = 'general'; o.gen = Math.max(0, IT.benchGen(S, 'general') - 1); var bs2 = best ? IT.scoreFor(S, best.skills.general, 'general', o.gen) || 0 : 20; o.req = IT.clamp(Math.round(bs2 - IT.rrange(S, 5, 25)), 10, 90);
        o.maxCost = best ? +((best.econ || IT.modelEcon(S, best)).costPerM * IT.rrange(S, 0.25, 0.7)).toPrecision(2) : 1;
        o.deadline = IT.rint(S, 40, 120); o.pay = Math.round(2500 * mag); o.pen = Math.round(o.pay * 0.3);
      } else if (kd.k === 'consult') {
        o.days = IT.rint(S, 5, 20); o.pay = Math.round(o.days * 260 * (1 + S.founder.sk.ai / 40) * Math.pow(1.03, y - 2012)); o.deadline = o.days + 30; o.pen = 0;
      } else {
        o.cat = 'reliab'; o.gen = Math.max(0, IT.benchGen(S, 'reliab') - 1); var bs3 = best ? IT.scoreFor(S, best.skills.reliab, 'reliab', o.gen) || 0 : 20; o.req = IT.clamp(Math.round(bs3 + IT.rrange(S, -10, 10)), 20, 95);
        o.months = IT.rint(S, 6, 36); o.monthly = Math.round(8000 * mag * (name === 'Overheidsopdracht' ? 2 : 1)); o.pay = o.monthly; o.deadline = 60; o.pen = Math.round(o.monthly * 3);
        o.needSec = name === 'Overheidsopdracht' ? 3 : 0;
      }
      S.contracts.offers.push(o);
    }
  };
  IT.acceptContract = function (S, o) {
    if (S.contracts.active.length >= 3 + Math.floor(IT.staffPower(S, 'sales') + IT.staffCount(S) / 15)) return { ok: false, msg: 'Te veel lopende opdrachten voor je team.' };
    if (o.needSec && IT.staffPower(S, 'sec') < o.needSec) return { ok: false, msg: 'Overheid eist een securityteam (power ≥ ' + o.needSec + ').' };
    o.accepted = S.day; o.due = S.day + o.deadline;
    S.contracts.offers = S.contracts.offers.filter(function (x) { return x !== o; });
    S.contracts.active.push(o);
    if (o.kind === 'consult') { o.prevTask = S.founder.task; S.founder.task = 'consult'; o.left = o.days; }
    IT.founderXp(S, 'neg', 1);
    return { ok: true };
  };
  IT.contractEligible = function (S, o) {
    if (o.kind === 'model' || o.kind === 'enterprise') return S.models.filter(function (m) { return (m.status === 'ready' || m.status === 'released') && m.skills && (IT.scoreFor(S, m.skills[o.cat], o.cat, o.gen) || 0) >= o.req; });
    if (o.kind === 'optimize') return S.models.filter(function (m) { return (m.status === 'ready' || m.status === 'released') && m.skills && (IT.scoreFor(S, m.skills.general, 'general', o.gen) || 0) >= o.req && (m.econ || IT.modelEcon(S, m)).costPerM <= o.maxCost; });
    if (o.kind === 'data') return S.datasets.filter(function (d) { return !d.busy && d.dom === o.dom && d.tokens >= o.tokens && d.q >= o.q; });
    if (o.kind === 'compute') return S.systems.filter(function (s) { return s.assign === 'idle' && IT.sysUsable(S, s); });
    return [];
  };
  IT.deliverContract = function (S, o, ids) {
    if (o.kind === 'compute') {
      var sys = ids.map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(function (s) { return s && s.assign === 'idle'; });
      var tf = IT.sum(sys, function (s) { return IT.sysFlops(S, s, 'fp32') / 1e12; });
      if (tf < o.tflops) return { ok: false, msg: 'Onvoldoende capaciteit: ' + tf.toFixed(1) + ' / ' + o.tflops + ' TFLOPS (FP32).' };
      sys.forEach(function (s) { s.assign = 'contract:' + o.id; });
      o.running = true; o.end = S.day + o.days; o.sys = sys.map(function (s) { return s.id; });
      return { ok: true };
    }
    var el = IT.contractEligible(S, o);
    var pick = el.find(function (x) { return x.id === ids[0]; });
    if (!pick) return { ok: false, msg: 'Voldoet niet aan de eisen.' };
    if (o.kind === 'enterprise') { o.running = true; o.model = pick.id; o.end = S.day + o.months * 30; o.nextPay = S.day + 30; IT.earn(S, 'contracts', o.monthly); return { ok: true }; }
    IT.earn(S, 'contracts', o.pay);
    S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; });
    S.contracts.done++;
    S.rep.reliability = Math.min(100, S.rep.reliability + 0.8); S.rep.satisfaction = Math.min(100, S.rep.satisfaction + 0.3);
    IT.founderXp(S, 'ai', 2);
    IT.news(S, 'Opdracht "' + o.name + '" opgeleverd aan ' + o.client + ': +' + IT.eur(o.pay) + '.', 'good');
    IT.milestone(S, 'contract', 'Eerste opdracht opgeleverd');
    return { ok: true };
  };
  IT.tickContracts = function (S) {
    S.contracts.active.slice().forEach(function (o) {
      if (o.kind === 'consult') {
        if (S.founder.task === 'consult') o.left -= 1;
        if (o.left <= 0) { IT.earn(S, 'contracts', o.pay); S.founder.task = o.prevTask || 'research'; S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; }); S.contracts.done++; IT.founderXp(S, 'ai', 3); IT.news(S, 'Consultancy afgerond: +' + IT.eur(o.pay) + '.', 'good'); return; }
      }
      if (o.running && o.kind === 'compute') {
        var sys = o.sys.map(function (id) { return S.systems.find(function (s) { return s.id === id; }); }).filter(Boolean);
        var tf = IT.sum(sys, function (s) { return IT.sysUsable(S, s) ? IT.sysFlops(S, s, 'fp32') / 1e12 : 0; });
        var frac = Math.min(1, tf / o.tflops);
        IT.earn(S, 'contracts', o.pay / o.days * frac);
        if (frac < 0.8 && IT.chance(S, 0.1)) { IT.spend(S, 'penalties', o.pay * 0.02); IT.news(S, 'SLA-boete voor ' + o.client + ': capaciteit onder contract.', 'bad'); }
        if (S.day >= o.end) { sys.forEach(function (s) { if (s.assign === 'contract:' + o.id) s.assign = 'idle'; }); S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; }); S.contracts.done++; IT.news(S, 'Computecontract met ' + o.client + ' afgerond.', 'good'); }
        return;
      }
      if (o.running && o.kind === 'enterprise') {
        if (S.day >= o.nextPay) {
          o.nextPay += 30;
          var m = S.models.find(function (x) { return x.id === o.model; });
          var ok = m && m.status !== 'retired' && (S.platform.failPaid || 0) < 0.05;
          if (ok) IT.earn(S, 'contracts', o.monthly); else { IT.spend(S, 'penalties', o.monthly * 0.5); IT.news(S, 'SLA geschonden bij ' + o.client + ' (beschikbaarheid/model).', 'bad'); }
        }
        if (S.day >= o.end) { S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; }); S.contracts.done++; IT.news(S, 'Meerjarig contract met ' + o.client + ' afgelopen.', 'info'); }
        return;
      }
      if (!o.running && S.day > o.due) {
        IT.spend(S, 'penalties', o.pen);
        S.contracts.active = S.contracts.active.filter(function (x) { return x !== o; });
        S.contracts.failed++;
        S.rep.reliability = Math.max(0, S.rep.reliability - 3);
        IT.news(S, 'Deadline gemist voor "' + o.name + '": boete ' + IT.eur(o.pen) + '.', 'bad');
      }
    });
  };

  // ---------- finance ----------
  IT.creditLimit = function (S) {
    var assets = IT.totalAssets(S) - S.cash;
    return Math.max(4000, (S.fin.revRun || 0) * 12 * 0.4 + assets * 0.35) * Math.pow(S.fin.credit / 700, 2.2) - IT.sum(S.fin.loans, function (l) { return l.bal; });
  };
  IT.loanRate = function (S, months) { return (S.world.rate + 0.025 + Math.max(0, 760 - S.fin.credit) / 100 * 0.022 + (months > 36 ? 0.01 : 0)) * S.diff.rate * (1 - S.founder.sk.fin / 600); };
  IT.takeLoan = function (S, amount, months) {
    amount = Math.round(amount); months = months | 0;
    if (amount <= 0) return { ok: false, msg: 'Bedrag ongeldig.' };
    if (amount > IT.creditLimit(S)) return { ok: false, msg: 'Boven je kredietlimiet (' + IT.eur(IT.creditLimit(S)) + ').' };
    var r = IT.loanRate(S, months), mr = r / 12;
    var pay = amount * mr / (1 - Math.pow(1 + mr, -months));
    S.fin.loans.push({ id: IT.uid(S, 'l'), amt: amount, bal: amount, rate: r, months: months, left: months, pay: pay, missed: 0, taken: S.day });
    S.cash += amount;
    IT.founderXp(S, 'fin', 2);
    return { ok: true, pay: pay, rate: r };
  };
  IT.repayLoan = function (S, l, amt) {
    amt = Math.min(amt == null ? l.bal : amt, l.bal, Math.max(0, S.cash));
    if (amt <= 0) return { ok: false, msg: 'Onvoldoende saldo.' };
    S.cash -= amt; l.bal -= amt; S.fin.m.principal = (S.fin.m.principal || 0) + amt;
    if (l.bal < 1) { S.fin.loans = S.fin.loans.filter(function (x) { return x !== l; }); S.fin.credit = Math.min(850, S.fin.credit + 15); IT.news(S, 'Lening volledig afgelost.', 'good'); }
    else if (l.left > 0) { var mr = l.rate / 12; l.pay = l.bal * mr / (1 - Math.pow(1 + mr, -l.left)); }
    return { ok: true };
  };
  IT.totalAssets = function (S) {
    var hw = IT.sum(S.systems, function (s) { return s.book; });
    var b = IT.sum(S.buildings, function (x) { return x.book || 0; }) + IT.sum(S.buildings, function (x) { return x.deposit || 0; });
    var fabs = IT.sum(S.fabs, function (f) { return f.book || 0; });
    var inv = IT.inventoryValue ? IT.inventoryValue(S) : 0;
    var subs = IT.sum(S.comps.filter(function (c) { return c.owner === 'player' && !c.dead; }), function (c) { return c.val * 0.6; });
    return S.cash + hw + b + fabs + inv + subs + IT.sum(S.datasets, function (d) { return IT.datasetValue(S, d) * 0.3; });
  };
  IT.liabilities = function (S) { return IT.sum(S.fin.loans, function (l) { return l.bal; }) + Math.max(0, S.fin.taxDue || 0) + Math.max(0, -S.cash); };
  IT.valuation = function (S) {
    var f = S.fin;
    if (f.public) return f.price * f.shares;
    var run = (f.revRun || 0) * 12;
    var growth = IT.clamp(f.growth || 0, -0.5, 3);
    var margin = run > 0 ? IT.clamp((f.profitRun || 0) * 12 / run, -1, 0.6) : 0;
    var mult = IT.clamp(3 + growth * 8 + S.world.hype * 6 + margin * 6 + S.rep.innovation / 25, 1, 45);
    var tech = IT.sum(Object.keys(S.tech.has), function (id) { var n = D.research.find(function (r) { return r.id === id; }); return n ? n.cost * 6 : 0; });
    var mdl = IT.sum(S.models.filter(function (m) { return m.status === 'released'; }), function (m) { return Math.pow(10, 3.5 + m.skills.general * 2.5); });
    return Math.max(0, IT.totalAssets(S) - IT.liabilities(S) + run * mult + tech + mdl + IT.sum(S.platform.tiers || [], function () { return 0; }));
  };
  IT.founderShare = function (S) { return S.fin.founderShares / S.fin.shares; };

  IT.tickFinanceDaily = function (S) {
    var f = S.fin;
    if (S.cash < 0) {
      f.negDays = (f.negDays || 0) + 1;
      if (!S.flags.noBankrupt || S.cash > -1e8) IT.spend(S, 'interest', -S.cash * 0.18 / 365);
      if (f.negDays === 1) IT.alert(S, 'Negatief saldo! Activeer het noodplan of zoek financiering.', 'bad');
      var lim = { casual: 120, normal: 60, realistic: 40, hardcore: 25 }[S.diffName] || 60;
      if (S.diffName === 'custom') lim = 60;
      if (f.negDays > lim || S.cash < -Math.max(20000, IT.totalAssets(S) * 0.5 + 20000)) IT.bankrupt(S, 'Langdurig negatief saldo: de bank heeft het faillissement aangevraagd.');
    } else f.negDays = 0;
    f.daily.push(Math.round(S.cash)); if (f.daily.length > 180) f.daily.shift();
    if (f.public) IT.tickStock(S);
  };
  IT.bankrupt = function (S, why) {
    if (S.flags.gameOver || S.flags.noBankrupt) return;
    S.flags.gameOver = { d: S.day, why: why, kind: 'bankrupt' };
    S.history.push({ d: S.day, t: 'Faillissement: ' + why });
    IT.news(S, 'FAILLISSEMENT: ' + why, 'bad');
  };
  IT.monthClose = function (S) {
    var f = S.fin, m = f.m;
    // loans
    f.loans.slice().forEach(function (l) {
      var interest = l.bal * l.rate / 12;
      var principal = Math.min(l.bal, l.pay - interest);
      if (S.cash >= l.pay) {
        IT.spend(S, 'interest', interest); S.cash -= principal; m.principal = (m.principal || 0) + principal; l.bal -= principal; l.left--; l.missed = 0;
        if (l.bal < 1 || l.left <= 0) { S.fin.loans = S.fin.loans.filter(function (x) { return x !== l; }); f.credit = Math.min(850, f.credit + 20); IT.news(S, 'Lening afgelost.', 'good'); }
      } else {
        l.missed++; f.credit = Math.max(300, f.credit - 70); l.bal += interest + l.pay * 0.05;
        IT.news(S, 'Leningtermijn gemist! Kredietscore daalt.', 'bad');
        if (l.missed >= 3) IT.bankrupt(S, 'Wanbetaling op een lening (3 termijnen gemist).');
      }
    });
    var dep = IT.monthlyDepreciation(S);
    var rev = IT.sum(Object.values(m.rev)), cost = IT.sum(Object.values(m.cost));
    var ebit = rev - cost - dep;
    f.quarterProfit = (f.quarterProfit || 0) + ebit;
    var mon = IT.dateOf(S.day).getUTCMonth();
    var taxPaid = 0;
    if (mon % 3 === 0) {
      var q = f.quarterProfit; f.quarterProfit = 0;
      if (q < 0) f.lossCarry = (f.lossCarry || 0) - q;
      else { var taxable = Math.max(0, q - (f.lossCarry || 0)); f.lossCarry = Math.max(0, (f.lossCarry || 0) - q); taxPaid = taxable * IT.hqLoc(S).tax * (1 - S.founder.sk.fin / 800) * (1 - Math.min(0.3, IT.staffPower(S, 'fin') * 0.02)); IT.spend(S, 'tax', taxPaid); }
      if (f.public) IT.quarterEarnings(S, q);
    }
    var hist = { d: S.day - 1, rev: rev, cost: cost + taxPaid, dep: dep, profit: rev - cost - dep - taxPaid, cash: S.cash, revCat: m.rev, costCat: m.cost, capex: m.capex || 0, val: 0, users: S.platform.stats ? S.platform.stats.users : 0 };
    f.hist.push(hist); if (f.hist.length > 600) f.hist.splice(0, f.hist.length - 600);
    var last3 = f.hist.slice(-3), prev3 = f.hist.slice(-15, -12);
    f.revRun = IT.sum(last3, function (h) { return h.rev; }) / Math.max(1, last3.length);
    f.profitRun = IT.sum(last3, function (h) { return h.profit; }) / Math.max(1, last3.length);
    var prevRun = prev3.length ? IT.sum(prev3, function (h) { return h.rev; }) / prev3.length : 0;
    f.growth = prevRun > 1000 ? f.revRun / prevRun - 1 : (f.revRun > 2000 ? 1 : 0);
    f.val = IT.valuation(S); hist.val = f.val;
    f.m = { rev: {}, cost: {} };
    // credit drifts toward fundamentals
    var health = (S.cash > 0 ? 30 : -60) + (f.profitRun > 0 ? 30 : -20) + Math.min(60, Math.log10(1 + f.revRun) * 10);
    f.credit = IT.clamp(IT.lerp(f.credit, 580 + health, 0.06), 300, 850);
    S.rep.financial = IT.lerp(S.rep.financial, IT.clamp(50 + (f.profitRun > 0 ? 20 : -15) + (S.cash > 0 ? 10 : -30) + (f.credit - 600) / 8, 0, 100), 0.15);
    IT.boardMonthly(S);
    IT.genInvestorOffers(S);
  };

  // ---------- investors ----------
  IT.roundNames = ['Pre-seed', 'Seed', 'Series A', 'Series B', 'Series C', 'Series D', 'Series E', 'Late stage'];
  IT.genInvestorOffers = function (S) {
    var f = S.fin; if (f.public) { f.offers = []; return; }
    f.offers = (f.offers || []).filter(function (o) { return o.exp > S.day; });
    if (f.offers.length >= 2) return;
    var r = f.rounds.length;
    var users = S.platform.stats ? S.platform.stats.users : 0;
    var traction = Math.max(f.revRun || 0, users * 0.3, S.models.some(function (m) { return m.status === 'released'; }) ? 800 : 0, S.contracts.done * 300);
    var need = [500, 5000, 80000, 800000, 4e6, 2e7, 6e7, 1.5e8][Math.min(7, r)];
    if (traction < need * (0.7 + IT.rnd(S) * 0.6)) return;
    if (!IT.chance(S, 0.35 + S.world.hype * 0.4)) return;
    var val = Math.max(IT.valuation(S), traction * 12 * (4 + S.world.hype * 10)) * (0.7 + IT.rnd(S) * 0.6);
    var pct = IT.clamp(0.1 + IT.rnd(S) * 0.15, 0.08, 0.28);
    var amt = val * pct / (1 - pct);
    var names = ['Sequoia Pines Capital', 'Blue Harbor Ventures', 'Atlas Growth', 'Northwind Partners', 'Lighthouse Fund', 'Quantum Leap VC', 'Meridian Sovereign Fund', 'Founders Circle'];
    f.offers.push({ id: IT.uid(S, 'io'), round: IT.roundNames[Math.min(7, r)], investor: IT.pick(S, names), amount: Math.round(amt), pre: Math.round(val), pct: pct, board: r >= 1 && IT.chance(S, 0.7), target: 0.6 + IT.rnd(S) * 1.2, exp: S.day + 45 });
  };
  IT.acceptInvestment = function (S, o) {
    var f = S.fin;
    var price = o.pre / f.shares;
    var newShares = Math.round(o.amount / price);
    f.shares += newShares;
    f.investors.push({ name: o.investor, shares: newShares, round: o.round, board: o.board, target: o.target, day: S.day });
    if (o.board) f.boardSeats++;
    S.cash += o.amount; f.m.equityIn = (f.m.equityIn || 0) + o.amount;
    f.rounds.push({ name: o.round, amount: o.amount, pre: o.pre, d: S.day, investor: o.investor });
    f.offers = f.offers.filter(function (x) { return x !== o; });
    f.boardConf = Math.max(f.boardConf, 65);
    S.rep.financial = Math.min(100, S.rep.financial + 4);
    IT.founderXp(S, 'fin', 5); IT.founderXp(S, 'neg', 3);
    IT.news(S, o.investor + ' investeert ' + IT.eur(o.amount) + ' (' + o.round + ', pre-money ' + IT.eur(o.pre) + ').', 'good');
    IT.milestone(S, 'invest', 'Eerste investeringsronde: ' + o.round);
    return { ok: true };
  };
  IT.negotiateInvestment = function (S, o, bump) {
    var p = IT.clamp(Math.exp(-bump * 4) * (0.7 + S.founder.sk.neg / 150) * (0.6 + S.world.hype * 0.6), 0.03, 0.95);
    IT.founderXp(S, 'neg', 2);
    if (IT.chance(S, p)) { o.pre = Math.round(o.pre * (1 + bump)); o.amount = Math.round(o.pre * o.pct / (1 - o.pct)); o.negotiated = true; return { ok: true, msg: 'Akkoord! Nieuwe pre-money: ' + IT.eur(o.pre) + '.' }; }
    S.fin.offers = S.fin.offers.filter(function (x) { return x !== o; });
    return { ok: false, msg: o.investor + ' trekt zich terug (kans was ' + IT.pct(p) + ').' };
  };
  IT.boardMonthly = function (S) {
    var f = S.fin; if (!f.boardSeats) return;
    var invs = f.investors.filter(function (i) { return i.board; });
    var target = IT.sum(invs, function (i) { return i.target; }) / Math.max(1, invs.length);
    var perf = (f.growth || 0) - target / 4 + (f.profitRun > 0 ? 0.1 : -0.05) + (S.cash > 0 ? 0.05 : -0.3);
    f.boardConf = IT.clamp(f.boardConf + perf * 12 - (S.flags.scandal && S.day - S.flags.scandal < 60 ? 6 : 0), 0, 100);
    if (f.boardConf < 25 && IT.chance(S, 0.3)) IT.news(S, 'De raad van bestuur is ontevreden en eist een winstgevender koers.', 'warn');
    if (f.boardConf < 12 && IT.founderShare(S) < 0.5) {
      if (S.diff.board === 'hard') {
        S.flags.gameOver = { d: S.day, why: 'De raad van bestuur heeft je ontslagen als CEO.', kind: 'fired' };
        S.history.push({ d: S.day, t: 'Ontslagen als CEO door de raad van bestuur.' });
        IT.news(S, 'Je bent ontslagen als CEO door de raad van bestuur.', 'bad');
      } else if (S.diff.board === 'soft' && !S.flags.boardForced) {
        S.flags.boardForced = S.day; S.platform.marketing *= 0.5;
        S.projects.forEach(function (p) { if (p.kind === 'research' && p.prio > 1) p.prio--; });
        f.boardConf = 30;
        IT.news(S, 'De raad dwingt bezuinigingen af: marketing gehalveerd, onderzoek minder prioriteit.', 'bad');
      }
    }
  };
  // ---------- stock market ----------
  IT.canIPO = function (S) {
    var f = S.fin, r = [];
    if (f.public) r.push('Al beursgenoteerd.');
    if (IT.valuation(S) < 1.5e9) r.push('Waardering ≥ €1,5 mld (nu ' + IT.eur(IT.valuation(S)) + ').');
    if ((f.revRun || 0) * 12 < 8e7) r.push('Jaaromzet ≥ €80 mln.');
    if (S.day < 4 * 365) r.push('Bedrijf moet ≥ 4 jaar bestaan.');
    if (S.cash < 2e6) r.push('€2 mln saldo voor IPO-kosten.');
    return r;
  };
  IT.doIPO = function (S) {
    var r = IT.canIPO(S); if (r.length) return { ok: false, msg: r[0] };
    var f = S.fin, val = IT.valuation(S) * (0.85 + S.world.hype * 0.4);
    var newShares = Math.round(f.shares * 0.18);
    var price = val / f.shares;
    var raised = newShares * price;
    IT.spend(S, 'fees', raised * 0.05);
    f.shares += newShares; f.public = true; f.price = price; f.ipoDay = S.day; f.ipoPrice = price; f.priceHist = [price]; f.expEPS = 0;
    S.cash += raised; f.m.equityIn = (f.m.equityIn || 0) + raised;
    IT.news(S, S.company.name + ' gaat naar de beurs! Opbrengst ' + IT.eur(raised) + ', marktkapitalisatie ' + IT.eur(price * f.shares) + '.', 'good');
    IT.milestone(S, 'ipo', 'Beursgang');
    return { ok: true, raised: raised };
  };
  IT.fundamentalPrice = function (S) {
    var f = S.fin, run = (f.revRun || 0) * 12, prof = (f.profitRun || 0) * 12;
    var v = run * IT.clamp(3 + (f.growth || 0) * 10 + S.world.hype * 5, 1, 30) + Math.max(0, prof) * 12 + IT.totalAssets(S) * 0.5 - IT.liabilities(S);
    return Math.max(0.01, v / f.shares);
  };
  IT.tickStock = function (S) {
    var f = S.fin, fund = IT.fundamentalPrice(S);
    var drift = Math.log(fund / f.price) * 0.01 + (S.world.marketMood || 0) * 0.002;
    f.price = Math.max(0.01, f.price * Math.exp(drift + IT.gauss(S) * 0.018 * (S.world.vol || 1)));
    if (S.day % 7 === 0) { f.priceHist.push(f.price); if (f.priceHist.length > 260) f.priceHist.shift(); }
  };
  IT.quarterEarnings = function (S, q) {
    var f = S.fin, exp = f.expProfit == null ? q : f.expProfit;
    var surprise = (q - exp) / Math.max(1e5, Math.abs(exp));
    f.price *= Math.exp(IT.clamp(surprise * 0.12, -0.25, 0.25));
    f.expProfit = q * (1 + Math.max(0, f.growth || 0) * 0.5);
    f.investorConf = IT.clamp((f.investorConf || 60) + surprise * 15, 0, 100);
    IT.news(S, 'Kwartaalcijfers: winst ' + IT.eur(q) + ' vs verwachting ' + IT.eur(exp) + ' → aandeel ' + (surprise >= 0 ? '+' : '') + IT.pct(IT.clamp(surprise * 0.12, -0.25, 0.25)) + '.', surprise >= 0 ? 'good' : 'bad');
    if (f.dividend > 0) { var pay = f.dividend * f.shares; if (S.cash > pay) { S.cash -= pay; f.m.dividends = (f.m.dividends || 0) + pay; var own = f.dividend * f.founderShares; S.founder.wealth = (S.founder.wealth || 0) + own; f.price *= 1.005; } }
  };
  IT.buyback = function (S, amount) {
    var f = S.fin; if (!f.public) return { ok: false, msg: 'Alleen na beursgang.' };
    if (S.cash < amount) return { ok: false, msg: 'Onvoldoende saldo.' };
    var px = f.price * 1.03, n = Math.min(Math.floor(amount / px), f.shares - f.founderShares - 1);
    S.cash -= n * px; f.shares -= n; f.price *= 1 + n / f.shares * 0.5; f.m.buyback = (f.m.buyback || 0) + n * px;
    return { ok: true, n: n };
  };
  IT.issueShares = function (S, pct) {
    var f = S.fin; if (!f.public) return { ok: false, msg: 'Alleen na beursgang.' };
    var n = Math.round(f.shares * pct), px = f.price * 0.96;
    f.shares += n; S.cash += n * px; f.m.equityIn = (f.m.equityIn || 0) + n * px; f.price *= 1 - pct * 0.6;
    return { ok: true, raised: n * px };
  };

  // ---------- acquisitions ----------
  IT.acqPrice = function (S, c) { return Math.max(1e5, c.val * 1.35); };
  IT.acquire = function (S, c, integrate) {
    if (c.dead || c.owner === 'player') return { ok: false, msg: 'Niet beschikbaar.' };
    var price = IT.acqPrice(S, c);
    if (S.cash < price) return { ok: false, msg: 'Overname kost ' + IT.eur(price) + '.' };
    IT.capex(S, price);
    c.owner = 'player'; c.acquired = S.day;
    var integ = price * 0.08; IT.spend(S, 'integration', integ);
    // talent & technology transfer
    var heads = Math.round(Math.min(2000, c.staff || 20));
    [['res', 0.3], ['ml', 0.2], ['sw', 0.3], ['hw', c.sectors.indexOf('gpu') >= 0 ? 0.3 : 0.05], ['sales', 0.1]].forEach(function (r) { var n = Math.round(heads * r[1]); if (n > 0) S.staff.push({ id: IT.uid(S, 'e'), name: c.name + ' ' + IT.roleName(r[0]), role: r[0], skill: 45 + c.strength * 10, exp: 5, sal: IT.marketSalary(S, r[0], 50), morale: 45, loyalty: 25, count: n, rare: false, trait: 'Overgenomen', hired: S.day }); });
    var gained = [];
    D.research.forEach(function (n) { if (!S.tech.has[n.id] && c.techLevel >= n.yr - 2012 + 1 && n.pre.every(function (p) { return S.tech.has[p]; }) && gained.length < 4) { IT.applyTech(S, n, 1); gained.push(n.name); } });
    if (integrate && S.platform.founded) {
      var tot = IT.sum(Object.values(c.users || {}));
      var t = S.platform.tiers.find(function (x) { return x.price > 0; }) || S.platform.tiers[0];
      if (t) D.segments.forEach(function (sg) { S.platform.aware[sg.id] = Math.min(0.98, (S.platform.aware[sg.id] || 0) + 0.15); });
      c.dead = true; c.integrated = true; c.users = {}; S._coCache = null;
      IT.news(S, S.company.name + ' integreert ' + c.name + ': ' + IT.fmtNum(tot) + ' gebruikers migreren.', 'good');
    } else IT.news(S, S.company.name + ' neemt ' + c.name + ' over voor ' + IT.eur(price) + '. Het wordt een dochterbedrijf.', 'good');
    S.staff.forEach(function (e) { e.morale = Math.max(0, e.morale - 3); });
    IT.milestone(S, 'acq', 'Eerste overname: ' + c.name);
    return { ok: true, gained: gained };
  };

  // ---------- emergency plan ----------
  IT.emergency = function (S, action) {
    var r = { ok: true, msg: '' };
    switch (action) {
      case 'layoff':
        var n0 = IT.staffCount(S);
        S.staff.slice().forEach(function (e) { var k = Math.ceil(e.count * 0.3); if (e.count === 1 && IT.chance(S, 0.7)) return; IT.fire(S, e, k); });
        r.msg = (n0 - IT.staffCount(S)) + ' medewerkers ontslagen.'; break;
      case 'sellhw':
        var v = 0; S.systems.filter(function (s) { return s.assign === 'idle'; }).forEach(function (s) { var x = IT.sellSystem(S, s); if (x.ok) v += x.value; });
        r.msg = 'Ongebruikte hardware verkocht voor ' + IT.eur(v) + '.'; break;
      case 'stopresearch': S.projects.forEach(function (p) { if (p.kind === 'research') p.paused = true; }); r.msg = 'Alle onderzoek gepauzeerd.'; break;
      case 'raiseprices': S.platform.tiers.forEach(function (t) { t.price = Math.round(t.price * 1.25 * 100) / 100; }); S.rep.satisfaction = Math.max(0, S.rep.satisfaction - 4); r.msg = 'Abonnementsprijzen +25%.'; break;
      case 'cutmkt': S.platform.marketing = 0; r.msg = 'Marketingbudget naar nul.'; break;
      case 'distress':
        var f = S.fin, val = Math.max(20000, IT.valuation(S) * 0.35), amt = Math.max(15000, val * 0.4);
        IT.acceptInvestment(S, { id: 'x', round: 'Noodfinanciering', investor: 'Vulture Capital Partners', amount: Math.round(amt), pre: Math.round(val), pct: 0.4, board: true, target: 1.5, exp: S.day + 1 });
        f.boardConf = 40; r.msg = 'Noodfinanciering: ' + IT.eur(amt) + ' tegen zware verwatering.'; break;
      case 'restructure':
        if (!S.fin.loans.length) return { ok: false, msg: 'Geen schulden om te herstructureren.' };
        S.fin.loans.forEach(function (l) { l.left += 24; l.rate += 0.02; var mr = l.rate / 12; l.pay = l.bal * mr / (1 - Math.pow(1 + mr, -l.left)); l.missed = 0; });
        S.fin.credit = Math.max(300, S.fin.credit - 90); r.msg = 'Schulden geherstructureerd: lagere termijnen, hogere rente.'; break;
      case 'closedc':
        var dc = S.buildings.filter(function (b) { return b.type === 'dc'; }).pop();
        if (!dc) return { ok: false, msg: 'Geen datacenter.' };
        S.systems.filter(function (s) { return s.bld === dc.id; }).forEach(function (s) { s.assign = 'idle'; IT.sellSystem(S, s); });
        var sale = (dc.book || 0) * 0.45; S.cash += sale; S.buildings = S.buildings.filter(function (b) { return b !== dc; });
        r.msg = 'Datacenter verkocht voor ' + IT.eur(sale) + '.'; break;
    }
    IT.news(S, 'Noodplan: ' + r.msg, 'warn');
    return r;
  };

  // ---------- security ----------
  IT.secLevel = function (S) { var s = S.security; return IT.staffPower(S, 'sec') * 0.5 + (s.access ? 1 : 0) + (s.audit ? 1 : 0) + (s.infra ? 1.5 : 0); };
  IT.tickSecurity = function (S) {
    var size = Math.log10(10 + IT.staffCount(S) * 10 + (S.platform.stats ? S.platform.stats.users : 0));
    var p = 0.0008 * size * S.diff.events / (1 + IT.secLevel(S));
    if (!IT.chance(S, p)) return;
    var kind = IT.pick(S, ['leak', 'breach', 'theft', 'insider', 'plans']);
    if (kind === 'breach' && S.platform.founded) {
      var fine = Math.min(5e8, (S.platform.stats.users || 0) * 0.5 + 5000) * S.world.regulation;
      IT.spend(S, 'legal', fine); S.rep.reliability = Math.max(0, S.rep.reliability - 8); S.rep.satisfaction = Math.max(0, S.rep.satisfaction - 5); S.flags.scandal = S.day;
      IT.news(S, 'Datalek bij ' + S.platform.name + ': boete en schadeclaims ' + IT.eur(fine) + '.', 'bad');
    } else if (kind === 'theft' || kind === 'insider') {
      var sec = Object.keys(S.tech.secret);
      var c = IT.pick(S, S.comps.filter(function (x) { return !x.dead && x.sectors.indexOf('ai') >= 0; }));
      if (sec.length && c) { var id = IT.pick(S, sec); delete S.tech.secret[id]; c.techLevel += 0.3; IT.news(S, (kind === 'insider' ? 'Een vertrekkende medewerker nam' : 'Bij een beveiligingsincident lekte') + ' vertrouwelijk onderzoek naar ' + c.name + '.', 'bad'); }
      else if (c) { c.techLevel += 0.1; IT.news(S, 'Beveiligingsincident: onderzoeksresultaten mogelijk gestolen.', 'bad'); }
    } else if (kind === 'plans') {
      S.comps.forEach(function (c) { if (!c.dead) c.alert = (c.alert || 0) + 0.3; });
      IT.news(S, 'Uitgelekte productplannen: concurrenten zijn gewaarschuwd.', 'warn');
    } else {
      var lost = S.datasets.length && !S.security.backups ? IT.pick(S, S.datasets) : null;
      if (lost) { S.datasets = S.datasets.filter(function (d) { return d !== lost; }); IT.news(S, 'Beveiligingsincident zonder back-ups: dataset "' + lost.name + '" verloren.', 'bad'); }
      else IT.news(S, 'Beveiligingsincident ingedamd' + (S.security.backups ? ' dankzij back-ups.' : '.'), 'info');
    }
  };
  IT.secCosts = { access: 1500, audit: 4000, infra: 12000, backups: 800 };
  IT.monthlySecurity = function (S) { for (var k in IT.secCosts) if (S.security[k]) IT.spend(S, 'security', IT.secCosts[k] * Math.max(1, Math.sqrt(IT.staffCount(S) / 10))); };
})();
