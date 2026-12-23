// The changing word in "GoodPoint is a {creative|technology} company".
//
// letters(h1, words) is what the site uses. The letters both words share slide to their new places. The old ones step out of the line, some up
// and some down, and the new ones step in the same way. Every letter is real text, at rest and in motion, and the words around it are never
// redrawn, so nothing else in the line can shift.
//
// particles(h1, words) is kept to have: the old letters break into tiny squares that cross over and gather into the new ones, on a canvas laid
// over the headline while it moves. Add ?letters=particles to the homepage address to see it. Pass color: true with clips to tint the new
// letters until they land. It draws its letters from fonts/saans-outlines.json (tools/saans-outlines.py).
//
// Both give back { next(), stop(), word }. next() changes the word. Calls made while it is moving wait their turn, and what it returns settles
// once every change asked for so far has landed.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const io = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);   // slow, quick, slow
export const soft = t => (t = clamp(t), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t)) ** 4;
export const small = () => innerWidth <= 600;
const SANS = '"GP",system-ui,sans-serif';
const got = {}; export const json = n => got[n] ||= fetch(`fonts/${n}.json`).then(r => r.ok ? r.json() : Promise.reject(r.status));

/* where every letter of the line sits for a given word, read from the page itself so it kerns as real type does */
const probe = document.createElement('canvas').getContext('2d');
export function read(h1, word) {
  const mw = h1.querySelector('.mw'), t = mw.querySelector('.mw-t'), was = t.textContent; t.textContent = word;
  const box = h1.getBoundingClientRect(), fs = parseFloat(getComputedStyle(h1).fontSize), L = [], r = document.createRange(); probe.font = `400 100px ${SANS}`; const down = probe.measureText('x').fontBoundingBoxDescent / 100 * fs;
  const walk = (n, inside) => {
    if (n.nodeType === 1) { if (!n.classList.contains('vh')) for (const c of n.childNodes) walk(c, inside || n === mw); return; }
    if (n.nodeType !== 3) return;
    for (let i = 0; i < n.data.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getClientRects()[0]; if (!b) continue; const ch = n.data[i]; if (/\s/.test(ch) && b.width < 1) continue; L.push({ ch, x: b.left - box.left, y: b.bottom - box.top - down, w: b.width, face: 'sans', inside, space: /\s/.test(ch) }); }
  };
  for (const c of h1.childNodes) walk(c, false);
  t.textContent = was; return { L, fs, box, deep: Math.max(...L.map(l => l.y)) + fs * .3 };       // deep: the foot of the line, descenders and all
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
/* the colours of the clips on screen, from left to right; dark, if given, is the lightest they may be, for white type on top of them */
export function found(clips, dark) {
  const pool = []; for (const c of (clips || []).slice().sort((a, b) => a.x - b.x).flatMap(c => tone(c.img))) if (!pool.some(q => far(q, c) < .1)) pool.push(c);
  for (const c of SPARE) if (pool.length < 2) pool.push(c);
  return pool.map(c => dark ? rgb(Math.min(c.L, dark), c.C, c.h) : c.css);
}
/* one colour for each new letter, never the same one twice in a row */
const colours = (clips, n, turn) => { const pool = found(clips); return Array.from({ length: n }, (_, i) => pool[(turn + i) % pool.length]); };

/* ---- the change. One curve carries everything: letters that stay, letters that travel, and every pixel in between */
const LEN = 2300;                                      // one change, in milliseconds
const ride = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 2.3 / 2);         // a slow lift, a fast middle, and a landing that still has some speed in it
const drift = (x, y, z) => Math.sin(x * 1.3 + Math.sin(y * 1.7 + z) * 1.4 + z) * Math.cos(y * 1.1 - x * .6 + z * 1.9);   // a smooth field: neighbours move together, so the letter comes off in sheets and not as dust
async function onCanvas(h1, words, opt = {}) {
  await document.fonts.ready; const sans = await json('saans-outlines'), F = { sans }, whole = words.join('') + h1.textContent;
  if ([...whole].some(c => !/\s/.test(c) && !sans.g[c])) return null;             // a character the outlines don't have: the page changes the word without moving it
  const mw = h1.querySelector('.mw'), t = mw.querySelector('.mw-t'), S = sheet(h1, .35, 1.15); let P = null, cur = 0, turn = 0, busy = false, cells = {} , again = 0; const C = { dead: false };
  const place = () => {
    if (!h1.offsetWidth || !h1.offsetParent) return false; const q = words.map(w => read(h1, w)); S.fit(q[0].fs, h1.offsetWidth, Math.max(...q.map(s => s.deep)));
    P = { q, fs: q[0].fs, c: Math.max(2, Math.round(q[0].fs * .0165 * S.D)) }; cells = {}; return true;
  };
  const draw = (l, x, y, fill, a = 1) => { const { g, D } = S, k = P.fs * D; g.setTransform(k, 0, 0, k, (x + S.px) * D, (y + S.py) * D); g.globalAlpha = a; g.fillStyle = fill; g.fill(shape(F, l.face, l.ch)); g.globalAlpha = 1; };
  const clear = () => { S.g.setTransform(1, 0, 0, 1, 0, 0); S.g.clearRect(0, 0, S.cv.width, S.cv.height); };
  const rest = () => { clear(); h1.style.color = ''; };
  /* a letter on its own small canvas, and the small squares it is made of. x and y are its corner on the big canvas */
  const cut = (l, fill) => {
    const D = S.D, k = P.fs * D, c = P.c, w = Math.ceil((l.w + P.fs * .16) * D / c) * c, h = Math.ceil(P.fs * 1.1 * D / c) * c, ox = Math.round(P.fs * .08 * D), oy = Math.round(P.fs * .82 * D), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    cv.width = w; cv.height = h; g.setTransform(k, 0, 0, k, ox, oy); g.fillStyle = fill; g.fill(shape(F, l.face, l.ch)); g.setTransform(1, 0, 0, 1, 0, 0);
    const [own, rim] = cells[l.face + l.ch] ||= (() => { const d = g.getImageData(0, 0, w, h).data, out = [], rim = [];   // rim: the faint squares along an edge, too light to fly
      for (let x = 0; x < w; x += c) for (let y = 0; y < h; y += c) { let a = 0; for (let yy = y; yy < y + c; yy++) for (let xx = x; xx < x + c; xx++) a += d[(yy * w + xx) * 4 + 3]; if (a > c * c * 255 * .12) out.push([x, y]); else if (a) rim.push([x, y]); } return [out, rim]; })();
    return { l, cv, g, own, rim, x: (l.x + S.px) * D - ox, y: (l.y + S.py) * D - oy };
  };
  const cast = () => {                                                        // who stays, who travels, who goes and who comes
    const nx = (cur + 1) % words.length, A = P.q[cur].L, B = P.q[nx].L, wa = A.filter(l => l.inside), wb = B.filter(l => l.inside), R = pairs(wa, wb), ob = B.filter(l => !l.inside);
    return { nx, wa, wb, stay: A.filter(l => !l.inside).map((l, i) => ({ a: l, b: ob[i] })).filter(s => !s.a.space), move: R.move.map(m => ({ a: wa[m.i], b: wb[m.j], over: m.over })), gone: R.gone.map(i => wa[i]), fresh: R.fresh.map(j => wb[j]), tint: opt.color ? colours(opt.clips?.(), R.fresh.length, turn++) : (turn++, R.fresh.map(ink)), wide: wb.at(-1).x + wb.at(-1).w - wb[0].x > wa.at(-1).x + wa.at(-1).w - wa[0].x };
  };

  /* particles: the old letters peel off in sheets, cross over in an arc (one new letter's worth above the line, the next below), take their
     colour in flight, and gather into the new letters while still moving. Each letter's pixels leave one after another but all land
     together, so the landing is the click: the letter is whole, in place and black in the same frame. A few pixels trail in after it */
  function film() {
    const K = cast(), fs = P.fs, { g, D } = S, c = P.c, black = ink(), em = fs * D, seed = Math.random() * 40, x0 = K.wb[0].x, xw = K.wb.at(-1).x + K.wb.at(-1).w - x0;
    const old = K.gone.map(l => cut(l, black)), neu = K.fresh.map((l, n) => { const q = cut(l, K.tint[n]); q.tint = K.tint[n]; q.up = (n + turn) % 2 ? 1 : -1; q.a = .03 + .29 * ((l.x + l.w / 2 - x0) / xw); q.len = .6; q.bits = []; return q; });
    const from = old.flatMap(q => q.own.map(([x, y]) => ({ q, cx: x, cy: y, x: q.x + x + c / 2, y: q.y + y + c / 2 }))), to = neu.flatMap(q => q.own.map(([x, y]) => ({ q, x: q.x + x + c / 2, y: q.y + y + c / 2 }))), M = Math.max(from.length, to.length);
    for (let k = 0; k < M; k++) {
      const a = from[Math.floor(k * from.length / M)], b = to[Math.floor(k * to.length / M)], nx = a.x / em * 2.1, ny = a.y / em * 2.1, rough = drift(nx, ny, seed), near = Math.random();
      const peel = clamp((a.cy / a.q.cv.height - .12) / .75), hold = clamp(.26 * (b.q.up < 0 ? peel : 1 - peel) + .1 * (rough * .5 + .5) + .03 * near);
      b.q.bits.push({ a, b, hold, late: near > .94 ? .03 + Math.random() * .07 : 0, lift: b.q.up * em * (.3 + .13 * rough + .16 * near), side: em * .1 * drift(ny + 5, nx, seed + 3), curl: em * .07, nx, ny, big: near > .8 });
    }
    busy = true; document.dispatchEvent(new Event('headline:change'));
    const at = (p, u) => { const w = ride((u - p.hold) / (1 - p.hold)), s = Math.sin(Math.PI * w), z = seed + u * 2.2; return [mix(p.a.x, p.b.x, w) + s * (p.side + p.curl * drift(p.nx * 1.6, p.ny * 1.6, z)), mix(p.a.y, p.b.y, w) + s * (p.lift + p.curl * drift(p.ny * 1.6, p.nx * 1.6, z + 9)), w]; };
    const shades = neu.map(q => [black, `color-mix(in oklab, ${q.tint} 55%, ${black})`, q.tint]);
    return run(LEN, T => {
      clear();
      for (const s of K.stay) draw(s.a, mix(s.a.x, s.b.x, ride(K.wide ? (T - .02) / .52 : (T - .2) / .6)), s.a.y, black);
      for (const m of K.move) { const w = ride((T - .04) / .62); draw(m.a, mix(m.a.x, m.b.x, w), m.a.y - Math.sin(Math.PI * w) * fs * (m.over ? .72 : .1), black); }
      for (const q of neu) { const u = (T - q.a) / q.len; for (const p of q.bits) if (!p.a.gone && u > p.hold) { const o = p.a.q; p.a.gone = true; o.g.clearRect(p.a.cx, p.a.cy, c, c); if (o.rim) { for (const [x, y] of o.rim) o.g.clearRect(x, y, c, c); o.rim = null; } } }
      g.setTransform(1, 0, 0, 1, 0, 0); for (const q of old) g.drawImage(q.cv, q.x, q.y);
      neu.forEach((q, n) => {
        const u = (T - q.a) / q.len; if (u <= 0) return; g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = 'square';
        /* drawn as short strokes along their path, so they streak when they are fast and are plain squares when they land */
        const sets = [[], [], [], [], [], []]; for (const p of q.bits) { const v = p.late ? (T - q.a - p.late) / q.len : u; if (v <= p.hold || v >= 1) continue; const [x, y, w] = at(p, v), [px, py] = at(p, Math.max(p.hold, v - .012)); sets[(w < .1 ? 0 : w < .3 ? 1 : 2) * 2 + (p.big ? 1 : 0)].push(x, y, px, py); }
        const v = ride(u), thin = mix(1, .5, Math.sin(Math.PI * clamp(v))); sets.forEach((s, k) => { if (!s.length) return; g.beginPath(); for (let i = 0; i < s.length; i += 4) { g.moveTo(s[i], s[i + 1]); g.lineTo(s[i + 2] + .01, s[i + 3]); } g.lineWidth = c * thin * (k % 2 ? 1 + .7 * (1 - thin) * 2 : 1); g.strokeStyle = shades[n][k >> 1]; g.stroke(); });
        if (u >= 1) draw(q.l, q.l.x, q.l.y, black);
      });
    }, () => C.dead).then(() => K.nx);
  }

  const change = async () => {
    if (!place()) return; busy = true; h1.style.color = 'transparent';
    cur = await film(); t.textContent = words[cur]; busy = false; rest();
    if (again) { again--; await change(); }
  };
  let landed = null;
  return { next() { if (busy) again = Math.min(again + 1, 2); else landed = change(); return landed; }, stop() { C.dead = true; S.cv.remove(); }, get word() { return words[cur]; } };
}
export const particles = (h1, words, opt) => { const ready = onCanvas(h1, words, opt).catch(() => null); let gone = false; return { async next() { const w = await ready; if (gone) return; if (w) return w.next(); const t = h1.querySelector('.mw-t'); t.textContent = words[(words.indexOf(t.textContent) + 1) % words.length]; }, stop() { gone = true; ready.then(w => w?.stop()); }, get word() { return h1.querySelector('.mw-t').textContent; } }; };

/* ---- letters. The word sits in a box a whole number of pixels wide, so the words after it land on exactly the same pixels every time */
const STEP = 1100;                                     // ten beats (BEAT in app.js)
export function letters(h1, words, cur = 0) {
  const mw = h1.querySelector('.mw'), t = mw.querySelector('.mw-t'), after = h1.querySelector('.mw-a'), fs = parseFloat(getComputedStyle(h1).fontSize);
  const sets = words.map(w => { t.textContent = w; const x0 = t.getBoundingClientRect().left, r = document.createRange(), n = t.firstChild; return { width: Math.round(t.getBoundingClientRect().width), L: [...w].map((ch, i) => { r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); return { ch, x: b.left - x0, w: b.width }; }) }; });
  const box = c => { const e = document.createElement('span'); e.className = c; e.setAttribute('aria-hidden', 'true'); mw.append(e); return e; }, line = box('mw-c'), free = box('mw-f'), letter = (l, to) => { const e = document.createElement('span'); e.textContent = l.ch; e.style.left = l.x + 'px'; to.append(e); return { l, e }; };
  let now = sets[cur].L.map(l => letter(l, free)), busy = false, again = 0, landed = null, dead = false; t.textContent = words[cur]; mw.style.width = sets[cur].width + 'px'; mw.classList.add('on');
  const put = (e, x, y) => { e.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; };
  async function change() {
    busy = true; const nx = (cur + 1) % sets.length, A = sets[cur], B = sets[nx], R = pairs(A.L, B.L), wide = B.width > A.width, span = B.L.at(-1).x || 1, dw = B.width - A.width;
    const move = R.move.map(m => ({ ...now[m.i], b: B.L[m.j], over: m.over, j: m.j })), gone = R.gone.map((i, n) => ({ ...now[i], up: n % 2 ? 1 : -1 })), fresh = R.fresh.map((j, n) => ({ ...letter(B.L[j], line), j, up: n % 2 ? -1 : 1 })); gone.forEach(g => line.append(g.e)); fresh.forEach(f => put(f.e, 0, f.up * fs * 1.1));
    await run(STEP, T => {
      if (dead) return;
      put(after, dw * ride(wide ? T / .5 : (T - .25) / .55), 0);
      for (const m of move) { const w = ride((T - .06) / .6); put(m.e, (m.b.x - m.l.x) * w, Math.sin(Math.PI * w) * fs * (m.over ? .72 : .1)); }       // under the line, since there are words above it
      gone.forEach((g, n) => put(g.e, 0, g.up * ride((T - n * .02) / .36) * fs * 1.1));
      for (const f of fresh) put(f.e, 0, f.up * (1 - ride((T - .2 - .34 * (f.l.x / span)) / .44)) * fs * 1.1);
    }, () => dead); if (dead) return;
    /* landed: the same letters stay where they are, and the box takes its new width in the same frame that the words after it let go of their shift */
    gone.forEach(g => g.e.remove()); now = B.L.map((l, j) => { const f = fresh.find(q => q.j === j), m = f || move.find(q => q.j === j); m.e.style.left = l.x + 'px'; put(m.e, 0, 0); free.append(m.e); return { l, e: m.e }; }); mw.style.width = B.width + 'px'; put(after, 0, 0); t.textContent = words[nx]; cur = nx; busy = false; if (again) { again--; await change(); }
  }
  return { next() { if (busy) again = Math.min(again + 1, 2); else landed = change(); return landed; }, stop() { dead = true; line.remove(); free.remove(); put(after, 0, 0); mw.style.width = ''; mw.classList.remove('on'); }, get word() { return words[cur]; } };
}
