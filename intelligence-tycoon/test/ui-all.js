const open = require('./ui');
(async () => {
  const sizes = [{ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true }, { viewport: { width: 932, height: 430 }, isMobile: true, hasTouch: true }, { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }, { viewport: { width: 1280, height: 800 } }];
  for (const dev of sizes) {
    const { browser, page, errors } = await open({ device: Object.assign({ deviceScaleFactor: 1 }, dev) });
    await page.click('text=Start in januari');
    await page.click('text=Overslaan');
    // debug: give state via window to advance quickly
    const navs = ['Overzicht', 'AI', 'Product', 'Infra', 'Bedrijf', 'Menu'];
    const overflow = [];
    // advance game a bit so screens have content
    await page.evaluate(() => { const S = UI.S; IT.debug.cash(S, 5e7); IT.debug.allResearch(S); IT.advance(S, 400); UI.refresh(); });
    for (const n of navs) {
      await page.click(`.nav >> text=${n}`);
      const tabs = await page.$$eval('.subtabs .st', els => els.map(e => e.textContent));
      for (let i = 0; i < Math.max(1, tabs.length); i++) {
        if (tabs.length) await page.click(`.subtabs .st >> nth=${i}`);
        await page.waitForTimeout(60);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (ov > 1) overflow.push(n + '/' + (tabs[i] || '') + ': ' + ov + 'px');
      }
    }
    console.log(JSON.stringify(dev.viewport), 'errors:', errors.length ? errors.slice(0, 5) : 'none', 'overflow:', overflow.length ? overflow : 'none');
    await browser.close();
  }
})();
