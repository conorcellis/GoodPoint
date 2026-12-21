/* The hero: the first screen as a full-screen film (?hero=ring or ?hero=ribbon shows the old ring or strip).
   Clips fill the screen edge to edge (three side by side on wide screens) and cut every 2.3 seconds. Both words of the
   statement are on screen: the one in use sits in the line, the other waits, dimmed, on the line above, and on each cut
   they swap. A fine grain sits over the footage. A small switch tries colours for the words: white, each word its own
   colour, a colour from the clip on screen, or the inverse of the footage. */
const root = document.documentElement, fold = document.querySelector('.fold'), word = document.querySelector('.fold .mw');
const params = new URLSearchParams(location.search), CUT = 2300, wide = innerWidth >= 900;
const PALETTE = { 0: '#d16e99 #466d3a #761950 #7a826a', 1: '#317fbd #0c3561 #5baadb #145ea3 #757e89' };

/* both words are on screen: the one in use sits in the line, the other waits, dimmed, on the line above; on every cut they swap */
const words = (word?.dataset.swap || 'creative|technology').split('|'), txt = word?.querySelector('.mw-t');
let cur = 0, swaps = [];
if (word && txt) {
  txt.style.color = 'transparent';
  swaps = words.map((w, i) => { const s = document.createElement('span'); s.className = 'sw'; s.textContent = w; s.setAttribute('aria-hidden', 'true'); word.appendChild(s); return s; });
  swaps.forEach((s, i) => place(s, i === cur ? 0 : 1));
}
function place(s, k) { s.style.transform = `translateY(${-k}em)`; s.style.opacity = k ? .34 : 1; }
const sharp = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
function swap() {
  if (!swaps.length) return; const a = swaps[cur], next = (cur + 1) % words.length, b = swaps[next], wa = a.offsetWidth, wb = b.offsetWidth, t0 = performance.now(), D = 620, lag = .16;
  (function step(now) {
    const t = Math.min(1, (now - t0) / D), ka = sharp(Math.min(1, t / (1 - lag))), kb = sharp(Math.max(0, (t - lag) / (1 - lag)));
    place(a, ka); place(b, 1 - kb); word.style.width = (wa + (wb - wa) * sharp(wb > wa ? Math.min(1, t / .5) : Math.max(0, (t - .4) / .6))) + 'px';
    if (t < 1) return requestAnimationFrame(step);
    cur = next; txt.firstChild.nodeValue = words[cur]; word.style.width = '';
  })(t0);
}
const bg = document.createElement('div'); bg.className = 'film-bg'; bg.setAttribute('aria-hidden', 'true');
bg.innerHTML = '<div class="panels"></div><div class="shade"></div><div class="grain"></div>'; fold.prepend(bg);

const clips = await fetch('media/ambient/clips.json').then(r => r.json());
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
let deck = []; const deal = () => { if (!deck.length) deck = shuffle(clips); return deck.pop(); };
const play = v => v.play().catch(() => { });
const vid = off => { const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, loop: true, preload: 'auto' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); if (off) v.className = 'off'; return v; };
const put = (v, c) => { v.poster = `media/ambient/${c.f}.jpg`; v.src = `media/ambient/${c.f}.mp4`; v.dataset.f = c.f; play(v); };

// ---- the panels and the cuts
const box = bg.querySelector('.panels'), panels = [];
for (let i = 0; i < (wide ? 3 : 1); i++) { const p = document.createElement('div'); p.className = 'panel'; const a = vid(), b = vid(true); p.append(a, b); box.appendChild(p); put(a, deal()); panels.push({ a, b }); }
for (const e of ['touchend', 'click']) addEventListener(e, () => panels.forEach(p => p.a.paused && play(p.a)), { passive: true });   // Low Power Mode: stills until the first tap

let mode = params.get('letters') || 'white';
function cut() {
  panels.forEach((p, i) => setTimeout(() => {
    const nx = p.b, cur = p.a, c = deal(); let done = false;
    const show = () => { if (done) return; done = true; nx.classList.remove('off'); cur.classList.add('off'); cur.pause(); p.a = nx; p.b = cur; };
    nx.addEventListener('playing', show, { once: true }); setTimeout(show, 700); put(nx, c);
    if (i === 0) colours(c).then(swap);
  }, i * 110));
}
let timer = 0, seen = true;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;   // with reduced motion: one clip, no cuts, no swapping
const go = () => { clearInterval(timer); if (seen && !document.hidden && !still) timer = setInterval(cut, CUT); };
new IntersectionObserver(es => { seen = es[0].isIntersecting; panels.forEach(p => seen ? play(p.a) : p.a.pause()); go(); }).observe(bg);
document.addEventListener('visibilitychange', go);

// ---- grain
const grain = bg.querySelector('.grain'), tiles = [0, 1, 2, 3].map(() => {
  const c = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'), d = g.createImageData(220, 220);
  for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (Math.random() - .5) * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return `url(${c.toDataURL()})`;
});
let gk = 0; setInterval(() => { if (!seen) return; grain.style.backgroundImage = tiles[gk++ % 4]; grain.style.backgroundPosition = `${Math.random() * 220 | 0}px ${Math.random() * 220 | 0}px`; }, 70);

// ---- letter colours while the word changes
const cache = {};
function fromClip(c) {                                                        // four vivid colours from the clip's first frame, lifted so they read over footage
  return cache[c.f] ??= new Promise(res => {
    const im = new Image(); im.onload = () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 36; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, 36, 36);
      const d = g.getImageData(0, 0, 36, 36).data, bins = {};
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), s = mx ? (mx - mn) / mx : 0; if (s < .18) continue;
        let h = mx === mn ? 0 : mx === r ? ((gg - b) / (mx - mn)) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; h = (h * 60 + 360) % 360;
        const k = Math.floor(h / 30); (bins[k] ??= []).push([h, s]);
      }
      const top = Object.values(bins).sort((a, b) => b.length - a.length).slice(0, 4).map(list => { const h = list.reduce((a, x) => a + x[0], 0) / list.length, s = list.reduce((a, x) => a + x[1], 0) / list.length; return `hsl(${h | 0} ${Math.max(70, s * 100) | 0}% 62%)`; });
      res(top.length ? top.join(' ') : '#ffffff');
    };
    im.onerror = () => res('#ffffff'); im.src = `media/ambient/${c.f}.jpg`;
  });
}
async function colours(c) {                                                    // the colour of each word, in the line and waiting
  if (!swaps.length) return; const next = (cur + 1) % words.length;
  const tint = (el, col) => { if (col === 'invert') { el.style.color = '#fff'; el.style.mixBlendMode = 'difference'; } else { el.style.color = col; el.style.mixBlendMode = ''; } };
  if (mode === 'palette') { tint(swaps[0], '#e889b3'); tint(swaps[1], '#6db8e8'); }
  else if (mode === 'clip') { const pick = (await Promise.race([fromClip(c), new Promise(r => setTimeout(() => r('#ffffff'), 400))])).split(' ')[0]; swaps.forEach((s, i) => tint(s, i === next ? pick : '#fff')); }
  else if (mode === 'invert') swaps.forEach((s, i) => tint(s, i === next ? 'invert' : '#fff'));
  else swaps.forEach(s => tint(s, '#fff'));
}
colours(deal());

// ---- the test switch, only with ?letters= or ?hero=film in the address
const sw = document.createElement('div'); if (!(params.has('letters') || params.get('hero') === 'film')) sw.hidden = true; sw.className = 'lettest'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Colour of the words');
[['white', 'White'], ['palette', 'Two colours'], ['clip', 'From the clip'], ['invert', 'Invert']].forEach(([k, l]) => {
  const b = document.createElement('button'); b.textContent = l; b.setAttribute('aria-pressed', k === mode);
  b.onclick = e => { e.stopPropagation(); mode = k; sw.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); const u = new URL(location); u.searchParams.set('letters', k); history.replaceState(null, '', u); colours(deal()); };
  sw.appendChild(b);
});
document.body.appendChild(sw);

// ---- header turns white over the film while at the top
const atTop = () => root.classList.toggle('film-top', scrollY < 24 && !document.getElementById('home')?.hidden);
atTop(); addEventListener('scroll', atTop, { passive: true });
