/* One board. Going anywhere means laying a new set of tiles: the ones that belong to both pages slide to their new places,
   the old ones tuck back behind their neighbours, and the new ones slide out from the tile beside them. Everything stays flat.
   The words and the order of things come with the page, in #data. Every page is also a plain document underneath, for search and for
   anyone without JavaScript; the board takes its place. Where the tiles sit is in boards.js. */
import * as B from './boards.js';
import { headline } from './headline.js';
const $ = s => document.querySelector(s), board = $('#board'), root = document.documentElement, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), q = new URLSearchParams(location.search);
const ROOT = new URL($('base').getAttribute('href'), location.href); $('base').href = ROOT.href;     // pages live at different depths, so fix the base before moving between them
const D = JSON.parse($('#data').textContent), S = D.site, MARK = $('#markup').innerHTML, OUT = 'cubic-bezier(.22,.9,.12,1)', GLIDE = 'cubic-bezier(.65,0,.12,1)';
D.cards = S.ideas.cards.map((c, i) => ({ ...c, i })).filter(c => D.edit || !c.hidden);
const less = matchMedia('(prefers-reduced-motion: reduce)').matches, calm = less || D.edit;         // the editor shows every page at rest
let U = 116, tall = false, at = null, live = new Map(), laid = 0, answers = [], pick = []; try { laid = +sessionStorage.getItem('gp-laid') || 0; } catch { } if (q.has('new')) laid = 0; if (D.edit) laid = B.STEPS;

/* ---- the grid. Type is a seventh of a tile, a little more on small screens */
function measure() { tall = innerWidth < 1000; const C = tall ? 4 : 12, m = innerWidth <= 600 ? 12 : 24; U = Math.min(tall ? 180 : 150, (root.clientWidth - m * 2) / C); U = Math.floor(U * 2) / 2; root.style.setProperty('--u', U + 'px'); root.style.setProperty('--fs', (tall ? clamp(U * .174, 15, 18) : clamp(U * .138, 13, 19)) + 'px'); board.style.width = C * U + 'px'; }
/* how many squares tall a tile has to be to hold its words */
function rows(b, w) { const now = D.edit && live.get(b.id), e = now && same(now.b, b) ? now.e.cloneNode(true) : el({ ...b, x: 0, y: 0, w, h: 1 }); e.classList.add('measure'); Object.assign(e.style, { width: w * U + 'px', height: 'auto', transform: 'none' }); const i = e.firstChild, p = i.querySelector('.p'); i.style.position = 'relative'; p.style.position = 'relative'; p.style.inset = 'auto'; document.body.append(e); const h = Math.max(1, Math.ceil((p.offsetHeight - 2) / U)); e.remove(); return h; }

/* ---- pages and their addresses */
const PAGES = { '': () => B.home(tall, D, laid), work: () => B.work(tall, D), ideas: () => B.ideas(tall, D), about: () => B.about(tall, D), contact: () => B.contact(tall, D, answers, pick) }, NAMES = { work: 'Work', ideas: 'Ideas', about: 'About', contact: 'Get in touch' };
for (const k of D.order) { const p = 'work/' + D.cases[k].slug; PAGES[p] = () => B.project(k, tall, D, rows); NAMES[p] = D.cases[k].name; }
for (const s in D.ideas) { const p = 'ideas/' + s; PAGES[p] = () => B.essay(s, tall, D, rows, E[s]); NAMES[p] = D.ideas[s].title; }
const url = p => ROOT.pathname + p, here = () => { let h = decodeURIComponent(location.pathname); h = h.startsWith(ROOT.pathname) ? h.slice(ROOT.pathname.length) : ''; h = h.replace(/\.html$/, '').replace(/\/$/, '').replace(/^index$/, ''); if (!(h in PAGES)) { laid = B.STEPS; return ''; } return h; };
/* essays carry their own drawings, so their words, styles, and script are only fetched when someone goes there */
const E = {}, take = (doc, s) => { const a = doc.querySelector(`[data-essay="${s}"]`); return a && (E[s] = { html: a.innerHTML, css: doc.querySelector('#essay-css')?.textContent || '', js: doc.querySelector('#essay-js')?.textContent || '' }); };
async function ready(p) { const s = p.startsWith('ideas/') && p.slice(6); if (!s) return true; if (!E[s]) { try { const r = await fetch(url(p + '.html')); if (!r.ok || !take(new DOMParser().parseFromString(await r.text(), 'text/html'), s)) throw 0; } catch { return false; } } let c = $('#essay-now'); if (!c) { c = document.createElement('style'); c.id = 'essay-now'; document.head.append(c); } if (c.textContent !== E[s].css) c.textContent = E[s].css; return true; }

/* ---- one tile */
const HINT = D.edit ? '' : matchMedia('(hover:hover)').matches ? 'Click to open' : 'Tap to open', groups = S.hero.headline.match(/\{([^{}]+)\}/), WORDS = groups ? groups[1].split('|').map(w => w.trim()).filter(Boolean) : [];
const line = () => { if (D.edit) return esc(S.hero.headline); if (WORDS.length < 2) return esc(S.hero.headline.replace(/[{}]/g, '')); const [a, b] = S.hero.headline.split(groups[0]); return `${esc(a)}<span class="mw"><span class="mw-t" aria-hidden="true">${esc(WORDS[0])}</span><span class="vh">${esc(WORDS.slice(0, -1).join(', ') + ' and ' + WORDS.at(-1))}</span></span>${esc(b)}`; };
function el(b) {
  const tag = b.to !== undefined && !b.say ? 'a' : b.href ? 'a' : (b.say && !D.edit) || b.opt || b.next || b.copy || b.undo !== undefined ? 'button' : 'div', e = document.createElement(tag), i = document.createElement('div'); e.className = 't' + (tag !== 'div' ? ' go' : '') + (b.dim ? ' dim' : ''); i.className = 'in'; e.append(i); e.dataset.id = b.id;
  const ed = (k, more = '') => D.edit && b.cms?.[k] ? ` data-cms="${esc(b.cms[k] + more)}"` : '';
  if (tag === 'button') e.type = 'button'; if (b.to !== undefined && tag === 'a') { e.href = b.to || './'; if (b.here) e.setAttribute('aria-current', 'page'); } if (b.href) Object.assign(e, { href: b.href, target: '_blank', rel: 'noopener' }); if (b.label) e.setAttribute('aria-label', b.label); if (b.opt) e.setAttribute('aria-pressed', !!b.on);
  i.style.background = b.on ? '#000' : b.bg || '#ededed'; if (b.ink) i.style.color = b.ink; if (b.on) i.style.color = '#fff'; if (b.off) i.style.background = '#a8a8a8';
  /* small tiles and phones get the small file */
  const wide = b.w * U, sm = innerWidth <= 600 || (b.w < 4 && wide * Math.min(devicePixelRatio || 1, 2) <= 900);     // the big film at the top of a page is asked for early, in page.html, by the same rule
  if (b.film) { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', poster: b.film + (sm ? '-sm.webp' : b.jpg ? '.jpg' : '.webp'), src: b.film + (b.nosm || (wide > 430 && innerWidth > 600) ? '' : '-sm') + '.mp4', tabIndex: -1 }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); if (b.cap) v.setAttribute('aria-label', b.cap); if (b.pos) v.style.objectPosition = b.pos; i.append(v); }
  if (b.photo) { const m = new Image(); m.className = 'fill'; m.decoding = 'async'; m.alt = b.cap || ''; if (b.pos) m.style.objectPosition = b.pos; m.src = b.photo + (sm ? '-sm' : '') + '.webp'; i.append(m); }
  const p = document.createElement('div'); p.className = 'p' + (b.top ? ' top' : ''); let h = '';
  if (b.logo) h = `<svg class="mark" viewBox="0 0 132 28" aria-hidden="true">${MARK}</svg>`; else if (b.say) h = `<h1${ed('say')}>${line()}</h1>${D.edit ? '' : `<p class="g" data-hint>${laid < B.STEPS ? HINT : ''}</p>`}`;
  else if (b.name !== undefined) { const H = b.h1 ? 'h1' : 'h2'; h = `<${H}${ed('name')}>${esc(b.name)}</${H}>` + (b.by || (D.edit && b.cms?.by) ? `<div><p${ed('sub')}>${esc(b.sub)}</p><p${ed('by')}>${esc(b.by)}</p></div>` : b.sub || (D.edit && b.cms?.sub) ? `<p${ed('sub')}>${esc(b.sub)}</p>` : ''); }
  else if (b.facts) { p.classList.add('facts'); h = b.facts.map(f => { const m = (k = '') => D.edit ? ` data-cms="${esc(f.cms + k)}"` : ''; return f.list ? `<div><p class="q">${esc(f.label)}</p><p${m()}>${f.list.map(esc).join(D.edit ? '<br>' : ', ')}</p></div>` : `<div><p class="q"${m(':label')}>${esc(f.label)}</p><p${m(':value')}>${esc(f.value).replace(/\n/g, '<br>')}</p></div>`; }).join(''); }
  else if (b.img) { p.classList.add('c'); h = `<img src="${esc(b.img.src)}" alt="${esc(b.img.name)}">`; } else if (b.clock !== undefined) h = `<p${ed('clock')}>${esc(b.clock)}</p><p class="g" data-clock>${now()}</p>`; else if (b.read) { p.classList.add('read'); h = b.read; } else if (b.fig) { p.classList.add('fig'); h = b.fig; } else if (b.text !== undefined) h = b.h1 ? `<h1${ed('text')}>${esc(b.text)}</h1>` : `<p${ed('text')}>${esc(b.text)}</p>`;
  if (D.edit && b.part !== undefined) p.dataset.part = b.part; if (h) { p.innerHTML = h; i.append(p); } if (b.cap) i.insertAdjacentHTML('beforeend', `<p class="cap" aria-hidden="true">${esc(b.cap)}</p>`); if (tag !== 'div') i.insertAdjacentHTML('beforeend', '<span class="shade"></span>'); return e;
}
const now = () => new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }); setInterval(() => document.querySelectorAll('[data-clock]').forEach(e => { e.textContent = now(); }), 5000);

/* ---- which side a tile touches its neighbour on */
const edge = (a, b) => { const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return oy > 0 && b.x + b.w === a.x ? [-1, 0] : oy > 0 && a.x + a.w === b.x ? [1, 0] : ox > 0 && b.y + b.h === a.y ? [0, -1] : ox > 0 && a.y + a.h === b.y ? [0, 1] : null; };
/* walk outwards from the tile that was pressed: how far each one is, and which side it came from */
function spread(list, from) { const far = new Map(from.map(b => [b, { n: 0, side: null }])), Q = [...from]; while (Q.length) { const a = Q.shift(); for (const b of list) { if (far.has(b)) continue; const s = edge(b, a); if (s) { far.set(b, { n: far.get(a).n + 1, side: s }); Q.push(b); } } } return far; }
const slideOut = (o, delay = 0) => { o.shown = true; if (calm) return; const [x, y] = o.side || [0, -1]; Object.assign(o.e.style, { opacity: '', pointerEvents: '' }); o.e.firstChild.animate([{ transform: `translate(${x * 101}%,${y * 101}%)` }, { transform: 'none' }], { duration: 760, delay, easing: OUT, fill: 'backwards' }); };

/* the plain tiles take one of a few greys, never the same as a tile they touch */
const GREY = ['#f3f3f3', '#e8e8e8', '#dcdcdc', '#f9f9f9'], plain = b => !b.film && !b.photo && (!b.bg || /^#(..)\1\1$/.test(b.bg) && b.bg !== '#000000');
function tint(list) { const done = []; for (const b of list) { if (b.bg === '#000' || !plain(b)) continue; const used = done.filter(o => edge(b, o)).map(o => o.bg), k = b.x + b.y; b.bg = [0, 1, 2, 3].map(i => i < 3 ? GREY[(k + i) % 3] : GREY[3]).find(g => !used.includes(g)) || GREY[k % 3]; done.push(b); } return list; }

/* ---- laying a page */
let first = true, word = null;
function lay(list, { from, scroll = 0, slow = 1 } = {}) {
  tint(list);
  const home = at === '', x0 = Math.min(...list.map(b => b.x)), x1 = Math.max(...list.map(b => b.x + b.w)), y0 = Math.min(...list.map(b => b.y)), y1 = Math.max(...list.map(b => b.y + b.h)), m = innerWidth <= 600 ? 12 : 24, C = tall ? 4 : 12;
  /* home floats in the middle of the window; every other page starts at the top left of the grid */
  const ox = home && !tall ? (C - (x0 + x1)) / 2 * U : home && laid === 0 ? (C - (x0 + x1)) / 2 * U : 0, oy = home ? Math.max(m, (innerHeight - (y1 - y0) * U) / 2) - y0 * U : m, H = home ? Math.max(innerHeight, (y1 - y0) * U + m * 2) : y1 * U + m * 2 + U; const box = b => [Math.round(ox + b.x * U), Math.round(oy + b.y * U), b.w * U, b.h * U];
  const was = live, next = new Map(), start = list.filter(b => was.has(b.id) && (from ? b.id === from : true)), kept = list.filter(b => was.has(b.id)), seeds = start.length ? start : kept.length ? kept : [list[0]], far = spread(list, seeds);
  for (const o of was.values()) { const r = o.e.getBoundingClientRect(), Q = board.getBoundingClientRect(); o.old = [r.left - Q.left, r.top, r.width, r.height]; }
  board.style.height = H + 'px'; scrollTo({ top: scroll, behavior: 'instant' }); const s1 = scrollY;
  for (const b of list) {
    if (next.has(b.id)) console.error('two tiles called ' + b.id);
    const o = { b, side: far.get(b)?.side }, w = was.get(b.id), [x, y, W, h] = box(b); o.e = w && same(w.b, b) ? w.e : el(b); if (o.e !== w?.e) o.fresh = true; next.set(b.id, o); Object.assign(o.e.style, { transform: `translate(${x}px,${y}px)`, width: W + 'px', height: h + 'px', zIndex: '' });
    if (w) { o.shown = true; Object.assign(o.e.style, { opacity: '', pointerEvents: '' }); if (o.fresh) { board.append(o.e); if (!calm && !first) { const g = w.e.firstChild; g.getAnimations().forEach(a => a.cancel()); g.style.cssText += ';z-index:2;pointer-events:none'; o.e.append(g); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, delay: 120, easing: 'ease-in-out', fill: 'both' }).onfinish = () => g.remove(); } w.e.remove(); } o.e.getAnimations().forEach(a => a.cancel()); if (!calm && !first) { const [X, Y, A, Z] = w.old; if (Math.abs(X - x) + Math.abs(Y + s1 - y) + Math.abs(A - W) + Math.abs(Z - h) > 1) { o.e.style.zIndex = b.id === from ? 4 : 3; o.e.animate([{ transform: `translate(${X}px,${Y + s1}px)`, width: A + 'px', height: Z + 'px' }, { transform: `translate(${x}px,${y}px)`, width: W + 'px', height: h + 'px' }], { duration: 900 * slow, easing: GLIDE }).onfinish = () => { o.e.style.zIndex = ''; }; } } if (!o.fresh && w.b.bg !== b.bg && b.bg) { o.e.firstChild.style.background = b.bg; if (!calm) o.e.firstChild.animate([{ background: w.b.bg }, { background: b.bg }], { duration: 500 }); } }
    else { board.append(o.e); if (!calm) { Object.assign(o.e.style, { opacity: 0, pointerEvents: 'none' }); o.wait = Math.min(14, far.get(b)?.n ?? 6) * 70 * slow; } else o.shown = true; }
  }
  /* what's leaving tucks behind the neighbour nearest the press */
  const gone = [...was.values()].filter(o => !next.has(o.b.id)), ol = [...was.values()].map(o => o.b), of = spread(ol, ol.filter(b => next.has(b.id)).length ? ol.filter(b => next.has(b.id)) : [ol[0]]);
  for (const o of gone) { const [X, Y, A, Z] = o.old; if (calm || Y + Z < -40 || Y > innerHeight + 40 || !o.shown) { o.e.remove(); continue; } o.e.style.pointerEvents = 'none'; o.e.style.transform = `translate(${X}px,${Y + s1}px)`; o.e.style.zIndex = 0; const [x, y] = of.get(o.b)?.side || [0, -1]; o.e.firstChild.animate([{ transform: 'none' }, { transform: `translate(${x * 101}%,${y * 101}%)` }], { duration: 380, easing: 'cubic-bezier(.6,0,.7,.3)', fill: 'forwards' }).onfinish = () => o.e.remove(); }
  live = next; first = false; const hold = gone.length ? 420 : 60, T = performance.now() + hold; for (const o of next.values()) if (!o.shown) { o.at = T + (o.wait || 0); watch.observe(o.e); }
  /* the changing word is set up once for each time the headline is on the board */
  const mw = board.querySelector('.mw:not([data-on])'); if (mw) { mw.dataset.on = 1; word?.stop?.(); word = null; if (!less) headline(mw.closest('h1'), WORDS, { how: q.get('letters') === 'particles' ? 'particles' : 'click' }).then(w => { word = w; if (due) { due = false; swap(); } }).catch(() => { }); }
  const s = at.startsWith('ideas/') && E[at.slice(6)]; if (s && s.js && board.dataset.ran !== at) { board.dataset.ran = at; const j = document.createElement('script'); j.textContent = `(()=>{${s.js}\n})()`; board.append(j); j.remove(); } else if (!s) delete board.dataset.ran;
  if (D.edit) over(); setTimeout(play, 60);
}
const KEEP = ['film', 'photo', 'to', 'name', 'sub', 'by', 'text', 'on', 'off', 'say', 'logo', 'clock', 'undo', 'h1', 'here', 'ink', 'pos', 'read', 'fig', 'part'], same = (a, b) => KEEP.every(k => a[k] === b[k]) && !!a.img === !!b.img && !(b.film && (a.w * U > 430) !== (b.w * U > 430) && !b.nosm && a.w < b.w);
/* tiles further down slide out as you reach them */
const watch = new IntersectionObserver(es => { for (const e of es) { if (!e.isIntersecting) continue; watch.unobserve(e.target); const o = live.get(e.target.dataset.id); if (o && o.e === e.target && !o.shown) slideOut(o, clamp(o.at - performance.now(), 0, 1500)); } }, { rootMargin: '-4% 0px' });

/* ---- films play while they're on screen */
function play() { for (const v of board.querySelectorAll('video')) { const r = v.getBoundingClientRect(), on = !less && !document.hidden && r.bottom > -80 && r.top < innerHeight + 80; if (on && v.paused) { v.preload = 'auto'; v.play().catch(() => { }); } else if (!on && !v.paused) v.pause(); } } setInterval(play, 450);

/* ---- going places */
let trip = 0;
async function show(p, o = {}) {
  const me = ++trip; if (!(await ready(p))) { location.href = url(p); return; } if (me !== trip) return;
  if (p === 'contact' && at !== 'contact') { answers = []; pick = []; } at = p; if (p !== '') laid = B.STEPS; if (laid) try { sessionStorage.setItem('gp-laid', laid); } catch { }
  document.title = p === '' ? S.meta.title : `${NAMES[p]} | GoodPoint`; $('#say').textContent = p === '' ? 'GoodPoint' : NAMES[p]; lay(PAGES[p](), o);
}
addEventListener('popstate', () => { const p = here(); if (p !== at) show(p, { scroll: history.state?.y || 0 }); });
function go(p, id) { if (!(p in PAGES)) p = ''; if (p === at) { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); return; } try { history.replaceState({ y: scrollY }, ''); history.pushState({}, '', url(p) + (D.edit ? location.search : '')); } catch { } show(p, { from: id }); }
/* an essay's words are fetched as soon as someone reaches for it */
board.addEventListener('pointerover', e => { const b = live.get(e.target.closest('.t')?.dataset.id)?.b; if (b?.to?.startsWith('ideas/')) ready(b.to); });

/* ---- the opening: every click on either tile changes the word, and the first three lay down the rest of the board */
let due = false, idle = 0;
const swap = () => { const t = board.querySelector('.mw-t'); if (!t) return; if (word) word.next(); else if (less) t.textContent = WORDS[(WORDS.indexOf(t.textContent) + 1) % WORDS.length]; else due = true; };
const hint = () => { clearTimeout(idle); if (at === '' && !laid && !calm) idle = setTimeout(() => { if (!document.hidden) swap(); hint(); }, 4200); };
function say() { swap(); clearTimeout(idle); if (laid < B.STEPS) { laid++; try { sessionStorage.setItem('gp-laid', laid); } catch { } lay(PAGES['']()); if (laid >= B.STEPS) { const h = board.querySelector('[data-hint]'); if (h) h.textContent = ''; } } }

board.addEventListener('click', async e => {
  const t = e.target.closest('.t'), o = t && live.get(t.dataset.id); if (!o || o.e !== t) return; const b = o.b; if (e.target.closest('.read a')) return;
  if (b.say) return D.edit ? undefined : say(); if (b.logo && at === '') { e.preventDefault(); return D.edit ? undefined : say(); } if (b.to !== undefined && !b.href) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); return go(b.to, b.id); }
  if (b.opt) { const s = S.contact.steps[answers.length]; if (s.multiple) { pick = pick.includes(b.opt) ? pick.filter(x => x !== b.opt) : [...pick, b.opt]; lay(PAGES.contact(), { scroll: scrollY }); } else { answers.push([b.opt]); pick = []; grow(); } return; }
  if (b.next && !b.off) { answers.push(pick); pick = []; return grow(); } if (b.undo !== undefined) { pick = S.contact.steps[b.undo].multiple ? answers[b.undo] : []; answers = answers.slice(0, b.undo); return grow(); }
  if (b.copy) { const p = t.querySelector('p'); let ok = true; try { await navigator.clipboard.writeText(S.contact.email); } catch { ok = false; } if (ok) { p.textContent = 'Copied'; setTimeout(() => { p.textContent = b.text; }, 1500); } }
});
function grow() { lay(PAGES.contact(), { scroll: scrollY }); const n = live.get('q' + answers.length)?.e; if (n) { const bottom = Math.max(...[...live.values()].map(o => o.b.y + o.b.h)) * U; if (bottom - scrollY > innerHeight) scrollTo({ top: bottom - innerHeight + 48, behavior: calm ? 'auto' : 'smooth' }); } }
addEventListener('keydown', e => { if (e.key === 'Escape' && at !== '' && !D.edit) go('', 'logo'); });
let rt = 0, rw = innerWidth; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth === rw && at !== '') return; rw = innerWidth; measure(); for (const o of live.values()) o.e.remove(); live = new Map(); first = true; delete board.dataset.ran; lay(PAGES[at](), { scroll: scrollY }); }, 120); });

/* ---- in the editor: tiles grow with their words, and one that can't is outlined so it's clear the words won't fit */
function over() { for (const o of live.values()) { const p = o.e.querySelector('.p:not(.c):not(.fig)'); if (!p) continue; const r = document.createRange(); r.selectNodeContents(p); const T = o.e.getBoundingClientRect(), R = r.getBoundingClientRect(); o.e.classList.toggle('full', R.height > 0 && (R.bottom > T.bottom + 1 || R.right > T.right + 1)); } }
if (D.edit) {
  let t = 0; new MutationObserver(m => { if (!m.some(r => (r.target.nodeType === 3 ? r.target.parentElement : r.target)?.closest?.('[data-cms],[data-part]'))) return; clearTimeout(t); t = setTimeout(() => lay(PAGES[at](), { scroll: scrollY }), 220); }).observe(board, { subtree: true, childList: true, characterData: true });
  window.gpGo = p => go(p); addEventListener('gp-keep', () => scrollTo(0, window.gpKeep || 0));
}

const PLAIN = document.implementation.createHTMLDocument(''); PLAIN.body.append(...board.childNodes, ...document.querySelectorAll('#essay-css,#essay-js')); board.classList.add('on'); if (here().startsWith('ideas/')) take(PLAIN, here().slice(6)); measure(); await document.fonts.ready; history.scrollRestoration = 'manual'; await show(here(), { scroll: history.state?.y || 0 }); if (window.gpKeep) scrollTo(0, window.gpKeep); hint();
if (q.has('test')) window.gp = { get live() { return [...live.values()].map(o => o.b); }, get at() { return at; }, get laid() { return laid; }, get tall() { return tall; }, get moving() { return word; }, shown: () => [...live.values()].filter(o => !o.shown).length, D };
