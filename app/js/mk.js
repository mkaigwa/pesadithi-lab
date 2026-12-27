/* mk.js: light, anonymous counting for mark.co.ke and its tools.
   Sends page paths, step names and the page a visit came from (without anything after a ?) to GoatCounter (mkaigwa).
   Never sends names, amounts, messages, prayers, file names, form input or cookies.
   To move to Plausible later, change send() below; every tool calls window.mkTrack(name, props). */
(function () {
  if (window.mkTrack) return;
  var ENDPOINT = 'https://mkaigwa.goatcounter.com/count';
  var host = location.hostname.replace(/^www\./, '');
  var live = /(^|\.)mark\.co\.ke$/.test(host);
  var test = /[?&]mktest\b/.test(location.search);
  var site = host === 'mark.co.ke' ? '' : host.replace(/\.mark\.co\.ke$/, '').replace(/\..*$/, '');
  var label = site || 'site';
  var log = [];

  function send(q) {
    q.rnd = Math.random().toString(36).slice(2, 8);
    var url = ENDPOINT + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
    log.push(q);
    if (test) { try { console.info('[mk]', q); } catch (e) {} }
    if (!live || (navigator.webdriver && !test)) return;
    try { if (navigator.sendBeacon && navigator.sendBeacon(url)) return; } catch (e) {}
    try { var i = new Image(); i.src = url; } catch (e) {}
  }

  function clean(v) { return String(v == null ? '' : v).replace(/[^\w .,:+\-\/%]/g, '').slice(0, 40); }

  /* A named step, e.g. mkTrack('Data loaded', { route: 'pdf' }). Keep props to short fixed labels. */
  window.mkTrack = function (name, props) {
    try {
      var extra = props ? Object.keys(props).map(function (k) { return clean(k) + '=' + clean(props[k]); }).join(' · ') : '';
      send({ p: label + ': ' + clean(name) + (extra ? ' · ' + extra : ''), t: label, e: 'true' });
    } catch (e) {}
  };
  window.mkTrack.log = log;

  function pageview() {
    var path = (site ? '/' + site : '') + (location.pathname.replace(/\/index\.html$/, '/') || '/');
    var q = { p: path, t: document.title.slice(0, 80), s: String(screen.width || 0) };
    try {
      if (document.referrer) {
        var r = new URL(document.referrer);
        if (r.hostname !== location.hostname) q.r = r.origin + r.pathname;
      }
    } catch (e) {}
    var src = (location.search.match(/[?&](?:ref|utm_source)=([\w.-]{1,30})/) || [])[1];
    if (src && !q.r) q.r = 'campaign:' + src;
    send(q);
  }

  /* Clicks out to the other tools, ChatGPT and socials, with the section they came from */
  document.addEventListener('click', function (ev) {
    try {
      var a = ev.target.closest && ev.target.closest('a[href]');
      if (!a) return;
      if (a.hasAttribute('download')) { var ext = (a.getAttribute('download') || '').split('.').pop().toLowerCase(); mkTrack('Download', { type: /^[a-z0-9]{2,4}$/.test(ext) ? ext : 'file' }); return; }
      var u = new URL(a.href, location.href);
      if (u.hostname === location.hostname || !/^https?:$/.test(u.protocol)) return;
      var sec = a.closest('section[id],section[aria-labelledby],header,footer,nav');
      var from = sec ? (sec.id || sec.getAttribute('aria-labelledby') || sec.tagName.toLowerCase()) : 'page';
      mkTrack('Out', { to: u.hostname.replace(/^www\./, ''), from: from });
    } catch (e) {}
  }, true);

  /* Shares and copies, counted as actions only */
  try {
    if (navigator.share) {
      var share = navigator.share;
      navigator.share = function (d) { mkTrack('Share', { with: d && d.files && d.files.length ? 'file' : 'link' }); return share.apply(navigator, arguments); };
    }
  } catch (e) {}
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      var wt = navigator.clipboard.writeText;
      navigator.clipboard.writeText = function () { mkTrack('Copy'); return wt.apply(navigator.clipboard, arguments); };
    }
  } catch (e) {}

  if (document.visibilityState === 'prerender') document.addEventListener('visibilitychange', function once() { if (document.visibilityState !== 'prerender') { document.removeEventListener('visibilitychange', once); pageview(); } });
  else pageview();
})();
