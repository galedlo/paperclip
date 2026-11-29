// Builds the simple version into dist/intelligence-tycoon.html (artifact) and a standalone page.
const fs = require('fs'), path = require('path');
const here = __dirname, dist = path.join(here, '..', 'dist');
const css = fs.readFileSync(path.join(here, 'style.css'), 'utf8');
const js = fs.readFileSync(path.join(here, 'engine.js'), 'utf8') + '\n' + fs.readFileSync(path.join(here, 'ui.js'), 'utf8');
const libs = ['https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js', 'https://cdn.jsdelivr.net/npm/htm@3.1.1/dist/htm.umd.js'];
const head = '<title>Intelligence Tycoon</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>' + css + '</style>';
const body = '<div id="root"></div>\n' + libs.map(u => '<script src="' + u + '"></script>').join('\n') + '\n<script>\n' + js + '\n</script>';
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'intelligence-tycoon.html'), head + '\n' + body);
fs.writeFileSync(path.join(dist, 'intelligence-tycoon-standalone.html'), '<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + head + '</head><body>\n' + body + '\n</body></html>');
console.log('lite built', Math.round(fs.statSync(path.join(dist, 'intelligence-tycoon.html')).size / 1024) + ' KB');
