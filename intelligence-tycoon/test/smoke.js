const IT = require('./load')();
const S = IT.newGame({ name: 'Test', seed: 42 });
console.log('cash', S.cash, 'day', S.day, IT.fmtDate(S.day));
let t0 = Date.now();
IT.advance(S, 365*3);
console.log('3y ms', Date.now()-t0, IT.fmtDate(S.day), 'cash', IT.eur(S.cash), 'frontier', S.world.frontierQ.toFixed(3));
S.comps.forEach(c => console.log(c.name, c.alive, c.techLevel.toFixed(2), c.model ? c.model.name + ' ' + IT.modelOverall(S,c.model).toFixed(1) : '-', IT.eur(c.cash)));
