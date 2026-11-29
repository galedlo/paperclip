// Browser test of the simple version on phone sizes: play the opening, all tabs, no page scroll, no overflow.
const open = require('./ui');
const path = require('path');
const file = path.join(__dirname, '..', 'dist', 'intelligence-tycoon-standalone.html');
(async () => {
  for (const vp of [{ width: 430, height: 932 }, { width: 375, height: 667 }, { width: 932, height: 430 }]) {
    const { browser, page, errors } = await open({ file, device: { viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } });
    const R = []; const ok = (n, c, i) => R.push((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : ''));
    await page.fill('#cname', 'Test AI');
    await page.click('button:has-text("Start")');
    ok('Nieuw spel', await page.isVisible('text=Volgende stap'));
    await page.click('.tip button');
    await page.click('.row-item:has-text("Klein") button:has-text("Start")');
    ok('Training gestart', await page.evaluate(() => true) && await page.isVisible('text=Training bezig'));
    await page.click('.speeds button >> nth=3');
    await page.waitForSelector('button:has-text("Licentie")', { timeout: 30000 });
    await page.click('.speeds button >> nth=0');
    const m0 = await page.$eval('.tm b', e => e.textContent);
    await page.click('button:has-text("Licentie")');
    ok('Licentie verkocht', (await page.$eval('.tm b', e => e.textContent)) !== m0, m0 + ' → ' + await page.$eval('.tm b', e => e.textContent));
    await page.click('.nav button:has-text("Markt")');
    const jobs = await page.$$('.row-item');
    ok('Opdrachten zichtbaar', jobs.length > 0, jobs.length + ' opdrachten');
    for (const t of ['AI-app', 'Concurrenten', 'Lening']) await page.click('.seg button:has-text("' + t + '")');
    await page.click('.nav button:has-text("Bedrijf")');
    await page.click('.row-item:has-text("GX 680") button:text-is("Koop")');
    ok('GPU gekocht', await page.isVisible('text=je hebt 2'));
    for (const t of ['Personeel', 'Onderzoek', 'Hardware']) await page.click('.seg button:has-text("' + t + '")');
    await page.click('.nav button:has-text("Menu")');
    await page.click('button:has-text("Exportcode maken")');
    const code = await page.inputValue('#exportbox');
    ok('Exportcode', code.startsWith('ITLITE:'), Math.round(code.length / 1024) + ' KB');
    const sc = await page.evaluate(() => ({ s: document.documentElement.scrollTop + document.body.scrollTop + window.scrollY, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    ok('Pagina scrolt niet en geen overflow', sc.s === 0 && sc.ov <= 1, JSON.stringify(sc));
    const nb = await page.evaluate(() => { const b = document.querySelector('.nav button').getBoundingClientRect(); return innerHeight - b.bottom; });
    ok('Navigatie vrij van home-balk', nb >= 20, Math.round(nb) + ' px marge');
    await page.screenshot({ path: 'test/shot-lite-' + vp.width + '.png' });
    ok('Geen JavaScript-fouten', !errors.length, errors.slice(0, 2).join(' | '));
    console.log(JSON.stringify(vp)); console.log(R.join('\n'));
    await browser.close();
  }
})();
