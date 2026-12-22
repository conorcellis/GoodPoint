/* The name as nine letters on a grid of five by five that fills the logo's tile. The grid is never drawn. Letters move the way tiles do: one square
   a beat, along a row or a column, and never through each other, like a sliding puzzle. Every arrangement reads left to right or top to bottom.
   There's one of these, and it goes wherever the logo's tile goes. */
export const SHAPES = [
  ['Good.', 'Point', '.....', '.....', '.....'],   // home, at rest
  ['Good.', '.....', '.....', '.....', 'Point'],   // apart, top and bottom
  ['GoodP', '....o', '....i', '....n', '....t'],   // round the corner
  ['G....', 'o....', 'o....', 'd....', 'Point'],   // down, then along
  ['.....', '.Good', '.....', 'Point', '.....'],   // stepped
  ['G.P..', 'o.o..', 'o.i..', 'd.n..', '..t..'],   // two columns
  ['.....', '.....', '.....', 'Good.', 'Point'],   // at the foot
];
const NAME = 'GoodPoint', N = 5;
/* the squares of a shape, in the order the name reads. Shapes that turn or run down are listed by hand */
const ORDER = { 2: [0, 1, 2, 3, 4, 9, 14, 19, 24], 3: [0, 5, 10, 15, 20, 21, 22, 23, 24], 5: [0, 5, 10, 15, 2, 7, 12, 17, 22] };
const spots = i => ORDER[i] || [...SHAPES[i].join('')].map((c, k) => c === '.' ? -1 : k).filter(k => k >= 0);
const far = (a, b) => Math.abs(a % N - b % N) + Math.abs((a / N | 0) - (b / N | 0));
const near = p => [p, ...(p % N ? [p - 1] : []), ...(p % N < N - 1 ? [p + 1] : []), ...(p >= N ? [p - N] : []), ...(p < N * (N - 1) ? [p + N] : [])];

/* the three o's are the same letter, so each goes to whichever place makes the shortest trip */
function goals(from, to) { const O = [1, 2, 5], P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], cost = p => p.reduce((s, k, i) => s + far(from[O[i]], to[O[k]]), 0), best = P.reduce((a, b) => cost(b) < cost(a) ? b : a), out = [...to]; best.forEach((k, i) => { out[O[i]] = to[O[k]]; }); return out; }
/* a way for every letter to get home: each in turn finds its shortest route in time around the ones already settled. If the turns taken leave one stuck, try others */
export function routes(from, to) {
  let best = null; const T = 18;
  for (let go = 0; go < 60 && !(best && go > 24); go++) {
    const turn = from.map((_, i) => i).sort((a, b) => go ? Math.random() - .5 : far(from[b], to[b]) - far(from[a], to[a])), done = []; let ok = true, len = 0;
    for (const i of turn) {
      const at = (r, t) => r[Math.min(t, r.length - 1)], free = (p, q, t) => done.every(r => at(r, t) !== q && !(at(r, t) === p && at(r, t - 1) === q)), stay = t => { for (let k = t; k <= T; k++) if (done.some(r => at(r, k) === to[i])) return false; return true; };
      const seen = new Set([from[i]]); let line = [[from[i]]], got = from[i] === to[i] && stay(0) ? line[0] : null;
      for (let t = 1; t <= T && !got && line.length; t++) { const next = [], here = new Set(); for (const r of line) for (const q of near(r.at(-1))) if (!here.has(q) && free(r.at(-1), q, t)) { here.add(q); const n = [...r, q]; next.push(n); if (q === to[i] && stay(t)) { got = n; break; } } line = next; }
      if (!got) { ok = false; break; } done.push(got); done[done.length - 1].i = i; len = Math.max(len, got.length - 1);
    }
    if (ok && (!best || len < best.len)) best = { len, R: from.map((_, i) => done.find(r => r.i === i)) };
  }
  return best;
}
export function logo(still, beat, ease) {
  const el = document.createElement('span'); el.className = 'lg'; el.setAttribute('aria-hidden', 'true'); let at = spots(0), now = 0, want = 0, busy = false;
  const place = p => `translate(${p % N * 100}%,${(p / N | 0) * 100}%)`, L = [...NAME].map((c, i) => { const s = document.createElement('span'); s.textContent = c; s.style.transform = place(at[i]); el.append(s); return s; });
  async function run() {
    if (busy) return; busy = true;
    while (now !== want) {
      const go = want, to = goals(at, spots(go)), way = still ? null : routes(at, to);
      if (way?.len && el.isConnected) await Promise.all(L.map((s, i) => { const r = way.R[i], K = Array.from({ length: way.len + 1 }, (_, t) => ({ transform: place(r[Math.min(t, r.length - 1)]), easing: ease })); return s.animate(K, { duration: way.len * beat }).finished.catch(() => { }); }));
      at = to; L.forEach((s, i) => { s.style.transform = place(at[i]); }); now = go;
    }
    busy = false;
  }
  return { el, get now() { return now; }, to(i) { want = i % SHAPES.length; run(); }, start(i) { at = spots(i); now = i; L.forEach((s, k) => { s.style.transform = place(at[k]); }); } };
}
