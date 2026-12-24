/* Pesadithi Lab: home page. Live minis drawn from the demo year, the wallet ticker, shared-money roles and AI logo slots. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const n0 = (v) => Math.round(v).toLocaleString('en-GB');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tc = (s) => String(s).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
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
    const ask = document.getElementById('try'), gate = document.getElementById('guess'), foot = document.querySelector('footer');
    let ready = false, askIn = false, footIn = false;
    const isHome = () => !location.hash || ['#home', '#', '#try'].includes(location.hash);
    const render = () => { const on = mq.matches && isHome() && ready && !askIn && !footIn; bar.hidden = !mq.matches || !isHome(); bar.classList.toggle('on', on); bar.inert = !on; };
    if ('IntersectionObserver' in window) {
      // Value first: the bar waits until the guessing game has gone by
      if (gate) new IntersectionObserver((e) => { ready = !e[0].isIntersecting && e[0].boundingClientRect.top < 0; render(); }).observe(gate);
      if (ask) new IntersectionObserver((e) => { askIn = e[0].isIntersecting; render(); }).observe(ask);
      if (foot) new IntersectionObserver((e) => { footIn = e[0].isIntersecting; render(); }).observe(foot);
    }
    window.addEventListener('hashchange', render); mq.addEventListener && mq.addEventListener('change', render);
    render();
  })();
  if (!$('#minis')) return;

  /* ---------- Demo buttons and route shortcuts ---------- */
  $('#btnDemo2').addEventListener('click', () => window.PDApp && window.PDApp.playDemo());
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
      card: ['Ours · October', [['Rent', '45,000', 'You'], ['School fees', '38,500', 'Amina'], ['Groceries', '21,340', 'You 60 · Amina 40'], ['Home help', '12,000', 'Amina']], 'Tightest week together: 22 to 28 Oct']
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
    const KN = { 'Eating out & coffee': 'Eating out', 'Groceries & household': 'Groceries', 'Rent & housing': 'Rent', 'Transport & fuel': 'Transport', 'Bills & utilities': 'Bills' };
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
  function guess(A) {
    const el = $('#gcard'); if (!el) return; const M = (v) => 'KES\u00a0' + n0(v), cat = (k) => (A.categories.find((c) => c.category === k) || { total: 0 }).total;
    const half = Math.round(A.lifespan), pay = Math.max(...A.ins.map((t) => t.amt)), ppl = A.people.reduce((s, p) => s + p.total, 0);
    const tops = [['Eating out', cat('Eating out & coffee')], ['Groceries', cat('Groceries & household')], ['Sending money to people', ppl]], best = tops.slice().sort((a, b) => b[1] - a[1])[0];
    const opts = [Math.round(A.feesTotal / 10 / 10) * 10, Math.round(A.feesTotal / 3 / 100) * 100, Math.round(A.feesTotal)];
    const Q = [
      { q: `${M(pay)} lands on payday. How many days until half of it is gone?`, kind: 'range', right: half,
        a: (g) => [`${half} days.`, Math.abs(g - half) <= 1 ? 'You read her well.' : g > half ? `You gave her ${g - half} more than she managed.` : `She held on ${half - g} longer than you thought.`],
        you: ['And you? Half of your pay lasts', ['less than a week', 'about two weeks', 'most of the month'], 'half'] },
      { q: 'After rent, what took the most of her money this year?', kind: 'pick', items: tops.map((t) => t[0]), right: tops.indexOf(tops.find((t) => t[0] === best[0])),
        a: (g) => [`${best[0]}: ${M(best[1])}.`, tops[g][0] === best[0] ? 'You saw it coming.' : `More than ${tops[g][0].toLowerCase()}, at ${M(tops[g][1])}.`], bars: tops,
        you: ['And you? After rent, most of yours goes on', ['food', 'family', 'transport'], 'top'] },
      { q: 'What did fees and charges cost her over the year?', kind: 'pick', items: opts.map(M), right: 2,
        a: (g) => [`${M(A.feesTotal)}.`, `${g === 2 ? 'Right.' : 'More than most people guess.'} That is about ${M(A.feesTotal / A.nDays)} every single day, and ${M(A.avoidableTotal)} of it was avoidable.`],
        you: ['And you? A year of charges probably costs you', ['under KES 2,000', 'around KES 5,000', 'over KES 10,000'], 'fees'] }
    ];
    let i = 0, hits = 0;
    const drain = (g) => { const P = A.drain.filter((d) => d.remaining != null), W = 320, H = 96, x = (d) => 4 + (d / 30) * (W - 8), y = (v) => H - 20 - v * (H - 30), l = P.map((d, k) => `${k ? 'L' : 'M'}${x(d.day).toFixed(1)},${y(d.remaining).toFixed(1)}`).join('');
      return `<svg class="gviz" viewBox="0 0 ${W} ${H}" role="img" aria-label="What is left of payday, day by day. Half is gone by day ${half}."><path d="${l}L${x(P[P.length - 1].day)},${H - 20}L4,${H - 20}Z" fill="${C.in}" opacity=".16"/><path d="${l}" fill="none" stroke="${C.in}" stroke-width="2.5"/><line x1="${x(half)}" x2="${x(half)}" y1="6" y2="${H - 20}" stroke="${C.out}" stroke-width="2"/><line x1="${x(g)}" x2="${x(g)}" y1="6" y2="${H - 20}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 4"/><text x="4" y="${H - 5}" class="vt">payday</text><text x="${W - 4}" y="${H - 5}" class="vt" text-anchor="end">day 30</text></svg>`; };
    const dots = () => `<p class="gstep">${Q.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}<span class="sr">Question ${i + 1} of ${Q.length}</span></p>`;
    const swap = (html, focus) => { el.innerHTML = html; el.classList.remove('deal'); void el.offsetWidth; el.classList.add('deal'); if (focus) el.focus({ preventScroll: true }); };
    function ask(focus) {
      const c = Q[i]; swap(`${dots()}<h3>${esc(c.q)}</h3>` + (c.kind === 'range' ? `<output class="gout" id="gout">15 days</output><input type="range" class="y3-range" id="grange" min="1" max="30" value="15" style="--at:48.3%" aria-label="Your guess, in days"><div class="btn-row"><button class="btn" type="button" id="glock">Lock it in</button></div>` : `<div class="gpicks">${c.items.map((t, k) => `<button type="button" data-g="${k}">${esc(t)}</button>`).join('')}</div>`), focus);
      if (c.kind === 'range') { const r = $('#grange'), o = $('#gout'); r.addEventListener('input', () => { o.textContent = r.value + (r.value === '1' ? ' day' : ' days'); r.style.setProperty('--at', ((r.value - 1) / 29) * 100 + '%'); r.setAttribute('aria-valuetext', o.textContent); }); $('#glock').onclick = () => tell(+r.value); }
      else $$('[data-g]', el).forEach((b) => { b.onclick = () => tell(+b.dataset.g); });
    }
    function tell(g) {
      const c = Q[i], [big, small] = c.a(g); if (c.kind === 'range' ? Math.abs(g - c.right) <= 1 : g === c.right) hits++; if (!i && window.pdTrack) pdTrack('Demo played', { with: 'guess' });
      const mx = c.bars && Math.max(...c.bars.map((b) => b[1]));
      swap(`${dots()}<p class="gbig">${esc(big)}</p><p class="gsmall">${esc(small)}</p>${c.kind === 'range' ? drain(g) : ''}${c.bars ? `<div class="gbars">${c.bars.map((b) => `<div><span>${esc(b[0])}</span><i style="--w:${(b[1] / mx) * 100}%"></i><b>${n0(b[1])}</b></div>`).join('')}</div>` : ''}
        <div class="gyou"><p>${esc(c.you[0])}</p><div class="gpicks small">${c.you[1].map((t) => `<button type="button" data-y="${esc(t)}">${esc(t)}</button>`).join('')}</div><button class="linkbtn" type="button" id="gskip">Not sure</button></div>`, true);
      const on = (t) => { if (t) ME.guesses[c.you[2]] = t; recall(); i++; if (i < Q.length) ask(true); else end(); };
      $$('[data-y]', el).forEach((b) => { b.onclick = () => on(b.dataset.y); }); $('#gskip').onclick = () => on(null);
    }
    function end() {
      const mine = Object.keys(ME.guesses).length;
      swap(`<p class="gbig">${hits} of 3 on Amani.</p><p class="gsmall">${mine ? `You also made ${mine === 1 ? 'a guess' : mine + ' guesses'} about yourself. Your own statement can mark ${mine === 1 ? 'it' : 'them'}.` : 'Most people find their own year harder to guess.'}</p><div class="btn-row"><a class="textlink" href="#try">Check my own year</a><button class="linkbtn" type="button" id="gagain">Play again</button></div>`, true);
      $('#gagain').onclick = () => { i = 0; hits = 0; ask(true); };
    }
    ask(false);
  }

  /* ---------- Which of these is you? ---------- */
  (function () {
    const box = $('#askPats'), bs = $$('.metoo'); if (!box) return;
    const upd = () => { const n = ME.pats.length; box.innerHTML = n ? `<p><b>${n} of 6 sound${n === 1 ? 's' : ''} like you.</b> Your SMS can tell you if ${n === 1 ? "it's" : "they're"} true, with your own numbers.</p><a class="btn ghost" href="#try">Check if I'm right</a>` : ''; recall(); };
    bs.forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); ME.pats = on ? ME.pats.concat(b.dataset.me) : ME.pats.filter((x) => x !== b.dataset.me); upd(); }));
  })();

  /* ---------- One hand of Sort your people ---------- */
  function hand(A) {
    const el = $('#hand'); if (!el) return; const ppl = ['MAMA WANJIKU', 'JOSEPH MAINA MECHANIC', 'KEVIN OTIENO', 'ESTHER NJERI'].map((n) => A.people.find((p) => p.name === n)).filter(Boolean);
    const cats = [['👵', 'Family'], ['🎉', 'Friends'], ['🛵', 'Services'], ['🧺', 'House help']], sum = {}; let i = 0;
    const tally = () => { const r = Object.entries(sum).sort((a, b) => b[1] - a[1]), mx = r.length ? r[0][1] : 1; return r.length ? `<div class="htally">${r.map(([c, v]) => `<div><span>${(cats.find((x) => x[1] === c) || [''])[0]} ${esc(c)}</span><i style="--w:${Math.max(3, (v / mx) * 100)}%"></i><b>KES ${n0(v / A.monthsEq)} a month</b></div>`).join('')}</div>` : ''; };
    const JO = ppl.find((p) => /MECHANIC/.test(p.name)), JOB = JO ? A.outs.filter((t) => t.person && t.party === JO.name).map((t) => t.amt) : [];
    const jobs = () => { const s = $('#jsum'), on = $$('.jobs [aria-pressed="true"]', el).reduce((a, b) => a + JOB[+b.dataset.j], 0), all = JOB.reduce((a, b) => a + b, 0); if (s) s.innerHTML = `Labour <b>KES ${n0(all - on)}</b> · Spare parts <b>KES ${n0(on)}</b>`; };
    const draw = (focus) => {
      const p = ppl[i];
      el.innerHTML = p ? `<div class="hcard" style="--n:${ppl.length - i - 1}"><p class="small muted">${i + 1} of ${ppl.length}</p><h3 tabindex="-1">${esc(tc(p.name))}</h3><p>${p.count} sends, usually KES ${n0(p.typical)}</p><div class="gpicks">${cats.map(([e, c]) => `<button type="button" data-c="${esc(c)}"><span aria-hidden="true">${e}</span> ${esc(c)}</button>`).join('')}</div></div>${tally()}`
        : `<div class="hcard"><h3 tabindex="-1">One person, two jobs</h3><p>Joseph the mechanic got ${JOB.length} payments. Tap the ones you think were spare parts.</p><div class="jobs">${JOB.map((v, k) => `<button type="button" aria-pressed="false" data-j="${k}">${n0(v)}</button>`).join('')}</div><p class="jsum" id="jsum" role="status"></p><p class="small muted">Do the same for a gardener's wages and farm tools, or a daughter's upkeep and school fees.</p><p><a class="textlink" href="#try">Sort my own people</a> <button class="linkbtn" type="button" id="hagain">Deal again</button></p></div>${tally()}`;
      if (focus) $('h3', el).focus({ preventScroll: true });
      $$('[data-c]', el).forEach((b) => { b.onclick = () => { sum[b.dataset.c] = (sum[b.dataset.c] || 0) + p.total; i++; if (i === 1 && window.pdTrack) pdTrack('Demo played', { with: 'sort' }); draw(true); }; });
      if (!p) { $$('.jobs button', el).forEach((b) => { b.onclick = () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); jobs(); }; }); jobs(); }
      const ag = $('#hagain'); if (ag) ag.onclick = () => { i = 0; Object.keys(sum).forEach((k) => delete sum[k]); draw(true); };
    };
    draw(false);
  }
  { const l = $('#later'); if (l) l.href = 'https://wa.me/?text=' + encodeURIComponent('Reminder to self: load my M-PESA statement and see my year. https://pesa.mark.co.ke/#try'); }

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
      out.innerHTML = `<h3 tabindex="-1">${rows.length === 1 ? 'We read 1 SMS' : `We read ${n0(rows.length)} ${rows.length > 30 ? 'transactions' : 'SMS'}`}${sample ? ' from the sample' : ''}</h3><ul class="slips">${rows.slice(0, 6).map(item).join('')}</ul>${rows.length > 6 ? `<p class="small muted">And ${n0(rows.length - 6)} more.</p>` : ''}
        <p class="slip-sum"><span class="in">${esc(M(sum('in')))} in</span><span class="out">${esc(M(sum('out')))} out</span>${fz ? `<span class="credit">${esc(M(fz))} Fuliza</span>` : ''}<span>${esc(M(fee))} in charges</span></p>
        ${enough ? '<figure class="y3-fig" id="mineYear"></figure><div class="btn-row"><button class="btn" type="button" id="mineTell">Read my full story</button></div>' : `<p>${sample ? 'That is what happens to yours.' : 'That is all it takes.'} The patterns appear when it has a few months to read.</p><div class="btn-row"><a class="btn" href="#start" data-go="pdf">Load my year</a><button class="linkbtn" type="button" id="mineAgain">Paste more SMS</button></div>`}`;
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
  function fan(A) {
    const el = $('#fan'); if (!el) return; const M = (v) => 'KES ' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'm' : n0(v)), foot = '<span class="fs-foot">Pesa<i>dithi</i></span>';
    el.innerHTML = [['out', M(A.feesTotal), 'went on fees and charges'], ['photo', 'The dry week', 'is the pattern of her year'], ['ink', '', 'Her money fingerprint'], ['credit', A.creditDays + ' days', `of ${A.nDays} ended owing Fuliza`], ['mint', Math.round(A.lifespan) + ' days', 'until half of payday is gone']].map(([c, b, t], i) => `<div class="fs ${c}" style="--k:${i - 2}">${b ? `<b>${esc(b)}</b>` : '<canvas width="480" height="480"></canvas>'}<span>${esc(t)}</span>${foot}</div>`).join('');
    { const c = $('canvas', el), x = c.getContext('2d'), paint = (t) => { x.clearRect(0, 0, 480, 480); window.PDYear3D.ring(x, A, { cx: 240, cy: 240, r: 236, t }); }; paint(reduce ? 1 : 0); if (!reduce) whenSeen(el, () => { const t0 = performance.now(), f = (n) => { const t = Math.min(1, (n - t0) / 2200); paint(1 - Math.pow(1 - t, 2)); if (t < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
    if (reduce) return; let q = 0; const on = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; el.style.setProperty('--p', (((r.top + r.height / 2) / innerHeight - 0.5) * -2).toFixed(3)); }); };
    window.addEventListener('scroll', on, { passive: true }); on();
  }

  /* ---------- Minis from the demo year ---------- */
  fetch('demo/demo-mpesa-sms.json').then((r) => r.text()).then((t) => {
    const R = window.PDParse.fromMessages(t, 'demo');
    // The same 12 months the demo story uses, so every figure here matches it
    const last = R.txs.map((t) => t.ts).sort().pop().slice(0, 10), from = new Date(last + 'T00:00:00Z'); from.setUTCMonth(from.getUTCMonth() - 12); from.setUTCDate(from.getUTCDate() + 1);
    const A = window.PDAnalyse.analyse(R.txs, { start: from.toISOString().slice(0, 10) });
    if (!A) return;
    A.provider = R.provider; year(A); guess(A); hand(A); fan(A);
    const K = (k) => $(`.mbig[data-k="${k}"]`);
    const V = (k) => $(`.mv[data-viz="${k}"]`);
    const card = (k) => $(`.mini[data-m="${k}"]`);

    // 1. How long money lasts: payday fills, then drains
    if (V('lasts')) {
      const W = 300, H = 128, P = 6; const pts = A.drain.filter((d) => d.remaining != null);
      const x = (d) => P + (d / 30) * (W - 2 * P), y = (v) => H - 18 - v * (H - 34);
      const line = pts.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)},${y(d.remaining).toFixed(1)}`).join('');
      const area = `${line}L${x(pts[pts.length - 1].day).toFixed(1)},${H - 18}L${x(0)},${H - 18}Z`;
      const ls = Math.round(A.lifespan);
      V('lasts').innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="gl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${C.in}" stop-opacity=".32"/><stop offset="1" stop-color="${C.in}" stop-opacity=".04"/></linearGradient><clipPath id="cl"><rect class="wipe" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
        <g clip-path="url(#cl)"><path d="${area}" fill="url(#gl)"/><path d="${line}" fill="none" stroke="${C.in}" stroke-width="2.4" stroke-linejoin="round"/></g>
        <line x1="${x(ls)}" x2="${x(ls)}" y1="${y(1) - 4}" y2="${H - 18}" stroke="${C.out}" stroke-width="1.6" stroke-dasharray="3 3" class="half"/>
        <circle cx="${x(ls)}" cy="${y(0.5)}" r="5" fill="#fff" stroke="${C.out}" stroke-width="2.2" class="half"/>
        <text x="${x(ls) + 9}" y="${y(0.5) - 8}" class="vt half">half gone</text>
        <line x1="${P}" x2="${W - P}" y1="${H - 18}" y2="${H - 18}" stroke="${C.line}"/>
        <text x="${P}" y="${H - 4}" class="vt">payday</text><text x="${W - P}" y="${H - 4}" class="vt" text-anchor="end">day 30</text></svg>`;
      whenSeen(card('lasts'), () => countTo(K('lasts'), ls, (v) => Math.round(v) + ' days'));
    }

    // 2. The month inside the month: 31 days, low balance in red, Fuliza days dotted
    {
      const dom = A.dom; const mx = Math.max(...dom.map((d) => d.medianBalance)) || 1;
      const cells = dom.map((d, i) => {
        const c = i % 7, r = Math.floor(i / 7); const low = 1 - d.medianBalance / mx;
        const fill = low > 0.75 ? '#f3b8b1' : low > 0.5 ? '#fadcd8' : low > 0.25 ? '#eef3f0' : C.mint;
        const isLow = d.day === A.lowDay.day;
        return `<g class="cell" style="--d:${i * 22}ms"><rect x="${c * 42 + 2}" y="${r * 25 + 2}" width="38" height="21" rx="4" fill="${fill}" ${isLow ? `stroke="${C.out}" stroke-width="2"` : ''}/><text x="${c * 42 + 8}" y="${r * 25 + 16}" class="vt ${isLow ? 'b' : ''}">${d.day}</text>${d.creditShare > 0.15 ? `<circle cx="${c * 42 + 33}" cy="${r * 25 + 12}" r="3.4" fill="${C.credit}"/>` : ''}</g>`;
      }).join('');
      V('cal').innerHTML = `<svg viewBox="0 0 296 128">${cells}</svg><div class="vkey"><span><i style="background:#f3b8b1"></i>runs low</span><span><i class="dot" style="background:${C.credit}"></i>Fuliza day</span></div>`;
      const d = A.lowDay.day; const ord = d + (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th');
      K('cal').textContent = 'The ' + ord;
    }

    // 3. Money clock: 24 radial bars, after 10pm in red
    if (V('clock')){
      const S = 150, cx = S / 2, cy = S / 2, r0 = 24, r1 = 70; const mx = Math.max(...A.byHour) || 1;
      const late = (h) => h >= 22 || h < 5;
      const bars = A.byHour.map((v, h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2; const len = 3 + (v / mx) * (r1 - r0);
        const x1 = cx + Math.cos(a) * r0, y1 = cy + Math.sin(a) * r0, x2 = cx + Math.cos(a) * (r0 + len), y2 = cy + Math.sin(a) * (r0 + len);
        return `<line class="hb" style="--d:${h * 30}ms" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${late(h) ? C.out : C.brand}" stroke-width="5.2" stroke-linecap="round"/>`;
      }).join('');
      V('clock').innerHTML = `<svg viewBox="0 0 ${S} ${S}"><circle cx="${cx}" cy="${cy}" r="${r0 - 6}" fill="${C.mint}"/>${bars}<text x="${cx}" y="${cy - 1}" text-anchor="middle" class="vt">24</text><text x="${cx}" y="${cy + 10}" text-anchor="middle" class="vt">hours</text><text x="${cx}" y="10" text-anchor="middle" class="vt">midnight</text><text x="${cx}" y="${S - 2}" text-anchor="middle" class="vt">noon</text></svg>`;
      const share = A.habits.lateNightShare * 100;
      whenSeen(card('clock'), () => countTo(K('clock'), share, (v) => v.toFixed(1) + '% after 10pm'));
    }

    // 4. The price you paid: one bar, three kinds of cost, the avoidable slice marked
    if (V('fees')) {
      const parts = [['Transaction fees', A.txFees, C.fee], ['Fuliza charges', A.creditFees, C.credit], ['Loan costs', A.loanCost, C.loan]].filter((p) => p[1] > 0);
      const tot = parts.reduce((s, p) => s + p[1], 0) || 1; let acc = 0;
      const segs = parts.map(([l, v, c], i) => { const w = (v / tot) * 100; const s = `<span class="seg" style="--w:${w}%;--l:${acc}%;background:${c};--d:${i * 160}ms" title="${esc(l)}"></span>`; acc += w; return s; }).join('');
      V('fees').innerHTML = `<div class="feebar">${segs}</div><div class="feekey">${parts.map(([l, v, c]) => `<span><i style="background:${c}"></i>${esc(l)}<b>${n0(v)}</b></span>`).join('')}</div><div class="avoid"><b>KES ${n0(A.avoidableTotal)}</b> of it was avoidable</div>`;
      whenSeen(card('fees'), () => countTo(K('fees'), A.feesTotal, (v) => 'KES ' + n0(v)));
    }

    // 5. Sort your people: names flick into categories
    if (V('sort')){
      const ppl = A.people.slice(0, 4); const cats = ['Family support', 'Household and home help', 'Friends and social', 'Work and business'];
      V('sort').innerHTML = `<div class="deckm">${ppl.map((p, i) => `<div class="pc" style="--i:${i}"><b>${esc(tc(p.name))}</b><small>${p.count} sends · KES ${n0(p.total)}</small></div>`).join('')}</div><div class="chips">${cats.map((c) => `<span>${esc(c)}</span>`).join('')}</div>`;
      K('sort').textContent = A.people.length + ' people';
      const deck = $('.deckm', V('sort')); const chips = $$('.chips span', V('sort'));
      let j = 0;
      const flick = () => { const cardsEl = $$('.pc', deck); const top = cardsEl[cardsEl.length - 1 - (j % cardsEl.length)]; chips.forEach((c) => c.classList.remove('hit')); const ci = j % chips.length; top.classList.add('out'); chips[ci].classList.add('hit'); setTimeout(() => { top.classList.remove('out'); deck.prepend(top); }, 700); j++; };
      if (!reduce) whenSeen(card('sort'), () => setInterval(flick, 1900));
    }

    // 6. Ask your AI: a typed prompt and the size of the summary
    if (V('ai')){
      const QS = [
        ['chatgpt', 'ChatGPT', `Half of each payday is gone in ${Math.round(A.lifespan)} days. What should I change first?`],
        ['claude', 'Claude', `I was on Fuliza ${A.creditDays} days this year. How do I lean on it less without losing my limit?`],
        ['gemini', 'Gemini', `Charges cost me KES ${n0(A.feesTotal)}. Which ones could I have avoided?`],
        ['deepseek', 'DeepSeek', 'Which week of the month should I plan around, and why?'],
        ['copilot', 'Copilot', 'Give me 3 things to try next month, smallest first.']
      ];
      const tEl = $('#aiType'), who = $('#aiWho');
      const pick = (k) => $$('#aiRow .ai-tile').forEach((t) => t.classList.toggle('on', t.dataset.k === k));
      let qi = 0, timer = null;
      const show = () => {
        const [k, name, q] = QS[qi % QS.length]; pick(k); who.textContent = 'You, in ' + name;
        if (reduce) { tEl.textContent = q; return; }
        let i = 0; const f = () => { tEl.textContent = q.slice(0, i); i += 2; if (i <= q.length + 1) timer = setTimeout(f, 30); else timer = setTimeout(() => { qi++; show(); }, 2600); }; f();
      };
      whenSeen(card('ai'), show);
      K('ai').textContent = '5 assistants';
    }

    $$('.mini').forEach((m) => { if (!onIn.has(m)) whenSeen(m); });
  }).catch(() => { $$('.mbig').forEach((b) => { if (b.textContent === '…') b.textContent = ''; }); });
})();
