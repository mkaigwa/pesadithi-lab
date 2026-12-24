/* Pesadithi: a year of money as music. One note a day: high is money in hand, a chord is payday, a low hum is a day owing.
   A soft beat marks each week. Made in the browser from the balances alone; nothing is downloaded. */
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29], hz = (n) => 196 * Math.pow(2, n / 12);
  /* play(A, { step, ctx, out, loop, onDay, onEnd }) returns a function that stops it */
  function play(A, o) {
    o = o || {}; if (!AC && !o.ctx) return null; const own = !o.ctx, ac = o.ctx || new AC(); if (ac.resume) ac.resume();
    const D = A.daily, top = Math.max(1, ...D.map((d) => d.balance || 0)), low = Math.max(1, ...D.map((d) => d.owed || 0)), pd = String((A.bigInDays && A.bigInDays[0]) || 1).padStart(2, '0'), step = (o.step || 72) / 1000, t0 = ac.currentTime + 0.12;
    const bus = ac.createGain(); bus.gain.value = 0.9; bus.connect(o.out || ac.destination); if (o.out && o.hear) bus.connect(ac.destination);
    const note = (f, t, len, vol, type, to) => { const n = ac.createOscillator(), g = ac.createGain(); n.type = type || 'triangle'; n.frequency.setValueAtTime(f, t); if (to) n.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(g).connect(bus); n.start(t); n.stop(t + len + 0.02); };
    let sent = 0, dead = false;
    const stop = () => { if (dead) return; dead = true; clearInterval(id); if (own) ac.close(); else bus.disconnect(); o.onEnd && o.onEnd(); };
    const id = setInterval(() => {
      const at = Math.floor((ac.currentTime - t0) / step), N = D.length;
      while (sent < at + Math.ceil(0.35 / step) && (o.loop || sent < N)) {
        const d = D[sent % N], t = t0 + sent * step; if (sent % 7 === 0) note(110, t, 0.16, 0.16, 'sine', 45);
        if (d.owed > 0) note(65 + 8 * (d.owed / low), t, 0.26, 0.17, 'sawtooth'); else { note(hz(SCALE[Math.round(Math.pow(Math.max(0, d.balance || 0) / top, 0.6) * (SCALE.length - 1))]), t, 0.22, 0.09); if (d.date.slice(8) === pd) [0, 7, 12, 24].forEach((k) => note(hz(k), t, 1.1, 0.07, 'sine')); }
        sent++;
      }
      if (at >= 0 && o.onDay && (o.loop || at < N)) o.onDay(at % N); if (!o.loop && at >= N + 6) stop();
    }, 40);
    return stop;
  }
  window.PDSound = { play, ok: !!AC, AC };
})();
