// Tests for the changing word in the headline, on the real homepage. ?word=fold, ?word=serif, ?word=window; ?word=now is morph.js.
// fold:   the line is a pleated sheet with one word on each side of every fold. Which one you read depends on where you stand, so it
//         turns as someone would walk past it, and follows the pointer.
// serif:  "creative" sets the whole line in Reckless, "technology" sets it in Saans. Every letter changes from one into the other as the
//         word changes (fonts/reckless-saans.json, made by tools/serif-sans.py), and letters near the pointer lean toward the other face.
// window: a clip from the band rises into the line and takes the word's place, then drops back and the next word is behind it.
// Use: treat(name, h1, words, field). field() is the carousel's handle once it is running. Returns a function that puts everything back.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const io = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);          // slow, quick, slow
const soft = t => (t = clamp(t), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t)) ** 4;
const small = () => innerWidth <= 600;
const SERIF = '"GP Reckless",Georgia,serif', SANS = '"GP",system-ui,sans-serif';
const got = {}, json = n => got[n] ||= fetch(`fonts/${n}.json`).then(r => r.ok ? r.json() : Promise.reject(r.status));

/* where every letter of the line sits, for a given word and setting, read from the page itself so it wraps and kerns as real type does.
   how: 'mix' (the word in Saans, the rest in Reckless, as the page is), 'serif' or 'sans' (the whole line in one face) */
const probe = document.createElement('canvas').getContext('2d');
function read(h1, word, how) {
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
function shape(F, face, ch) { return shapes[face + ch] ||= (() => { const g = F[face].g[ch], p = new Path2D(), k = 1 / F[face].upm; for (const r of g?.[1] || []) { for (let i = 0; i < r.length; i += 2) p[i ? 'lineTo' : 'moveTo'](r[i] * k, -r[i + 1] * k); p.closePath(); } return p; })(); }

/* a canvas laid over the headline, with room round it for letters that leave the line */
function sheet(h1, padX = .3, padY = .35) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;pointer-events:none;left:0;top:0;z-index:1;animation:none'; h1.after(cv);   // beside the headline, not in it: the band measures the headline's contents
  const S = { cv, g, D: 1, px: 0, py: 0, w: 0, h: 0, fit(fs, w, h) { S.D = Math.min(devicePixelRatio || 1, 2); S.px = Math.ceil(fs * padX); S.py = Math.ceil(fs * padY); S.w = w + S.px * 2; S.h = h + S.py * 2; cv.width = Math.round(S.w * S.D); cv.height = Math.round(S.h * S.D); Object.assign(cv.style, { width: S.w + 'px', height: S.h + 'px', left: h1.offsetLeft - S.px + 'px', top: h1.offsetTop - S.py + 'px' }); } };
  return S;
}
const ink = el => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#000';

/* a clock shared by the three: waits for the opening, runs only while the headline can be seen, and changes on a tap */
function cycle(h1, hold, first, change) {
  let seen = true, timer = 0, busy = false, dead = false;
  const next = ms => { clearTimeout(timer); if (!dead) timer = setTimeout(() => { timer = 0; if (seen && !document.hidden) go(); }, ms); };
  const go = async () => { if (busy || dead) return; busy = true; clearTimeout(timer); timer = 0; try { await change(); } finally { busy = false; } next(hold); };
  const io_ = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen && !timer && !busy) next(700); }); io_.observe(h1);
  const vis = () => { if (!document.hidden && seen && !timer && !busy) next(700); }; document.addEventListener('visibilitychange', vis);
  const tap = () => go(); h1.addEventListener('click', tap); next(first);
  return { stop() { dead = true; clearTimeout(timer); io_.disconnect(); document.removeEventListener('visibilitychange', vis); h1.removeEventListener('click', tap); }, get busy() { return busy; }, wait: next, get dead() { return dead; } };
}
const run = (ms, f, dead) => new Promise(done => { const t0 = performance.now(); requestAnimationFrame(function step(now) { const t = clamp((now - t0) / ms); f(t); if (t < 1 && !dead?.()) requestAnimationFrame(step); else done(); }); });

/* ---------------------------------------------------------------- fold */
async function fold(h1, words, F) {
  const S = sheet(h1, .12, .2), A = document.createElement('canvas'), B = document.createElement('canvas'), t = h1.querySelector('.mw-t'), mw = h1.querySelector('.mw');
  let P = null, side = 0, eye = -1e4, aim = null, raf = 0, dirty = true;
  const place = () => {
    const a = read(h1, words[0], 'mix'), b = read(h1, words[1], 'mix'), fs = a.fs, W = Math.max(...a.L.concat(b.L).map(l => l.x + l.w));
    S.fit(fs, W, a.deep); const lines = [...new Set(a.L.map(l => l.line))].map(n => { const l = a.L.filter(q => q.line === n), m = b.L.filter(q => q.line === n), y = l[0].y; return { y, same: l.map(q => q.ch).join('') === m.map(q => q.ch).join(''), x0: Math.min(...l.concat(m).map(q => q.x)), x1: Math.max(...l.concat(m).map(q => q.x + q.w)) }; });
    for (const [cv, s] of [[A, a], [B, b]]) { cv.width = S.cv.width; cv.height = S.cv.height; const g = cv.getContext('2d'); g.fillStyle = ink(); for (const l of s.L) { if (l.space) continue; const k = fs * S.D; g.setTransform(k, 0, 0, k, (l.x + S.px) * S.D, (l.y + S.py) * S.D); g.fill(shape(F, l.face, l.ch)); } }
    P = { fs, W, lines, pleat: fs * .62 }; mw.style.width = ''; dirty = true;
  };
  const reach = () => Math.max(P.fs * 1.9, small() ? 90 : 220);                // how far either side of you the folds are still turning
  const draw = () => {
    const { g, D } = S, R = reach(), up = P.fs * .86, dn = P.fs * .3; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S.cv.width, S.cv.height);
    for (const ln of P.lines) {
      const y0 = ln.y - up + S.py, hh = up + dn;
      if (ln.same) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(A, 0, y0 * D, S.cv.width, hh * D, 0, y0 * D, S.cv.width, hh * D); continue; }
      const X0 = ln.x0 - P.fs * .03, X1 = ln.x1 + P.fs * .05, n = Math.round((X1 - X0) / P.pleat), s = (X1 - X0) / n;
      for (let k = 0; k < n; k++) {
        const x = X0 + k * s, p = soft((eye - (x + s / 2)) / (2 * R) + .5), th = p * Math.PI / 2, c = Math.cos(th), q = Math.sin(th), wa = s * c / (c + q), wb = s - wa;
        const deep = Math.sin(th * 2), dy = deep * s * .16, sx = (x + S.px) * D, sy = y0 * D, sw = s * D, sh = hh * D;
        // the face toward the left carries the first word, the one toward the right the second; each darkens as it turns away
        for (const [im, w, at, lean, dark] of [[A, wa, 0, dy, .13 * q * q + .02 * deep], [B, wb, wa, -dy, .055 * c * c + .015 * deep]]) {
          if (w < .05) continue; const lx = (x + at + S.px) * D, W_ = w * D;
          g.setTransform(1, lean * D / W_, 0, 1, lx, sy + (lean < 0 ? dy * D : 0));
          if (deep > .002) { g.fillStyle = `rgb(0 0 0/${(dark * Math.min(1, deep * 6)).toFixed(3)})`; g.fillRect(0, 0, W_ + .6, sh); }
          g.drawImage(im, sx, sy, sw, sh, 0, 0, W_ + (deep > .002 ? .5 : 0), sh);
        }
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  const ends = () => { const ln = P.lines.find(l => !l.same) || P.lines[0], R = reach(); return [ln.x0 - R * 1.02, ln.x1 + R * 1.02]; };
  await 0; place(); eye = ends()[0]; draw(); h1.style.color = 'transparent';
  const settle = s => { side = s; t.textContent = words[s]; };
  const C = cycle(h1, 2600, 1700, async () => { if (aim !== null) return; const [a, b] = ends(), from = eye, to = side ? a : b; const next = side ? 0 : 1; await run(small() ? 1500 : 1900, k => { if (aim === null) { eye = mix(from, to, mix(soft(k), io(k), .35)); draw(); } }, () => C.dead || aim !== null); if (aim === null) settle(next); });
  /* the pointer is where you stand */
  const follow = () => { raf = 0; const E = ends(), to = aim ?? E[side]; eye += (to - eye) * .13; if (Math.abs(to - eye) < .3) eye = to; draw(); if (eye !== to || aim !== null) raf = requestAnimationFrame(follow); };
  const move = e => { if (e.pointerType !== 'mouse') return; const b = h1.getBoundingClientRect(), ln = P.lines.find(l => !l.same) || P.lines[0], x = e.clientX - b.left, y = e.clientY - b.top; const inside = x > ln.x0 - 60 && x < ln.x1 + 60 && y > ln.y - P.fs && y < ln.y + P.fs * .35;
    if (inside) { const E = ends(), u = clamp((x - ln.x0) / (ln.x1 - ln.x0)); aim = mix(E[0], E[1], mix(u, soft(u), .3)); if (!raf) raf = requestAnimationFrame(follow); }
    else if (aim !== null) { const mid = (ln.x0 + ln.x1) / 2; settle(eye > mid ? 1 : 0); aim = null; if (!raf) raf = requestAnimationFrame(follow); C.wait(2400); } };
  addEventListener('pointermove', move, { passive: true });
  const ro = new ResizeObserver(() => { const s = side; place(); eye = ends()[s]; draw(); }); ro.observe(h1.parentElement);
  return () => { C.stop(); ro.disconnect(); cancelAnimationFrame(raf); removeEventListener('pointermove', move); S.cv.remove(); h1.style.color = ''; mw.style.width = ''; t.textContent = words[0]; };
}

/* ---------------------------------------------------------------- serif */
async function serif(h1, words, M) {
  const S = sheet(h1, .3, .5), t = h1.querySelector('.mw-t'), mw = h1.querySelector('.mw'); let P = null, cur = 0, hx = -1e4, hy = 0, pull = 0, raf = 0, busy = false;
  const glyph = (ch, m, x, y, fs, a = 1) => {
    const G = M[ch]; if (!G || a <= 0) return; const { g, D } = S, k = fs / 1000 * D, ox = (x + S.px) * D, oy = (y + S.py) * D; m = clamp(m); if (ch === 'g') m = m < .5 ? 0 : 1;
    g.globalAlpha = a; g.beginPath(); for (const c of G) { for (let i = 0; i < c.length; i += 4) { const X = ox + (c[i] + (c[i + 2] - c[i]) * m) * k, Y = oy - (c[i + 1] + (c[i + 3] - c[i + 1]) * m) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); } g.fill('evenodd'); g.globalAlpha = 1;
  };
  const place = () => { const q = words.map(w => ({ serif: read(h1, w, 'serif'), sans: read(h1, w, 'sans') })), fs = q[0].serif.fs, all = q.flatMap(s => [...s.serif.L, ...s.sans.L]); S.fit(fs, Math.max(...all.map(l => l.x + l.w)), Math.max(...q.flatMap(s => [s.serif.deep, s.sans.deep]))); P = { fs, q, W: Math.max(...all.map(l => l.x + l.w)) }; };
  const face = w => w % 2;                                                    // the first word is the serif one, the second the sans
  const near = (x, y) => { if (!pull) return 0; const d = Math.hypot(x - hx, (y - P.fs * .3 - hy) * 1.2) / (P.fs * 1.25); return pull * soft(1 - d); };
  const clear = () => { S.g.setTransform(1, 0, 0, 1, 0, 0); S.g.clearRect(0, 0, S.cv.width, S.cv.height); S.g.fillStyle = ink(); };
  /* at rest: each letter in the line's face, except near the pointer; widths follow, so the line breathes with it */
  const rest = () => { clear(); const a = P.q[cur].serif.L, b = P.q[cur].sans.L, base = face(cur); let x = 0, line = -1;
    a.forEach((l, i) => { const n = b[i]; if (l.line !== line) { line = l.line; x = mix(l.x, n.x, base); } const m = mix(base, 1 - base, near(x + l.w / 2, l.y)); if (!l.space) glyph(l.ch, m, x, l.y, P.fs); x += mix(l.w, n.w, m); }); };
  const change = () => {
    const nx = (cur + 1) % words.length, fa = face(cur), fb = face(nx), key = f => f ? 'sans' : 'serif', A = P.q[cur][key(fa)].L, B = P.q[nx][key(fb)].L, fs = P.fs, W = P.W, items = [];
    const wa = A.filter(l => l.inside), wb = B.filter(l => l.inside), oa = A.filter(l => !l.inside), ob = B.filter(l => !l.inside);
    oa.forEach((l, i) => { if (!l.space) items.push({ ch: l.ch, type: 'stay', a: l, b: ob[i] }); });
    /* shared letters: first the longest run that keeps its order, which slides along the line together; then any others, which pass over it */
    const n = wa.length, m = wb.length, T = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)), ua = new Set(), ub = new Set(), take = (i, j, over) => { ua.add(i); ub.add(j); items.push({ ch: wa[i].ch, type: 'move', a: wa[i], b: wb[j], over }); };
    for (let i = n; i--;) for (let j = m; j--;) T[i][j] = wa[i].ch === wb[j].ch ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    for (let i = 0, j = 0; i < n && j < m;) { if (wa[i].ch === wb[j].ch && T[i][j] === T[i + 1][j + 1] + 1) take(i++, j++, false); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
    wa.forEach((p, i) => { if (ua.has(i)) return; const j = wb.findIndex((q, k) => q.ch === p.ch && !ub.has(k)); if (j >= 0) take(i, j, true); });
    wa.forEach((l, i) => { if (!ua.has(i)) items.push({ ch: l.ch, type: 'out', a: l, o: i / wa.length }); }); wb.forEach((l, i) => { if (!ub.has(i)) items.push({ ch: l.ch, type: 'in', b: l, o: i / wb.length }); });
    const wide = wb.at(-1).x + wb.at(-1).w > wa.at(-1).x + wa.at(-1).w, y = wa[0].y, { g, D } = S;
    const top = (y - fs * .8 + S.py) * D, bot = (y + fs * .26 + S.py) * D;       // letters that come and go do it inside the line, behind its top and bottom edge
    pull = 0; busy = true;
    return run(1500, T => {
      clear(); const at = x => x / W;                                            // the change of face runs along the line, left to right
      for (const it of items) if (it.type === 'stay') { const u = at(it.a.x), k = soft((T - u * .42) / .5), go = io((T - (wide ? .04 : .3)) / .5); glyph(it.ch, mix(fa, fb, k), mix(it.a.x, it.b.x, it.a.line === wa[0].line ? go : k), mix(it.a.y, it.b.y, k), fs); }
      g.save(); g.beginPath(); g.rect(0, top, S.cv.width, bot - top); g.clip();
      for (const it of items) {
        if (it.type === 'out') { const k = io((T - it.o * .08) / .32); if (k < 1) glyph(it.ch, fa, it.a.x, y - k * fs * 1.08, fs); }
        if (it.type === 'in') { const k = out((T - (wide ? .34 : .42) - it.o * .16) / .42); if (k > 0) glyph(it.ch, it.ch === 'g' ? fb : mix(fa, fb, soft((T - (wide ? .42 : .48) - it.o * .16) / .36)), it.b.x, y + (1 - k) * fs * 1.08, fs); }
      }
      g.restore();
      /* the letters both words share travel over the line, shedding or growing their serifs on the way */
      for (const it of items) if (it.type === 'move') { const k = io((T - .12) / .58), d = it.b.x - it.a.x, h = it.over ? soft(k / .22) * soft((1 - k) / .13) * fs * .76 : 0; glyph(it.ch, mix(fa, fb, soft((T - .18) / .5)), mix(it.a.x, it.b.x, k), y - h, fs); }
    }, () => C.dead).then(() => { busy = false; cur = nx; t.textContent = words[cur]; rest(); });
  };
  await 0; place(); rest(); h1.style.color = 'transparent';
  const C = cycle(h1, 2300, 1700, change);
  let want = 0, tx = -1e4, ty = 0; const follow = () => { raf = 0; if (busy) { pull = 0; if (want) raf = requestAnimationFrame(follow); return; } hx += (tx - hx) * .22; hy += (ty - hy) * .22; pull += (want - pull) * .12; if (!want && pull < .004) pull = 0; rest(); if (want || pull) raf = requestAnimationFrame(follow); };
  const move = e => { if (e.pointerType !== 'mouse') return; const b = h1.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, inside = y > -P.fs * .3 && y < b.height + P.fs * .3 && x < P.W + P.fs * .6; if (inside && !want) { hx = x; hy = y; } want = inside ? 1 : 0; tx = x; ty = y; if ((want || pull) && !raf) raf = requestAnimationFrame(follow); };
  addEventListener('pointermove', move, { passive: true });
  const ro = new ResizeObserver(() => { if (busy) return; place(); rest(); }); ro.observe(h1.parentElement);
  return () => { C.stop(); ro.disconnect(); cancelAnimationFrame(raf); removeEventListener('pointermove', move); S.cv.remove(); h1.style.color = ''; t.textContent = words[0]; };
}

/* ---------------------------------------------------------------- window */
async function windowed(h1, words, field) {
  const t = h1.querySelector('.mw-t'), mw = h1.querySelector('.mw'); let cur = 0, layer = null;
  const change = async () => {
    const f = field(); if (!f) return; const nx = (cur + 1) % words.length, A = read(h1, words[cur], 'mix'), B = read(h1, words[nx], 'mix'), fs = A.fs;
    const span = s => { const l = s.L.filter(q => q.inside); return [l[0].x, l.at(-1).x + l.at(-1).w - l[0].x, l[0].y]; }, [xa, wa, y] = span(A), [xb, wb] = span(B), pad = fs * .035;
    const base = f.box(), home = h1.getBoundingClientRect(), ox = home.left - base.left, oy = home.top - base.top;
    const spot = (x, w) => ({ x: ox + x + w / 2 - fs * .01, y: oy + y - fs * .275, w: w + pad * 2, h: fs * 1.07 });
    const i = f.pick(ox + xa + wa / 2); if (i < 0) return;
    const G = f.guest = { i, kx: 0, ky: 0, kh: 0, to: spot(xa, wa) }, stop = () => C.dead;
    await run(1050, T => { G.kx = io(T / .8); G.kh = io(T / .82); G.ky = io((T - .06) / .94); }, stop);       // it takes the word's shape first, then slides up over it
    t.style.visibility = 'hidden'; mw.style.width = wa + 'px';
    await run(1500, T => { const k = io((T - .3) / .42); G.to = spot(mix(xa, xb, k), mix(wa, wb, k)); mw.style.width = mix(wa, wb, k) + 'px'; }, stop);   // the footage is the word for a moment, and grows or shrinks to the size of the next one
    t.textContent = words[nx]; t.style.visibility = ''; mw.style.width = ''; cur = nx;
    await run(1050, T => { G.ky = 1 - io(T / .9); G.kx = 1 - io((T - .2) / .8); G.kh = 1 - io((T - .18) / .82); }, stop);
    f.guest = null;
  };
  const C = cycle(h1, 2600, 1700, change);
  return () => { C.stop(); const f = field(); if (f) f.guest = null; mw.style.width = ''; t.style.visibility = ''; t.textContent = words[0]; };
}

export async function treat(name, h1, words, field) {
  await document.fonts.ready; await Promise.all([document.fonts.load('60px "GP Reckless"'), document.fonts.load('60px "GP"')]).catch(() => { });
  if (name === 'fold') { const [serif_, sans] = await Promise.all([json('reckless-m-outlines'), json('saans-outlines')]); return fold(h1, words, { serif: serif_, sans }); }
  if (name === 'serif') return serif(h1, words, await json('reckless-saans'));
  if (name === 'window') return windowed(h1, words, field);
}
