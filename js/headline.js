// The changing word in "GoodPoint is a {creative|technology} company".
//
// The letters both words share slide to their new places. The old ones step out of the line, some up and some down, and the new ones step in the
// same way. Every letter is real text, at rest and in motion, and the words around it are never redrawn, so nothing else in the line can shift.
//
// letters(h1, words) gives back { next(), stop(), word }. next() changes the word. Calls made while it is moving wait their turn, and what it
// returns settles once every change asked for so far has landed.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ride = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 2.3 / 2);         // a slow lift, a fast middle, and a landing that still has some speed in it
const run = (ms, f, dead) => new Promise(done => { const t0 = performance.now(); requestAnimationFrame(function step(now) { const t = clamp((now - t0) / ms); f(t); if (t < 1 && !dead?.()) requestAnimationFrame(step); else done(); }); });

/* which letters stay: first the longest run that keeps its order, which moves along the line together; then any others, which pass over it */
function pairs(wa, wb) {
  const n = wa.length, m = wb.length, T = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)), ua = new Set(), ub = new Set(), move = [], take = (i, j, over) => { ua.add(i); ub.add(j); move.push({ i, j, over }); };
  for (let i = n; i--;) for (let j = m; j--;) T[i][j] = wa[i].ch === wb[j].ch ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) { if (wa[i].ch === wb[j].ch && T[i][j] === T[i + 1][j + 1] + 1) take(i++, j++, false); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
  wa.forEach((p, i) => { if (ua.has(i)) return; const j = wb.findIndex((q, k) => q.ch === p.ch && !ub.has(k)); if (j >= 0) take(i, j, true); });
  return { move, gone: wa.map((_, i) => i).filter(i => !ua.has(i)), fresh: wb.map((_, j) => j).filter(j => !ub.has(j)) };
}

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
