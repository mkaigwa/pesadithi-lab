// Loads the shipped browser files into a Node sandbox, unchanged, so tests run the real code.
// No build step and no dependencies: run `npm test` from the repo root.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = path.join(__dirname, '..', 'app');
const FILES = ['vendor/d3.min.js', 'js/merchants.js', 'js/parse.js', 'js/analyse.js'];

function load() {
  const ctx = { console, URL, Date, Math, JSON };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(APP, f), 'utf8'), ctx, { filename: f });
  return { parse: ctx.PDParse, analyse: ctx.PDAnalyse, merchants: ctx.PDMerchants, ctx };
}

const demo = (name) => fs.readFileSync(path.join(APP, 'demo', name), 'utf8');

module.exports = { load, demo, APP };
