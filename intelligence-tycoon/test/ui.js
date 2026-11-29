// Headless browser test: serves CDN libs from node_modules, drives the UI.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const defaultFile = path.join(__dirname, '..', 'dist', 'intelligence-tycoon-advanced-standalone.html');
const libs = {
  'react.production.min.js': 'node_modules/react/umd/react.production.min.js',
  'react-dom.production.min.js': 'node_modules/react-dom/umd/react-dom.production.min.js',
  'htm.umd.js': 'node_modules/htm/dist/htm.umd.js'
};
module.exports = async function open(opts = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(opts.device || { viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/*', route => {
    const u = route.request().url();
    for (const k in libs) if (u.endsWith(k)) return route.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', libs[k])), contentType: 'application/javascript' });
    if (u.startsWith('file:')) return route.continue();
    return route.fulfill({ body: '', contentType: 'text/css' }); // fonts offline
  });
  await page.goto('file://' + (opts.file || defaultFile));
  return { browser, page, errors };
};
if (require.main === module) (async () => {
  const { browser, page, errors } = await module.exports();
  await page.waitForSelector('text=Nieuw spel');
  await page.click('text=Start in januari');
  await page.waitForSelector('.top');
  await page.screenshot({ path: 'test/shot-home.png' });
  console.log('errors', errors);
  await browser.close();
})();
