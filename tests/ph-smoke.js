// PostHog smoke test in a real browser. Not part of `npm test` (it needs Playwright and Chromium):
//   NODE_PATH=/path/to/node_modules node tests/ph-smoke.js
// The page is served from app/ as if it were https://pesa.mark.co.ke, with a fake key put into js/ph.js on the way.
// Every request to PostHog is caught here, never sent, and its payload opened and checked:
//   - nothing at all is sent without a key, with Do Not Track on, or off pesa.mark.co.ke;
//   - custom events carry only the properties ph.js allows;
//   - the front-page recording arrives, stops when a route is chosen or text is typed, and never restarts;
//   - no payload holds the pasted message's amount, name, phone number, code or text, or the demo story's;
//   - no cookies; "Clear my data" removes PostHog's ID; 390px wide in dark mode with zero page errors.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { chromium } = require('playwright');
const APP = path.join(__dirname, '..', 'app');
const SITE = 'https://pesa.mark.co.ke';
const FAKE = 'phc_FAKEtestKEY0000000000000000000000000000000';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'text/xml', '.pdf': 'application/pdf', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.gz': 'application/gzip' };

// A message invented for this test only: none of these values appear anywhere in the app or its demo files
const PASTE = 'QZX9PLM2KD Confirmed. Ksh7,345.67 sent to WANJIKU TESTERSON 0799123456 on 3/12/25 at 4:21 PM. New M-PESA balance is Ksh12,987.43. Transaction cost, Ksh87.00.';
const SECRETS = ['QZX9PLM2KD', 'QZX9', '7,345.67', '7345.67', 'TESTERSON', 'Testerson', '0799123456', '799123456', '12,987.43', '12987.43'];
// From the demo story, shown only once data is loaded: transaction codes, phone numbers and names. The front page shows
// a few of the invented demo people (such as Kevin Otieno) to everyone, so any value already on the front page is
// taken out of this list before checking.
const demoText = fs.readFileSync(path.join(APP, 'demo', 'demo-mpesa-sms.json'), 'utf8');
const DEMO = [...new Set([...(demoText.match(/\b[A-Z0-9]{10}\b(?= Confirmed)/g) || []).slice(0, 40), ...(demoText.match(/\b07\d{8}\b/g) || []).slice(0, 20), ...new Set((demoText.match(/sent to ([A-Z][A-Z ]{3,30}?) 07/g) || []).map((m) => m.slice(8, -3).replace(/\b(\w)(\w*)/g, (x, a, b) => a + b.toLowerCase())))])];

let fails = 0; let PUBLIC = '';
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };

function gunzipMaybe(buf) { try { return zlib.gunzipSync(buf); } catch (e) { return null; } }
// Opens a PostHog request body: gzip, base64 form or plain JSON; then any gzip-in-a-string inside the recording
function decode(req) {
  const buf = req.postDataBuffer() || Buffer.alloc(0);
  let txt = (gunzipMaybe(buf) || buf).toString('utf8');
  if (/^data=/.test(txt)) txt = Buffer.from(decodeURIComponent(txt.slice(5)), 'base64').toString('utf8');
  let body; try { body = JSON.parse(txt); } catch (e) { return { raw: txt, events: [] }; }
  const inflate = (v) => {
    if (typeof v === 'string' && v.length > 10 && v.charCodeAt(0) === 0x1f && v.charCodeAt(1) === 0x8b) { const g = gunzipMaybe(Buffer.from(v, 'latin1')); if (g) { try { return inflate(JSON.parse(g.toString('utf8'))); } catch (e) { return g.toString('utf8'); } } }
    if (Array.isArray(v)) return v.map(inflate);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = inflate(v[k]); return o; }
    return v;
  };
  body = inflate(body);
  const events = Array.isArray(body) ? body : body.batch || (body.event ? [body] : []);
  return { raw: JSON.stringify(body), events };
}

async function context(browser, { key = true, host = SITE, dnt = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', userAgent: UA, extraHTTPHeaders: dnt ? { DNT: '1' } : {} });
  // PostHog drops everything from a browser that says it is automated; this test browser stands in for a person's
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined }); });
  if (dnt) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' }));
  const log = { ph: [], other: [], lib: 0 };
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.origin === host) {
      let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(APP, p);
      if (!f.startsWith(APP) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
      let body = fs.readFileSync(f);
      if (/posthog-1\.467\.13\.js$/.test(p)) log.lib++;
      if (p === '/js/ph.js') body = Buffer.from(body.toString('utf8').replace(/const PH_KEY = '[^']*';/, `const PH_KEY = '${key ? FAKE : ''}';`));
      return route.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    }
    if (/(^|\.)posthog\.com$/.test(u.hostname)) { log.ph.push({ url: req.url(), at: Date.now(), type: req.resourceType(), ...decode(req) }); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":1}' }); }
    log.other.push(req.url()); return route.abort();
  });
  // Chromium sends navigator.sendBeacon (PostHog's page leave on unload) past page.route, so the beacon is caught here
  // instead: Blob keeps its parts, and the beacon is never sent. Its body goes to the test at once and, because a
  // message sent while a page unloads can be lost, into this site's localStorage too, read back by beacons() below.
  await ctx.exposeBinding('__phBeacon', (src, url, b64) => { if (/(^|\.)posthog\.com$/.test(new URL(url).hostname)) { const buf = Buffer.from(b64, 'base64'); log.ph.push({ url, at: Date.now(), type: 'beacon', ...decode({ postDataBuffer: () => buf }) }); } else log.other.push(url); });
  await ctx.addInitScript(() => {
    const B = window.Blob;
    window.Blob = class extends B { constructor(parts, opts) { super(parts, opts); this.__parts = parts; } };
    const bytes = (x) => (typeof x === 'string' ? new TextEncoder().encode(x) : x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : x && x.__parts ? join(x.__parts) : new Uint8Array(0));
    const join = (ps) => { const a = (ps || []).map(bytes); const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; a.forEach((x) => { out.set(x, o); o += x.length; }); return out; };
    navigator.sendBeacon = function (url, body) { const u = bytes(body); let bin = ''; u.forEach((c) => { bin += String.fromCharCode(c); }); const href = new URL(url, location.href).href; try { const k = '__test_beacons'; localStorage.setItem(k, JSON.stringify((JSON.parse(localStorage.getItem(k) || '[]')).concat([[href, btoa(bin)]]))); } catch (e) {} try { window.__phBeacon(href, btoa(bin)); } catch (e) {} return true; };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return { ctx, page, log, errors };
}
const snapEvents = (log) => log.ph.flatMap((r) => r.events.filter((e) => e.event === '$snapshot'));
const rrweb = (log) => snapEvents(log).flatMap((e) => [].concat(e.properties.$snapshot_data || []));
const custom = (log) => log.ph.flatMap((r) => r.events.filter((e) => e.event && !e.event.startsWith('$')));
const settle = (page, ms = 1500) => page.waitForTimeout(ms);
// Beacons stashed in localStorage by the page that sent them (see context()), opened like any other request
async function beacons(page) {
  const list = await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('__test_beacons') || '[]'); localStorage.removeItem('__test_beacons'); return v; });
  return list.filter(([u]) => /(^|\.)posthog\.com$/.test(new URL(u).hostname)).map(([url, b64]) => { const buf = Buffer.from(b64, 'base64'); return { url, at: Date.now(), type: 'beacon (stored)', ...decode({ postDataBuffer: () => buf }) }; });
}

(async () => {
  const browser = await chromium.launch();

  // 1. With no key: nothing loads from or goes to PostHog
  { const { ctx, page, log, errors } = await context(browser, { key: false });
    await page.goto(SITE + '/'); await settle(page);
    PUBLIC = await page.evaluate(() => document.documentElement.outerHTML + document.body.innerText);
    await page.goto(SITE + '/#start'); await page.click('.source[data-src="paste"]'); await page.fill('#paste', PASTE); await settle(page, 800);
    ok(log.ph.length === 0 && log.lib === 0, `no key: 0 requests to PostHog, library not loaded (${log.ph.length}, ${log.lib})`);
    ok(errors.length === 0, 'no key: zero page errors ' + errors.join(' | '));
    await ctx.close(); }

  // 2. Key set but Do Not Track on: nothing
  { const { ctx, page, log } = await context(browser, { dnt: true });
    await page.goto(SITE + '/'); await settle(page);
    ok(log.ph.length === 0 && log.lib === 0, `Do Not Track: 0 requests to PostHog (${log.ph.length})`);
    await ctx.close(); }

  // 3. Key set, another host (a preview): nothing
  { const { ctx, page, log } = await context(browser, { host: 'https://preview.pesadithi.pages.dev' });
    await page.goto('https://preview.pesadithi.pages.dev/'); await settle(page);
    ok(log.ph.length === 0 && log.lib === 0, `other host: 0 requests to PostHog (${log.ph.length})`);
    await ctx.close(); }

  // 4. Key set on pesa.mark.co.ke: recording on the front page, stopped by choosing a route, then a full run
  { const { ctx, page, log, errors } = await context(browser);
    await page.goto(SITE + '/'); await page.waitForFunction(() => window.phTrack && phTrack.recording && phTrack.recording(), null, { timeout: 8000 }).catch(() => {});
    ok(await page.evaluate(() => phTrack.recording()), 'front page: recording started');
    await page.mouse.click(200, 300); await page.mouse.wheel(0, 900); await settle(page, 800); await page.mouse.click(180, 400);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('a.nav-cta, a[href="#start"]', { trial: false }).catch(async () => page.goto(SITE + '/#start'));
    await settle(page, 600);
    const startView = await page.evaluate(() => location.hash);
    ok(await page.evaluate(() => phTrack.recording()), `"choose how to load" page (${startView}): still recording before a route is chosen`);
    await page.click('.source[data-src="paste"]');
    const stopAt = await page.evaluate(() => Date.now());
    ok(!(await page.evaluate(() => phTrack.recording())), 'route chosen: recording stopped at once');
    await page.fill('#paste', PASTE);
    await page.click('#btnRead').catch(() => {});
    await settle(page, 1200);
    // Then the demo story, its last chapter, a tool and Story mode: none of this may be recorded
    // Back to the front page in the same visit (no reload): the recording must stay off
    await page.evaluate(() => { location.hash = '#home'; }); await settle(page, 800);
    ok(!(await page.evaluate(() => phTrack.recording())), 'back on the front page in the same visit: recording stays off');
    await page.waitForFunction(() => !document.getElementById('btnDemo').disabled); await page.click('#btnDemo'); await settle(page, 2000);
    await page.evaluate(() => { const t = document.querySelector('#story [id="try"]'); if (t) t.scrollIntoView(); }); await settle(page, 800);
    ok(!(await page.evaluate(() => phTrack.recording())), 'after the demo story: still not recording (never restarts)');
    await page.evaluate(() => { const r = document.getElementById('remember'); if (r) { r.checked = true; r.dispatchEvent(new Event('change')); } });
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await settle(page, 6000); // heatmaps and the recording flush on a timer
    const snaps = rrweb(log);
    const before = snaps.filter((e) => e.timestamp <= stopAt), after = snaps.filter((e) => e.timestamp > stopAt + 20);
    ok(before.some((e) => e.type === 2), `recording payloads arrived before the stop: ${before.length} rrweb events, including a full snapshot`);
    ok(after.length === 0, `no recording after the route was chosen (${after.length} rrweb events later than the stop) ${after.slice(0, 3).map((e) => e.type + ':' + (e.data && e.data.source)).join(',')}`);
    const all = log.ph.map((r) => r.raw).join('\n');
    const leakS = SECRETS.filter((s) => all.includes(s)), demo = DEMO.filter((s) => !PUBLIC.includes(s)), leakD = demo.filter((s) => all.includes(s));
    ok(leakS.length === 0, 'no pasted amount, name, phone number, code or text in any payload ' + leakS.join(','));
    ok(leakD.length === 0, `no demo-story code, phone number or name in any payload (checked ${demo.length} values not on the front page) ` + leakD.join(','));
    ok(!all.includes('sent to WANJIKU') && !all.includes('Ksh12,987'), 'no pasted message text in any payload');
    const ev = custom(log);
    const names = ev.map((e) => e.event);
    console.log('     events: ' + JSON.stringify(ev.map((e) => [e.event, Object.fromEntries(Object.entries(e.properties).filter(([k]) => !k.startsWith('$') && !['token', 'distinct_id'].includes(k)))])));
    ['Route chosen', 'Demo opened', 'Story finished', 'Remember ticked'].forEach((n) => ok(names.includes(n), `event sent: ${n}`));
    const allow = await page.evaluate((ns) => Object.fromEntries(ns.map((n) => [n, phTrack.allowed(n)])), [...new Set(names)]);
    const allowed = (e) => allow[e.event] || [];
    const extra = ev.flatMap((e) => Object.keys(e.properties).filter((k) => !k.startsWith('$') && !['token', 'distinct_id', 'product'].includes(k) && !allowed(e).includes(k)).map((k) => e.event + '.' + k));
    ok(extra.length === 0, 'custom events carry only allowed properties ' + extra.join(','));
    ok(ev.every((e) => e.properties.product === 'pesadithi'), 'every event carries product: pesadithi');
    const own = log.ph.flatMap((r) => r.events.map((e) => e.event)).filter((n) => n && n.startsWith('$'));
    ok(own.every((n) => ['$pageview', '$pageleave', '$$heatmap', '$snapshot'].includes(n)), 'PostHog\'s own events limited to page views, page leaves, heatmaps and the recording: ' + [...new Set(own)].join(','));
    const heat = log.ph.flatMap((r) => r.events.filter((e) => e.event === '$$heatmap'));
    const hp = heat.flatMap((e) => Object.values(e.properties.$heatmap_data || {}).flat());
    ok(hp.length > 0 && hp.every((p) => Object.keys(p).every((k) => ['x', 'y', 'target_fixed', 'type'].includes(k))), `heatmap clicks carry only x, y, target_fixed and type (${hp.length} points) ${JSON.stringify(hp[0] || {})}`);
    const urls = [...new Set(log.ph.flatMap((r) => r.events.map((e) => e.properties && e.properties.$current_url)).filter(Boolean))];
    ok(urls.every((u) => !u.includes('?')), 'page addresses sent without anything after ? ' + urls.join(' '));
    ok(log.ph.every((r) => new URL(r.url).hostname === 'eu.i.posthog.com'), 'every PostHog request went to eu.i.posthog.com: ' + [...new Set(log.ph.map((r) => new URL(r.url).pathname))].join(' '));
    ok(log.other.every((u) => new URL(u).hostname === 'mkaigwa.goatcounter.com'), 'no request to any other site but GoatCounter ' + log.other.filter((u) => !/goatcounter/.test(u)).slice(0, 3).join(' '));
    ok((await ctx.cookies()).length === 0, 'no cookies set');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => /^(ph_|__ph)/.test(k)));
    ok(keys.length > 0, 'PostHog ID kept in localStorage: ' + keys.join(','));
    await page.click('#btnClear'); await page.click('#btnClear'); await settle(page, 300);
    const left = await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => /^(ph_|__ph)/.test(k)));
    ok(left.length === 0, 'Clear my data removes PostHog\'s stored ID ' + left.join(','));
    ok(errors.length === 0, 'zero page errors ' + errors.join(' | '));
    fs.writeFileSync(path.join(require('os').tmpdir(), 'ph-payloads.json'), JSON.stringify(log.ph.map((r) => ({ url: r.url, events: r.events })), null, 1));
    await ctx.close(); }

  // 5. Typing into the front page's own SMS box stops the recording before a single character is recorded
  { const { ctx, page, log, errors } = await context(browser);
    await page.goto(SITE + '/'); await page.waitForFunction(() => phTrack.recording(), null, { timeout: 8000 }).catch(() => {});
    ok(await page.evaluate(() => phTrack.recording()), 'second visit: recording started');
    await page.click('#five summary'); await settle(page, 300);
    const stopAt = await page.evaluate(() => Date.now());
    await page.type('#homePaste', PASTE.slice(0, 40));
    ok(!(await page.evaluate(() => phTrack.recording())), 'typing in the home SMS box: recording stopped');
    await page.fill('#homePaste', PASTE); await page.click('#homeRead'); await settle(page, 6000);
    const after = rrweb(log).filter((e) => e.timestamp > stopAt + 20 && !(e.type === 3 && e.data && e.data.source === 5 && e.timestamp < stopAt + 200));
    ok(after.length === 0, `no recording after typing began (${after.length})`);
    const all = log.ph.map((r) => r.raw).join('\n');
    ok(SECRETS.every((s) => !all.includes(s)) && !all.includes('sent to WANJIKU'), 'nothing typed or read appears in any payload');
    ok(errors.length === 0, 'zero page errors ' + errors.join(' | '));
    await ctx.close(); }

  // 6. Secrets in the address and the referrer never reach PostHog: not in events, not in the recording, not in the
  //    page-leave sent by sendBeacon when the page unloads (caught by the same route: Chromium routes beacons too)
  { const { ctx, page, log, errors } = await context(browser);
    await page.goto(SITE + '/?utm_source=x&secret=SECRET', { referer: 'https://www.google.com/search?q=REFSECRET' });
    ok(await page.evaluate(() => document.referrer.includes('REFSECRET') && !location.search), 'opened with SECRET in the address and REFSECRET in the referrer; the address bar has lost its ? part');
    await page.waitForFunction(() => phTrack.recording(), null, { timeout: 8000 }).catch(() => {});
    await page.mouse.click(200, 300); await page.mouse.wheel(0, 600); await settle(page, 2500);
    await page.evaluate(() => { location.hash = '#privacy'; }); await settle(page, 300);
    ok(!(await page.evaluate(() => phTrack.recording())), 'going to another part of the site (#privacy) stops the recording');
    await page.mouse.click(150, 420); await settle(page, 200); // a heatmap click still waiting to be sent when the page unloads
    const t0 = Date.now();
    await page.reload(); // the page unloads and sends what is still waiting by beacon; it reopens on #privacy
    await settle(page, 2500);
    log.ph.push(...(await beacons(page)));
    console.log('     requests on this visit: ' + JSON.stringify(log.ph.map((r) => [r.type, new URL(r.url).pathname, [...new Set(r.events.map((e) => e.event))].join('+')])));
    const unload = log.ph.filter((r) => /beacon/.test(r.type));
    ok(unload.length > 0, `what the page sent by sendBeacon as it unloaded was caught and checked below: ${unload.map((r) => r.events.map((e) => e.event).join('+')).join(', ')}`);
    const pv = log.ph.flatMap((r) => r.events).find((e) => e.event === '$pageview');
    ok(pv && pv.properties.utm_source === 'x', 'the utm_source campaign label still arrives with the first page view');
    ok(!(await page.evaluate(() => phTrack.recording())), 'a page opened on #privacy is not recorded');
    const all = log.ph.map((r) => r.raw).join('\n');
    ok(!all.includes('SECRET'), 'SECRET and REFSECRET appear nowhere in any payload, recordings and unload beacons included' + (all.includes('SECRET') ? ' :: ' + all.slice(Math.max(0, all.indexOf('SECRET') - 160), all.indexOf('SECRET') + 20) : ''));
    const urlProps = []; const walk = (o, at) => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { const v = o[k]; if (k === '$snapshot_data') continue; if (typeof v === 'string' && /^(https?:\/\/|\/)/.test(v)) urlProps.push([at + k, v]); else if (v && typeof v === 'object') walk(v, at + k + '.'); } };
    log.ph.forEach((r) => r.events.forEach((e) => walk(e.properties, e.event + ':')));
    const metas = log.ph.flatMap((r) => r.events.filter((e) => e.event === '$snapshot').flatMap((e) => [].concat(e.properties.$snapshot_data || []).filter((x) => x.type === 4).map((x) => ['$snapshot meta href', x.data.href])));
    const withQ = urlProps.concat(metas).filter(([, v]) => v.includes('?'));
    ok(urlProps.length > 5 && metas.length > 0 && withQ.length === 0, `no address-valued property contains ? (${urlProps.length} properties and ${metas.length} recording page records checked) ` + withQ.slice(0, 4).map((x) => x.join('=')).join(' '));
    console.log('     address properties seen: ' + [...new Set(urlProps.map(([k, v]) => k.split(':')[1] + '=' + v))].slice(0, 14).join(' '));
    ok(errors.length === 0, 'zero page errors ' + errors.join(' | '));
    await ctx.close(); }

  await browser.close();
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
