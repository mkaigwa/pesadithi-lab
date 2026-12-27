/* Pesadithi Lab: product analytics with PostHog (EU), so Mark can see which steps people reach and whether they come back.
   OFF until PH_KEY below holds Mark's public project key, and even then it runs only on pesa.mark.co.ke, never with
   Do Not Track or Global Privacy Control on. It sends:
   - the same fixed step names as GoatCounter (see track.js), checked against the list below;
   - page views, page leaves and click positions for heatmaps (where on the page, not what was clicked or any text);
   - a recording of the front page and the "choose how to load your data" page, with anything typed hidden, that
     stops for good the moment you choose a route, pick a file, type or paste, open the demo, go to another part of
     the site, or a story is drawn;
   - a random ID kept in this browser's storage, so returning visits can be counted.
   Never amounts, names, phone numbers, messages, dates from your file, or anything you type. No cookies. See DISCLOSURE.md. */
(function () {
  /* ---------- Settings: the only lines to change ---------- */
  const PH_KEY = 'phc_qFH6jpHsYTR9T5auPL3DvuBEiAk9pmiYc3ZHktarNtZo'; // Mark's public PostHog project key (safe to publish). Empty: nothing loads and nothing is sent.
  const PH_HOST = 'https://eu.i.posthog.com'; // EU cloud. index.html's Content Security Policy allows only this host.
  const PH_SITE = 'pesa.mark.co.ke'; // Local copies, previews and the hosted artifact never send.
  /* --------------------------------------------------------- */

  /* Every event PostHog may receive, and for each one the only properties it may carry. A value must pass its check
     (a fixed list, a small whole number or a short code-made label) or it is dropped. Unknown events are dropped whole. */
  const list = (...ok) => (v) => (ok.includes(String(v)) ? String(v) : undefined);
  const flag = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : undefined);
  const upTo = (max) => (v) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= max ? n : undefined; };
  const match = (rx) => (v) => (typeof v === 'string' && rx.test(v) ? v : undefined);
  const USEFUL = ['How long money lasts', 'Fuliza and borrowing', 'Where it goes', 'The patterns', 'Fees and charges', 'Sorting my people', 'The story to share', 'Budget', 'Use your own AI'];
  const route = list('pdf', 'shots', 'paste', 'mac', 'android', 'momo', 'home', 'unknown');
  const kind = list('sms', 'statement');
  const EVENTS = {
    'Route chosen': { route },
    'Data loaded': { route, kind, demo: flag },
    'Sample read': { route, kind },
    'Demo opened': {},
    'Demo played': { with: list('sound', 'year views', 'sort', 'read pdf', 'read sms') },
    'Read failed': {
      why: list('wrong password', 'password needed', 'pdf reader load', 'two numbers', 'pdf no transactions', 'pdf open', 'file type', 'sms none matched', 'sms empty', 'other', 'home paste'),
      err: match(/^[A-Za-z]{1,40}$/) // an error's type name, such as InvalidPDFException; never its message
    },
    'Tool opened': { tool: list('price', 'credit', 'budget', 'sort', 'wrapped', 'ai') },
    'Story finished': { demo: flag },
    'Story mode opened': { demo: flag },
    'Person split': { demo: flag },
    'Slide saved': { demo: flag, n: upTo(60) },
    'Video made': { demo: flag },
    'AI prompt copied': {},
    'Remember ticked': {},
    'Worth': {
      amount: list('0', '200', '499', '1000', '3000'),
      cadence: list('once', 'year', 'month', 'n/a'),
      useful: (v) => { const p = String(v).split(', '); return v === 'none' || p.every((x) => USEFUL.includes(x)) ? String(v) : undefined; }
    },
    // From mk.js, through track.js
    'Copy': {},
    'Share': { with: list('file', 'link') },
    'Download': { type: match(/^[a-z0-9]{2,4}$/) },
    'Out': { to: match(/^[a-z0-9.-]{1,40}$/), from: match(/^[a-z0-9-]{1,30}$/) }
  };
  /* Steps that happen on the front page and say nothing about anyone's data; every other step ends the recording */
  const KEEP_RECORDING = ['Demo played', 'Copy', 'Share', 'Download', 'Out'];
  /* The front page and the page where you choose how to load your data. Going anywhere else ends the recording. */
  const REC_VIEWS = ['home', 'start', 'try', 'main']; // #try and #main are places on the front page

  /* Returns { name, props } holding only what the list above allows, or null for an event that isn't on it. */
  function clean(name, props) {
    const rules = Object.prototype.hasOwnProperty.call(EVENTS, name) ? EVENTS[name] : null;
    if (!rules) return null;
    const out = {};
    if (props && typeof props === 'object') Object.keys(rules).forEach((k) => { if (k in props) { const v = rules[k](props[k]); if (v !== undefined) out[k] = v; } });
    if (name === 'Data loaded' && !('demo' in out)) out.demo = false; // the demo story counts as 'Demo opened'
    return { name, props: out };
  }

  /* PostHog's own events are kept to page views and leaves, heatmap clicks and the recording, and every page address
     loses anything after ? (a hash is kept only when it is a view name such as #start) */
  const OWN = ['$pageview', '$pageleave', '$$heatmap', '$snapshot'];
  const DROP = ['$set', '$set_once', '$el_text', '$elements', '$elements_chain', '$initial_person_info'];
  function trim(u) { try { const x = new URL(u); return x.origin + x.pathname + (/^#[a-z-]{1,20}$/.test(x.hash) ? x.hash : ''); } catch (e) { return undefined; } }
  /* Every property that holds a web address ($current_url, $referrer, $session_entry_url, $session_entry_referrer,
     $initial_*, $prev_pageview_*, and any PostHog adds later) loses anything after ?, here and one level down */
  const URLISH = /^https?:\/\//i;
  const KEEP = ['product', 'token', 'distinct_id', 'title'];
  const CLICK = /(clid|_cid|fat_id|wbraid|gbraid|epik|_kx|igshid|gad_source|gclsrc|keyword)$/i;
  function sweep(o, deep) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    Object.keys(o).forEach((k) => {
      const v = o[k];
      if (typeof v === 'string' && URLISH.test(v)) { const t = trim(v); if (t) o[k] = t; else delete o[k]; }
      else if (typeof v === 'string' && v.charAt(0) === '/' && /[?#]/.test(v)) o[k] = v.split(/[?#]/)[0];
      else if (!deep && v && typeof v === 'object' && k !== '$snapshot_data' && k !== '$heatmap_data') sweep(v, true);
    });
  }
  function beforeSend(ev) {
    if (!ev || (!Object.prototype.hasOwnProperty.call(EVENTS, ev.event) && !OWN.includes(ev.event))) return null;
    const p = ev.properties || {};
    DROP.forEach((k) => delete p[k]);
    sweep(p);
    // Only utm_ campaign labels are kept from the address. PostHog also reads ad click IDs from it and search words from
    // the referrer (ph_keyword); those go, and so does any other loose property that isn't on the list for this event.
    Object.keys(p).forEach((k) => { if (CLICK.test(k) || (k.charAt(0) !== '$' && !KEEP.includes(k) && !/^utm_[a-z]+$/.test(k) && !(EVENTS[ev.event] && k in EVENTS[ev.event]))) delete p[k]; });
    // The recording's page record carries the address too
    if (ev.event === '$snapshot' && Array.isArray(p.$snapshot_data)) p.$snapshot_data.forEach((e) => { if (e && e.type === 4 && e.data && typeof e.data.href === 'string') e.data.href = trim(e.data.href) || ''; });
    if (p.$heatmap_data && typeof p.$heatmap_data === 'object') { const h = {}; Object.keys(p.$heatmap_data).forEach((u) => { const t = trim(u); if (t) h[t] = (h[t] || []).concat(p.$heatmap_data[u]); }); p.$heatmap_data = h; }
    if (ev.event === '$pageview' && !utmSent) { Object.assign(p, UTM); utmSent = true; }
    delete ev.$set; delete ev.$set_once;
    return ev;
  }

  const dnt = (() => { try { return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1' || navigator.globalPrivacyControl === true; } catch (e) { return true; } })();
  const on = !!PH_KEY && location.hostname === PH_SITE && !dnt;
  const lib = (() => { try { return new URL('../vendor/posthog-1.467.13.js', document.currentScript.src).href; } catch (e) { return 'vendor/posthog-1.467.13.js'; } })();
  let ph = null; let queue = on ? [] : null; const UTM = {}; let utmSent = false;

  /* ---------- The front-page recording: starts once, stops once, never restarts in this visit ---------- */
  let stopped = false;
  const view = () => (location.hash || '#home').slice(1).split('/')[0];
  function stopRecording() {
    if (stopped) return; stopped = true;
    try { if (ph) ph.stopSessionRecording(); } catch (e) { /* keep going */ }
  }

  window.phTrack = function (name, props) {
    try {
      const c = clean(name, props); if (!c) return;
      if (!KEEP_RECORDING.includes(c.name)) stopRecording();
      if (ph) ph.capture(c.name, c.props); else if (queue && queue.length < 50) queue.push(c);
    } catch (e) { /* never break the page */ }
  };
  window.phTrack.on = on;
  window.phTrack.clean = clean;
  window.phTrack.allowed = (name) => Object.keys(EVENTS[name] || {});
  window.phTrack.stopRecording = stopRecording;
  window.phTrack.recording = () => !!(ph && ph.sessionRecordingStarted && ph.sessionRecordingStarted());
  /* "Clear my data": end the recording, forget this browser's PostHog ID and stop storing one for the rest of this visit */
  window.phTrack.forget = function () {
    stopRecording();
    try { if (ph) { ph.reset(true); ph.set_config({ disable_persistence: true }); } } catch (e) { /* keep going */ }
    [window.localStorage, window.sessionStorage].forEach((st) => { try { Object.keys(st).filter((k) => /^(ph_|__ph)/.test(k)).forEach((k) => st.removeItem(k)); } catch (e) { /* storage blocked */ } });
  };
  if (!on) return;

  /* Anything after ? in the address comes out of the address bar before PostHog starts, because the recording would
     otherwise copy the full address into every link on the page. Only utm_ campaign labels are kept, and sent once,
     with the first page view. (mk.js has already read its own ?ref= and utm_source by now.) */
  if (location.search) {
    try {
      new URLSearchParams(location.search).forEach((v, k) => { if (/^utm_(source|medium|campaign|term|content)$/.test(k) && /^[\w.\- ]{1,60}$/.test(v)) UTM[k] = v; });
      history.replaceState(history.state, '', location.pathname + location.hash);
    } catch (e) { /* leave it */ }
  }

  // The stop triggers that don't come through phTrack. Capture phase, so they run before the page reacts.
  if (!REC_VIEWS.includes(view())) stopped = true;
  window.addEventListener('hashchange', () => { if (!REC_VIEWS.includes(view())) stopRecording(); });
  const typed = (e) => { const t = e.target; if (t && (t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'INPUT' && /^(text|search|password|email|tel|number|url)?$/.test(t.type || '')))) stopRecording(); };
  document.addEventListener('input', typed, true);
  ['paste', 'drop'].forEach((t) => document.addEventListener(t, stopRecording, true));
  document.addEventListener('change', (e) => { if (e.target && e.target.type === 'file') stopRecording(); }, true);

  /* PostHog normally fetches its settings from its servers. Here they are written out, so nothing is loaded from
     PostHog and the project's dashboard settings can't switch anything else on. */
  window._POSTHOG_REMOTE_CONFIG = window._POSTHOG_REMOTE_CONFIG || {};
  window._POSTHOG_REMOTE_CONFIG[PH_KEY] = { config: {
    token: PH_KEY, supportedCompression: ['gzip', 'gzip-js'], hasFeatureFlags: false, defaultIdentifiedOnly: true,
    autocapture_opt_out: true, autocaptureExceptions: false, capturePerformance: false, captureDeadClicks: false,
    heatmaps: true, surveys: false, productTours: false, siteApps: [],
    sessionRecording: { endpoint: '/s/', recorderVersion: 'v2', consoleLogRecordingEnabled: false, recordCanvas: false, networkPayloadCapture: null, sampleRate: null, linkedFlag: null, urlTriggers: [], eventTriggers: [] }
  }, siteApps: [] };

  import(lib).then((m) => {
    const posthog = m.posthog || m.default;
    posthog.init(PH_KEY, {
      api_host: PH_HOST,
      persistence: 'localStorage', // no cookies
      person_profiles: 'identified_only', // nobody is ever identified, so no person profiles
      autocapture: false, // only the events listed above
      capture_pageview: true,
      capture_pageleave: true,
      capture_heatmaps: true, // click positions only: x and y, and whether the spot was in a fixed bar
      disable_session_recording: true, // started below, on the front page only
      session_recording: {
        maskAllInputs: true, // anything in a field shows as asterisks
        maskTextSelector: 'input, textarea, [contenteditable]',
        blockClass: 'ph-no-capture', // every part of the page that can show money data, file names or results
        recordCrossOriginIframes: false
      },
      enable_recording_console_log: false,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      advanced_disable_flags: true, // no feature flags
      disable_external_dependency_loading: true,
      capture_performance: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      rageclick: false,
      mask_all_text: true,
      mask_all_element_attributes: true,
      respect_dnt: true,
      property_denylist: DROP,
      before_send: beforeSend
    });
    posthog.register({ product: 'pesadithi' });
    ph = posthog;
    if (!stopped) posthog.startSessionRecording(true);
    (queue || []).forEach((c) => ph.capture(c.name, c.props)); queue = null;
  }).catch(() => { queue = null; });
})();
