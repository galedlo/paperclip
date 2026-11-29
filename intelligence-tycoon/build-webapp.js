// Builds an installable, offline-capable web app (PWA) into dist/webapp/ with vendored libraries.
const fs = require('fs'), path = require('path');
const root = __dirname, out = path.join(root, 'dist', 'webapp');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const list = d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).sort().map(f => path.join(d, f));
fs.mkdirSync(out, { recursive: true });
const VERSION = Date.now().toString(36);
// vendored libraries (no CDN needed)
const vendor = {
  'react.js': 'node_modules/react/umd/react.production.min.js',
  'react-dom.js': 'node_modules/react-dom/umd/react-dom.production.min.js',
  'htm.js': 'node_modules/htm/dist/htm.umd.js'
};
for (const k in vendor) fs.copyFileSync(path.join(root, vendor[k]), path.join(out, k));
fs.writeFileSync(path.join(out, 'game.js'), list('src/engine').map(read).join('\n') + '\n' + list('src/ui').map(read).join('\n'));
fs.writeFileSync(path.join(out, 'style.css'), read('src/style.css'));
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify({
  name: 'Intelligence Tycoon', short_name: 'Tycoon', start_url: './', scope: './', display: 'standalone', orientation: 'any',
  background_color: '#0e1419', theme_color: '#151d24', lang: 'nl',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}, null, 2));
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html>
<html lang="nl"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Intelligence Tycoon</title>
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Tycoon">
<meta name="theme-color" content="#151d24">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" href="icon-192.png">
<link rel="stylesheet" href="style.css">
<style>:root{padding:0}body{margin:0;-webkit-user-select:none;user-select:none}input,textarea{-webkit-user-select:text;user-select:text}</style>
</head><body>
<div id="root"><div style="padding:40px 16px;color:#8597a6;font-family:system-ui">Intelligence Tycoon laadt…</div></div>
<script src="react.js"></script>
<script src="react-dom.js"></script>
<script src="htm.js"></script>
<script src="game.js"></script>
<script>
if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
// ask the browser to keep saved games (best effort)
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
</script>
</body></html>
`);
const files = ['./', 'index.html', 'style.css', 'game.js', 'react.js', 'react-dom.js', 'htm.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
fs.writeFileSync(path.join(out, 'sw.js'), `// Offline cache: network-first for the app files so updates arrive, cache as fallback.
const CACHE = 'tycoon-${VERSION}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
`);
console.log('webapp built in', out, 'version', VERSION);
