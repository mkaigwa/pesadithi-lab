/* Pesadithi Lab: home page. Live minis drawn from the demo year, the wallet ticker, shared-money roles and AI logo slots. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const n0 = (v) => Math.round(v).toLocaleString('en-GB');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tc = (s) => window.PDParse.titleCase(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = { in: '#17803f', out: '#d23b2e', credit: '#b3123a', loan: '#e08a00', fee: '#5b6670', ink: '#0f2620', line: '#dce4e0', mint: '#e4f4ec', brand: '#17694e' };

  /* ---------- Phones: swipe rows with dots, sticky call to action ---------- */
  (function () {
    const mq = window.matchMedia('(max-width: 720px)');
    $$('[data-swipe]').forEach((row) => {
      const items = Array.from(row.children); if (items.length < 2) return;
      const dots = document.createElement('div'); dots.className = 'swipe-dots'; dots.setAttribute('aria-hidden', 'true');
      dots.innerHTML = items.map(() => '<i></i>').join('') + '<span>Swipe</span>';
      row.after(dots);
      const ds = Array.from(dots.querySelectorAll('i'));
      const upd = () => { const w = items[0].getBoundingClientRect().width + 12; const k = Math.min(items.length - 1, Math.round(row.scrollLeft / (w || 1))); ds.forEach((d, i) => d.classList.toggle('on', i === k)); const sp = dots.querySelector('span'); if (sp) sp.textContent = (k + 1) + ' of ' + items.length; };
      row.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true }); upd();
      ds.forEach((d, i) => { d.style.cursor = 'pointer'; });
    });
    const bar = document.getElementById('mcta'); if (!bar) return;
    const ask = document.getElementById('try'), gate = document.getElementById('tools'), foot = document.querySelector('footer');
    let ready = false, askIn = false, footIn = false;
    const isHome = () => !location.hash || ['#home', '#', '#try'].includes(location.hash);
    const render = () => { const on = mq.matches && isHome() && ready && !askIn && !footIn; bar.hidden = !mq.matches || !isHome(); bar.classList.toggle('on', on); bar.inert = !on; };
    if ('IntersectionObserver' in window) {
      // Value first: the bar waits until the pictures have gone by
      if (gate) new IntersectionObserver((e) => { ready = !e[e.length - 1].isIntersecting; render(); }, { rootMargin: '0px 0px 1000000px 0px' }).observe(gate); // everything below the screen counts as "not reached yet", so jumps up or down stay right
      if (ask) new IntersectionObserver((e) => { askIn = e[0].isIntersecting; render(); }).observe(ask);
      if (foot) new IntersectionObserver((e) => { footIn = e[0].isIntersecting; render(); }).observe(foot);
    }
    window.addEventListener('hashchange', render); mq.addEventListener && mq.addEventListener('change', render);
    render();
  })();
  if (!$('#tools')) return;
  $('#jumpTools').addEventListener('click', () => { const t = $('#tools'); t.scrollIntoView({ behavior: 'instant', block: 'start' }); t.focus({ preventScroll: true }); });

  /* ---------- Demo buttons and route shortcuts ---------- */
  $$('[data-pick]').forEach((a) => a.addEventListener('click', () => { const k = a.dataset.pick; setTimeout(() => { const s = $(`.source[data-src="${k}"]`); if (s && s.getAttribute('aria-pressed') !== 'true') s.click(); }, 60); }));

  /* ---------- AI logo slots: official files dropped into vendor/logos/ are used; otherwise a neutral lettermark ---------- */
  const LM = { chatgpt: 'GPT', claude: 'Cl', gemini: 'Ge', deepseek: 'DS', copilot: 'Co' };
  const AIS = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', deepseek: 'DeepSeek', copilot: 'Copilot' };
  // vendor/logos/logos.json maps a key to a file, e.g. {"claude": "claude.svg"}. Only listed files are requested.
  const manifest = fetch('vendor/logos/logos.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const logoFor = (k) => manifest.then((m) => (m && m[k] ? 'vendor/logos/' + m[k] : null));
  function fillAi(el) {
    const k = el.dataset.ai; const name = AIS[k] || k;
    el.setAttribute('title', name);
    el.innerHTML = `<span class="lm">${esc(LM[k] || name[0])}</span>`;
    logoFor(k).then((src) => { if (!src) return; const img = new Image(); img.onload = () => { el.innerHTML = ''; img.alt = ''; el.appendChild(img); el.classList.add('has-logo'); }; img.src = src; });
  }
  // Wallet logos: same manifest; the wallet name stays as the image's alt text
  $$('.wl[data-logo]').forEach((el) => logoFor(el.dataset.logo).then((src) => { if (!src) return; const img = new Image(); img.onload = () => { img.alt = el.textContent; el.textContent = ''; el.appendChild(img); el.classList.add('has-logo'); }; img.src = src; }));
  const aiRow = $('#aiRow');
  if (aiRow) aiRow.innerHTML = Object.keys(AIS).map((k) => `<span class="ai-tile" data-k="${k}"><span class="ai" data-ai="${k}"></span><small>${AIS[k]}</small></span>`).join('');
  $$('.ai[data-ai]').forEach(fillAi);
  window.pdFillAi = fillAi;

  /* ---------- Wallet ticker ---------- */
  const TK = [
    ['M-PESA', 'Confirmed. You have received [[Ksh48,500.00]] from {{ACME DESIGN LTD}} on 26/9/26 at 9:14 AM'],
    ['Airtel Money', 'Confirmed. [[Ksh 300.00]] sent to {{WANJIRU ANNE}} on 07/09/26 at 01:00 PM. Cost Ksh 0.00'],
    ['MTN MoMo', 'You have withdrawn [[UGX 100,000]] from agent {{MUKWANO ENTERPRISES}}. Fee: UGX 2,500'],
    ['M-PESA', 'Fuliza M-PESA amount is [[Ksh640.00]]. Access Fee charged Ksh6.40'],
    ['MTN MoMo', 'You have sent [[UGX 5,000]] to {{NAKATO SARAH}} on 2026-09-03. Fee: UGX 500']
  ];
  const mk = (t) => esc(t).replace(/\[\[(.+?)\]\]/g, '<span class="amt">$1</span>').replace(/\{\{(.+?)\}\}/g, '<span class="pay">$1</span>');
  let ti = 0; const tick = $('.ticker');
  const showTk = () => { const [p, m] = TK[ti % TK.length]; $('#tkProv').textContent = p; $('#tkMsg').innerHTML = mk(m); tick.classList.remove('go'); void tick.offsetWidth; tick.classList.add('go'); ti++; };
  if (tick) { showTk(); if (!reduce) setInterval(showTk, 3200); }

  /* ---------- Shared money roles ---------- */
  const ROLES = {
    couple: {
      alt: 'A couple at their dining table in the evening, one pointing at a notebook, the other holding a phone',
      q: 'Are we pulling in the same direction?',
      share: 'One household envelope: rent, school fees, groceries, home help, and support to both families if you both agree.',
      keep: 'Personal spending, gifts, and anything you leave out of the envelope.',
      get: 'A monthly card for a money date: who carried which bills, the week you both ran tight, and one thing to plan together.',
      tension: 'Fairness and autonomy pull against each other. "Ours" should be a choice you make, never an audit.',
      card: ['Ours · October', [['Rent', '45,000', 'You'], ['School fees', '38,500', 'Amina'], ['Shopping', '21,340', 'You 60 · Amina 40'], ['Home help', '12,000', 'Amina']], 'Tightest week together: 22 to 28 Oct']
    },
    flat: {
      alt: 'Three young roommates on a sofa looking at one phone together, one holding an electricity token receipt',
      q: 'Who owes whom, without the awkward conversation?',
      share: 'Only the flat: rent, KPLC tokens, Wi-Fi, water, gas, the cleaner.',
      keep: 'Everything else. A roommate never sees how you spend.',
      get: 'One line each month, such as "Kevin owes you KES 2,340". Settle up and it clears.',
      tension: 'Roommates need precision, not intimacy. The less that crosses, the better it works.',
      card: ['Flat 4B · October', [['Rent', '36,000', 'Split 3 ways'], ['KPLC tokens', '2,850', ''], ['Wi-Fi', '3,999', ''], ['Your share', '14,283', 'You paid 21,700']], 'Kevin owes you 2,340 · Wanjiru owes you 5,077']
    },
    sib: {
      alt: 'Three adult siblings of different ages around their elderly parents on a veranda among tea fields, showing them a phone',
      q: 'Are we carrying Mum and Dad fairly?',
      share: 'The family envelope: upkeep, medical bills, a younger sibling\'s school fees.',
      keep: 'Incomes. Siblings see contributions, never what each person earns.',
      get: 'A family ledger for the year: who covered what, and what is coming next, such as next term\'s fees or a clinic visit.',
      tension: 'Comparing amounts between siblings who earn differently breeds resentment. Showing "on plan" against what each agreed keeps the peace. Your family picks which.',
      card: ['Family · 2026', [['Upkeep for Mum and Dad', '120,000', ''], ['Dad\'s clinic', '18,450', ''], ['Baraka\'s school fees', '64,300', ''], ['Shiro · Kamau · You', 'On plan', 'You ahead by 6,200']], 'Coming up: Term 1 fees, 9 Jan']
    },
    first: {
      alt: 'A woman helping her elderly mother with her shoes before a clinic visit, phone in hand',
      q: 'How much of my income goes to my family, and how much of it catches me off guard?',
      share: 'Nothing, by default. This one is for you first.',
      keep: 'All of it, unless you choose to share the family envelope with your siblings.',
      get: 'The real share of your income that goes to family, split into planned support and sudden requests, and a standing amount with a buffer for the call you know will come.',
      tension: 'Love and obligation look identical on a statement. Separating planned support from emergencies is how the first-born stops running dry by the 20th.',
      card: ['Just you · 2026 · example', [['Came in', '1,920,550', ''], ['To family', '345,700', '18% of income'], ['Planned', '115,200', ''], ['Sudden requests', '230,500', 'Two in every three shillings']], 'Try: a standing 28,800 a month, plus a 40,000 buffer']
    },
    chama: {
      alt: 'A chama meeting of women in a church hall, one holding up her phone to show she has paid',
      q: 'Is my money in the chama safe, and is every shilling counted?',
      share: 'Your contributions to the chama envelope. Members see the group\'s lines: who paid, payouts, loans and the balance. Officers carry the same card, with the duty to keep it current.',
      keep: 'Your personal wallet. The group sees what you put in, and nothing about the rest of your money.',
      get: 'Proof of every contribution you have made, when your payout turn falls, what the group holds today, and an early warning when someone falls behind.',
      tension: 'Members trust their officers, yet trust grows when everyone can see the same numbers. A shared card makes checking normal, not an accusation.',
      card: ['Umoja chama · your card', [['You paid this year', '84,000', '12 of 12 months'], ['Your payout turn', 'March', '7 of 14'], ['Group balance', '412,650', 'As at 31 Oct'], ['Members behind', '2', 'Officers notified']], 'Every contribution matched: yes']
    }
  };
  function renderRole(k) {
    const r = ROLES[k];
    $('#rolePanel').innerHTML = `<div class="rp-l"><p class="rq">${esc(r.q)}</p><dl class="rd"><div><dt>What you'd share</dt><dd>${esc(r.share)}</dd></div><div><dt>What stays private</dt><dd>${esc(r.keep)}</dd></div><div><dt>What you'd get</dt><dd>${esc(r.get)}</dd></div></dl><p class="rt"><b>The tension to design for</b> ${esc(r.tension)}</p></div>
      <div class="rp-r"><figure class="rphoto"><img src="img/roles/${k}.jpg" alt="${esc(r.alt)}" width="960" height="717" loading="lazy"><figcaption>AI-generated illustration</figcaption></figure><div class="receipt" aria-hidden="true"><div class="rh">${esc(r.card[0])}</div>${r.card[1].map(([a, b, c]) => `<div class="rl"><span>${esc(a)}${c ? `<small>${esc(c)}</small>` : ''}</span><b>${esc(b)}</b></div>`).join('')}<div class="rf">${esc(r.card[2])}</div><div class="rc">Pesa<i>dithi</i> · shared card</div></div><p class="small muted">Card with invented figures</p></div>`;
  }
  const tabs = $$('.roles [role="tab"]');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { tabs.forEach((x) => { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1; }); renderRole(t.dataset.role); });
    t.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); });
    t.tabIndex = i ? -1 : 0;
  });
  renderRole('couple');

  /* ---------- Reveal and count-up ---------- */
  function countTo(el, target, fmt, dur) {
    if (reduce) { el.textContent = fmt(target); return; }
    const t0 = performance.now(); dur = dur || 1100;
    const f = (now) => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(target * e); if (p < 1) requestAnimationFrame(f); else el.textContent = fmt(target); };
    requestAnimationFrame(f);
  }
  const onIn = new Map();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add('in'); const f = onIn.get(e.target); if (f) f(); io.unobserve(e.target); }), { threshold: 0.35 }) : null;
  const whenSeen = (el, f) => { if (!io) { el.classList.add('in'); f && f(); return; } if (f) onIn.set(el, f); io.observe(el); };

  /* ---------- The year: scrolling moves the camera through five views of the same data ---------- */
  function year(A) {
    const Y = window.PDYear3D, sec = $('#year'), cv = $('#yearCanvas'); if (!Y || !sec) return;
    const pay = Math.max(...A.ins.map((t) => t.amt)), put = (k, v) => { const e = $(`[data-n="${k}"]`); if (e) e.textContent = v; };
    put('pay', 'KES ' + n0(pay)); put('half', Math.round(A.lifespan) + ' days'); put('low', 'KES ' + n0(Math.round(A.lowDay.medianBalance / 10) * 10)); put('fdays', A.creditDays + ' days'); put('fcost', 'KES ' + n0(A.creditFees));
    // Words beside the chart when there is width for both, above it when there isn't. Keep in step with home.css
    const wide = matchMedia('(min-width: 960px), (min-width: 640px) and (orientation: landscape)'), bar = () => { const t = $('header.top'); return getComputedStyle(t).position === 'sticky' ? t.offsetHeight : 0; };
    const copy = $$('.beat', sec); let v = null;
    // The free space left by this step's own words: the chart is fitted into it, so the two can't touch
    const room = (i) => {
      const W = cv.clientWidth, H = cv.clientHeight, b = copy[i], c = cv.getBoundingClientRect();
      if (sec.classList.contains('still')) return { l: 34, r: W - 44, t: 16, b: H - 34 };
      const under = i === 5 ? $('#yearReader').offsetHeight + 34 : i === 0 ? Math.max(0, sec.offsetTop - bar()) + 56 : 34;
      if (!wide.matches) return { l: 14, r: W - 42, t: b.offsetTop + b.offsetHeight + 18, b: H - under, at: 0.3 };
      const g = document.createRange(); g.selectNodeContents(b); const right = Math.max(...[...g.getClientRects()].map((q) => q.right)) - c.left;
      return { l: right + 44, r: W - Math.max(46, W * 0.035), t: 22, b: H - under };
    };
    const views = () => [
      { yaw: 0.5, pitch: 0.42, x: 0, y: 3, z: 0, labels: 1 }, { yaw: -0.92, pitch: 0.24, x: -5, y: 5, z: 0, labels: 1 }, { yaw: 0.1, pitch: 0.38, x: 0, y: 3, z: 0, labels: 1 },
      { yaw: 0.98, pitch: 0.26, x: 5, y: 3, z: 0, labels: 0 }, { yaw: 0.42, pitch: -0.24, x: 1, y: 0, z: 0, labels: 0 }, { yaw: 0.5, pitch: 0.48, x: 0, y: 3, z: 0, labels: 1 }
    ].map((q, i) => (v ? v.fit(q, room(i)) : Object.assign({ zoom: 0.7, ox: 0.5, oy: 0.5 }, q)));
    let V = views(), beat = -1, chosen = -1; const half = Math.round(A.lifespan);
    const FOCUS = [null, (c) => c.day === 0, (c) => c.day <= half, (c) => c.day >= 24, (c) => c.d.owed > 0, null];
    const rd = Y.reader($('#yearReader'), A, "Slide through Amani's year, day by day");
    // Tapping a column goes to the walk-through, on that day
    v = Y.create(cv, A, { from: Y.reduce ? V[0] : Object.assign({}, V[0], { yaw: 0, pitch: 1.52, labels: 0 }), cam: V[0], onPick: (i) => { if (beat === 5) { rd.show(i); return; } chosen = i; const r = sec.getBoundingClientRect(); window.scrollTo({ top: scrollY + r.bottom - innerHeight, behavior: 'smooth' }); } });
    rd.bind(v); window.PDHomeYear = v; V = views(); v.jump(Y.reduce ? V[0] : Object.assign({}, V[0], { yaw: 0, pitch: 1.52, labels: 0 })); v.aim(V[0]);
    /* Three ways to look at the same year */
    const M = (x) => 'KES ' + (x >= 1e6 ? (x / 1e6).toFixed(2) + 'm' : n0(x)), say = $('#yearSay'), kinds = $('#yearKinds'), tabs = $$('[data-view3]', sec);
    const KN = { 'Eating out & coffee': 'Eating out', 'Shopping & household': 'Shopping', 'Rent & housing': 'Rent', 'Transport & fuel': 'Transport', 'Bills & utilities': 'Bills' };
    const TOP = [...new Set(A.outs.filter((t) => t.person).map(() => 'people'))].map(() => ({ name: 'Sent to people', of: (t) => t.person }))
      .concat(A.categories.filter((c) => KN[c.category]).map((c) => ({ name: KN[c.category], of: (t) => !t.person && t.category === c.category })))
      .map((k) => { const by = new Map(); let sum = 0, n = 0; A.outs.forEach((t) => { if (!k.of(t)) return; const d = t.ts.slice(0, 10); by.set(d, (by.get(d) || 0) + t.amt); sum += t.amt; n++; }); return { name: k.name, by, sum, n }; }).sort((a, b) => b.sum - a.sum);
    kinds.innerHTML = TOP.map((k, i) => `<button type="button" data-i="${i}" aria-pressed="false">${esc(k.name)}</button>`).join('');
    let kind = Math.max(0, TOP.findIndex((k) => k.name === 'Eating out'));
    function look(m) {
      tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.view3 === m))); kinds.hidden = m !== 'where'; const k = TOP[kind];
      $$('button', kinds).forEach((b, i) => b.setAttribute('aria-pressed', String(i === kind))); v.show(m, k.by); rd.again(m === 'where' ? k : null);
      say.innerHTML = m === 'left' ? 'Height is what she had left at midnight. Below ground, she owed Fuliza.' : m === 'flow' ? `<b class="in">${M(A.totalIn)} in</b>, above ground. <b class="out">${M(A.totalOut)} out</b>, below it.` : `<b class="out">${M(k.sum)}</b> ${k.name === 'Sent to people' ? 'sent to people' : 'on ' + esc(k.name.toLowerCase())}, ${n0(k.n)} payments.`;
      const five = Object.assign({}, views()[5], m === 'left' ? {} : { pitch: m === 'flow' ? 0.2 : 0.08, labels: 0 }); V[5] = v.fit(five, room(5)); v.aim(V[5]);
    }
    /* Hear it: js/sound.js turns each day into a note */
    const hb = $('#hear'); let stop = null;
    const hush = () => { if (stop) { const s = stop; stop = null; s(); } hb.setAttribute('aria-pressed', 'false'); $('span', hb).textContent = 'Hear her year'; };
    hb.hidden = !(window.PDSound && window.PDSound.ok);
    hb.addEventListener('click', () => {
      if (stop) { hush(); return; } if (v.mode !== 'left') look('left'); hb.setAttribute('aria-pressed', 'true'); $('span', hb).textContent = 'Stop'; window.pdTrack && pdTrack('Demo played', { with: 'sound' });
      stop = window.PDSound.play(A, { onDay: (i) => { if (beat !== 5 || document.hidden) hush(); else rd.show(i); }, onEnd: () => { stop = null; hush(); } });
    }); $('#yearReader').addEventListener('input', hush);
    const touch = (m) => { hush(); look(m); if (!look.said) { look.said = 1; window.pdTrack && pdTrack('Demo played', { with: 'year views' }); } };
    tabs.forEach((t) => t.addEventListener('click', () => touch(t.dataset.view3)));
    kinds.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; kind = +b.dataset.i; touch('where'); });
    const firstPay = A.daily.findIndex((d) => +d.date.slice(8, 10) === v.payday);
    function set(b) {
      if (b === beat) return; beat = b; sec.dataset.beat = b;
      copy.forEach((c, i) => { c.classList.toggle('on', i === b); c.classList.toggle('past', i < b); c.inert = !Y.reduce && i !== b; });
      v.focus(FOCUS[b]); v.straighten(); if (b !== 5 && v.mode !== 'left') look('left'); if (b === 5) { look('left'); rd.show(chosen < 0 ? firstPay : chosen); chosen = -1; } else v.pick(-1);
    }
    function scroll() {
      const r = sec.getBoundingClientRect(); sec.style.setProperty('--lift', Math.max(0, r.top - bar()) + 'px'); // keep the reader on screen while the header is showing
      const run = r.height - innerHeight, p = Y.clamp(-r.top / (run || 1), 0, 1) * 5; if (r.bottom < -200) return;
      const b = Math.min(5, Math.round(p)), i = Math.min(4, Math.floor(p)), t = p - i, e = t < 0.25 ? 0 : t > 0.75 ? 1 : (t - 0.25) * 2, s = e * e * (3 - 2 * e), o = {};
      for (const k in V[0]) o[k] = Y.lerp(V[i][k], V[i + 1][k], s); v.aim(o); set(b);
    }
    if (Y.reduce) { sec.classList.add('still'); copy.forEach((c) => c.classList.add('on')); V = views(); v.jump(V[0]); rd.show(firstPay); beat = 5; look('left'); if ('ResizeObserver' in window) new ResizeObserver(() => { V = views(); look(v.mode); v.jump(V[5]); }).observe(cv); return; }
    let q = 0; const on = () => { if (!q) q = requestAnimationFrame(() => { q = 0; scroll(); }); };
    window.addEventListener('scroll', on, { passive: true }); const again = () => { V = views(); if (beat === 5) look(v.mode); on(); }; window.addEventListener('resize', () => requestAnimationFrame(again)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(again); scroll();
  }

  /* ---------- Guess first, then see. Every answer about Amani is followed by the same question about you ---------- */
  const ME = { guesses: {}, pats: [] };
  const recall = () => {
    const el = $('#recall'), g = ME.guesses, bits = []; if (!el) return;
    if (g.half) bits.push(`that half your pay lasts <b>${esc(g.half)}</b>`); if (g.top) bits.push(`that <b>${esc(g.top)}</b> takes the most after rent`); if (g.fees) bits.push(`that charges cost you <b>${esc(g.fees)}</b> a year`);
    const list = bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0];
    el.hidden = !bits.length && !ME.pats.length; el.innerHTML = (list ? `<p>You guessed ${list}.</p>` : '') + (ME.pats.length ? `<p>${ME.pats.length} of the 6 patterns sounded like you.</p>` : '') + '<p class="recall-end">Your statement has the answers.</p>';
    const say = $('#mctaSay'); if (say) say.textContent = bits.length ? 'Were your guesses right?' : ME.pats.length ? 'Is that really you?' : 'Want one of your own?';
  };
  /* Drag a card left or right to file it; the page still scrolls up and down */
  function swipeCard(card, way, done) {
    let x0 = null, dx = 0; const st = $('.hstamp', card), far = () => Math.min(110, card.clientWidth * .28);
    card.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a')) return; x0 = e.clientX; dx = 0; card.style.animation = 'none'; card.style.transition = 'none'; card.setPointerCapture(e.pointerId); });
    card.addEventListener('pointermove', (e) => { if (x0 === null) return; dx = e.clientX - x0; card.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`; st.textContent = way[dx < 0 ? 0 : 1]; st.className = 'hstamp ' + (dx < 0 ? 'l' : 'r'); st.style.opacity = Math.min(1, Math.abs(dx) / far()); });
    const end = (e) => { if (x0 === null) return; x0 = null; const go = e.type === 'pointerup' && Math.abs(dx) > far(); card.style.transition = reduce ? 'none' : 'transform .22s ease-out, opacity .22s'; if (go) { const c = way[dx < 0 ? 0 : 1]; card.style.transform = `translateX(${dx < 0 ? -120 : 120}%) rotate(${dx < 0 ? -12 : 12}deg)`; card.style.opacity = 0; setTimeout(() => done(c), reduce ? 0 : 200); } else { card.style.transform = ''; st.style.opacity = 0; } };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  }
  /* ---------- One hand of Sort your people ---------- */
  function hand(A) {
    const el = $('#hand'); if (!el) return; const ppl = ['MAMA WANJIKU', 'JOSEPH MAINA MECHANIC', 'KEVIN OTIENO', 'ESTHER NJERI'].map((n) => A.people.find((p) => p.name === n)).filter(Boolean);
    const WAY = { 'MAMA WANJIKU': ['Friends', 'Family'], 'JOSEPH MAINA MECHANIC': ['Family', 'Services'], 'KEVIN OTIENO': ['Services', 'Friends'], 'ESTHER NJERI': ['Friends', 'House help'] };
    const cats = [['👵', 'Family'], ['🎉', 'Friends'], ['🛵', 'Services'], ['🧺', 'House help']], sum = {}; let i = 0;
    const tally = () => { const r = Object.entries(sum).sort((a, b) => b[1] - a[1]), mx = r.length ? r[0][1] : 1; return r.length ? `<div class="htally">${r.map(([c, v]) => `<div><span>${(cats.find((x) => x[1] === c) || [''])[0]} ${esc(c)}</span><i style="--w:${Math.max(3, (v / mx) * 100)}%"></i><b>KES ${n0(v / A.monthsEq)} a month</b></div>`).join('')}</div>` : ''; };
    const JO = ppl.find((p) => /MECHANIC/.test(p.name)), JOB = JO ? A.outs.filter((t) => t.person && t.party === JO.name).map((t) => t.amt) : [];
    const jobs = () => { const s = $('#jsum'), on = $$('.jobs [aria-pressed="true"]', el).reduce((a, b) => a + JOB[+b.dataset.j], 0), all = JOB.reduce((a, b) => a + b, 0); if (s) s.innerHTML = `Labour <b>KES ${n0(all - on)}</b> · Spare parts <b>KES ${n0(on)}</b>`; };
    const draw = (focus) => {
      const p = ppl[i];
      el.innerHTML = p ? `<div class="hcard" style="--n:${ppl.length - i - 1}"><p class="small muted">${i + 1} of ${ppl.length}</p><h3 tabindex="-1">${esc(tc(p.name))}</h3><p>${p.count} sends, usually KES ${n0(p.typical)}</p><div class="hways" aria-hidden="true"><span>← ${esc(WAY[p.name][0])}</span><span>${esc(WAY[p.name][1])} →</span></div><b class="hstamp" aria-hidden="true"></b><p class="small muted hor">Swipe the card, or tap one:</p><div class="gpicks">${cats.map(([e, c]) => `<button type="button" data-c="${esc(c)}"><span aria-hidden="true">${e}</span> ${esc(c)}</button>`).join('')}</div></div>${tally()}`
        : `<div class="hcard"><h3 tabindex="-1">One person, two jobs</h3><p>Joseph the mechanic got ${JOB.length} payments. Tap the ones you think were spare parts.</p><div class="jobs">${JOB.map((v, k) => `<button type="button" aria-pressed="false" data-j="${k}">${n0(v)}</button>`).join('')}</div><p class="jsum" id="jsum" role="status"></p><p class="small muted">Do the same for a gardener's wages and farm tools, or a daughter's upkeep and school fees.</p><p><a class="textlink" href="#try">Do this with my own statement</a> <button class="linkbtn" type="button" id="hagain">Deal again</button></p></div>${tally()}`;
      if (focus) $('h3', el).focus({ preventScroll: true });
      const pick = (c) => { sum[c] = (sum[c] || 0) + p.total; i++; if (i === 1 && window.pdTrack) pdTrack('Demo played', { with: 'sort' }); draw(true); };
      $$('[data-c]', el).forEach((b) => { b.onclick = () => pick(b.dataset.c); });
      if (p) swipeCard($('.hcard', el), WAY[p.name], pick);
      if (!p) { $$('.jobs button', el).forEach((b) => { b.onclick = () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); jobs(); }; }); jobs(); }
      const ag = $('#hagain'); if (ag) ag.onclick = () => { i = 0; Object.keys(sum).forEach((k) => delete sum[k]); draw(true); };
    };
    draw(false);
  }
  { const l = $('#later'); if (l) l.href = 'https://wa.me/?text=' + encodeURIComponent('Reminder to self: add my M-PESA statement and see my year. https://pesa.mark.co.ke/#try'); }

  /* ---------- Your turn: paste, and see each SMS recognised here ---------- */
  (function () {
    const box = $('#homePaste'), out = $('#mine'), st = $('#homeStatus'); if (!box) return;
    const SAMPLE = `TIQ4H2KL7S Confirmed.You have received Ksh48,500.00 from ACME DESIGN LTD on 26/9/26 at 9:14 AM New M-PESA balance is Ksh49,180.00. Transaction cost, Ksh0.00.

TIR2B7MX0P Confirmed. Ksh2,350.00 paid to NAIVAS WESTLANDS. on 26/9/26 at 6:41 PM.New M-PESA balance is Ksh46,830.00. Transaction cost, Ksh0.00.

TIS9C3QW1E Confirmed. Ksh1,500.00 sent to WANJIRU KAMAU 0712000486 on 27/9/26 at 7:02 PM. New M-PESA balance is Ksh45,307.00. Transaction cost, Ksh23.00.

TJW3F5YC8L Confirmed. Fuliza M-PESA amount is Ksh640.00. Access Fee charged Ksh6.40. Total Fuliza M-PESA outstanding amount is Ksh646.40 due on 2/11/26.

TJW3F5YC8L Confirmed. Ksh640.00 paid to KPLC PREPAID for account 37185520496 on 3/10/26 at 9:48 PM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.`;
    const KIND = { credit_draw: ['Fuliza borrowed', 'credit'], credit_repay: ['Fuliza repaid', 'credit'], loan_in: ['Loan taken', 'loan'], loan_repay: ['Loan repaid', 'loan'] };
    const say = (m, k) => { st.textContent = m; st.className = 'status' + (k ? ' ' + k : ''); };
    let live = null;
    function read() {
      const text = box.value.trim(), sample = text === SAMPLE.trim(); out.hidden = true;
      if (!text) { say('Paste at least one M-PESA SMS first.', 'err'); box.focus(); return; }
      let R = null, A = null; try { R = window.PDParse.fromMessages(text, 'pasted'); } catch (e) { /* shown below */ }
      if (!R || !R.txs.length) { say("We couldn't find a mobile money SMS in that. Copy the whole message, starting from the code.", 'err'); window.pdTrack && pdTrack('Read failed', { why: 'home paste' }); return; }
      try { A = window.PDAnalyse.analyse(R.txs, {}); } catch (e) { /* too little to analyse */ }
      const cur = R.txs[0].cur || 'KES', M = (x) => cur + ' ' + Math.round(x).toLocaleString('en-GB'), rows = (A ? A.txs : R.txs).filter((t) => KIND[t.type] || t.dir === 'in' || t.dir === 'out');
      const span = A ? A.nDays : 1, enough = rows.length >= 20 && span >= 14, fee = rows.reduce((s, t) => s + (t.fee || 0), 0), sum = (d) => rows.filter((t) => t.dir === d && !KIND[t.type]).reduce((s, t) => s + t.amt, 0), fz = rows.filter((t) => t.type === 'credit_draw').reduce((s, t) => s + t.amt, 0);
      say('');
      const item = (t, i) => { const k = KIND[t.type], c = k ? k[1] : t.dir; return `<li class="slip ${c}" style="--i:${Math.min(i, 9)}"><span class="slip-in"><b>${k ? '' : t.dir === 'in' ? '+' : '−'}${esc(M(t.amt))}</b><span>${esc(k ? k[0] : tc(t.party || 'Payment'))}</span><em>${esc(k ? 'Overdraft or loan' : t.category || (t.dir === 'in' ? 'Money in' : 'Money out'))}</em></span></li>`; };
      out.innerHTML = `<h3 tabindex="-1">${rows.length === 1 ? 'We read 1 SMS' : `We read ${n0(rows.length)} ${rows.length > 30 ? 'transactions' : 'SMS'}`}${sample ? ' from the sample' : ''}</h3>${R.repeats ? `<p class="small muted">${n0(R.repeats)} ${R.repeats === 1 ? 'was a repeat, so we counted it' : 'were repeats, so we counted each'} once.</p>` : ''}<ul class="slips">${rows.slice(0, 6).map(item).join('')}</ul>${rows.length > 6 ? `<p class="small muted">And ${n0(rows.length - 6)} more.</p>` : ''}
        <p class="slip-sum"><span class="in">${esc(M(sum('in')))} in</span><span class="out">${esc(M(sum('out')))} out</span>${fz ? `<span class="credit">${esc(M(fz))} Fuliza</span>` : ''}<span>${esc(M(fee))} in charges</span></p>
        ${enough ? '<figure class="y3-fig" id="mineYear"></figure><div class="btn-row"><button class="btn" type="button" id="mineTell">Read my full story</button></div>' : `<p>${sample ? 'That is what happens to yours.' : 'That is all it takes.'} The patterns appear when it has a few months to read.</p><div class="btn-row"><a class="btn" href="#start" data-go="pdf">Add my statement</a><button class="linkbtn" type="button" id="mineAgain">Paste more SMS</button></div>`}`;
      out.hidden = false; const h3 = $('h3', out); h3.focus({ preventScroll: true }); out.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
      requestAnimationFrame(() => requestAnimationFrame(() => out.classList.add('dealt')));
      if (enough) { const f = $('#mineYear'); A.provider = R.provider; live = window.PDYear3D && window.PDYear3D.mount(f, A); if (!live) f.remove(); $('#mineTell').onclick = () => window.PDApp && window.PDApp.tell(R); }
      else { $('#mineAgain').onclick = () => { out.hidden = true; box.focus(); box.select(); }; $('[data-go]', out).onclick = () => setTimeout(() => { const s = $('.source[data-src="pdf"]'); if (s) s.click(); }, 60); }
      window.pdTrack && pdTrack(sample ? 'Sample read' : 'Data loaded', { route: 'home', kind: 'sms', months: String(Math.max(1, Math.round(span / 30))) });
    }
    const go = () => { out.classList.remove('dealt'); read(); };
    $('#homeRead').addEventListener('click', go); $('#homeSample').addEventListener('click', () => { box.value = SAMPLE; go(); });
    box.addEventListener('paste', () => setTimeout(go, 30)); // pasting is the decision, so read straight away
  })();

  /* ---------- Wrapped: three slides standing in depth, turning as the page scrolls ---------- */
  /* ---------- Six pictures of the demo year, one per tool ---------- */
  function tiles(A) {
    const V = (k) => $(`[data-tv="${k}"]`), N = (k, v) => { $(`.tnum[data-t="${k}"]`).textContent = v; }, M = (v) => 'KES ' + n0(v);
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], mon = (s) => MON[+s.slice(5, 7) - 1];
    const seen = (k) => whenSeen(V(k));

    // Charges: a column a month, stacked by what was charged. The dearest month carries its own label
    { const F = A.feeMonths.map((m) => ({ m: m.month, s: [m.transaction, m.credit, m.loans + m.penalties] })), sum = (f) => f.s.reduce((a, b) => a + b, 0), mx = Math.max(...F.map(sum)), C3 = ['fee', 'credit', 'loan'];
      N('price', M(A.feesTotal));
      const key = [['fee', 'Sending and withdrawing', A.txFees], ['credit', 'Fuliza', A.creditFees], ['loan', 'M-Shwari loans', A.loanCost]];
      V('price').innerHTML = `<span class="fc">${F.map((f, i) => `<span class="fcol" style="--d:${i * 45}ms">${sum(f) === mx ? `<b>${n0(mx)}</b>` : ''}<span class="fst" style="height:${sum(f) / mx * 100}%">${f.s.map((v, k) => (v ? `<i style="flex:${v};background:var(--${C3[k]})"></i>` : '')).reverse().join('')}</span><small>${mon(f.m)}</small></span>`).join('')}</span>`; seen('price');
      $('#feeKey').innerHTML = `<span class="kept"><b>${M(A.avoidableTotal)}</b> of it she could have kept</span>` + key.map(([c, l, v]) => `<span><i style="background:var(--${c})"></i><span>${l}</span><b>${n0(v)}</b></span>`).join(''); }

    // Fuliza: a row a month, a square a day, red where the day ended owing
    { const rows = {}; A.daily.forEach((d) => { (rows[d.date.slice(0, 7)] = rows[d.date.slice(0, 7)] || {})[+d.date.slice(8)] = d.owed > 0; });
      N('credit', A.creditDays + ' days');
      V('credit').innerHTML = `<span class="dg">${Object.keys(rows).map((m, i) => `<small>${i % 2 ? '' : mon(m)}</small>${Array.from({ length: 31 }, (_, k) => { const v = rows[m][k + 1]; return `<i${v === undefined ? ' class="no"' : v ? ' class="ow"' : ''}></i>`; }).join('')}`).join('')}</span><span class="dax"><span>1st</span><span>31st</span></span>`; }

    // Budget: the last six months against the six before, for the four lines that moved most
    { const mid = A.daily[Math.floor(A.daily.length / 2)].date, mo = A.daily.length / 2 / 30.44, by = {}, skip = [...(window.PDMerchants.OWN_MONEY || []), 'People', 'Rent & housing'];
      A.outs.forEach((t) => { if (skip.includes(t.category) || t.person) return; const r = by[t.category] = by[t.category] || [0, 0]; r[t.ts.slice(0, 10) < mid ? 0 : 1] += t.amt / mo; });
      const R = Object.entries(by).map(([c, [a, b]]) => ({ c, a, b, d: b - a })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 4), mx = Math.max(...R.flatMap((r) => [r.a, r.b]));
      N('budget', '6 months v 6 months');
      V('budget').innerHTML = `<span class="hv">${R.map((r) => `<span class="hr"><span class="hl">${esc(r.c.split(' & ')[0])}</span><span class="hbars"><i style="width:${r.a / mx * 100}%"></i><i class="now" style="width:${r.b / mx * 100}%"></i></span><b class="${r.d > 0 ? 'up' : 'dn'}">${r.d > 0 ? '+' : '−'}${n0(Math.abs(r.d))}</b></span>`).join('')}</span><span class="fkey"><span><i class="k-then"></i>Before</span><span><i class="k-now"></i>Now, KES a month</span></span>`; }

    // People: a ribbon each, as thick as what they were sent
    { const P = A.people.slice(0, 7), T = P.reduce((s, p) => s + p.total, 0), H = 224, avail = 42; let y0 = (H - avail) / 2;
      const rowH = H / P.length;
      N('sort', A.people.length + ' people');
      const paths = P.map((p, i) => { const w = Math.max(1.5, p.total / T * avail), a = y0 + w / 2; y0 += w; const b = rowH * (i + .5); return `<path d="M0,${a.toFixed(1)}C60,${a.toFixed(1)} 60,${b.toFixed(1)} 120,${b.toFixed(1)}" stroke-width="${w.toFixed(1)}"/>`; }).join('');
      V('sort').innerHTML = `<span class="rb"><svg viewBox="0 0 120 ${H}" preserveAspectRatio="none">${paths}</svg><span class="rn">${P.map((p) => `<span>${esc(tc(p.name.split(' ').slice(0, 2).join(' ')))}<b>${p.total >= 1e5 ? n0(p.total / 1e3) : (p.total / 1e3).toFixed(1)}k</b></span>`).join('')}</span></span>`; }

    // Wrapped: three slides, fanned
    V('wrapped').innerHTML = `<span class="wr">${[['out', M(A.feesTotal), 'went on charges'], ['ink', '', 'Her year in a ring'], ['cr', A.creditDays + ' days', 'ended owing Fuliza']].map(([c, b, t]) => `<span class="ws ${c}">${b ? `<b>${b}</b>` : '<canvas width="280" height="280"></canvas>'}<small>${t}</small></span>`).join('')}</span>`;
    { const c = $('canvas', V('wrapped')); if (c && window.PDYear3D.ring) window.PDYear3D.ring(c.getContext('2d'), A, { cx: 140, cy: 140, r: 136, t: 1 }); }

    // AI: the question, and who it can go to
    V('ai').innerHTML = `<span class="aq-b">Here is my M-PESA year in numbers. I paid ${M(A.feesTotal)} in charges. What should I change first?</span><span class="aq-n">Copy our prompt and paste it into:</span><span class="aq-l">${Object.keys(AIS).map((k) => `<span class="ai" data-ai="${k}"></span>`).join('')}</span>`;
    $$('.ai', V('ai')).forEach(fillAi);
    ['credit', 'budget', 'sort', 'wrapped', 'ai'].forEach(seen);
  }

  /* ---------- Minis from the demo year ---------- */
  fetch('demo/demo-mpesa-sms.json').then((r) => r.text()).then((t) => {
    const R = window.PDParse.fromMessages(t, 'demo');
    // The same 12 months the demo story uses, so every figure here matches it
    const last = R.txs.map((t) => t.ts).sort().pop().slice(0, 10), from = new Date(last + 'T00:00:00Z'); from.setUTCMonth(from.getUTCMonth() - 12); from.setUTCDate(from.getUTCDate() + 1);
    const A = window.PDAnalyse.analyse(R.txs, { start: from.toISOString().slice(0, 10) });
    if (!A) return;
    A.provider = R.provider; year(A); hand(A);
    tiles(A);
  }).catch(() => { $$('.mbig').forEach((b) => { if (b.textContent === '…') b.textContent = ''; }); });
})();
