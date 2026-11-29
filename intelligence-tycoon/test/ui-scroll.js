// Checks that switching tabs never scrolls the page itself (only the content area may scroll).
const open = require('./ui');
(async () => {
  const { browser, page } = await open();
  await page.click('text=Start in januari');
  await page.click('.tut >> text=Overslaan');
  for (const n of ['AI', 'Product', 'Infra', 'Bedrijf']) {
    await page.click('.nav >> text=' + n);
    for (const t of await page.$$('.subtabs .st')) await t.click();
  }
  const r = await page.evaluate(() => ({ html: document.documentElement.scrollTop, body: document.body.scrollTop, win: window.scrollY }));
  console.log('pagina-scroll na alle tabs:', r);
  await browser.close();
})();
