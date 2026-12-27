// PostHog wrapper (app/js/ph.js): what it lets through, and when it stays switched off.
// The browser run, with payloads caught and opened, is tests/ph-smoke.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { APP } = require('./load');

const SRC = fs.readFileSync(path.join(APP, 'js', 'ph.js'), 'utf8');

// Runs ph.js in a bare sandbox. Returns the sandbox and how many page listeners it added (0 means it stayed off, which
// also means it never reached the import of the library: that comes after the listeners).
function run({ key, host = 'pesa.mark.co.ke', dnt = false, gpc = false } = {}) {
  let src = SRC;
  if (key !== undefined) src = src.replace(/const PH_KEY = '[^']*';/, `const PH_KEY = '${key}';`);
  let listeners = 0;
  // Like Storage: items are the object's own keys, the methods are not
  const store = () => { const o = {}; Object.defineProperties(o, { getItem: { value: (k) => (k in o ? o[k] : null) }, setItem: { value: (k, v) => { o[k] = String(v); } }, removeItem: { value: (k) => { delete o[k]; } } }); return o; };
  const ctx = {
    console, URL, Object, Array, JSON, String, Number, Promise,
    location: { hostname: host, hash: '', search: '' },
    navigator: { doNotTrack: dnt ? '1' : null, globalPrivacyControl: gpc },
    document: { currentScript: { src: `https://${host}/js/ph.js` }, addEventListener: () => listeners++ },
    localStorage: store(), sessionStorage: store()
  };
  ctx.window = ctx; ctx.addEventListener = () => listeners++;
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'ph.js' });
  return { ctx, listeners: () => listeners };
}

test('the shipped file holds the EU host and only pesa.mark.co.ke', () => {
  assert.match(SRC, /const PH_HOST = 'https:\/\/eu\.i\.posthog\.com';/);
  assert.match(SRC, /const PH_SITE = 'pesa\.mark\.co\.ke';/);
  assert.match(SRC, /const PH_KEY = '(phc_[A-Za-z0-9]+)?';/);
});

test('inert without a key: no library, no listeners, no settings written', () => {
  const r = run({ key: '' });
  assert.equal(r.ctx.phTrack.on, false);
  assert.equal(r.listeners(), 0);
  assert.equal(r.ctx._POSTHOG_REMOTE_CONFIG, undefined);
});

test('inert off pesa.mark.co.ke (localhost, previews, the hosted artifact)', () => {
  for (const host of ['localhost', '127.0.0.1', 'pesadithi.pages.dev', 'abc.pesadithi.pages.dev', 'claude.ai', 'mark.co.ke', 'www.pesa.mark.co.ke']) {
    const r = run({ key: 'phc_test', host });
    assert.equal(r.ctx.phTrack.on, false, host);
  }
});

test('inert with Do Not Track or Global Privacy Control', () => {
  assert.equal(run({ key: 'phc_test', dnt: true }).ctx.phTrack.on, false);
  assert.equal(run({ key: 'phc_test', gpc: true }).ctx.phTrack.on, false);
});

test('on with a key on pesa.mark.co.ke: listeners and fixed settings in place, vendored library named', () => {
  const r = run({ key: 'phc_test' });
  assert.equal(r.ctx.phTrack.on, true);
  // (the import itself is checked in the browser, tests/ph-smoke.js: Node's vm can't follow import() without a flag)
  assert.match(SRC, /'..\/vendor\/posthog-1\.467\.13\.js'/);
  assert.ok(r.listeners() > 0);
  const cfg = r.ctx._POSTHOG_REMOTE_CONFIG.phc_test.config;
  assert.equal(cfg.autocapture_opt_out, true);
  assert.equal(cfg.surveys, false);
  assert.equal(cfg.sessionRecording.consoleLogRecordingEnabled, false);
  assert.ok(fs.existsSync(path.join(APP, 'vendor', 'posthog-1.467.13.js')));
  assert.ok(fs.existsSync(path.join(APP, 'vendor', 'POSTHOG-LICENSE')));
});

test('phTrack drops events and properties that are not on the list', () => {
  const { clean } = run({ key: '' }).ctx.phTrack;
  const plain = (x) => JSON.parse(JSON.stringify(x));
  assert.equal(clean('Something new', { route: 'pdf' }), null);
  assert.equal(clean('$identify', {}), null);
  assert.deepEqual(plain(clean('Route chosen', { route: 'pdf', amount: '5600', name: 'KEVIN OTIENO' })), { name: 'Route chosen', props: { route: 'pdf' } });
  assert.deepEqual(plain(clean('Data loaded', { route: 'paste', kind: 'sms', phone: '0712334907' })).props, { route: 'paste', kind: 'sms', demo: false });
  assert.deepEqual(plain(clean('Tool opened', { tool: 'budget', text: 'TK156WPU41 Confirmed' })).props, { tool: 'budget' });
  assert.deepEqual(plain(clean('Slide saved', { demo: 'true', n: '3' })).props, { demo: true, n: 3 });
});

test('phTrack drops values that are not fixed labels or small counts', () => {
  const { clean } = run({ key: '' }).ctx.phTrack;
  const props = (n, p) => JSON.parse(JSON.stringify(clean(n, p).props));
  assert.deepEqual(props('Route chosen', { route: 'KEVIN OTIENO 0712334907' }), {});
  assert.deepEqual(props('Tool opened', { tool: 'Ksh5,600.00' }), {});
  assert.deepEqual(props('Slide saved', { n: '5600' }), {});
  assert.deepEqual(props('Slide saved', { n: '2.5' }), {});
  assert.deepEqual(props('Read failed', { why: 'wrong password', err: 'InvalidPDFException' }), { why: 'wrong password', err: 'InvalidPDFException' });
  assert.deepEqual(props('Read failed', { why: 'TK156WPU41 Confirmed', err: 'Bad PDF: Ksh 5,600 to KEVIN' }), {});
  assert.deepEqual(props('Worth', { amount: '499', cadence: 'month', useful: 'Budget, Fees and charges' }), { amount: '499', cadence: 'month', useful: 'Budget, Fees and charges' });
  assert.deepEqual(props('Worth', { amount: '5600', cadence: 'weekly', useful: 'Budget, my rent' }), {});
  assert.deepEqual(props('Out', { to: 'x.com', from: 'faq' }), { to: 'x.com', from: 'faq' });
  assert.deepEqual(props('Out', { to: 'https://x.com/?q=0712334907', from: 'Kevin Otieno' }), {});
  assert.deepEqual(props('Download', { type: 'csv' }), { type: 'csv' });
  assert.deepEqual(props('Download', { type: 'pesadithi-kevin.csv' }), {});
});

test('every event the app sends is on the list', () => {
  const { allowed, clean } = run({ key: '' }).ctx.phTrack;
  const sent = new Set();
  for (const f of ['app.js', 'home.js']) for (const m of fs.readFileSync(path.join(APP, 'js', f), 'utf8').matchAll(/pdTrack\((?:[^'()]*\? )?'([^']+)'(?: : '([^']+)')?/g)) { sent.add(m[1]); if (m[2]) sent.add(m[2]); }
  for (const m of fs.readFileSync(path.join(APP, 'js', 'mk.js'), 'utf8').matchAll(/mkTrack\('([^']+)'/g)) sent.add(m[1]);
  assert.ok(sent.size >= 15, [...sent].join(', '));
  for (const n of sent) assert.notEqual(clean(n, {}), null, n);
  assert.deepEqual(JSON.parse(JSON.stringify(allowed('Route chosen'))), ['route']);
});

test('Clear my data removes PostHog storage even before the library has loaded', () => {
  const r = run({ key: '' });
  r.ctx.localStorage.setItem('ph_phc_x_posthog', '{"distinct_id":"abc"}');
  r.ctx.localStorage.setItem('__ph_opt_in_out_phc_x', '1');
  r.ctx.localStorage.setItem('pesadithi:theme', 'dark');
  r.ctx.sessionStorage.setItem('ph_phc_x_window_id', 'w');
  r.ctx.phTrack.forget();
  assert.deepEqual(Object.keys(r.ctx.localStorage), ['pesadithi:theme']);
  assert.deepEqual(Object.keys(r.ctx.sessionStorage), []);
});
