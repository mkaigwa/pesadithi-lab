/* Pesadithi Lab: anonymous step counting. Every step goes to GoatCounter through mk.js (mkaigwa) and to PostHog through
   ph.js, which is off until its key is set and sends only events and labels on its own list. Both get only event names
   and simple labels, never amounts from your statement, names or messages. */
(function () {
  var ph = function (name, props) { try { if (typeof window.phTrack === 'function') window.phTrack(name, props); } catch (e) { /* never break the page */ } };
  var mk = window.mkTrack;
  // mk.js counts copies, shares, downloads and links out by itself; pass those to PostHog too
  if (typeof mk === 'function') { window.mkTrack = function (name, props) { mk(name, props); ph(name, props); }; window.mkTrack.log = mk.log; }
  window.pdTrack = function (name, props) {
    try { if (typeof mk === 'function') mk(name, props); else if (typeof window.plausible === 'function') window.plausible(name, props ? { props } : undefined); } catch (e) { /* never break the page */ }
    ph(name, props);
  };
})();

// Keep "M-PESA" (and "M-PESA Ratiba") on one line wherever it appears, including text drawn later
(function () {
  var RX = /M-PESA(?: Ratiba)?|M-Pesa|M-Shwari/g, SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|TITLE|CODE|PRE)$/;
  function wrap(root) {
    if (!root || !document.createTreeWalker) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode; if (!p || !RX.test(n.nodeValue)) return NodeFilter.FILTER_REJECT; RX.lastIndex = 0;
        for (var e = p; e && e !== document.body; e = e.parentNode) {
          if (SKIP.test(e.nodeName) || e.namespaceURI === 'http://www.w3.org/2000/svg' || (e.classList && (e.classList.contains('nw') || e.id === 'dev'))) return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(function (n) {
      var t = n.nodeValue, f = document.createDocumentFragment(), last = 0, m; RX.lastIndex = 0;
      while ((m = RX.exec(t))) {
        if (m.index > last) f.appendChild(document.createTextNode(t.slice(last, m.index)));
        var s = document.createElement('span'); s.className = 'nw'; s.textContent = m[0]; f.appendChild(s); last = m.index + m[0].length;
      }
      if (last < t.length) f.appendChild(document.createTextNode(t.slice(last)));
      n.parentNode.replaceChild(f, n);
    });
  }
  function start() {
    wrap(document.body);
    var q = false;
    new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; wrap(document.body); }); })
      .observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
