/* One board. Going anywhere means laying a new set of tiles: the ones that belong to both pages slide to their new places,
   the old ones tuck back behind their neighbours, and the new ones slide out from the tile beside them. Everything stays flat.
   The words and the order of things come with the page, in #data. Every page is also a plain document underneath, for search and for
   anyone without JavaScript; the board takes its place. Where the tiles sit is in boards.js. */
import * as B from './boards.js';
import { mark } from './mark.js';
import * as SOUND from './sound.js';
import { letters } from './headline.js';
import { closing, wake } from './closing.js';
const $ = s => document.querySelector(s), board = $('#board'), root = document.documentElement, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), q = new URLSearchParams(location.search);
const ROOT = new URL($('base').getAttribute('href'), location.href); $('base').href = ROOT.href;     // pages live at different depths, so fix the base before moving between them
const D = JSON.parse($('#data').textContent), S = D.site, MARK = $('#markup').innerHTML, BEAT = 110, EASE = 'cubic-bezier(.6,0,.2,1)';     // everything that moves takes a whole number of beats, on one curve
root.style.setProperty('--beat', BEAT + 'ms');
D.cards = S.ideas.cards.map((c, i) => ({ ...c, i })).filter(c => D.edit || !c.hidden);
const less = matchMedia('(prefers-reduced-motion: reduce)').matches, calm = less || D.edit;         // the editor shows every page at rest
const SIGN = mark(less);
let U = 116, tall = false, at = null, live = new Map(), laid = 0, answers = [], pick = []; 
/* the pages someone has been to, oldest first. Each one adds its tile to home, on this device only */
let been = []; try { been = JSON.parse(localStorage.getItem('gp-been')) || []; if (!Array.isArray(been)) been = []; } catch { } D.been = D.edit ? [] : been;
try { laid = sessionStorage.getItem('gp-laid') ? B.STEPS : 0; } catch { } if (q.has('new')) laid = 0; if (D.edit) laid = B.STEPS;

/* ---- the grid, in whole pixels so tiles meet exactly. The text size is a seventh of a tile in whole pixels, a little more on small screens. The other two sizes are twice and four times that (SIZES) */
/* on a screen scaled by a fraction (125%, 150%, 175%) every edge has to land on a whole pixel of the screen, or a pale line shows between tiles. So there the grid counts in twos or fours */
const unit = () => [1, 2, 4].find(m => Math.abs(m * devicePixelRatio - Math.round(m * devicePixelRatio)) < .001) || 1, down = v => Math.floor(v / unit()) * unit(), near = v => Math.round(v / unit()) * unit();
function measure() { tall = innerWidth < 1160; const C = tall ? 4 : 12, m = innerWidth <= 600 ? 12 : 24; U = Math.min(tall ? 180 : 150, (root.clientWidth - m * 2) / C); U = down(U); root.style.setProperty('--u', U + 'px'); root.style.setProperty('--fs', (tall ? clamp(Math.round(U * .198), 15, U > 130 ? 20 : 18) : clamp(Math.round(U * .138), 13, 19)) + 'px'); board.style.width = C * U + 'px'; board.style.marginLeft = down((root.clientWidth - C * U) / 2) + 'px'; }
/* how many squares tall a tile has to be to hold its words */
function rows(b, w) { const now = D.edit && live.get(b.id), e = now && same(now.b, b) && now.e.children.length === 1 ? now.e.cloneNode(true) : el({ ...b, x: 0, y: 0, w, h: 1 }); e.classList.add('measure'); Object.assign(e.style, { width: w * U + 'px', height: 'auto', transform: 'none' }); const i = e.firstChild, p = i.querySelector('.p'); i.style.position = 'relative'; p.style.position = 'relative'; p.style.inset = 'auto'; p.style.removeProperty('--t'); document.body.append(e); const h = Math.max(1, Math.ceil((p.offsetHeight - 2) / U)); e.remove(); return h; }

/* ---- pages and their addresses */
const PAGES = { '': () => B.home(tall, D, laid, !!laid || clicks > 0), work: () => B.work(tall, D, rows), ideas: () => B.ideas(tall, D, rows), about: () => B.about(tall, D, rows), contact: () => B.contact(tall, D, answers, pick) }, NAMES = { work: 'Work', ideas: 'Ideas', about: 'About', contact: 'Get in touch' };
for (const k of D.order) { const p = 'work/' + D.cases[k].slug; PAGES[p] = () => B.project(k, tall, D, rows); NAMES[p] = D.cases[k].name; }
for (const s in D.ideas) { const p = 'ideas/' + s; PAGES[p] = () => B.essay(s, tall, D, rows, E[s]); NAMES[p] = D.ideas[s].title; }
const url = p => ROOT.pathname + p, here = () => { let h = decodeURIComponent(location.pathname); h = h.startsWith(ROOT.pathname) ? h.slice(ROOT.pathname.length) : ''; h = h.replace(/\.html$/, '').replace(/\/$/, '').replace(/^index$/, ''); if (!(h in PAGES)) { laid = B.STEPS; return ''; } return h; };
/* essays carry their own drawings, so their words, styles, and script are only fetched when someone goes there */
const E = {}, take = (doc, s) => { const a = doc.querySelector(`[data-essay="${s}"]`); return a && (E[s] = { html: a.innerHTML, css: doc.querySelector('#essay-css')?.textContent || '', js: doc.querySelector('#essay-js')?.textContent || '' }); };
const asked = {}, gather = p => asked[p] ||= (async () => { try { const r = await fetch(url(p + '.html')); if (!r.ok || !take(new DOMParser().parseFromString(await r.text(), 'text/html'), p.slice(6))) throw 0; return true; } catch { delete asked[p]; return false; } })();
async function ready(p) { const s = p.startsWith('ideas/') && p.slice(6); if (!s) return true; if (!E[s] && !(await gather(p))) return false; let c = $('#essay-now'); if (!c) { c = document.createElement('style'); c.id = 'essay-now'; document.head.append(c); } if (c.textContent !== E[s].css) c.textContent = E[s].css; return true; }

/* ---- one tile */
const TAP = matchMedia('(hover:hover)').matches ? 'Click' : 'Tap', hint = () => laid || clicks > 2 ? '' : clicks ? `${TAP} the square${clicks > 1 ? ' once more' : ''}` : `${TAP} the logo`, groups = S.hero.headline.match(/\{([^{}]+)\}/), WORDS = groups ? groups[1].split('|').map(w => w.trim()).filter(Boolean) : [];
const line = () => { if (D.edit) return esc(S.hero.headline); if (WORDS.length < 2) return esc(S.hero.headline.replace(/[{}]/g, '')); const [a, b] = S.hero.headline.split(groups[0]); return `${esc(a.trimEnd())}<br><span class="mw"><span class="mw-t" aria-hidden="true">${esc(WORDS[0])}</span><span class="vh">${esc(WORDS.slice(0, -1).join(', ') + ' and ' + WORDS.at(-1))}</span></span><span class="mw-a">${esc(b)}</span>`; };
/* a tile is an element, which stays the same from page to page, and a face, which only changes when what it shows changes. So a film goes on
   playing while its tile moves, grows, and stops being a link */
/* the sound square: a plain line icon (Lucide's volume icons), with a cross when it's off and two waves when it's on */
const SPEAKER = `<svg class="speaker" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path class="yes" d="M16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728"/><path class="no" d="M22 9l-6 6M16 9l6 6"/></svg>`;
/* the logo's tile: a square with the letter left out of it, as one shape. No masks, because Safari draws them differently. The letter sits inside the same margins as the menu's words */
const HOLE = (() => { const k = 7.77, x = 500 - 99.1 * k / 2, y = 500 - 100 * k / 2, d = MARK.match(/ d="([^"]+)"/)[1].replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, a, b) => `${(x + a * k).toFixed(2)} ${(y + b * k).toFixed(2)}`); return `<svg class="plate" viewBox="0 0 1000 1000" aria-hidden="true"><path fill-rule="evenodd" d="M0 0H1000V1000H0Z${d}"/></svg>`; })();
const kind = b => (b.say && !D.edit) || b.mark || b.sound || b.opt || b.next || b.copy || b.undo !== undefined ? 'button' : b.back || b.read || b.tale || b.word || b.fig || b.facts || b.img || b.clock !== undefined || b.say ? 'div' : 'a';
/* the closing tile plays once when it comes into view, then again under a mouse or on keyboard focus. A finger never plays it, since touching it is usually scrolling */
const shown = new IntersectionObserver(L => { for (const v of L) if (v.isIntersecting) { shown.unobserve(v.target); setTimeout(() => v.target.wake(), 9 * BEAT); } }, { threshold: .7 });
for (const e of ['pointerover', 'focusin']) board.addEventListener(e, v => { const t = v.target.closest?.('[data-id=end]'); if (t && !t.contains(v.relatedTarget) && (e === 'focusin' ? t.matches(':focus-visible') : v.pointerType === 'mouse')) t.firstChild.wake?.(); });
function el(b) { const e = document.createElement(kind(b)); if (e.tagName === 'BUTTON') e.type = 'button'; e.append(face(b)); dress(e, b); return e; }
function dress(e, b) {
  const i = e.firstChild, a = e.tagName === 'A', on = (k, v) => v === undefined || v === null || v === false ? e.removeAttribute(k) : e.setAttribute(k, v), goes = b.to !== undefined || b.href;
  e.className = 't' + (goes || e.tagName === 'BUTTON' ? ' go' : '') + (b.dim ? ' dim' : '') + (b.strip ? ' joined' : '') + (b.fill ? ' filled' : ''); e.dataset.id = b.id;
  if (a) { on('href', b.href || (b.to !== undefined ? b.to || './' : null)); on('target', b.href ? '_blank' : null); on('rel', b.href ? 'noopener' : null); on('aria-current', b.here ? 'page' : null); }
  on('aria-label', b.label); if (b.mark) { on('aria-hidden', b.fill && 'true'); on('tabindex', b.fill && '-1'); } if (b.sound) on('aria-pressed', String(SOUND.isOn())); if (b.opt) on('aria-pressed', String(!!b.on));
  i.style.backgroundColor = b.off ? '#f7f6f4' : b.on ? '#000' : b.bg || '#ededed'; if (b.logo) i.style.setProperty('--plate', b.bg || 'var(--wash)'); i.style.color = b.on ? '#fff' : b.off ? '#626262' : b.ink || '';
  const h = i.querySelector('.p > h1, .p > h2'); if (h && b.name !== undefined && (h.tagName === 'H1') !== !!b.h1) { const n = document.createElement(b.h1 ? 'h1' : 'h2'); for (const t of h.attributes) n.setAttribute(t.name, t.value); n.append(...h.childNodes); h.replaceWith(n); }
}
/* small tiles and phones get the small file. The main films keep the same one everywhere, so they never have to be swapped */
const phone = () => innerWidth <= 600, main = b => b.film && /^f-/.test(b.id), dots = b => (b.most || b.w) * U * Math.min(devicePixelRatio || 1, 2);
const smallFilm = b => b.foot ? phone() || dots(b) <= 660 : !b.nosm && (phone() || !(main(b) || b.w * U > 430)), still = b => { const sm = b.foot ? smallFilm(b) : phone() || (!main(b) && b.w < 4 && dots(b) <= 900); return b.film ? b.film + (sm ? '-sm.webp' : '.webp') : b.photo ? b.photo + (sm ? '-sm' : '') + '.webp' : ''; };
/* film grain for our own footage: one small sheet of specks, made here once and moved around over the clip. ?grain=0 to 3 tries other amounts */
const GRAIN = [0, .42, .8, 1.3][q.has('grain') ? Math.min(3, Math.max(0, Math.round(+q.get('grain')) || 0)) : 1];
if (GRAIN) {
  const n = 512, c = document.createElement('canvas'), x = c.getContext('2d'), d = x.createImageData(n, n), a = new Float32Array(n * n), g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random()); c.width = c.height = n;
  for (let i = 0; i < a.length; i++) a[i] = g();
  /* neighbours share a little, so it reads as grain and not as static */
  for (let y = 0, i = 0; y < n; y++) for (let z = 0; z < n; z++, i++) { const v = Math.max(-2, Math.min(2, a[i] * .8 + (a[y * n + (z + 1) % n] + a[((y + 1) % n) * n + z]) * .33)); d.data.fill(v > 0 ? 255 : 0, i * 4, i * 4 + 3); d.data[i * 4 + 3] = Math.min(255, Math.abs(v) * (v > 0 ? 9 : 12) * GRAIN); }
  x.putImageData(d, 0, 0); c.toBlob(b => root.style.setProperty('--grain', `url(${URL.createObjectURL(b)})`));
}
/* shown whole, with half a square on either side */
const whole = b => b.w > b.h ? 'whole wide' : 'whole';
function face(b) {
  const i = document.createElement('div'); i.className = 'in'; const big = (n, run) => ` class="r${run ? ' run' : ''}" data-fit="${n}" style="--b:${n}"`, ed = (k, more = '') => D.edit && b.cms?.[k] ? ` data-cms="${esc(b.cms[k] + more)}"` : '';
  if (b.film) { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src: b.film + (smallFilm(b) ? '-sm' : '') + '.mp4', tabIndex: -1 }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); if (b.cap) v.setAttribute('aria-label', b.cap); if (b.pos) v.style.objectPosition = b.pos; if (b.whole) v.className = whole(b); i.append(v); }
  if (b.logo) i.insertAdjacentHTML('beforeend', HOLE); if (b.mark) i.append(SIGN.cv); if (b.sound) i.insertAdjacentHTML('beforeend', SPEAKER);
  if (b.film || b.photo) { const m = new Image(); m.className = 'fill' + (b.strip ? ' strip' : '') + (b.whole ? ' ' + whole(b) : '') + (b.film ? ' still' : ''); m.alt = b.film ? '' : b.cap || ''; if (b.pos) m.style.objectPosition = b.pos; if (b.strip) m.style.objectPosition = `calc(var(--w) * ${1 - b.strip}) 50%`; m.onerror = () => m.remove(); m.src = still(b); i.append(m);
    /* the still lifts away once the film has really drawn a frame */
    const v = i.firstChild; if (b.film) v.addEventListener('playing', () => { const off = () => m.classList.add('off'); v.requestVideoFrameCallback ? v.requestVideoFrameCallback(off) : setTimeout(off, 120); }, { once: true }); }
  if (b.foot && GRAIN) i.insertAdjacentHTML('beforeend', '<span class="grain"><i></i></span>');
  const p = document.createElement('div'); p.className = 'p' + (b.top ? ' top' : ''); let h = '';
  if (b.say) h = `<h1${ed('say')}>${line()}</h1>${D.edit ? '' : `<p class="g" data-hint></p>`}`;
  else if (b.cta !== undefined) h = D.edit ? `<p class="r big"${ed('name')}>${esc(b.name)}</p><p${ed('cta')}>${esc(b.cta)}</p>` : closing(b.name, b.cta, esc);
  else if (b.name !== undefined) { const H = b.h1 ? 'h1' : 'h2'; h = `<${H}${big(2)}${ed('name')}>${esc(b.name)}</${H}>` + (b.by || (D.edit && b.cms?.by) ? `<div><p${ed('sub')}>${esc(b.sub)}</p><p${ed('by')}>${esc(b.by)}</p></div>` : b.sub || (D.edit && b.cms?.sub) ? `<p${ed('sub')}>${esc(b.sub)}</p>` : ''); }
  else if (b.word) h = b.full ? `<h1${big(b.size)} aria-label="${esc(b.full)}">${esc(b.word)}</h1>` : `<p${big(b.size)} aria-hidden="true">${esc(b.word)}</p>`;
  else if (b.facts) { p.classList.add('facts'); if (b.bg) p.classList.add('on-color'); if (b.w === 4) p.classList.add('cols'); h = b.facts.map(f => { const m = (k = '') => D.edit ? ` data-cms="${esc(f.cms + k)}"` : ''; return f.list ? `<div><p class="q">${esc(f.label)}</p><p class="v"${m()}>${f.list.map(esc).join(D.edit ? '<br>' : ', ')}</p></div>` : `<div><p class="q"${m(':label')}>${esc(f.label)}</p><p class="v"${m(':value')}>${esc(f.value).replace(/\n/g, '<br>')}</p></div>`; }).join(''); }
  else if (b.img) { p.classList.add('c'); h = `<img src="${esc(b.img.src)}" alt="${esc(b.img.name)}">`; } else if (b.clock !== undefined) h = `<p${ed('clock')}>${esc(b.clock)}</p><p${big(2)} data-clock>${now()}</p>`; else if (b.read) { p.classList.add('read'); h = b.read; } else if (b.tale) { p.classList.add('read', 'tale'); if (b.low) p.classList.add('low'); if (b.mid) p.classList.add('mid'); h = b.tale; } else if (b.fig) { p.classList.add('fig'); h = b.fig; } else if (b.text !== undefined) { const f = b.fit ? big(b.fit, b.run) : ''; h = b.h1 ? `<h1${f}${ed('text')}>${esc(b.text)}</h1>` : `<p${f}${ed('text')}>${esc(b.text)}</p>`; if (b.low) p.classList.add('low'); }
  if (D.edit && b.part !== undefined) p.dataset.part = b.part; if (h) { p.innerHTML = h; i.append(p); } if (b.cap) i.insertAdjacentHTML('beforeend', `<p class="cap" aria-hidden="true">${esc(b.cap)}</p>`); if (b.cta !== undefined && !calm) { i.wake = wake(i, BEAT, EASE); shown.observe(i); } i.insertAdjacentHTML('beforeend', '<span class="shade"></span>'); return i;
}
/* wait for a tile's picture before showing it, but never for long */
const pictured = i => { const m = i.querySelector('.fill'); return m && !m.dataset.ok ? Promise.race([m.decode().then(() => { m.dataset.ok = 1; }).catch(() => { }), new Promise(r => setTimeout(r, 350))]) : null; };
const now = () => new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }); setInterval(() => document.querySelectorAll('[data-clock]').forEach(e => { e.textContent = now(); }), 5000);

/* type doubles the way the tiles do. There are three sizes on the whole site: the text size, twice that, and four times that (16, 32 and 64 on a laptop).
   A tile says the largest one it may use (`fit` in boards.js) and takes the first that holds all its words. Never add one in between */
const SIZES = [4, 2, 1];
function fit(e) {
  for (const p of e.querySelectorAll('.in:not(.old) > .p')) {
    const R = [...p.querySelectorAll('[data-fit]')]; if (!R.length) continue; const c = getComputedStyle(p), room = p.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom), gap = parseFloat(c.rowGap) || 0, K = [...p.children], most = Math.max(...R.map(r => +r.dataset.fit));
    const ok = t => { p.style.setProperty('--t', t); p.dataset.size = t; return K.reduce((s, k) => s + k.offsetHeight, gap * (K.length - 1)) <= room + 1 && R.every(r => r.scrollWidth <= r.clientWidth + 1); };
    const sub = D.edit || most !== 2 ? null : p.querySelector(':scope>:is(h1,h2)+p'); sub?.classList.remove('vh'); SIZES.filter(t => t <= most).some(ok);
    /* a name long enough to push itself down a size takes the whole tile instead, and the line under it is only read aloud */
    if (sub && p.dataset.size === '1') { sub.classList.add('vh'); const all = K.splice(K.indexOf(sub), 1); if (!ok(2)) { K.push(...all); sub.classList.remove('vh'); ok(1); } }
  }
}

/* ---- which side a tile touches its neighbour on */
const edge = (a, b) => { const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return oy > 0 && b.x + b.w === a.x ? [-1, 0] : oy > 0 && a.x + a.w === b.x ? [1, 0] : ox > 0 && b.y + b.h === a.y ? [0, -1] : ox > 0 && a.y + a.h === b.y ? [0, 1] : null; };
/* walk outwards from the tile that was pressed: how far each one is, and which side it came from */
function spread(list, from) { const far = new Map(from.map(b => [b, { n: 0, side: null, by: null }])), Q = [...from]; while (Q.length) { const a = Q.shift(); for (const b of list) { if (far.has(b)) continue; const s = edge(b, a); if (s) { far.set(b, { n: far.get(a).n + 1, side: s, by: a }); Q.push(b); } } } return far; }
/* how a tile opens. It starts as one square, the one that touches its neighbour, and doubles until it's whole: one square, two, four, eight. The
   longer side goes first. Each doubling is a beat, and each beat ends on the grid. Closing is the same thing backwards */
function unfold(b, side, by) {
  const [sx, sy] = side || [0, -1], mid = (p, l, q, m) => by ? clamp(Math.max(p, q) - p, 0, l - 1) : 0, cx = sx < 0 ? 0 : sx > 0 ? b.w - 1 : mid(b.x, b.w, by?.x), cy = sy < 0 ? 0 : sy > 0 ? b.h - 1 : mid(b.y, b.h, by?.y);
  const cut = (c, s, l) => [Math.floor(c / s) * s, Math.min(l, Math.floor(c / s) * s + s)], shape = (p, q) => { const [a, c] = cut(cx, p, b.w), [d, e] = cut(cy, q, b.h); return [d / b.h, 1 - c / b.w, 1 - e / b.h, a / b.w]; };
  const css = v => ({ clipPath: `inset(${v.map(n => +(n * 100).toFixed(3) + '%').join(' ')})` }); let p = 1, q = 1; const one = shape(1, 1), none = [...one], K = [];
  if (sx < 0) none[1] = 1 - none[3]; else if (sx > 0) none[3] = 1 - none[1]; else if (sy > 0) none[0] = 1 - none[2]; else none[2] = 1 - none[0]; K.push(css(none), css(one));
  while (p < b.w || q < b.h) { if (p < b.w && (q >= b.h || b.w / p >= b.h / q)) p *= 2; else q *= 2; K.push(css(shape(p, q))); } return K.map(k => ({ ...k, easing: EASE }));
}
/* how a tile travels: along its row, then along its column, and then it doubles or halves to its new size */
function travel([X, Y, A, Z], [x, y, W, h]) {
  const F = [[X, Y, A, Z]], T = [0], add = (f, n) => { F.push(f); T.push(T.at(-1) + n); }; if (Math.abs(X - x) > 1) add([x, Y, A, Z], 2); if (Math.abs(Y - y) > 1) add([x, y, A, Z], 2);
  let a = A, z = Z; const near = (v, t) => t > v ? Math.min(t, v * 2) : Math.max(t, v / 2); for (let i = 0; i < 4 && (Math.abs(a - W) > 1 || Math.abs(z - h) > 1); i++) { a = near(a, W); z = near(z, h); if (Math.abs(a - W) < 2) a = W; if (Math.abs(z - h) < 2) z = h; add([x, y, a, z], 1); }
  const n = T.at(-1) || 1; return [F.map(([p, q, w, k], i) => ({ transform: `translate(${p}px,${q}px)`, width: w + 'px', height: k + 'px', offset: T[i] / n, easing: EASE })), n * BEAT];
}
/* the moving mark going into the logo: it stops just below, then slides up behind it, slowly enough to be seen filling the letter */
function slideIn(from, [x, y, W, h]) { const [F, d] = travel(from, [x, y + h, W, h]), all = d + 4 * BEAT; return [[...F.map(f => ({ ...f, offset: f.offset * d / all })), { ...F.at(-1), transform: `translate(${x}px,${y}px)`, offset: 1 }], all]; }
const panOf = b => ((b.x + b.w / 2) / (tall ? 4 : 12) - .5) * 1.1;     // a tile sounds from where it is
let fresh = null; const isNew = b => b.late && b.to === fresh ? !(fresh = null) : false;     // the tile someone has only now collected
function slideOut(o, delay = 0) {
  if (o.shown || o.due) return; o.due = true; if (calm) { o.shown = true; return; } const t0 = performance.now(), wait = pictured(o.e.firstChild);
  const go = () => { const n = live.get(o.b.id); if (!n || n.e !== o.e || n.shown) return; n.shown = true; Object.assign(o.e.style, { opacity: '', pointerEvents: '' }); const K = unfold(n.b, n.side, n.by); const late = Math.max(0, delay - (performance.now() - t0)) + (n.b.back || n.b.fill && n.b.mark ? 40 : 0);     // what's behind the logo opens a moment after it, so it never shows past the edge
    o.e.animate(K, { duration: (K.length - 1) * BEAT, delay: late, fill: 'backwards' }); if (isNew(n.b)) SOUND.play('new', { wait: late / 1000 }); };
  wait ? wait.then(go) : go();
}

/* every plain tile is the same light, slightly warm grey (--wash). One that has a color of its own, or black, keeps it */
const WASH = getComputedStyle(root).getPropertyValue('--wash').trim(), plain = b => !b.film && !b.photo && (!b.bg || /^#(..)\1\1$/.test(b.bg) && b.bg !== '#000000');
function tint(list) { for (const b of list) if (b.bg !== '#000' && plain(b)) b.bg = b.bare || (tall && b.y < 3 && (b.logo || b.say || /^t-/.test(b.id))) ? 'var(--bg)' : WASH; return list; }

const zoom = () => 1, TITLE = document.createElement('h1'); TITLE.className = 'vh';

/* ---- laying a page */
let first = true, word = null, wordZ = 1, deep = 0, came = null;                                                      // came: the page the tiles on the board belong to
function lay(list, { from, scroll = 0, seen } = {}) {
  tint(list);
  /* once home starts to open it goes straight to where the whole board will sit, so it only moves once */
  const home = at === '', whole = home && laid ? B.home(tall, D, B.STEPS) : list, x0 = Math.min(...whole.map(b => b.x)), x1 = Math.max(...whole.map(b => b.x + b.w)), y0 = Math.min(...whole.map(b => b.y)), y1 = Math.max(...whole.map(b => b.y + b.h)), m = innerWidth <= 600 ? 12 : 24, C = tall ? 4 : 12, z = zoom(), V = near(U * z), fs = parseFloat(root.style.getPropertyValue('--fs')) * z;
  /* home floats in the middle of the window; every other page starts at the top left of the grid */
  const ox = home && !tall ? C * U / 2 - (x0 + x1) / 2 * V : home && laid === 0 ? (C - (x0 + x1)) / 2 * U : 0, oy = home ? Math.max(m, (innerHeight - (laid ? y1 - y0 : clicks ? 2 : 1) * V) / 2) - y0 * V : m, H = home ? Math.max(innerHeight, deep = (y1 - y0) * V + m * 2) : y1 * U + m * 2 + U; const box = b => [near(ox + b.x * V), near(oy + b.y * V), b.w * V, b.h * V];
  const was = live, next = new Map(), start = list.filter(b => was.has(b.id) && (from ? b.id === from : true)), kept = list.filter(b => was.has(b.id)), seeds = start.length ? start : kept.length ? kept : [list[0]], far = spread(list, seeds); for (const k of list) if (k.back || (k.mark && k.fill)) far.set(k, far.get(list.find(b => b.logo)));     // what's behind the logo opens exactly as it does
 
  for (const o of was.values()) { const r = o.e.getBoundingClientRect(), Q = board.getBoundingClientRect(); o.old = [r.left - Q.left, r.top, r.width, r.height]; }
  board.style.height = H + 'px'; scrollTo({ top: scroll, behavior: 'instant' }); const s1 = scrollY;
  for (const b of list) {
    if (next.has(b.id)) console.error('two tiles called ' + b.id);
    const o = { b, side: far.get(b)?.side, by: far.get(b)?.by }, w = was.get(b.id), [x, y, W, h] = box(b); next.set(b.id, o);
    if (!w) { o.e = el(b); board.append(o.e); o.shown = !!seen?.has(b.id); }
    else {
      /* the same thing on both pages: the tile itself carries on. If it shows something else now, the new face waits underneath, fully drawn, and the old one fades off it */
      o.e = w.e; const old = w.e.firstChild, turn = !same(w.b, b); if (turn || kind(b).toUpperCase() !== w.e.tagName) {
        const e = kind(b).toUpperCase() === w.e.tagName ? w.e : el(b), f = e === w.e ? face(b) : e.firstChild; for (const g of [...w.e.children].slice(1)) g.remove(); const p = old.querySelector('.p'); if (p) Object.assign(p.style, { width: p.offsetWidth + 'px', height: p.offsetHeight + 'px' });
        if (e === w.e) e.prepend(f); else { board.append(e); for (const k of ['transform', 'width', 'height', 'opacity', 'pointerEvents']) e.style[k] = w.e.style[k]; e.append(old); w.e.remove(); o.e = e; }
        old.classList.add('old'); if (calm || first || !turn) old.remove(); else (pictured(f) || Promise.resolve()).then(() => { old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 4 * BEAT, easing: EASE, fill: 'forwards' }).onfinish = () => old.remove(); });
      } dress(o.e, b); o.shown = w.shown || at !== came; if (o.shown) Object.assign(o.e.style, { opacity: '', pointerEvents: '' });
    }
    Object.assign(o.e.style, { transform: `translate(${x}px,${y}px)`, width: W + 'px', height: h + 'px', zIndex: '' }); o.z = z; o.e.style.fontSize = z > 1 ? fs + 'px' : ''; z > 1 ? o.e.style.setProperty('--u', V + 'px') : o.e.style.removeProperty('--u'); o.e.style.setProperty('--w', W + 'px'); o.e.style.setProperty('--h', h + 'px'); fit(o.e);
    if (w && o.shown) { o.e.getAnimations().forEach(a => a.cancel()); if (!calm && !first) { const [X, Y, A, Z] = w.old; if (Math.abs(X - x) + Math.abs(Y + s1 - y) + Math.abs(A - W) + Math.abs(Z - h) > 1) { o.e.style.zIndex = b.id === from ? 4 : 3; o.e.animate(...(w.z !== z ? [[{ transform: `translate(${X}px,${Y + s1}px) scale(${A / W})` }, { transform: `translate(${x}px,${y}px) scale(1)` }], { duration: 8 * BEAT, easing: EASE }] : (b.fill && b.mark && !w.b.fill ? slideIn : travel)([X, Y + s1, A, Z], [x, y, W, h]))).onfinish = () => { o.e.style.zIndex = ''; }; } } }
    else if (calm || o.shown) o.shown = true; else { Object.assign(o.e.style, { opacity: 0, pointerEvents: 'none' }); o.wait = w ? 0 : (home && !laid && clicks ? (b.say ? 4 : 6) : b.late ? 7 + b.late * 2 : Math.min(3, far.get(b)?.n ?? 3)) * BEAT; }
  }
  /* on a first visit, what to do is written beside the logo, or under it on a phone. The opening line then slides out over it */
  if (home && !laid && !clicks && !D.edit) { const [x, y, W, h] = box(list.find(b => tall ? b.logo : b.mark)); NUDGE.style.transform = tall ? `translate(${x}px,${y + h}px)` : `translate(${x + W}px,${y}px)`; if (!NUDGE.isConnected) board.prepend(NUDGE); } else NUDGE.remove();
  /* what's leaving tucks behind the neighbour nearest the press, in the same order as the new tiles come out over it, so the board is never bare in between */
  const gone = [...was.values()].filter(o => !next.has(o.b.id)), ol = [...was.values()].map(o => o.b), of = spread(ol, ol.filter(b => next.has(b.id)).length ? ol.filter(b => next.has(b.id)) : [ol[0]]);
  for (const o of gone) { const [X, Y, A, Z] = o.old; if (calm || Y + Z < -40 || Y > innerHeight + 40 || !o.shown) { o.e.remove(); continue; } o.e.style.pointerEvents = 'none'; o.e.style.transform = `translate(${X}px,${Y + s1}px)`; o.e.style.zIndex = 0; const g = of.get(o.b), K = unfold(o.b, g?.side, g?.by).reverse(); o.e.animate(K, { duration: (K.length - 1) * BEAT, delay: (3 + Math.min(2, g?.n ?? 2)) * BEAT, fill: 'both' }).onfinish = () => o.e.remove(); }
  /* nothing waits for a scroll. Whatever is below the window is simply there, and so is everything when a page is opened directly. Only tiles already in view slide out. The logo that opens the site is there from the first moment */
  /* a page whose tiles hold no main heading gets one that's only read aloud */
  if (list.some(b => b.h1 || b.say || b.full)) TITLE.remove(); else { TITLE.textContent = NAMES[at] || 'GoodPoint'; if (!TITLE.isConnected) board.prepend(TITLE); }
  const cold = first; live = next; first = false; came = at; const hold = 60, T = performance.now() + hold; for (const o of next.values()) if (!o.shown) { if ((cold && (!home || !laid)) || o.e.offsetTop + parseFloat(o.e.style.transform.split(',')[1]) - s1 > innerHeight) { o.shown = true; Object.assign(o.e.style, { opacity: '', pointerEvents: '' }); } else slideOut(o, T - performance.now() + (o.wait || 0)); }
  /* the changing word is set up once for each time the headline is on the board */
  const mw = board.querySelector('.mw'); if (mw && (!mw.dataset.on || wordZ !== z)) { const n = mw.dataset.on && word ? WORDS.indexOf(word.word) : 0; mw.dataset.on = 1; wordZ = z; word?.stop(); word = less ? null : measured(mw, () => letters(mw.closest('h1'), WORDS, n)); }
  const s = at.startsWith('ideas/') && E[at.slice(6)]; if (s && s.js && board.dataset.ran !== at) { board.dataset.ran = at; const j = document.createElement('script'); j.textContent = `(()=>{${s.js}\n})()`; board.append(j); j.remove(); } else if (!s) delete board.dataset.ran;
  if (D.edit) over(); setTimeout(play, 60);
}
/* the letters are measured at rest, not part way through a change of size */
function measured(mw, f) { const A = mw.closest('.t').getAnimations(), T = A.map(a => a.currentTime); A.forEach(a => { a.currentTime = a.effect.getComputedTiming().endTime - .01; }); const r = f(); A.forEach((a, i) => { a.currentTime = T[i]; }); return r; }
const KEEP = ['film', 'photo', 'pos', 'whole', 'strip', 'name', 'sub', 'by', 'text', 'say', 'mark', 'logo', 'sound', 'clock', 'read', 'tale', 'word', 'mid', 'fig', 'part', 'fit', 'low', 'cta'], same = (a, b) => KEEP.every(k => (a[k] || '') === (b[k] || '')) && a.img?.src === b.img?.src && !a.facts === !b.facts;

/* ---- films play while they're on screen */
const thin = !!navigator.connection?.saveData;     // someone who's asked their browser to save data
function play() { for (const v of board.querySelectorAll('video')) { const r = v.getBoundingClientRect(), on = !less && !document.hidden && r.bottom > -80 && r.top < innerHeight + 80; if (on && v.paused) { v.preload = 'auto'; v.play().catch(() => { }); } else { if (!on && !v.paused) v.pause(); if (!less && !thin && v.preload === 'none' && r.bottom > -80 && r.top < innerHeight * 3) v.preload = 'auto'; } } } setInterval(play, 450);

/* ---- going places */
let trip = 0;
async function show(p, o = {}) {
  const me = ++trip; if (!(await ready(p))) { location.href = url(p); return; } if (me !== trip) return;
  if (p === 'contact' && at !== 'contact') { answers = []; pick = []; } at = p; if (p !== '') laid = B.STEPS; if (laid) remember();
  document.title = p === '' ? S.meta.title : `${NAMES[p]} | GoodPoint`; if (/^(work|ideas)\/./.test(p) && !D.edit && !been.includes(p)) { been.push(p); fresh = p; try { localStorage.setItem('gp-been', JSON.stringify(been)); } catch { } } $('#say').textContent = p === '' ? 'GoodPoint' : NAMES[p]; const cold = first; lay(PAGES[p](), o);
}
addEventListener('popstate', () => { const p = here(); if (p !== at) show(p, { scroll: history.state?.y || 0 }); });
function go(p, id) { if (!(p in PAGES)) p = ''; if (p === at) { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); return; } try { history.replaceState({ y: scrollY }, ''); history.pushState({}, '', url(p) + (D.edit ? location.search : '')); } catch { } show(p, { from: id }); }
/* the pages load ahead. Once this one has finished, every essay and the top of every case study is fetched quietly. Reaching for a tile fetches all of its page */
const warmed = new Map(); async function fetchAhead(p, screens) {
  if (p === undefined || p === at || !(p in PAGES) || D.edit || thin || (warmed.get(p) || 0) >= screens) return; warmed.set(p, screens); if (p.startsWith('ideas/') && !E[p.slice(6)] && !(await gather(p))) return;
  for (const b of PAGES[p]()) if ((b.film || b.photo) && b.y * U < innerHeight * screens) new Image().src = still(b);
}
const warm = e => fetchAhead(live.get(e.target.closest?.('.t')?.dataset.id)?.b.to, 99);
const quiet = () => (window.requestIdleCallback || setTimeout)(async () => { for (const p of Object.keys(PAGES)) if (/\//.test(p) || p === 'work') { await fetchAhead(p, 1); await new Promise(r => setTimeout(r, 150)); } });
if (document.readyState === 'complete') setTimeout(quiet, 600); else addEventListener('load', () => setTimeout(quiet, 600), { once: true });
for (const t of ['pointerover', 'touchstart', 'focusin']) board.addEventListener(t, warm, { passive: true });

/* ---- the opening. First the logo on its own, filled with the moving mark. Each press of either changes its color and does one thing:
   the first slides the mark out from behind the logo and opens the line, the second changes its word, and the third changes both back and opens the board.
   After that, a press changes the color, and the word too if it's on the page */
let clicks = 0, timer = 0;
function remember() { try { sessionStorage.setItem('gp-laid', laid); } catch { } }
async function swap() { const t = board.querySelector('.mw-t'); if (word) return word.next(); if (t) t.textContent = WORDS[(WORDS.indexOf(t.textContent) + 1) % WORDS.length]; }
function open() { clearTimeout(timer); if (at !== '' || laid >= B.STEPS) return; laid = less ? B.STEPS : laid + 1; remember(); for (const h of board.querySelectorAll('[data-hint]')) h.textContent = ''; lay(PAGES['']()); if (laid < B.STEPS) timer = setTimeout(open, 5 * BEAT); }
/* nothing says what to do at first. If five seconds go by without a press, a line fades in: at the start it stands where the opening line is about to be, then it's in the line's own tile */
const NUDGE = document.createElement('p'); NUDGE.className = 'g nudge'; NUDGE.dataset.hint = '';
let idle = 0;
/* each kind of page has its own arrangement of the name, and pointing at it shows another */
function nudge() {
  clearTimeout(idle); for (const h of board.querySelectorAll('[data-hint]')) h.style.opacity = 0; if (laid || at !== '' || D.edit) return;
  idle = setTimeout(() => { const h = !laid && at === '' && board.querySelector(clicks ? '[data-id=say] [data-hint]' : '.nudge'); if (h) { h.textContent = hint(); h.style.opacity = 1; } }, 5000);
}
/* the squares pick up a little speed while the pointer is on them */
for (const [e, on] of [['pointerover', true], ['pointerout', false]]) board.addEventListener(e, v => { { const k = v.pointerType === 'mouse' && v.target.closest?.('[data-id=mark],[data-id=logo].filled'); if (k) SIGN.hover(on); } });
function press() {
  SOUND.play(laid ? 'word' : ['start', 'word', 'board'][Math.min(2, clicks)]);
  if (laid) { clicks++; SIGN.to(SIGN.color + 1); swap(); if (laid < B.STEPS) open(); return; }
  clicks++; if (clicks > 1) SIGN.to(clicks % 3); if (clicks === 1) { lay(PAGES['']()); setTimeout(() => { if (clicks === 1) SIGN.to(1); }, 5 * BEAT); } else if (clicks === 2) swap(); else { swap(); SOUND.play('word', { along: true }); open(); } nudge();
}

board.addEventListener('click', async e => {
  const t = e.target.closest('.t'), o = t && live.get(t.dataset.id); if (!o || o.e !== t) return; const b = o.b; if (e.target.closest('.read a')) return;
  if (b.sound) return SOUND.toggle(); if (b.mark) return press(); if (b.say) return D.edit ? undefined : press(); if (b.logo && at === '') { e.preventDefault(); return D.edit ? undefined : press(); } if (b.to !== undefined && !b.href) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); return go(b.to, b.id); }
  if (b.opt) { const was = pick.includes(b.opt); SOUND.play('pick', { vol: was ? .5 : 1, pan: panOf(b) }); const s = S.contact.steps[answers.length]; if (s.multiple) { pick = pick.includes(b.opt) ? pick.filter(x => x !== b.opt) : [...pick, b.opt]; lay(PAGES.contact(), { scroll: scrollY }); } else { answers.push([b.opt]); pick = []; grow(); } return; }
  if (b.next && !b.off) SOUND.play('next'); if (b.next && !b.off) { answers.push(pick); pick = []; return grow(); } if (b.undo !== undefined) { pick = S.contact.steps[b.undo].multiple ? answers[b.undo] : []; answers = answers.slice(0, b.undo); return grow(); }
  if (b.copy) { const p = t.querySelector('p'); let ok = true; try { await navigator.clipboard.writeText(S.contact.email); } catch { ok = false; } if (ok) { SOUND.play('next', { pan: panOf(b) }); p.textContent = 'Copied'; setTimeout(() => { p.textContent = b.text; }, 1500); } }
});
function grow() { lay(PAGES.contact(), { scroll: scrollY }); const n = live.get('q' + answers.length)?.e; if (n) { const bottom = Math.max(...[...live.values()].map(o => o.b.y + o.b.h)) * U; if (bottom - scrollY > innerHeight) scrollTo({ top: bottom - innerHeight + 48, behavior: calm ? 'auto' : 'smooth' }); } }
addEventListener('keydown', e => { if (e.key === 'Escape' && at !== '' && !D.edit) go('', 'logo'); });
/* a phone's address bar hides and shows as you scroll, which changes the height of the window and nothing else, so the board has to sit still for it.
   Only a new width lays the tiles again, and the ones already seen are simply there. A new height at most moves home back to the middle */
let rt = 0, rw = root.clientWidth; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => {
  if (root.clientWidth === rw) { if (at === '' && !(tall && laid) && Math.max(innerHeight, deep) !== board.offsetHeight) lay(PAGES[''](), { scroll: scrollY }); return; }
  rw = root.clientWidth; measure(); const seen = new Set([...live.values()].filter(o => o.shown).map(o => o.b.id)); for (const o of live.values()) o.e.remove(); live = new Map(); first = true; delete board.dataset.ran; lay(PAGES[at](), { scroll: scrollY, seen });
}, 120); });

/* ---- in the editor: tiles grow with their words, and one that can't is outlined so it's clear the words won't fit */
function over() { for (const o of live.values()) { const p = o.e.querySelector('.p:not(.c):not(.fig)'); if (!p) continue; const r = document.createRange(); r.selectNodeContents(p); const T = o.e.getBoundingClientRect(), R = r.getBoundingClientRect(); o.e.classList.toggle('full', R.height > 0 && (R.bottom > T.bottom + 1 || R.right > T.right + 1)); } }
if (D.edit) {
  let t = 0; new MutationObserver(m => { if (!m.some(r => (r.target.nodeType === 3 ? r.target.parentElement : r.target)?.closest?.('[data-cms],[data-part]'))) return; clearTimeout(t); t = setTimeout(() => lay(PAGES[at](), { scroll: scrollY }), 220); }).observe(board, { subtree: true, childList: true, characterData: true });
  window.gpGo = p => go(p); addEventListener('gp-keep', () => scrollTo(0, window.gpKeep || 0));
}

const PLAIN = document.implementation.createHTMLDocument(''); PLAIN.body.append(...board.childNodes, ...document.querySelectorAll('#essay-css,#essay-js')); board.classList.add('on'); if (here().startsWith('ideas/')) take(PLAIN, here().slice(6)); measure(); await Promise.all([document.fonts.ready, document.fonts.load('400 1em GPR').catch(() => { })]); history.scrollRestoration = 'manual'; await show(here(), { scroll: history.state?.y || 0 }); if (window.gpKeep) scrollTo(0, window.gpKeep); nudge();
if (q.has('test')) window.gp = { get live() { return [...live.values()].map(o => o.b); }, get at() { return at; }, get laid() { return laid; }, get tall() { return tall; }, get clicks() { return clicks; }, get pace() { return SIGN.pace; }, shown: () => [...live.values()].filter(o => !o.shown).length, D };

/* sound (sound.js): the menu, the logo, a tile, and the call to action each have their own, for a click and for the pointer reaching them */
if (!D.edit) {
  SOUND.control();
  board.addEventListener('click', e => { const b = live.get(e.target.closest?.('.t')?.dataset.id)?.b; if (!b || (b.logo && at === '') || (b.to === undefined && !b.href)) return; SOUND.play(b.cta !== undefined ? 'go' : b.logo ? 'home' : /^t-/.test(b.id) ? 'menu' : 'page', { pan: panOf(b) }); }, true);
  board.addEventListener('pointerover', e => { const t = e.pointerType === 'mouse' && e.target.closest?.('.t.go'); if (!t || t.contains(e.relatedTarget)) return; const b = live.get(t.dataset.id)?.b; if (b && !b.mark && !b.say && !b.sound) SOUND.hover(b.cta !== undefined ? 'go-hover' : b.logo || /^t-/.test(b.id) ? 'menu-hover' : 'hover', b.id, panOf(b), e); });
}
