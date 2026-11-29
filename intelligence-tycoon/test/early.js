const IT = require('./load')();
const S = IT.newGame({ name: 'Bot', seed: 3 });
const log = (...a) => console.log(IT.fmtDate(S.day), IT.eur(S.cash), ...a);
console.log(IT.startResearch(S, 'arch_lstm'));
// first model: RNN right away on starting PC
const d = IT.defaultDesign(S); d.arch='rnn'; d.layers=2; d.hidden=256; d.ctx=128; d.vocab=10000; d.tok='word';
const t = IT.defaultTrain(S); t.datasets=[S.datasets[0].id]; t.systems=[S.systems[0].id]; t.opt='mom'; t.lr=0.03; t.batch=16384; t.epochs=2;
let e = IT.estimateTraining(S, d, t);
log('est', IT.fmtParams(e.params), 'mem', e.memGpu.toFixed(2), 'days', e.days.toFixed(1), 'mfu', e.mfu.toFixed(3), 'predCap', e.predCap.toFixed(2), 'risk', e.risk.toFixed(2), e.err, e.warn);
log(JSON.stringify(IT.startTraining(S, d, t).ok));
for (let i=0;i<120;i++){ IT.tick(S);
  const ready = S.models.find(m=>m.status==='ready');
  if (ready && !ready.logged){ ready.logged=1; log('ready', ready.name, 'overall', IT.modelOverall(S,ready).toFixed(1), JSON.stringify(IT.modelScores(S,ready)).slice(0,200)); }
}
log('research', JSON.stringify(S.projects.map(p=>[p.name,p.done.toFixed(1),p.need])));
log('contracts', S.contracts.offers.map(o=>`${o.kind}:${o.name} ${o.cat||''}>=${o.req||''} €${o.pay}`).join(' | '));
log('tech', Object.keys(S.tech.has));
