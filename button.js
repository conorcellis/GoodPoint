// The signature button: <button class="sigb" data-open="start">Make anything</button>.
// At rest it is a flat black pill. Reach for it and it becomes something else, one flat shape after another, for as long as you stay, each in
// a colour from the footage; leave and it is the pill again. Every shape is cut from the same box with one rule for its edge. The change
// starts where the pointer came in and runs round the edge from there, and the letters it passes step up or down and snap back, the way
// the headline's do. On touch screens, which have no pointer, it takes a new shape when the headline changes its word.
// Use: buttons({ clips }). clips() gives the stills now on screen (carousel.js shown()). With reduced motion only the colour changes.
import { clamp, mix, soft, found } from './headline.js';

const N = 256, Q = N / 4, NS = 'http://www.w3.org/2000/svg', STAY = 850, MOVE = 620;
const quick = t => (t = clamp(t), t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);           // still, fast, still: it steps, with no bounce
const arc = (cx, cy, rx, ry, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
const P = Math.PI, corners = (x, y, [tl, tr, br, bl]) => [...arc(-x + tl, -y + tl, tl, tl, P, P * 1.5), ...arc(x - tr, -y + tr, tr, tr, -P / 2, 0), ...arc(x - br, y - br, br, br, 0, P / 2), ...arc(-x + bl, y - bl, bl, bl, P / 2, P)];
/* walk the four sides of a box and let edge(along, length) push each point out (+) or in (-) */
const edged = (x, y, step, edge) => { const out = [], side = (ax, ay, bx, by, nx, ny) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step)); for (let i = 0; i < n * 16; i++) { const t = i / (n * 16), d = edge(t * n % 1); out.push([ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d]); } }; side(-x, -y, x, -y, 0, -1); side(x, -y, x, y, 1, 0); side(x, y, -x, y, 0, 1); side(-x, y, -x, -y, -1, 0); return out; };
/* x and y are half the width and half the height of the box */
const SHAPES = {
  pill: (x, y) => corners(x, y, [y, y, y, y]),
  leaf: (x, y) => corners(x + 6, y + 6, [y * 1.9, .01, y * 1.9, .01]),
  scallop: (x, y) => edged(x - 2, y - 2, y * .62, t => Math.sin(t * P) * y * .3),
  steps: (x, y) => { const s = y * .3, X = x + 8, Y = y + 5, q = [[X - 3 * s, -Y], [X - 3 * s, -Y + s], [X - 2 * s, -Y + s], [X - 2 * s, -Y + 2 * s], [X - s, -Y + 2 * s], [X - s, -Y + 3 * s], [X, -Y + 3 * s]].filter(p => p[1] < 0), m = (a, b) => q.map(p => [p[0] * a, p[1] * b]); return [...m(1, 1), ...m(1, -1).reverse(), ...m(-1, -1), ...m(-1, 1).reverse()]; },
  arch: (x, y) => corners(x + 2, y + 5, [y * 1.8, y * 1.8, .01, .01]),
  burst: (x, y) => edged(x, y, y * .42, t => (1 - Math.abs(t * 2 - 1)) * y * .32),
  ticket: (x, y) => { const X = x + 10, Y = y + 4, r = y * .42; return [[-X, -Y], [X, -Y], ...arc(X, 0, r, r, -P / 2, -P * 1.5), [X, Y], [-X, Y], ...arc(-X, 0, r, r, P / 2, -P / 2)]; },
  wave: (x, y) => { const a = y * .26, n = 60, f = i => Math.sin(i / n * P * 4) * a, X = x + 6; return [...Array.from({ length: n + 1 }, (_, i) => [-X + 2 * X * i / n, -y + f(i)]), ...Array.from({ length: n + 1 }, (_, i) => [X - 2 * X * i / n, y + f(n - i)])]; },
  arrow: (x, y) => { const X = x + 8, Y = y + 3, k = y * .75; return [[-X, -Y], [X - k * .4, -Y], [X + k * .8, 0], [X - k * .4, Y], [-X, Y], [-X + k * .7, 0]]; },
};
/* the outline as N points, a quarter of them between each pair of the top, right, bottom and left middles, so any shape can become any other without twisting */
function outline(name, x, y) {
  let p = SHAPES[name](x, y); const L = p.length, hits = [];
  const cross = (i, k, s) => { const a = p[i], b = p[(i + 1) % L]; return (a[k] <= 0) !== (b[k] <= 0) && (a[1 - k] + b[1 - k]) * s > 0 ? [i, a[k] / (a[k] - b[k])] : null; };
  for (const [k, s] of [[0, -1], [1, 1], [0, 1], [1, -1]]) for (let i = 0; i < L; i++) { const h = cross(i, k, s); if (h) { hits.push(h); break; } }   // top, right, bottom, left
  const at = ([i, t]) => { const a = p[i], b = p[(i + 1) % L]; return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; }, out = [];
  for (let q = 0; q < 4; q++) {
    const [a, b] = [hits[q], hits[(q + 1) % 4]], run = [at(a)]; for (let i = (a[0] + 1) % L; ; i = (i + 1) % L) { run.push(p[i]); if (i === b[0]) break; } run.push(at(b));
    const d = [0]; for (let i = 1; i < run.length; i++) d.push(d[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]));
    for (let j = 0, i = 1; j < Q; j++) { const w = d.at(-1) * j / Q; while (i < d.length - 1 && d[i] < w) i++; const t = (w - d[i - 1]) / (d[i] - d[i - 1] || 1); out.push(mix(run[i - 1][0], run[i][0], t), mix(run[i - 1][1], run[i][1], t)); }
  }
  return out;
}
const el = (n, at, up) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); up?.append(e); return e; };
let ids = 0;

function sign(b, opt) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches, word = b.textContent.trim(), id = 'sigb' + ++ids;
  b.setAttribute('aria-label', word); b.textContent = '';
  const svg = el('svg', { 'aria-hidden': 'true' }, b), clip = el('path', {}, el('clipPath', { id }, el('defs', {}, svg))), g = el('g', { 'clip-path': `url(#${id})` }, svg), under = el('rect', { class: 'sigb-u' }, g), over = el('circle', { r: 0 }, g);
  const t = document.createElement('span'); t.className = 'sigb-t'; t.setAttribute('aria-hidden', 'true'); const letters = [...word].map((c, i) => { const s = document.createElement('i'); s.textContent = c === ' ' ? '\u00a0' : c; t.append(s); return s; }); b.append(t);
  let x = 0, y = 0, now = null, from = null, to = null, name = 'pill', t0 = 0, raf = 0, hit = [0, 0], fill = '', next = '', far = 1, mids = [], bag = [], turn = Math.floor(Math.random() * 5), timer = 0, inside = false;
  const put = () => { let s = ''; for (let i = 0; i < now.length; i += 2) s += (i ? 'L' : 'M') + now[i].toFixed(2) + ' ' + now[i + 1].toFixed(2); clip.setAttribute('d', s + 'Z'); };
  const fit = () => { if (!b.offsetWidth) return; x = b.offsetWidth / 2; y = b.offsetHeight / 2; svg.setAttribute('viewBox', `${-x} ${-y} ${2 * x} ${2 * y}`); for (const [k, v] of Object.entries({ x: -x * 1.5, y: -y * 2, width: x * 3, height: y * 4 })) under.setAttribute(k, v);
    mids = letters.map(s => s.offsetLeft + t.offsetLeft + s.offsetWidth / 2 - x); cancelAnimationFrame(raf); raf = 0; now = outline(name, x, y); to = now; put(); b.classList.add('on'); };
  const step = ms => {
    raf = 0; const T = (ms - t0) / MOVE; now = new Array(N * 2);
    for (let i = 0; i < N * 2; i += 2) { const d = Math.hypot(from[i] - hit[0], from[i + 1] - hit[1]) / far, k = quick((T - d * .42) / .58); now[i] = mix(from[i], to[i], k); now[i + 1] = mix(from[i + 1], to[i + 1], k); }
    put(); over.setAttribute('r', far * 1.05 * soft((T - .08) / .74));
    letters.forEach((s, i) => { const u = (T - Math.abs(mids[i] - hit[0]) / far * .42) / .5, k = u <= 0 || u >= 1 ? 0 : quick(u / .45) - quick((u - .5) / .5); s.style.transform = k ? `translateY(${(k * (i % 2 ? -1 : 1) * y * .2).toFixed(2)}px)` : ''; });
    if (T < 1) raf = requestAnimationFrame(step); else { fill = next; under.style.fill = fill; over.setAttribute('r', 0); now = to; put(); }
  };
  const become = (shape, colour) => {
    if (!x) return; if (still) { under.style.fill = colour; return; }
    if (raf) { cancelAnimationFrame(raf); under.style.fill = next || fill; }
    name = shape; from = now.slice(); to = outline(shape, x, y); next = colour; far = Math.hypot(Math.abs(hit[0]) + x, Math.abs(hit[1]) + y); over.setAttribute('cx', hit[0]); over.setAttribute('cy', hit[1]); over.setAttribute('r', 0); over.style.fill = colour || 'var(--ink)'; t0 = performance.now(); raf = requestAnimationFrame(step);
  };
  const other = () => { if (!bag.length) bag = Object.keys(SHAPES).filter(k => k !== 'pill' && k !== name).sort(() => Math.random() - .5); const pool = found(opt.clips?.(), .52); let c = pool[turn++ % pool.length]; if (c === next && pool.length > 1) c = pool[turn++ % pool.length]; become(bag.pop(), c); };
  const spot = e => { const r = b.getBoundingClientRect(); hit = [clamp((e.clientX - r.left) / r.width * 2 * x - x, -x, x), clamp((e.clientY - r.top) / r.height * 2 * y - y, -y, y)]; };
  const stay = () => { clearTimeout(timer); if (inside && !still) timer = setTimeout(() => { hit = [-hit[0] || x * (turn % 2 ? 1 : -1), hit[1]]; other(); stay(); }, MOVE + STAY); };
  const come = () => { if (inside) return; inside = true; other(); stay(); }, go = () => { if (!inside) return; inside = false; clearTimeout(timer); become('pill', ''); };
  b.addEventListener('pointerenter', e => { if (e.pointerType === 'touch') return; spot(e); come(); }); b.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; spot(e); if (!b.matches(':focus-visible')) go(); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { hit = [-x, 0]; come(); } }); b.addEventListener('blur', () => { if (!b.matches(':hover')) go(); });
  b.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { spot(e); other(); } });
  if (touch && !still) document.addEventListener('headline:change', () => { if (b.offsetWidth) { hit = [-x, 0]; Math.random() < .3 && name !== 'pill' ? become('pill', '') : other(); } });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fit(); new ResizeObserver(() => { if (b.offsetWidth / 2 !== x || b.offsetHeight / 2 !== y) fit(); }).observe(b); });
}
export function buttons(opt = {}) { document.querySelectorAll('button.sigb').forEach(b => sign(b, opt)); }
