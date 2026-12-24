/* Pesadithi: a year of money as a landscape. One column per day, one row per pay month.
   Three views of the same days. left: what was left at midnight, with days owing an overdraft (Fuliza) hanging
   below the ground. flow: money in above, money out below, on one scale. where: one kind of spending at a time.
   Plain canvas with its own small projection: no library, and it only draws while something moves. */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DAY = 864e5, D = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dateText = (s) => { const d = new Date(D(s)); return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => [0, 1, 2].map((i) => lerp(a[i], b[i], t));
  const css = (c, k) => `rgb(${c.map((v) => Math.round(clamp(v * k, 0, 255))).join()})`;
  const LOW = hex('#a9dcc0'), HIGH = hex('#17803f'), DEBT = hex('#b3123a'), OUTLO = hex('#f7b3aa'), OUTHI = hex('#d23b2e'), MINT = hex('#3ddc97');
  const GAP = 2.3, W = 0.84, DEEP = 1.7, TALL = 13, PIT = 6;

  /* Pay months start on the day the biggest money usually lands */
  function layout(A) {
    const pd = Math.min(28, (A.bigInDays && A.bigInDays[0]) || 1), rows = new Map();
    const top = Math.max(1, ...A.daily.map((d) => d.balance || 0)), owedTop = Math.max(1, ...A.daily.map((d) => d.owed || 0));
    const cells = A.daily.map((d, i) => {
      let y = +d.date.slice(0, 4), m = +d.date.slice(5, 7) - 1; if (+d.date.slice(8, 10) < pd) { m--; if (m < 0) { m = 11; y--; } }
      const start = Date.UTC(y, m, pd), key = y * 12 + m; if (!rows.has(key)) rows.set(key, rows.size);
      return { i, d, day: Math.round((D(d.date) - start) / DAY), row: rows.get(key), up: Math.max(0, d.balance || 0) / top, down: (d.owed || 0) / owedTop, a: 1, to: 1 };
    });
    const R = rows.size, names = [...rows.keys()].map((k) => MON[k % 12]);
    cells.forEach((c) => { c.x = c.day - 15; c.z = ((R - 1) / 2 - c.row) * GAP; });
    return { cells, R, names, payday: pd };
  }

  function create(canvas, A, opts) {
    opts = opts || {};
    const L = layout(A), ctx = canvas.getContext('2d'), byRow = Array.from({ length: L.R }, (_, r) => L.cells.filter((c) => c.row === r));
    let cw = 0, ch = 0, dpr = 1, raf = 0, last = 0, seen = true, t0 = 0, grow = opts.grow === false || reduce ? 1 : 0, mode = 'left', flow = 0, flowTo = 0, picked = -1, turn = 0, turnTo = 0, ink = '#0f2620', soft = '#55665f', line = '#dce4e0', bg = [255, 255, 255];
    const cam = Object.assign({ yaw: 0.5, pitch: 0.42, zoom: 1, x: 0, y: 2, z: 0, ox: 0.5, oy: 0.5, labels: 1 }, opts.from || opts.cam), aim = Object.assign({}, cam, opts.cam);
    L.cells.forEach((c) => { c.up0 = c.upTo = c.up; c.down0 = c.downTo = c.down; });
    const theme = () => { const s = getComputedStyle(canvas); ink = s.getPropertyValue('--ink').trim() || ink; soft = s.getPropertyValue('--muted').trim() || soft; line = s.getPropertyValue('--line').trim() || line; if (opts.ground) { bg = opts.ground; line = 'rgba(255,255,255,.22)'; } else bg = document.documentElement.dataset.theme === 'dark' ? [18, 20, 22] : [255, 255, 255]; };
    function size() { const r = canvas.getBoundingClientRect(); if (!r.width) return; cw = r.width; ch = r.height; dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); theme(); wake(); }

    let P; const DIST = 74;
    function lens() {
      const yaw = cam.yaw + turn, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch), f = Math.min(cw * 1.9, ch * 2.6) * cam.zoom, X = cw * cam.ox, Y = ch * cam.oy;
      P = (x, y, z) => { x -= cam.x; y -= cam.y; z -= cam.z; const k = f / (DIST - x * sy * cp - y * sp - z * cy * cp); return [X + (x * cy - z * sy) * k, Y - (-x * sy * sp + y * cp - z * cy * sp) * k]; };
      P.eye = [cam.x + DIST * sy * cp, cam.y + DIST * sp, cam.z + DIST * cy * cp];
    }
    const quad = (a, b, c, d, fill) => { ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); };
    function box(c, y0, y1, col, tip) {
      const x0 = c.x - W / 2, x1 = c.x + W / 2, z0 = c.z - DEEP / 2, z1 = c.z + DEEP / 2, e = P.eye, sx = e[0] > x1 ? x1 : e[0] < x0 ? x0 : null, sz = e[2] > c.z ? z1 : z0;
      if (sx !== null) quad(P(sx, y0, z0), P(sx, y0, z1), P(sx, y1, z1), P(sx, y1, z0), css(col, 0.72 + (1 - c.a) * 0.16));
      quad(P(x0, y0, sz), P(x1, y0, sz), P(x1, y1, sz), P(x0, y1, sz), css(col, 0.88 + (1 - c.a) * 0.05));
      if (e[1] > y1) quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), css(tip || col, 1.1));
      else if (e[1] < y0) quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), css(tip || col, 1.08));
      c.at = P(c.x, y1, c.z); c.foot = P(c.x, y0, c.z);
    }
    const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);
    function draw() {
      if (!cw) return; lens(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch); ctx.lineWidth = 0.6; ctx.lineJoin = 'round';
      const far = L.R * GAP / 2 + 0.4;
      // the ground: only the pay-month lines, so what hangs below stays visible
      ctx.strokeStyle = line; ctx.lineWidth = 1; for (let r = 0; r <= L.R; r++) { const z = far - 0.4 - r * GAP, a = P(-15.5, 0, z), b = P(15.5, 0, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.lineWidth = 0.6;
      const near = P.eye[2] >= 0, order = near ? byRow.slice().reverse() : byRow;
      order.forEach((row) => {
        const ex = P.eye[0], a = row.filter((c) => c.x <= ex), b = row.filter((c) => c.x > ex).reverse();
        a.concat(b).forEach((c) => {
          const g = grow >= 1 ? 1 : ease((grow * 2.4 - (c.day / 31) * 0.75 - (c.row / L.R) * 0.6)), on = c.i === picked, fade = on ? 1 : c.a, pale = mix(bg, bg[0] > 200 ? [214, 227, 220] : [74, 86, 82], 0.72);
          if (c.down > 0.001) box(c, -(0.5 * Math.min(1, c.down * 40) + c.down * lerp(PIT, TALL, flow)) * g, 0, mix(pale, mix(DEBT, mix(OUTLO, OUTHI, Math.min(1, Math.sqrt(c.down) * 1.25)), flow), fade));
          const h = 0.12 + c.up * TALL * g, col = mix(mix(LOW, pale, c.up < 0.004 ? flow : 0), HIGH, Math.pow(c.up, 0.6));
          if (c.down <= 0.001 || c.up > 0.02) box(c, 0, h, mix(pale, col, fade), c.day === 0 && fade > 0.5 && c.up > 0.05 ? mix(col, MINT, fade) : null);
        });
      });
      if (cam.labels > 0.02) {
        ctx.globalAlpha = cam.labels * clamp(grow * 2 - 0.6, 0, 1); ctx.fillStyle = soft; ctx.font = `500 ${cw < 600 ? 12 : 13}px "Hanken Grotesk", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const z = near ? far + 0.8 : -far - 0.8; const word = (t, px, py) => { const half = ctx.measureText(t).width; if (px < 4 || px + (ctx.textAlign === 'center' ? half / 2 : 0) > cw - 4) return; ctx.lineWidth = 4; ctx.strokeStyle = css(bg, 1); ctx.strokeText(t, px, py); ctx.fillText(t, px, py); };
        let lx = -1e9; [['payday', -14.5], ['10 days on', -5]].forEach(([t, x]) => { const p = P(x, 0, z); if (Math.abs(p[0] - lx) < 78) return; lx = p[0]; word(t, Math.max(p[0], ctx.measureText(t).width / 2 + 8), p[1] + 6); });
        ctx.textBaseline = 'middle'; const left = P(-16.6, 0, 0)[0] < P(16.6, 0, 0)[0]; ctx.textAlign = P.eye[0] > 0 === left ? 'left' : 'right';
        const sx = P.eye[0] > 0 ? 16.4 : -16.4; let ly = -1e9; L.names.forEach((n, r) => { if (r < 5 || (r - 5) % (cw < 600 ? 3 : 2)) return; const p = P(sx, 0, ((L.R - 1) / 2 - r) * GAP); if (Math.hypot(p[1] - ly, 0) < 15 && ctx.textAlign === (P.eye[0] > 0 ? 'left' : 'right')) return; ly = p[1]; const wd = ctx.measureText(n).width; word(n, ctx.textAlign === 'left' ? Math.min(p[0], cw - wd - 6) : Math.max(p[0], wd + 6), p[1]); }); ctx.globalAlpha = 1;
      }
      const s = L.cells[picked]; if (s && s.at) {
        const owes = s.down > s.up, p = owes ? s.foot : s.at, y = owes ? p[1] + 5 : p[1] - 5, dir = owes ? 1 : -1; ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p[0], y); ctx.lineTo(p[0], y + dir * 22); ctx.stroke(); ctx.beginPath(); ctx.arc(p[0], y + dir * 25, 4, 0, 7); ctx.fill();
      }
    }
    function tick(now) {
      raf = 0; const dt = Math.min(50, now - (last || now)); last = now; let moving = false; const k = reduce ? 1 : 1 - Math.exp(-dt / 170);
      if (grow < 1) { if (!t0) t0 = now; grow = clamp((now - t0) / (opts.growMs || 2600), 0, 1); moving = true; }
      for (const key in aim) { const d = aim[key] - cam[key]; if (Math.abs(d) > 0.0006) { cam[key] += d * k; moving = true; } else cam[key] = aim[key]; }
      { const d = turnTo - turn; if (Math.abs(d) > 0.0006) { turn += d * (reduce ? 1 : 1 - Math.exp(-dt / 90)); moving = true; } else turn = turnTo; }
      L.cells.forEach((c) => { const d = c.to - c.a; if (Math.abs(d) > 0.01) { c.a += d * k; moving = true; } else c.a = c.to; });
      { const d = flowTo - flow; if (Math.abs(d) > 0.004) { flow += d * k; moving = true; } else flow = flowTo; }
      L.cells.forEach((c) => { ['up', 'down'].forEach((q) => { const d = c[q + 'To'] - c[q]; if (Math.abs(d) > 0.0008) { c[q] += d * k; moving = true; } else c[q] = c[q + 'To']; }); });
      draw(); if (moving && seen) raf = requestAnimationFrame(tick); else last = 0;
    }
    function wake() { if (!raf && seen) raf = requestAnimationFrame(tick); }

    /* Change what the columns stand for. byDay: for 'where', the day's spending on the chosen kind */
    function show(m, byDay) {
      mode = m; flowTo = m === 'left' ? 0 : 1; const top = Math.max(1, ...L.cells.map((c) => c.d.in || 0), ...L.cells.map((c) => c.d.out || 0)), most = byDay ? Math.max(1, ...byDay.values()) : 1;
      L.cells.forEach((c) => { c.upTo = m === 'left' ? c.up0 : m === 'flow' ? (c.d.in || 0) / top : 0; c.downTo = m === 'left' ? c.down0 : m === 'flow' ? (c.d.out || 0) / top : (byDay.get(c.d.date) || 0) / most * 0.62; }); wake();
    }
    /* Frame a view inside a box on the canvas, whatever the window's shape: measure the drawing at zoom 1, then scale and centre it */
    function fit(view, box) {
      if (!cw) return view; const sy = Math.sin(view.yaw), cy = Math.cos(view.yaw), sp = Math.sin(view.pitch), cp = Math.cos(view.pitch), x = [1e9, -1e9], y = [1e9, -1e9];
      const at = (a, b, c) => { a -= view.x; b -= view.y; c -= view.z; const k = 1 / (DIST - a * sy * cp - b * sp - c * cy * cp), u = (a * cy - c * sy) * k, w = -(-a * sy * sp + b * cp - c * cy * sp) * k; x[0] = Math.min(x[0], u); x[1] = Math.max(x[1], u); y[0] = Math.min(y[0], w); y[1] = Math.max(y[1], w); };
      L.cells.forEach((c) => { const hi = c.upTo * TALL + 0.12, lo = c.downTo > 0.001 ? -(0.5 + c.downTo * lerp(PIT, TALL, flowTo)) : 0; [-W / 2, W / 2].forEach((dx) => [-DEEP / 2, DEEP / 2].forEach((dz) => { at(c.x + dx, hi, c.z + dz); at(c.x + dx, lo, c.z + dz); })); });
      const f = Math.min((box.r - box.l) / (x[1] - x[0]), (box.b - box.t) / (y[1] - y[0]));
      return Object.assign({}, view, { zoom: f / Math.min(cw * 1.9, ch * 2.6), ox: ((box.l + box.r) / 2 - f * (x[0] + x[1]) / 2) / cw, oy: (box.t + (box.b - box.t - f * (y[1] - y[0])) * (box.at == null ? 0.5 : box.at) - f * y[0]) / ch });
    }
    const api = {
      fit,
      show, get mode() { return mode; },
      cells: L.cells, rows: L.R, payday: L.payday, aim: (c) => { Object.assign(aim, c); wake(); }, jump: (c) => { Object.assign(aim, c); Object.assign(cam, c); wake(); },
      focus: (f) => { L.cells.forEach((c) => (c.to = !f || f(c) ? 1 : 0)); wake(); }, pick: (i) => { picked = i; wake(); }, straighten: () => { turnTo = 0; wake(); }, theme: () => { theme(); wake(); }, get picked() { return picked; }, frame: draw
    };
    // Drag sideways to turn, tap a column to read the day. Vertical swipes still scroll the page.
    let hold = null; canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', (e) => { hold = { x: e.clientX, y: e.clientY, t: turnTo, moved: false }; });
    canvas.addEventListener('pointermove', (e) => { if (!hold) return; const dx = e.clientX - hold.x; if (Math.abs(dx) > 6 && !hold.moved) { hold.moved = true; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } } if (hold.moved) { turnTo = clamp(hold.t - dx * 0.006, -1.25, 0.95); wake(); } });
    canvas.addEventListener('pointercancel', () => { hold = null; });
    canvas.addEventListener('pointerup', (e) => {
      const h = hold; hold = null; if (!h || h.moved || Math.abs(e.clientY - h.y) > 8) return;
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 26;
      L.cells.forEach((c) => { if (!c.at) return; const lo = Math.min(c.at[1], c.foot[1]), hi = Math.max(c.at[1], c.foot[1]); const dist = Math.hypot(x - lerp(c.at[0], c.foot[0], hi > lo ? clamp((y - c.at[1]) / (c.foot[1] - c.at[1] || 1), 0, 1) : 0), y < lo ? lo - y : y > hi ? y - hi : 0) + c.row * 0.35; if (dist < bd) { bd = dist; best = c; } });
      if (best && opts.onPick) opts.onPick(best.i);
    });
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
    if ('IntersectionObserver' in window) new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (seen) wake(); }).observe(canvas);
    window.addEventListener('pd-theme', () => setTimeout(api.theme, 30)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(wake);
    size(); return api;
  }

  /* The day reader: a slider through every day, for thumbs, keyboards and screen readers alike */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tidy = (s) => String(s || '').replace(/\s+\d{5,}$/, '').toLowerCase().replace(/\b[a-z]/g, (m) => m.toUpperCase());
  function reader(el, A, name) {
    const F = (v) => window.PDAnalyse.fmt(v, A.cur), days = new Map(); A.txs.forEach((t) => { const k = t.ts.slice(0, 10); if (!days.has(k)) days.set(k, []); days.get(k).push(t); });
    el.innerHTML = `<div class="y3-read"><b class="y3-date"></b><span class="y3-bal"></span><span class="y3-tx"></span></div><input type="range" class="y3-range" min="0" max="${A.daily.length - 1}" step="1" value="0" aria-label="${esc(name || 'Slide through the year, day by day')}">`;
    const q = (s) => el.querySelector(s), range = q('.y3-range'); let view = null, at = 0, kind = null;
    function show(i) {
      at = i;
      const d = A.daily[i], tx = (days.get(d.date) || []).filter((t) => (t.dir === 'in' && t.type === 'received') || (t.dir === 'out' && t.party)).sort((a, b) => b.amt - a.amt)[0];
      const m = view ? view.mode : 'left', red = m === 'left' ? d.owed > 0 : m === 'where' || d.out > d.in;
      const bal = m === 'flow' ? `${Math.round(d.in || 0).toLocaleString('en-GB')} in, ${Math.round(d.out || 0).toLocaleString('en-GB')} out` : m === 'where' && kind ? `${F(kind.by.get(d.date) || 0)} ${kind.name === 'Sent to people' ? 'sent' : 'on ' + kind.name.toLowerCase()}` : d.owed > 0 ? `Owing Fuliza ${F(d.owed)}` : `Ended with ${F(d.balance)}`; range.value = i; range.style.setProperty('--at', (i / (A.daily.length - 1)) * 100 + '%');
      q('.y3-date').textContent = dateText(d.date); q('.y3-bal').textContent = A.provider && A.provider !== 'M-PESA' ? bal.replace('Fuliza', 'overdraft') : bal; q('.y3-bal').classList.toggle('owes', red);
      q('.y3-tx').textContent = tx ? `Biggest move: ${tx.dir === 'in' ? 'in' : 'out'} ${F(tx.amt)}${tx.party ? (tx.dir === 'in' ? ' from ' : ' to ') + tidy(tx.party) : ''}` : 'No money moved'; range.setAttribute('aria-valuetext', `${dateText(d.date)}. ${bal}`); if (view) view.pick(i);
    }
    range.addEventListener('input', () => show(+range.value)); return { show, bind: (v) => { view = v; }, again: (k) => { kind = k || null; show(at); } };
  }

  /* A self-contained landscape for the story page and for pasted SMS */
  function mount(el, A, o) {
    o = o || {}; if (!A || !A.daily || A.daily.length < 14) return null;
    el.classList.add('y3-card'); el.innerHTML = `<canvas class="y3-canvas" role="img" aria-label="${esc(`${A.daily.length} days as columns. Taller means more money left at the end of the day.${A.hasCredit ? ` ${A.creditDays} red days, below the ground, ended owing.` : ''}`)}"></canvas><div class="y3-reader"></div>`;
    const rd = reader(el.querySelector('.y3-reader'), A), start = A.daily.reduce((m, d, i) => (d.balance > A.daily[m].balance ? i : m), 0);
    const few = layout(A).R < 6, v = create(el.querySelector('canvas'), A, { from: { yaw: 0, pitch: 1.5, zoom: few ? 0.9 : 0.8, labels: 0 }, cam: { yaw: 0.5, pitch: 0.42, zoom: few ? 0.95 : 0.84, x: 0, y: few ? 4 : 2, z: 0, ox: 0.49, oy: 0.52, labels: 1 }, onPick: (i) => rd.show(i) });
    rd.bind(v); rd.show(start); return v;
  }
  /* The money fingerprint: the same year bent into a ring. Out from the ring is money in hand, inwards is money owed.
     It holds no amounts, so it is safe to share. t runs 0 to 1 to draw it on */
  function ring(x, A, o) {
    const D = A.daily, N = D.length, top = Math.max(1, ...D.map((d) => d.balance || 0)), low = Math.max(1, ...D.map((d) => d.owed || 0)), pd = String((A.bigInDays && A.bigInDays[0]) || 1).padStart(2, '0'), t = o.t == null ? 1 : o.t, R = o.r, r0 = R * 0.5; x.save(); x.translate(o.cx, o.cy); x.lineCap = 'round'; x.lineWidth = Math.max(1, (2 * Math.PI * r0 / N) * 0.62);
    const upTo = N * clamp(t * 1.15, 0, 1);
    for (let i = 0; i < upTo; i++) {
      const d = D[i], a = (i / N) * Math.PI * 2 - Math.PI / 2, g = clamp((upTo - i) / 26, 0, 1), u = Math.max(0, d.balance || 0) / top, w = (d.owed || 0) / low, pay = d.date.slice(8) === pd, c = Math.cos(a), s = Math.sin(a), len = d.owed > 0 ? -(0.12 + w * 0.6) * r0 * 0.8 * g : (0.04 + Math.pow(u, 0.75) * 0.96) * (R - r0) * g;
      x.strokeStyle = d.owed > 0 ? (o.debt || '#ff6f91') : pay ? (o.pay || '#ffffff') : css(mix(hex(o.lo || '#1f8a5b'), hex(o.hi || '#8ff0bf'), Math.pow(u, 0.6)), 1); x.beginPath(); x.moveTo(c * r0, s * r0); x.lineTo(c * (r0 + len), s * (r0 + len)); x.stroke();
    }
    x.restore();
  }
  window.PDYear3D = { ring, create, mount, reader, reduce, clamp, lerp };
})();
