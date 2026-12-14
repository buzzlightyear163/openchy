'use strict';
/* The board behind everything: a dim split-flap wall of Rune names.
   - fills with names that are already open
   - every few seconds a row flips to the names opening next and lights up
   - on every new Bitcoin block a wave runs out from the clock and flips in the names that just opened */
window.OCBG = (() => {
  const cv = document.getElementById('bg');
  if (!cv || !cv.getContext) return { start() {}, wave() {} };
  const cx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 30, H = 40, GX = 8, GY = 10, PX = W + GX, PY = H + GY, FLIP = 280;
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const FONT = "900 27px 'Big Shoulders Display', Impact, sans-serif";
  let cols = 0, rows = 0, ox = 0, oy = 0, vw = 0, vh = 0, tiles = [], raf = 0, lastAmb = 0, nextSweep = 0;
  let src = { opened: () => [], upcoming: () => [] };
  const dirty = new Set();
  const rnd = n => Math.floor(Math.random() * n);
  const at = (c, r) => tiles[r * cols + c];

  function seq(names) { return names.join(' ') + ' '; }

  function layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    vw = innerWidth; vh = innerHeight;
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(vw / PX) + 1; rows = Math.ceil(vh / PY) + 1;
    ox = Math.floor((vw - cols * PX) / 2 + GX / 2); oy = Math.floor((vh - rows * PY) / 2 + GY / 2);
    const s = seq(src.opened(Math.ceil(cols * rows / 5) + 4));
    tiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      tiles.push({ c, r, ch: s.length > 1 ? s[i % s.length] : (Math.random() < .5 ? ABC[rnd(26)] : ' '), nc: '', f0: -1, g0: -1, gd: 0, gs: 0 });
    }
    dirty.clear();
    cx.clearRect(0, 0, vw, vh);
    const now = performance.now();
    tiles.forEach(t => draw(t, now));
  }

  function draw(t, now) {
    const waitingFlip = t.f0 > now, waitingGlow = t.g0 > now;
    let busy = t.f0 >= 0 || (t.g0 >= 0 && now < t.g0 + t.gd);
    if ((waitingFlip || t.f0 < 0) && (waitingGlow || t.g0 < 0) && busy) return true; // nothing visible yet
    const x = ox + t.c * PX, y = oy + t.r * PY;
    let g = 0;
    if (t.g0 >= 0 && now >= t.g0) {
      const k = (now - t.g0) / t.gd;
      if (k >= 1) t.g0 = -1; else g = t.gs * (k < .1 ? k / .1 : 1 - (k - .1) / .9);
    }
    let s = 1, ch = t.ch;
    if (t.f0 >= 0 && now >= t.f0) {
      const p = (now - t.f0) / FLIP;
      if (p >= 1) { t.ch = t.nc; ch = t.ch; t.f0 = -1; }
      else { s = Math.abs(Math.cos(Math.PI * p)); ch = p < .5 ? t.ch : t.nc; }
    }
    cx.clearRect(x - 3, y - 3, W + 6, H + 6);
    cx.fillStyle = 'rgba(' + (g > 0 ? '247,147,26,' + (0.035 + 0.17 * g) : '255,205,150,0.032') + ')';
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, W, H, 5); else cx.rect(x, y, W, H);
    cx.fill();
    if (g > 0.02) { cx.strokeStyle = 'rgba(255,189,90,' + (0.5 * g) + ')'; cx.lineWidth = 1; cx.stroke(); }
    if (ch && ch !== ' ') {
      cx.save();
      cx.translate(x + W / 2, y + H / 2 + 1);
      cx.scale(1, Math.max(0.02, s));
      cx.font = FONT; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = g > 0 ? 'rgba(255,189,90,' + (0.12 + 0.8 * g) + ')' : 'rgba(255,205,150,0.085)';
      cx.fillText(ch, 0, 0);
      cx.restore();
    }
    cx.fillStyle = 'rgba(11,9,7,0.9)';
    cx.fillRect(x, y + H / 2 - 0.75, W, 1.5);
    busy = t.f0 >= 0 || (t.g0 >= 0 && now < t.g0 + t.gd);
    return busy;
  }

  function flip(t, when, ch, glow, dur) {
    if (!t) return;
    t.f0 = when; t.nc = ch;
    if (glow) { t.g0 = when; t.gs = glow; t.gd = dur || 2400; }
    dirty.add(t); kick();
  }

  function sweep(now) {
    const names = src.upcoming(12);
    if (!names.length || !rows) return;
    const r = rnd(rows), s = seq(names.slice(rnd(4)));
    let c = rnd(Math.max(1, cols - 14));
    for (let i = 0; i < 20 && c < cols; i++, c++) flip(at(c, r), now + i * 55, s[i % s.length], s[i % s.length] === ' ' ? 0 : 0.9, 2600);
  }

  function ambient(now) {
    if (now - lastAmb > 160) {
      lastAmb = now;
      const t = tiles[rnd(tiles.length)];
      if (t && t.f0 < 0) flip(t, now, Math.random() < .2 ? ' ' : ABC[rnd(26)], Math.random() < .08 ? 0.35 : 0, 1600);
    }
    if (now > nextSweep) { sweep(now); nextSweep = now + 4200 + rnd(2600); }
  }

  function frame(now) {
    raf = 0;
    for (const t of dirty) if (!draw(t, now)) dirty.delete(t);
    if (!still && document.visibilityState === 'visible') ambient(now);
    if (!still || dirty.size) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function wave(names, x0, y0) {
    if (still || !tiles.length) return;
    const now = performance.now(), s = seq(names), far = Math.hypot(vw, vh);
    tiles.forEach(t => {
      const x = ox + t.c * PX + W / 2, y = oy + t.r * PY + H / 2, d = Math.hypot(x - x0, y - y0);
      const ch = s[(t.r * cols + t.c) % s.length];
      flip(t, now + d / 0.7, ch, Math.max(0.1, 0.5 - d / far * 0.5), 950);
    });
  }

  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 150); });
  return {
    start(o) {
      src = o; layout(); nextSweep = performance.now() + 1500; kick();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const n = performance.now(); tiles.forEach(t => { if (t.f0 < 0 && t.g0 < 0) draw(t, n); }); });
    },
    wave
  };
})();
