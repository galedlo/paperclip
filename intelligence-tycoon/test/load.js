// Loads the engine into a fresh VM context for headless tests
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load() {
  const dir = path.join(__dirname, '..', 'src', 'engine');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
  const ctx = { console, Buffer, Math, JSON, Date };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  ctx.IT.store = { m: {}, get(k) { return this.m[k] ?? null; }, set(k, v) { this.m[k] = v; return true; }, del(k) { delete this.m[k]; } };
  return ctx.IT;
};
