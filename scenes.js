// Test heroes for the homepage, each under the large headline. ?hero=walk, ?hero=sheet, ?hero=slip.
// walk:  one route through the city to the studio. Scrolling moves along it; the window in the middle plays, the others wait.
// sheet: a contact sheet of every clip. One frame at a time steps forward and plays large, then the sheet rearranges itself.
// slip:  the footage itself is cut into tiles. Rows slide across one at a time, so the clips break apart, mix, and settle
//        into whole pictures again with a new clip coming in.
// Use: scene(name, stage, scene, clips). stage holds the headline and the scene; clips are [{ f, x, y }] from media/ambient.

const small = () => innerWidth <= 600;
const src = f => `media/ambient/${f}${small() ? '-sm' : ''}.mp4`, still = f => `media/ambient/${f}.jpg`;
const ease = t => (t = Math.max(0, Math.min(1, t)), t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => a + (b - a) * t;
function video(f, loop = true) {
  const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, loop, preload: 'auto' });
  v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.poster = still(f); v.src = src(f); return v;
}

/* ---- walk: the route, in order, from Canal Street to hands on the work */
const ROUTE = ['7489', '7488', '7469', '7477', '7430', '7467', '7516', '7524', '7509', '7512', '7538', '7539'];
function walk(stage, scene, clips) {
  document.documentElement.classList.add('scene-walk');
  const fold = stage.parentElement, route = ROUTE;
  const wins = route.map(f => { const d = document.createElement('div'); d.className = 'hs-win'; const i = document.createElement('img'); i.src = still(f); i.alt = ''; d.append(i); scene.append(d); return { f, d, v: null }; });
  let pos = 0;
  const frame = () => {
    requestAnimationFrame(frame);
    const r = fold.getBoundingClientRect(), run = r.height - innerHeight, p = run > 0 ? Math.max(0, Math.min(1, -r.top / run)) : 0;
    pos += (p * (wins.length - 1) - pos) * .14;
    const W = scene.clientWidth, H = scene.clientHeight, bh = H, bw = Math.min(bh * .62, W * (small() ? .66 : .3)), sw = bw * .46;
    for (let i = 0; i < wins.length; i++) {
      const w = wins[i], d = i - pos, a = Math.abs(d), k = Math.min(a, 1), s = mix(1, .46, k) * (a > 1 ? .9 ** (a - 1) : 1);
      const x = Math.sign(d) * (k * (bw / 2 + 28 + sw / 2) + Math.max(0, a - 1) * (sw + 22));
      const o = Math.max(0, Math.min(1, 1.6 - (Math.abs(x) - W / 2 + bw * s / 2) / 160));
      w.d.style.cssText = `width:${bw}px;height:${bh}px;transform:translate(${W / 2 + x - bw / 2}px,0) scale(${s});opacity:${o};z-index:${100 - Math.round(a * 10)}`;
      w.d.classList.toggle('hs-now', a < .5);
      if (a < 2.5 && !w.v) { w.v = video(w.f); w.d.append(w.v); }                       // the next few are ready before you reach them
      if (w.v) { if (a < .6) w.v.paused && w.v.play().catch(() => { }); else if (!w.v.paused) w.v.pause(); }
      if (a > 4 && w.v) { w.v.remove(); w.v = null; }
    }
  };
  requestAnimationFrame(frame);
}

/* ---- sheet: the contact sheet */
function sheet(stage, scene, clips) {
  document.documentElement.classList.add('scene-sheet');
  const cells = clips.map(c => { const d = document.createElement('div'); d.className = 'hs-cell'; const i = document.createElement('img'); i.src = still(c.f); i.alt = ''; d.append(i); scene.append(d); return { c, d }; });
  let order = cells.map((_, i) => i), big = null, last = -1;
  const grid = () => {
    const W = scene.clientWidth, H = scene.clientHeight, cols = small() ? 3 : 6, rows = Math.ceil(cells.length / cols), g = small() ? 8 : 14;
    const cw = (W - g * (cols - 1)) / cols, ch = (H - g * (rows - 1)) / rows;
    return order.map((ci, k) => [ci, (k % cols) * (cw + g), Math.floor(k / cols) * (ch + g), cw, ch]);
  };
  const place = (anim) => {
    for (const [ci, x, y, w, h] of grid()) {
      const d = cells[ci].d, from = d._at; d._at = [x, y, w, h];
      Object.assign(d.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      if (anim && from && (from[0] !== x || from[1] !== y)) d.animate([{ transform: `translate(${from[0] - x}px,${from[1] - y}px)` }, { transform: 'none' }], { duration: 1100, delay: (x + y) * .25, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'backwards' });
    }
  };
  place(false); new ResizeObserver(() => place(false)).observe(scene);
  const step = async () => {
    let k; do k = Math.floor(Math.random() * cells.length); while (k === last); last = k;
    const { c, d } = cells[k], [x, y, w, h] = d._at, W = scene.clientWidth, H = scene.clientHeight;
    const bh = H, bw = Math.min(bh * .62, W * .7), tx = W / 2 - bw / 2, ty = 0;
    big = d; d.classList.add('hs-big'); scene.classList.add('hs-one');
    const v = video(c.f, false); v.currentTime = 0; d.append(v); v.play().catch(() => { });
    const go = (a, b) => d.animate([{ left: a[0] + 'px', top: a[1] + 'px', width: a[2] + 'px', height: a[3] + 'px' }, { left: b[0] + 'px', top: b[1] + 'px', width: b[2] + 'px', height: b[3] + 'px' }], { duration: 900, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' }).finished;
    await go([x, y, w, h], [tx, ty, bw, bh]);
    await new Promise(r => setTimeout(r, Math.max(2600, Math.min(5200, (c.d || 5) * 800))));
    scene.classList.remove('hs-one'); await go([tx, ty, bw, bh], [x, y, w, h]);
    d.getAnimations().forEach(a => a.cancel()); v.remove(); d.classList.remove('hs-big'); big = null;
    await new Promise(r => setTimeout(r, 500));
    // the sheet rearranges itself: a few cells trade places
    const n = order.length, swaps = 3 + Math.floor(Math.random() * 3);
    for (let s = 0; s < swaps; s++) { const a = Math.floor(Math.random() * n), b = Math.floor(Math.random() * n);[order[a], order[b]] = [order[b], order[a]]; }
    place(true); setTimeout(step, 1900);
  };
  setTimeout(step, 1600);
}

/* ---- slip: the footage cut into tiles that slide */
function slip(stage, scene, clips) {
  document.documentElement.classList.add('scene-slip');
  const cv = document.createElement('canvas'); scene.append(cv); const x = cv.getContext('2d');
  const C = () => small() ? 2 : 4, R = 3, deck = [];
  const next = () => { if (!deck.length) deck.push(...clips.map(c => c).sort(() => Math.random() - .5)); return deck.shift(); };
  const open = c => { const v = video(c.f); v.play().catch(() => { }); return { c, v }; };
  let cols = Array.from({ length: C() + 1 }, () => open(next()));                   // one more column than shows: the one waiting at the edge
  const rows = Array.from({ length: R }, () => ({ off: 0 }));                       // how far each row has slid, in columns
  let dir = 1, phase = 'rest', t0 = performance.now(), D = 1;
  const draw = (W, H) => {
    const n = C(), g = Math.round(Math.min(W, H) * .012), cw = (W - g * (n - 1)) / n, rh = (H - g * (R - 1)) / R;
    x.clearRect(0, 0, cv.width, cv.height);
    for (let r = 0; r < R; r++) {
      // sliding right, cols[0] waits off the left edge and the screen shows cols[1..n]; sliding left, cols[n] waits off the right
      const base = dir > 0 ? 1 : 0;
      for (let k = -1; k <= n; k++) {
        const col = cols[k + base]; if (!col) continue;
        const X = (k + rows[r].off * dir) * (cw + g), Y = r * (rh + g); if (X + cw < 0 || X > W) continue;
        const v = col.v; if (v.readyState < 2) { x.fillStyle = '#eee'; x.fillRect(X * D, Y * D, cw * D, rh * D); continue; }
        // the clip covers its whole column; this tile shows its own band of it
        const vw = v.videoWidth, vh = v.videoHeight, sc = Math.max(cw / vw, H / vh), sw = cw / sc, sh = H / sc, sx = (vw - sw) * (col.c.x ?? .5), sy = (vh - sh) * (col.c.y ?? .5);
        x.save(); x.beginPath(); x.roundRect(X * D, Y * D, cw * D, rh * D, 10 * D); x.clip();
        x.drawImage(v, sx, sy + (Y / H) * sh, sw, (rh / H) * sh, X * D, Y * D, cw * D, rh * D); x.restore();
      }
    }
  };
  const frame = now => {
    requestAnimationFrame(frame);
    D = Math.min(devicePixelRatio || 1, 2); const W = scene.clientWidth, H = scene.clientHeight;
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    const t = (now - t0) / 1000;
    if (phase === 'rest' && t > 3.4) { phase = 'slide'; t0 = now; }
    if (phase === 'slide') {
      const order = dir > 0 ? [0, 1, 2] : [2, 1, 0];                                 // one row after another, so for a moment the pictures are in pieces
      order.forEach((r, i) => rows[r].off = ease((t - i * .55) / 1.5));
      if (t > 1.5 + (R - 1) * .55) {                                                 // all rows across: the pictures are whole again, one clip new
        rows.forEach(r => r.off = 0);
        if (dir > 0) { const gone = cols.pop(); gone.v.pause(); gone.v.remove(); cols.unshift(open(next())); }
        else { const gone = cols.shift(); gone.v.pause(); gone.v.remove(); cols.push(open(next())); }
        const was = dir; dir = Math.random() < .5 ? 1 : -1;                          // the waiting column moves to the side the next one enters from
        if (was > 0 && dir < 0) cols.push(cols.shift()); else if (was < 0 && dir > 0) cols.unshift(cols.pop());
        phase = 'rest'; t0 = now;
      }
    }
    draw(W, H);
  };
  requestAnimationFrame(frame);
}

export function scene(name, stage, sc, clips) { ({ walk, sheet, slip })[name]?.(stage, sc, clips); }
