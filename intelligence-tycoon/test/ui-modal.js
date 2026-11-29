// Checks that a long modal (subscription editor) keeps its footer buttons on screen on a phone.
const open = require('./ui');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('text=Start in januari');
  await page.click('.tut >> text=Overslaan');
  await page.evaluate(() => {
    const S = UI.S; IT.startAutoTrain(S, 's'); IT.advance(S, 10);
    const m = S.models.find(x => x.status === 'ready'); IT.releaseModel(S, m, 'full', 0); S.cash += 10000; IT.foundPlatform(S, 'Test'); UI.refresh();
  });
  await page.click('.nav >> text=Product'); await page.click('.subtabs >> text=Abonnementen');
  await page.click('.card >> nth=1 >> button:has-text("Bewerken")');
  const r = await page.evaluate(() => { const f = document.querySelector('.m-f'); const b = f && f.getBoundingClientRect(); return { footerTop: b && b.top, footerBottom: b && b.bottom, vh: innerHeight }; });
  console.log('footer', r, 'zichtbaar:', r.footerBottom <= r.vh && r.footerTop >= 0);
  await page.fill('.field:has-text("Prijs per maand") input', '12');
  await page.click('.m-h >> text=Opslaan');
  console.log('prijs na opslaan:', await page.evaluate(() => UI.S.platform.tiers[1].price), 'errors', errors);
  await page.screenshot({ path: 'test/shot-modal.png' });
  await browser.close();
})();
