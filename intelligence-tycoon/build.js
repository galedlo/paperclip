// Bundles engine + UI + CSS into a single self-contained HTML page (React/htm from CDN).
const fs = require('fs'), path = require('path');
const root = __dirname;
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const list = d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).sort().map(f => path.join(d, f));
const engine = list('src/engine').map(read).join('\n');
const ui = list('src/ui').map(read).join('\n');
const css = read('src/style.css');
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js',
  'https://cdn.jsdelivr.net/npm/htm@3.1.1/dist/htm.umd.js'
];
const head = `<title>Intelligence Tycoon</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>${css}</style>`;
const body = `<div id="root"><div style="padding:40px 16px;color:#8597a6;font-family:system-ui">Intelligence Tycoon laadt…</div></div>
${CDN.map(u => `<script src="${u}"></script>`).join('\n')}
<script>
${engine}
</script>
<script>
${ui}
</script>`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
// artifact version: page content only (the artifact host wraps it in a document skeleton)
fs.writeFileSync(path.join(root, 'dist', 'intelligence-tycoon-advanced.html'), head + '\n' + body);
// standalone version: full HTML document
fs.writeFileSync(path.join(root, 'dist', 'intelligence-tycoon-advanced-standalone.html'), `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head}</head><body>
${body}
</body></html>`);
console.log('built', (fs.statSync(path.join(root, 'dist', 'intelligence-tycoon-advanced.html')).size / 1024).toFixed(0) + ' KB');
