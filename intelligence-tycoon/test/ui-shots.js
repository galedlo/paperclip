// Screenshots of key screens in a mid-game state (for visual review).
const open = require('./ui');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('text=Start in januari');
  await page.click('.tut >> text=Overslaan');
  await page.evaluate(() => {
    const S = UI.S; IT.debug.cash(S, 3e8); IT.debug.allResearch(S); IT.advance(S, IT.dayOfYear(2023) - S.day);
    const tpl = IT.templates(S).filter(x => x.rack)[0]; S.buildings.push({ id: 'lab1', type: 'lab', loc: 'nl', name: 'Lab Nederland', rent: 30000 });
    const ids = []; for (let i = 0; i < 6; i++) { const r = IT.buildSystem(S, tpl.spec, 'lab1'); if (r.ok) ids.push(r.sys.id); }
    IT.advance(S, 60);
    S.dataMarket.slice(0, 5).forEach(o => IT.buyDataset(S, o));
    const d = IT.defaultDesign(S); d.layers = 24; d.hidden = 2048; d.heads = 16; d.ctx = 4096; d.prec = 'bf16';
    const t = IT.defaultTrain(S); t.datasets = S.datasets.map(x => x.id); t.systems = ids; t.accum = 8; t.ckptAct = true; t.par.zero = true; t.lr = IT.lrOpt(IT.designStats(S, d).active, 'adamw'); t.epochs = 0.2;
    IT.startTraining(S, d, t); IT.advance(S, 40);
    const m = S.models.find(x => x.status === 'ready'); if (m) { IT.releaseModel(S, m, 'full', 1e5); IT.foundPlatform(S, 'Nova Chat'); IT.launchApi(S); }
    S.systems.forEach(s => { if (s.assign === 'idle') s.assign = 'infer'; }); S.platform.marketing = 30000; IT.advance(S, 60);
    UI.refresh();
  });
  const shots = [['Overzicht', null, 'home'], ['Product', 'Abonnementen', 'tiers'], ['AI', 'Ontwerp', 'design'], ['Infra', 'Systemen', 'systems'], ['Bedrijf', 'Financiën', 'finance']];
  for (const [nav, sub, name] of shots) {
    await page.click(`.nav >> text=${nav}`);
    if (sub) await page.click(`.subtabs >> text=${sub}`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `test/shot-${name}.png` });
  }
  console.log('errors', errors);
  await browser.close();
})();
