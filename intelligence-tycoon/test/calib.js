const IT = require('./load')();
const S = IT.newGame({ name: 'Calib', seed: 7 });
for (let y = 2012; y <= (+process.argv[2]||2032); y++) {
  IT.advance(S, IT.dayOfYear(y+1) - S.day);
  const ai = S.comps.filter(c => !c.dead && c.model);
  const best = ai.sort((a,b)=>IT.perceived(S,b.model)-IT.perceived(S,a.model))[0];
  console.log(y, 'frontierQ', S.world.frontierQ.toFixed(2), 'hype', S.world.hype.toFixed(2), 'adoptCons', S.world.adopt.consumer.toFixed(3), 'dev', S.world.adopt.dev.toFixed(2),
   best ? `${best.name} tl${best.techLevel.toFixed(1)} N=${IT.fmtParams(best.model.params)} gen=${best.model.skills.general.toFixed(2)} score=${IT.modelOverall(S,best.model).toFixed(0)} fleet=${IT.fmtFlops(best.fleet)} cash=${IT.eur(best.cash)} rev/m=${IT.eur(best.rev)} plus=${best.tiers&&best.tiers[1]?best.tiers[1].price:'-'}` : '', 'gens', JSON.stringify(S.bench.gen).slice(0,80), 'api', S.world.apiRef.toFixed(2));
}
const tot = {}; S.comps.forEach(c=>{ tot[c.name] = Math.round(Object.values(c.users).reduce((a,b)=>a+b,0)); });
console.log(tot);
const IT2 = IT; 
IT.D.segments.forEach(sg => { let s = 0; S.comps.forEach(c => { for (const k in c.users) if (k.startsWith(sg.id+':')) s += c.users[k]; }); console.log(sg.id, 'tam', IT.fmtNum(IT.segTAM(S, sg)), 'comps', IT.fmtNum(s)); });
