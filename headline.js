// The headline's changing word: "A {creative|technology} company".
// The letters both words share step to their new places and stay black. The others break into tiny pixels, one letter rising and the
// next falling, and the new letters gather out of pixels just above or below the line, in colours taken from the clips on screen,
// until each one snaps into place and turns black. Everything is drawn on one canvas over the real headline, which stays in the page,
// transparent, for layout, selection, screen readers and search. Clicking or tapping the headline changes the word straight away.
// Use: headline(h1, words, { opened, clips }). opened is a promise for the end of the page's opening; clips() gives the stills now on
// screen, [{ img, x }]. The letters come from fonts/reckless-m-outlines.json and fonts/saans-outlines.json (tools/saans-outlines.py).

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const io = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);   // slow, quick, slow
export const soft = t => (t = clamp(t), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t)) ** 4;
const sharp = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2;   // a quick, decisive step
export const small = () => innerWidth <= 600;
const SERIF = '"GP Reckless",Georgia,serif', SANS = '"GP",system-ui,sans-serif';
const got = {}; export const json = n => got[n] ||= fetch(`fonts/${n}.json`).then(r => r.ok ? r.json() : Promise.reject(r.status));

/* where every letter of the line sits, for a given word and setting, read from the page itself so it wraps and kerns as real type does.
   how: 'mix' (the word in Saans, the rest in Reckless, as the page is), 'serif' or 'sans' (the whole line in one face) */
const probe = document.createElement('canvas').getContext('2d');
export function read(h1, word, how) {
  const mw = h1.querySelector('.mw'), t = mw.querySelector('.mw-t'), was = [t.textContent, mw.style.cssText, h1.style.cssText];
  mw.style.width = ''; t.textContent = word;
  if (how === 'serif') Object.assign(mw.style, { fontFamily: SERIF, letterSpacing: '-.03em' });
  if (how === 'sans') { Object.assign(h1.style, { fontFamily: SANS, letterSpacing: '-.05em' }); Object.assign(mw.style, { fontFamily: SANS, letterSpacing: '-.05em' }); }
  const box = h1.getBoundingClientRect(), fs = parseFloat(getComputedStyle(h1).fontSize), L = [], r = document.createRange();
  const walk = (n, inside) => {
    if (n.nodeType === 1) { if (!n.classList.contains('vh') && !n.classList.contains('mw-l')) for (const c of n.childNodes) walk(c, inside || n === mw); return; }
    if (n.nodeType !== 3) return;
    const face = how === 'mix' ? (inside ? 'sans' : 'serif') : how; probe.font = `400 100px ${face === 'sans' ? SANS : SERIF}`;
    const down = probe.measureText('x').fontBoundingBoxDescent / 100 * fs;
    for (let i = 0; i < n.data.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getClientRects()[0]; if (!b) continue; const ch = n.data[i]; if (/\s/.test(ch) && b.width < 1) continue; L.push({ ch, x: b.left - box.left, y: b.bottom - box.top - down, w: b.width, face, inside, space: /\s/.test(ch) }); }
  };
  for (const c of h1.childNodes) walk(c, false);
  t.textContent = was[0]; mw.style.cssText = was[1]; h1.style.cssText = was[2];
  const ys = [...new Set(L.map(l => Math.round(l.y / fs * 2)))]; L.forEach(l => { l.line = ys.indexOf(Math.round(l.y / fs * 2)); });
  return { L, fs, box, deep: Math.max(...L.map(l => l.y)) + fs * .3 };       // deep: the foot of the lowest line, descenders and all
}
const shapes = {};                                                            // a letter as a path, one unit to the em
export function shape(F, face, ch) { return shapes[face + ch] ||= (() => { const g = F[face].g[ch], p = new Path2D(), k = 1 / F[face].upm; for (const r of g?.[1] || []) { for (let i = 0; i < r.length; i += 2) p[i ? 'lineTo' : 'moveTo'](r[i] * k, -r[i + 1] * k); p.closePath(); } return p; })(); }

/* a canvas laid over the headline, with room round it for letters that leave the line */
export function sheet(h1, padX = .3, padY = .35) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;pointer-events:none;left:0;top:0;z-index:1;animation:none'; h1.after(cv);   // beside the headline, not in it: the band measures the headline's contents
  const S = { cv, g, D: 1, px: 0, py: 0, w: 0, h: 0, fit(fs, w, h) { S.D = Math.min(devicePixelRatio || 1, 2); S.px = Math.ceil(Math.min(fs * padX, Math.max(0, (innerWidth - w) / 2))); S.py = Math.ceil(fs * padY); S.w = w + S.px * 2; S.h = h + S.py * 2; cv.width = Math.round(S.w * S.D); cv.height = Math.round(S.h * S.D); Object.assign(cv.style, { width: S.w + 'px', height: S.h + 'px', left: h1.offsetLeft - S.px + 'px', top: h1.offsetTop - S.py + 'px' }); } };
  return S;
}
export const ink = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#000';

/* a clock: runs only while the headline can be seen, and changes on a tap */
export function cycle(h1, hold, first, change) {
  let seen = true, timer = 0, busy = false, dead = false;
  const next = ms => { clearTimeout(timer); if (!dead) timer = setTimeout(() => { timer = 0; if (seen && !document.hidden) go(); }, ms); };
  const go = async () => { if (busy || dead) return; busy = true; clearTimeout(timer); timer = 0; try { await change(); } finally { busy = false; } next(hold); };
  const io_ = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen && !timer && !busy) next(700); }); io_.observe(h1);
  const vis = () => { if (!document.hidden && seen && !timer && !busy) next(700); }; document.addEventListener('visibilitychange', vis);
  const tap = () => go(); h1.addEventListener('click', tap); next(first);
  return { stop() { dead = true; clearTimeout(timer); io_.disconnect(); document.removeEventListener('visibilitychange', vis); h1.removeEventListener('click', tap); }, get busy() { return busy; }, wait: next, get dead() { return dead; } };
}
export const run = (ms, f, dead) => new Promise(done => { const t0 = performance.now(); requestAnimationFrame(function step(now) { const t = clamp((now - t0) / ms); f(t); if (t < 1 && !dead?.()) requestAnimationFrame(step); else done(); }); });

/* which letters stay: first the longest run that keeps its order, which moves along the line together; then any others, which pass over it */
export function pairs(wa, wb) {
  const n = wa.length, m = wb.length, T = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)), ua = new Set(), ub = new Set(), move = [], take = (i, j, over) => { ua.add(i); ub.add(j); move.push({ i, j, over }); };
  for (let i = n; i--;) for (let j = m; j--;) T[i][j] = wa[i].ch === wb[j].ch ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) { if (wa[i].ch === wb[j].ch && T[i][j] === T[i + 1][j + 1] + 1) take(i++, j++, false); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
  wa.forEach((p, i) => { if (ua.has(i)) return; const j = wb.findIndex((q, k) => q.ch === p.ch && !ub.has(k)); if (j >= 0) take(i, j, true); });
  return { move, gone: wa.map((_, i) => i).filter(i => !ua.has(i)), fresh: wb.map((_, j) => j).filter(j => !ub.has(j)) };
}

/* ---- colour: up to three colours from a clip's still, a little stronger than in the footage and dark enough to hold as type on white */
const lin = c => (c /= 255, c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), gam = c => Math.round(255 * clamp(c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055));
function lch(r, g, b) { r = lin(r); g = lin(g); b = lin(b); const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .6300 * b), A = 1.978 * l - 2.4286 * m + .4506 * s, B = .026 * l + .7828 * m - .8087 * s; return [.2105 * l + .7936 * m - .0041 * s, Math.hypot(A, B), Math.atan2(B, A)]; }
function rgb(L, C, h) {
  for (; ; C *= .94) { const A = C * Math.cos(h), B = C * Math.sin(h), l = (L + .3963 * A + .2158 * B) ** 3, m = (L - .1056 * A - .0639 * B) ** 3, s = (L - .0895 * A - 1.2915 * B) ** 3, v = [4.0767 * l - 3.3077 * m + .2309 * s, -1.2684 * l + 2.6098 * m - .3413 * s, -.0042 * l - .7034 * m + 1.7076 * s]; if (C < .02 || v.every(x => x > -.004 && x < 1.004)) return `rgb(${v.map(gam)})`; }
}
const tones = new Map(), pad = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); pad.canvas.width = pad.canvas.height = 40;
function tone(img) {
  if (tones.has(img.src)) return tones.get(img.src); let d; try { pad.drawImage(img, 0, 0, 40, 40); d = pad.getImageData(0, 0, 40, 40).data; } catch { return []; }
  const bins = Array.from({ length: 48 }, () => [0, 0, 0, 0, 0]);               // 24 hues, each split into its darker and lighter half
  for (let i = 0; i < d.length; i += 4) { const [L, C, h] = lch(d[i], d[i + 1], d[i + 2]); if (C < .05 || L < .2 || L > .93) continue; const b = bins[(Math.floor(((h / Math.PI / 2 + 1) % 1) * 24) % 24) * 2 + (L > .55)], w = C ** 1.5; b[0] += w; b[1] += w * Math.cos(h); b[2] += w * Math.sin(h); b[3] += w * C; b[4] += w * L; }
  const top = [...bins].sort((a, b) => b[0] - a[0]), res = [];
  for (const b of top) { if (res.length > 2 || !b[0] || b[0] < top[0][0] * .08) break; const q = { h: Math.atan2(b[2], b[1]), C: clamp(b[3] / b[0] * 1.35, .1, .19), L: clamp(b[4] / b[0], .42, .7) }; if (res.some(r => far(r, q) < .13)) continue; q.css = rgb(q.L, q.C, q.h); res.push(q); }
  tones.set(img.src, res); return res;
}
const far = (a, b) => Math.hypot(a.L - b.L, a.C * Math.cos(a.h) - b.C * Math.cos(b.h), a.C * Math.sin(a.h) - b.C * Math.sin(b.h));   // how different two colours look
const SPARE = [{ L: .52, C: .15, h: .7, css: '#b84a2b' }, { L: .66, C: .13, h: 4.25, css: '#4c9bd6' }];   // brick and sky, if the clips have nothing to give
/* one colour for each new letter, from left to right along the clips, never the same one twice in a row */
function colours(clips, n, turn) {
  const pool = []; for (const c of (clips || []).slice().sort((a, b) => a.x - b.x).flatMap(c => tone(c.img))) if (!pool.some(q => far(q, c) < .1)) pool.push(c);
  for (const c of SPARE) if (pool.length < 2) pool.push(c);
  return Array.from({ length: n }, (_, i) => pool[(turn + i) % pool.length].css);
}

/* ---- pixels: a letter cut into small squares, with the ink each one holds */
const LEN = 1650;                                                             // one change, in milliseconds

export async function headline(h1, words, opt = {}) {
  await document.fonts.ready; await Promise.all([document.fonts.load('60px "GP Reckless"'), document.fonts.load('60px "GP"')]).catch(() => { });
  const [serif, sans] = await Promise.all([json('reckless-m-outlines'), json('saans-outlines')]), F = { serif, sans };
  if (words.some(w => [...w].some(c => !sans.g[c]))) return;                  // a character the outlines don't have: the word stays still
  const mw = h1.querySelector('.mw'), t = mw.querySelector('.mw-t'), S = sheet(h1, .35, 1.15); let P = null, cur = 0, turn = 0, busy = false, cuts = {};
  const place = () => {
    if (!h1.offsetWidth || !h1.offsetParent) return false; const q = words.map(w => read(h1, w, 'mix')); S.fit(q[0].fs, h1.offsetWidth, Math.max(...q.map(s => s.deep)));
    P = { q, fs: q[0].fs, c: Math.max(2, Math.round(q[0].fs * .0165 * S.D)) }; cuts = {}; return true;
  };
  const draw = (l, x, y, fill) => { const { g, D } = S, k = P.fs * D; g.setTransform(k, 0, 0, k, (x + S.px) * D, (y + S.py) * D); g.fillStyle = fill; g.fill(shape(F, l.face, l.ch)); };
  const clear = () => { S.g.setTransform(1, 0, 0, 1, 0, 0); S.g.clearRect(0, 0, S.cv.width, S.cv.height); };
  const rest = () => { clear(); const k = ink(); for (const l of P.q[cur].L) if (!l.space) draw(l, l.x, l.y, k); };
  /* the letter on its own small canvas, lined up with the pixel grid, and its squares */
  const cut = (l, fill) => {
    const D = S.D, k = P.fs * D, c = P.c, w = Math.ceil((l.w + P.fs * .16) * D / c) * c, h = Math.ceil(P.fs * 1.1 * D / c) * c, ox = Math.round(P.fs * .08 * D), oy = Math.round(P.fs * .82 * D), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    cv.width = w; cv.height = h; g.setTransform(k, 0, 0, k, ox, oy); g.fillStyle = fill; g.fill(shape(F, l.face, l.ch));
    const key = l.face + l.ch; let cells = cuts[key];
    if (!cells) { const d = g.getImageData(0, 0, w, h).data; cells = []; for (let y = 0; y < h; y += c) for (let x = 0; x < w; x += c) { let a = 0; for (let yy = y; yy < y + c; yy++) for (let xx = x; xx < x + c; xx++) a += d[(yy * w + xx) * 4 + 3]; a /= c * c * 255; if (a > .02) cells.push([x, y, Math.sqrt(a) * c]); } cuts[key] = cells; }
    const ys = cells.map(q => q[1]); return { cv, g, ox, oy, cells, y0: Math.min(...ys), y1: Math.max(...ys) + c };
  };

  function change() {
    const nx = (cur + 1) % words.length, A = P.q[cur].L, B = P.q[nx].L, fs = P.fs, { g, D } = S, c = P.c, black = ink(), wa = A.filter(l => l.inside), wb = B.filter(l => l.inside), R = pairs(wa, wb);
    const stay = A.filter(l => !l.inside).map((l, i) => ({ a: l, b: B.filter(q => !q.inside)[i] })).filter(s => !s.a.space), wide = wb.at(-1).x + wb.at(-1).w - wb[0].x > wa.at(-1).x + wa.at(-1).w - wa[0].x, tint = colours(opt.clips?.(), R.fresh.length, turn++);
    /* leaving: each square goes when the edge of the break-up reaches it; the letter erodes from the side it is leaving by */
    const gone = R.gone.map((i, n) => { const l = wa[i], q = cut(l, black), dir = (n + turn) % 2 ? -1 : 1; q.bits = q.cells.map(([x, y, s]) => { const f = (y - q.y0) / (q.y1 - q.y0); return { x, y, s, at: .02 + n * .018 + (dir < 0 ? f : 1 - f) * .2 + Math.random() * .1, life: .26 + Math.random() * .24, far: (.3 + Math.random() ** 1.5 * .72) * fs * D * dir, side: (Math.random() - .5) * fs * .26 * D, off: false }; }); return { l, q }; });
    /* arriving: squares gather into a coloured letter a little above or below the line, which then snaps in and turns black */
    const fresh = R.fresh.map((j, n) => { const l = wb[j], q = cut(l, tint[n]), dir = (n + turn) % 2 ? 1 : -1, full = document.createElement('canvas'); full.width = q.cv.width; full.height = q.cv.height; full.getContext('2d').drawImage(q.cv, 0, 0); q.g.setTransform(1, 0, 0, 1, 0, 0); q.g.clearRect(0, 0, q.cv.width, q.cv.height);
      const t0 = .27 + n * .026; q.bits = q.cells.map(([x, y, s]) => { const f = (y - q.y0) / (q.y1 - q.y0); return { x, y, s, at: t0 + (dir < 0 ? 1 - f : f) * .1 + Math.random() * .07, life: .17 + Math.random() * .08, far: (.22 + Math.random() ** 1.5 * .6) * fs * D * dir, side: (Math.random() - .5) * fs * .24 * D, off: false }; });
      return { l, q, full, dir, tint: tint[n], snap: t0 + .47 }; });
    busy = true;
    return run(LEN, T => {
      clear();
      for (const s of stay) { const k = s.a.line === wa[0].line ? sharp((T - (wide ? .02 : .24)) / .34) : 1; draw(s.a, mix(s.a.x, s.b.x, k), s.a.y, black); }
      /* shared letters: out of the line, across, and back in, on right angles; the one that has to cross the others goes high */
      for (const m of R.move) { const a = wa[m.i], b = wb[m.j], T0 = (T - .03 - m.j * .012) / .56, up = sharp(T0 / .3), over = sharp((T0 - .2) / .56), down = sharp((T0 - .72) / .28), lift = m.over ? fs * .76 : fs * .14; draw(a, mix(a.x, b.x, over), a.y - lift * (up - down), black); }
      const bits = (e, y, fill, inward) => {                                  // the squares in the air, then what is left (or already built) of the letter
        const { q, l } = e, X = (l.x + S.px) * D - q.ox, Y = (y + S.py) * D - q.oy; g.setTransform(1, 0, 0, 1, 0, 0);
        for (const b of q.bits) { const u = (T - b.at) / b.life; if (inward) { if (u >= 1 && !b.off) { b.off = true; q.g.drawImage(e.full, b.x, b.y, c, c, b.x, b.y, c, c); } } else if (u > 0 && !b.off) { b.off = true; q.g.setTransform(1, 0, 0, 1, 0, 0); q.g.clearRect(b.x, b.y, c, c); } }
        g.drawImage(q.cv, X, Y); g.fillStyle = fill;
        for (const b of q.bits) { const u = (T - b.at) / b.life; if (u <= 0 || u >= 1) continue; const k = inward ? (1 - u) ** 2.4 : u ** 1.45, s = inward ? b.s * Math.min(1, u * 3) : b.s * Math.min(1, (1 - u) * 2.2); g.fillRect(X + b.x + b.side * k + (c - s) / 2, Y + b.y + b.far * k + (c - s) / 2, s, s); }
      };
      for (const e of gone) if (T < 1) bits(e, e.l.y, black, false);
      for (const e of fresh) { const s = sharp((T - e.snap) / .09), off = e.dir * fs * .17 * (1 - s); if (s >= .985) draw(e.l, e.l.x, e.l.y, black); else if (T > e.snap) draw(e.l, e.l.x, e.l.y + off, e.tint); else bits(e, e.l.y + off, e.tint, true); }
    }, () => C.dead).then(() => { busy = false; cur = nx; t.textContent = words[cur]; if (late) { late = false; place(); } rest(); });
  }

  let late = false, C = null; const fit = () => { if (busy) { late = true; return; } if (place()) { rest(); h1.style.color = 'transparent'; } };
  fit(); const ro = new ResizeObserver(fit); ro.observe(h1.parentElement); ro.observe(h1);
  await opt.opened; C = cycle(h1, 1900, 1100, () => P ? change() : null);
}
