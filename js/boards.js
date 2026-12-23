import { LOOK } from './closing.js';
/* Where every tile sits. A tile is { id, x, y, w, h, ...what it shows }, in squares.
   Wide boards are twelve across, tall ones four. Tiles always share an edge with another tile, and the rest is white.
   Every tile is the square, doubled: 1x1, 2x1, 1x2, 2x2, 4x2, 2x4, 4x4. Film has one shape of its own, 7x4, which is within 2% of 1920x1080,
   and 4x7 when it stands up. Essays are the other exception: four or eight wide, and an even number of squares tall.
   A tile that keeps its id from one page to the next travels there, so ids matter: f-<project> is its film, n-<project> its name.
   Everything shown comes from content/. `cms` says which piece of content a tile's words are, so the editor can change them.
   D is { site, order, cases, ideas, cards, edit }: what the page was built with (tools/site-build.js). */
/* the shortest doubled shape of this width that holds the words */
const hold = (rows, b, w) => { const n = rows(b, w); return (w === 2 ? [1, 2, 4] : [2, 4]).find(h => h >= n) || Math.ceil(n / 2) * 2; };
const at = (x, y, w, h, o) => ({ x, y, w, h, ...o }), link = (o, to, label) => ({ ...o, to, label });


/* ---- pictures and films */
const src = s => { const [k, n] = s.includes(':') ? s.split(':') : ['st', s]; return `media/${{ st: 'st', cs: 'cs', bk: 'book' }[k]}/${n}`; };
/* a white page would melt into the site, and a cover or a sketch would lose its edges. `mat` shows those whole, on a color: the project's own if it only says true */
const ground = (v, c) => v ? { bg: v === true ? c.tile?.bg : v, whole: 1 } : {};
const media = (m, c) => m && { ...(m.v ? { film: src(m.v), nosm: !m.sm, foot: m.footage } : { photo: src(m.i) }), pos: m.pos, cap: m.c, ...ground(m.mat, c) };
/* our own footage, made by tools/film.py. foot adds the grain, and most is the widest the clip ever gets, since it keeps one file as it travels */
const clip = (id, n, most) => ({ id, film: 'media/film/' + n, foot: 1, most });
const CITY = clip('a-city', 'city', 2), DOG = clip('a-dog', 'dog', 2), HANDS = clip('a-hands', 'hands-tall', 2);
/* the shapes a picture can take. Film is for anything shot or recorded wide, tall for anything shot standing up, slim for a phone's screen,
   and square for the rest. A strip is one long picture across five slim tiles. The content file can name one, or the picture's own shape decides */
export const SHAPES = { film: [7, 4], square: [4, 4], tall: [4, 7], slim: [2, 4], small: [2, 2], strip: [10, 4] };
const LETTER = { film: 'F', square: 'S', tall: 'T', slim: 'N', small: 's', strip: 'P' };
export const shape = m => { if (SHAPES[m.size]) return m.size; const [a, b] = String(m.ar || '16/10').split('/').map(Number), r = a / b || 1.6; return r >= 1.45 ? 'film' : r > .7 ? 'square' : r > .5 ? 'tall' : 'slim'; };
/* the pictures that go with each paragraph. `with` is the paragraph's number, counting from one. A picture without one stays in the gallery, off the page */
const goes = c => (c.story || ['']).map((t, j) => (c.gallery || []).map((m, i) => ({ m, i, k: LETTER[shape(m)] })).filter(g => +g.m.with === j + 1));
/* the picture that stands for a project in one square, and its first wide one */
const mini = c => media(c.mini || (c.gallery || []).find(m => shape(m) !== 'film') || (c.gallery || [])[0], c), wide = c => media((c.gallery || []).find(m => shape(m) === 'film' && +m.with), c);

/* how a paragraph and its pictures sit together. Each picture is [x, y] in the order the gallery lists them, and `t` is the words.
   The words are always beside or under the pictures they're about. Drawn with the pictures on the left; every other one is mirrored, unless it ends on the far side already (`back`) */
const SETS = {
  F: { at: [[0, 0]], t: [7, 2] }, S: { at: [[2, 0]], t: [6, 2] }, T: { at: [[1, 0]], t: [5, 5] }, N: { at: [[3, 0]], t: [5, 2] }, s: { at: [[5, 0]], t: [7, 0] },
  FS: { at: [[0, 0], [7, 0]], t: [7, 4] }, FN: { at: [[0, 0], [7, 0]], t: [7, 4] }, TF: { at: [[0, 0], [4, 0]], t: [4, 4] }, TN: { at: [[1, 0], [5, 3]], t: [5, 1] }, TS: { at: [[1, 0], [5, 3]], t: [5, 1] }, SN: { at: [[0, 0], [4, 0]], t: [6, 2] }, SS: { at: [[0, 0], [4, 0]], t: [8, 2] },
  FF: { at: [[0, 0], [5, 4]], t: [7, 2], back: 1 }, FNF: { at: [[0, 0], [7, 0], [3, 6]], t: [7, 4] }, FFN: { at: [[0, 0], [5, 4], [3, 4]], t: [7, 2], back: 1 }, FSS: { at: [[0, 0], [2, 4], [6, 4]], t: [7, 2] }, FSSS: { at: [[0, 0], [0, 4], [4, 4], [8, 4]], t: [7, 2] },
  SSF: { at: [[0, 0], [4, 0], [5, 4]], t: [8, 2] }, SSs: { at: [[0, 0], [4, 0], [8, 0]], t: [8, 2] }, SSss: { at: [[0, 0], [4, 0], [8, 0], [10, 0]], t: [8, 2] }, SSS: { at: [[0, 0], [4, 0], [8, 0]], t: [4, 4] }, P: { at: [[0, 0]], t: [6, 4] },
};

/* ---- the pieces every page shares */
const to = c => 'work/' + c.slug;
const mainFilm = (k, D) => ({ id: 'f-' + k, film: 'media/' + (D.cases[k].film || 'work-' + k), pos: D.cases[k].filmPos, dim: D.cases[k].hidden, ...ground(D.cases[k].filmMat, D.cases[k]) });
const title = (k, D) => { const c = D.cases[k]; return { id: 'n-' + k, name: c.name || (D.edit ? '' : 'Untitled'), sub: c.lede, bg: c.tile?.bg, ink: c.tile?.ink, dim: c.hidden, cms: { name: `case:${k}:name`, sub: `case:${k}:lede` } }; };
const filmLink = (k, D, o) => link({ ...mainFilm(k, D), ...o }, to(D.cases[k]), D.cases[k].name), nameLink = (k, D) => link(title(k, D), to(D.cases[k]));
const all = (x, y) => at(x, y, 1, 1, { id: 'all', text: 'All work', to: 'work' });
/* the closing tile: the one thing every page asks for. It's four by two, or four square on a phone so its words stay at the largest size, with a two by one button in its corner */
const talk = (D, x, y, tall) => at(x, y, 4, tall ? 4 : 2, { id: 'end', name: D.site.hero.button || 'Make anything', cta: D.site.hero.action || 'Start a project', to: 'contact', ...LOOK, label: `${D.site.hero.button || 'Make anything'}. ${D.site.hero.action || 'Start a project'}`, cms: { name: 'hero.button', cta: 'hero.action' } });
/* under the lowest tile, a step to one side */
const under = (D, out, tall) => { const l = out.filter(Boolean).reduce((a, b) => b.y + b.h > a.y + a.h ? b : a), y = l.y + l.h; return talk(D, tall ? 0 : l.x + l.w + 2 <= 12 && l.w > 2 ? l.x + l.w - 2 : l.x + l.w + 3 <= 12 ? l.x + l.w - 1 : Math.max(0, l.x + 1 - 4 + 1), y, tall); };
const NAV = [['work', 'Work'], ['ideas', 'Ideas'], ['about', 'About'], ['contact', 'Get in touch']];
const tab = (k, on) => ({ id: 't-' + k, text: NAV.find(n => n[0] === k)[1], to: k, bg: on ? '#000' : undefined, ink: on ? '#fff' : undefined, here: on });
const LOGO = { id: 'logo', logo: 1, to: '', label: 'GoodPoint, home' };
/* the moving mark (mark.js). It stays with the logo on every page: beside it on wide screens, under it on tall ones */
const MARK = { id: 'mark', mark: 1, label: 'Change the color' };
const nav = (tall, on) => [at(0, 0, 1, 1, LOGO), tall ? at(0, 1, 1, 1, MARK) : at(1, 0, 1, 1, MARK), ...NAV.map(([k], i) => tall && i === 3 ? at(3, 1, 1, 1, tab(k, on === k)) : at(i + (tall ? 1 : 2), 0, 1, 1, tab(k, on === k)))];
const mail = D => ({ id: 'mail', text: D.site.contact.email, copy: 1, fit: 2, low: 1 });

/* the Ideas cards: an essay with its cover, or one that is still to come */
const cards = D => D.cards.map(c => {
  const e = c.essay && D.ideas[c.essay], cv = c.cover || {}, id = e ? c.essay : 'card' + c.i, pic = cv.video ? { film: cv.video } : cv.image ? { photo: cv.image } : {}, dim = c.hidden || e?.hidden;
  const words = { id: 'n-' + id, name: e ? e.title : c.title, sub: e ? c.text : 'Coming soon', bg: e?.tile?.bg, ink: e?.tile?.ink, dim, cms: e ? { name: `idea:${c.essay}:title`, sub: `ideas.cards.${c.i}.text` } : { name: `ideas.cards.${c.i}.title` } }, cover = { id: 'f-' + id, dim, ...pic };
  return e ? { cover: link(cover, 'ideas/' + c.essay, e.title), words: link(words, 'ideas/' + c.essay) } : { cover, words };
});

/* ---- running text: the paragraphs of a case study, set like an essay (.read in style.css). A `big` one is large all the way through. In the others, a sentence listed
   as `lift` in the project's file stands on its own, large, in the project's color if that's dark enough to read on white, and black if not. The words stay in order.
   The editor always gets each paragraph whole */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dark = c => { const m = /^#([\da-f]{6})$/i.exec(c || ''); if (!m) return false; const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return 1.05 / (.2126 * r + .7152 * g + .0722 * b + .05) >= 4.6; };
const reading = (list, c, D) => list.map(p => {
  const mk = (t, k, v) => t.trim() ? `<p${k ? ` class="${k}"` : ''}${v ? ` style="color:${v}"` : ''}>${esc(t.trim()).replace(/(^|\s)(\w{1,2}-\w+)/g, '$1<span class="nb">$2</span>')}</p>` : '';
  if (D.edit) return `<p${p.big ? ' class="large"' : ''} data-cms="${esc(p.cms)}">${esc(p.text)}</p>`; if (p.big) return mk(p.text, 'large');
  const t = (c.lift || []).find(l => p.text.includes(l)); if (!t) return mk(p.text); const i = p.text.indexOf(t);
  return mk(p.text.slice(0, i), 'lead') + mk(t, 'lift', dark(c.tile?.bg) && c.tile.bg) + mk(p.text.slice(i + t.length));
}).join('');

/* ---- if a page is short of a picture or a paragraph, some tiles are left on their own. Move each stray group the shortest way until it touches the rest */
export function settle(list, across) {
  const touch = (a, b) => { const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return (ox > 0 && oy === 0) || (oy > 0 && ox === 0); }, over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const groups = [], left = new Set(list); while (left.size) { const g = [left.values().next().value]; left.delete(g[0]); for (const a of g) for (const b of left) if (touch(a, b)) { left.delete(b); g.push(b); } groups.push(g); }
  groups.sort((a, b) => Math.min(...a.map(t => t.y)) - Math.min(...b.map(t => t.y))); const home = groups.shift() || [];
  for (const g of groups) {
    const steps = []; for (let dy = 0; dy > -24; dy--) for (let dx = -across; dx <= across; dx++) steps.push([dx, dy]); steps.sort((a, b) => Math.abs(a[0]) * 1.5 + Math.abs(a[1]) - Math.abs(b[0]) * 1.5 - Math.abs(b[1]));
    const s = steps.find(([dx, dy]) => { const m = g.map(t => ({ ...t, x: t.x + dx, y: t.y + dy })); return m.every(t => t.x >= 0 && t.x + t.w <= across && t.y >= 0 && !home.some(h => over(t, h))) && m.some(t => home.some(h => touch(t, h))); });
    if (s) g.forEach(t => { t.x += s[0]; t.y += s[1]; }); home.push(...g);
  }
  return list;
}

/* ---- home: the logo and the moving mark, then the line (said), then three steps lay down the rest */
export const STEPS = 3;
/* home starts with two projects, and every page someone opens adds its tile there. A project already on home adds a second picture. These are the free places on a wide board, in the order they fill */
const FREE = [[10, 1, 2, 2], [9, 3, 2, 1], [6, 6, 2, 2], [4, 1, 2, 2], [0, 4, 1, 1], [3, 4, 1, 2], [6, 1, 2, 2]];
export function home(tall, D, n, said = true) {
  const K = D.order, S = { id: 'say', say: 1, cms: { say: 'hero.headline' } }, film = (i, o) => K[i] && filmLink(K[i], D, o);
  const more = (D.been || []).map(p => { const e = p.startsWith('ideas/') && D.cards.find(c => c.essay === p.slice(6)), i = K.findIndex(k => to(D.cases[k]) === p); if (e) return cards(D).find(c => c.cover.id === 'f-' + e.essay)?.cover; if (i < 0) return; if (i !== 0 && i !== 2) return film(i); const m = wide(D.cases[K[i]]) || mini(D.cases[K[i]]); return m && link({ id: 'v-' + K[i], ...m, cap: undefined }, p, D.cases[K[i]].name); }).filter(Boolean);
  const kept = tall ? more.map((t, i) => { const one = more.length % 2 && i === more.length - 1; return at(i % 2 * 2, 12 + (i >> 1) * 2, one ? 4 : 2, 2, { ...t, late: i + 1 }); }) : more.slice(0, FREE.length).map((t, i) => at(...FREE[i], { ...t, late: i + 1 })), y = 12 + Math.ceil(more.length / 2) * 2;
  const steps = tall ? [
    [at(0, 0, 1, 1, LOGO), at(0, 1, 1, 1, MARK), said && at(0, 2, 4, 2, S)],
    [at(3, 4, 1, 1, tab('work')), film(0) && at(2, 5, 2, 2, film(0))],
    [at(0, 4, 1, 1, tab('ideas')), at(0, 5, 2, 2, clip('sy', 'synth', 2)), at(2, 7, 1, 1, tab('about')), at(2, 8, 1, 2, CITY), at(3, 9, 1, 1, DOG), at(0, 8, 2, 4, HANDS)],
    [at(1, 7, 1, 1, tab('contact')), ...kept, film(2) && at(0, y, 4, 2, film(2)), talk(D, 0, film(2) ? y + 2 : y, 1)],
  ] : [
    [at(3, 2, 1, 1, LOGO), at(3, 3, 1, 1, MARK), said && at(4, 3, 4, 2, S)],
    [at(8, 3, 1, 1, tab('work')), film(2) && at(8, 4, 4, 2, film(2)), film(0) && at(8, 1, 2, 2, film(0))],
    [at(2, 3, 1, 1, tab('ideas')), at(0, 2, 2, 2, clip('sy', 'synth', 2)), at(5, 5, 1, 1, tab('about')), at(5, 6, 1, 2, CITY), at(4, 6, 1, 1, DOG), at(1, 4, 2, 4, HANDS)],
    [at(7, 5, 1, 1, tab('contact')), talk(D, 8, 6), ...kept],
  ];
  return steps.slice(0, n + 1).flat().filter(t => t && t.id);
}

/* ---- work: one film after another, stepping from side to side. The name and a small picture fill the columns the film leaves */
export function work(tall, D, rows) {
  const out = nav(tall, 'work'), n = D.order.length; let Y = 2;
  D.order.forEach((k, i) => {
    const l = i % 2, small = mini(D.cases[k]), pic = (x, y) => small && out.push(at(x, y, 1, 1, { id: 'w-' + k, ...small, cap: undefined }));
    if (tall) { const o = nameLink(k, D), h = hold(rows, o, 4); out.push(at(0, Y, 4, 2, filmLink(k, D)), at(0, Y + 2, 4, h, o)); Y += 2 + h; if (small) pic([3, 0, 2, 1][i % 4], Y++); return; }
    const y = 1 + i * 4, x = [4, 0, 5, 1][i % 4]; out.push(at(x, y, 7, 4, filmLink(k, D)), at(l ? x + 7 : x - 2, y + 1, 2, 2, nameLink(k, D))); pic(l ? x + 7 : x - 1, y + 3);
  });
  out.push(tall ? talk(D, 0, Y, 1) : talk(D, n % 2 ? 5 : 4, 1 + n * 4)); return settle(out, tall ? 4 : 12);
}

/* ---- one project. It opens with the name, the first paragraph, and the main film. Then each paragraph comes with the pictures it's about (SETS).
   Each set is laid under the last one and pushed up until it touches, so they lock together */
const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, meets = (a, b) => (Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && (a.y + a.h === b.y || b.y + b.h === a.y)) || (Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y) && (a.x + a.w === b.x || b.x + b.w === a.x));
/* one picture as tiles. A strip is five slim ones that each show a fifth of it */
const tiles = (k, g, c, x, y, tall) => { const o = { id: `${k}-g${g.i}`, ...media(g.m, c) }, z = shape(g.m); if (z === 'strip') return Array.from({ length: tall ? 2 : 5 }, (_, n) => at(x + n * 2, y, 2, 4, { ...o, id: `${o.id}-${n}`, strip: n + 1, cap: n ? undefined : o.cap })); const [w, h] = tall && z === 'film' ? [4, 2] : SHAPES[z]; return [at(x, y, w, h, o)]; };
/* a case study set like a book: `"book": true` in its file. Its name is spread over a run of tiles, one word each, its lede and its `lift` sentences are italic and step in by one square,
   and its details and captions are notes in the margin. Everything is spaced in whole lines (--l). The editor shows the ordinary layout, so each paragraph can be typed in */
const STEPPED = { wide: [[6, 0], [8, 1], [7, 2], [8, 3], [7, 4]], tall: [[0, 2], [1, 3], [2, 4], [1, 5], [0, 6]] };
const spread = (k, c, tall) => c.name.split(' ').map((w, n, all) => at(...STEPPED[tall ? 'tall' : 'wide'][n], tall ? 2 : 4, 1, { id: n ? `${k}-w${n}` : 'n-' + k, word: w, size: tall ? 2 : 4, full: n ? '' : c.name, bg: c.tile?.bg, ink: c.tile?.ink }));
const run = (list, c) => list.map(p => { const mk = (t, it) => t.trim() ? `<p${it ? ' class="it"' : ''}>${esc(t.trim()).replace(/(^|\s)(\w{1,2}-\w+)/g, '$1<span class="nb">$2</span>')}</p>` : ''; if (/-lede$/.test(p.id)) return mk(p.text, 1); const t = (c.lift || []).find(l => p.text.includes(l)), i = t ? p.text.indexOf(t) : 0; return t ? mk(p.text.slice(0, i)) + mk(t, 1) + mk(p.text.slice(i + t.length)) : mk(p.text); }).join('');
const remark = L => L.map(([a, b]) => `<p>${b ? `<span>${esc(a)}</span><br>${esc(b)}` : esc(a)}</p>`).join('');
export function project(k, tall, D, rows) {
  const c = D.cases[k], G = goes(c), i = D.order.indexOf(k), nx = D.order[(i + 1) % D.order.length], more = nx && nx !== k;
  const story = (c.story || []).map((t, j) => ({ id: `${k}-p${j}`, text: t, big: j % 3 === 0 && !tall, low: !tall && j % 3 === 1, cms: `case:${k}:story:${j}` })), won = c.awards || [];
  const book = !!c.book && !D.edit && c.name.split(' ').length <= 5, about = [...(c.details || []).filter(r => r.value).map(r => [r.label, r.value]), ...((c.services || []).length ? [['Services', c.services.join(', ')]] : [])], caps = L => L.map(g => [g.m.c]).filter(n => n[0]);
  const hush = T => book ? T.map(t => t.cap ? { ...t, quiet: 1 } : t) : T;     // its captions are in the margin, so they don't also show under the pointer
  const set = (o, ...list) => book ? { id: o.id, book: 1, tale: run(list.length ? list : [o], c) } : ({ id: o.id, text: o.text, low: o.low, tale: reading(list.length ? list : [o], c, D) });
  const facts = { id: `${k}-facts`, facts: [...(c.details || []).map((r, j) => ({ ...r, cms: `case:${k}:details:${j}` })).filter(r => D.edit || r.label || r.value), ...((c.services || []).length || D.edit ? [{ label: 'Services', list: c.services || [], cms: `case:${k}:services` }] : [])], bg: c.tile?.bg, ink: c.tile?.ink };
  const high = p => hold(rows, p, 4), head = { ...title(k, D), h1: 1 }, F = facts.facts.length && !book ? facts : null;
  const prize = { id: `${k}-aw`, text: won.map(a => a.title + (a.org ? `, ${a.org}` : '')).join('. ') + '.' };
  if (tall) {
    const out = book ? [...nav(1, 'work'), ...spread(k, c, 1)] : [...nav(1, 'work'), at(0, 2, 4, 2, { ...head, sub: '', cms: { name: head.cms.name } })]; let y = Math.max(...out.map(t => t.y + t.h)); out.push(at(0, y, 4, 2, mainFilm(k, D))); y += 2; let notes = about; const put = (x, w, h, o) => { if (o) { h = h || hold(rows, o, w); out.push(at(x, y, w, h, o)); y += h; } };
    /* the lede and the first paragraph share a tile, and so do any paragraphs with no picture between them */
    let para = [{ id: `${k}-lede`, text: c.lede, big: 1, cms: `case:${k}:lede` }], top = 1; const flush = () => { if (para.length) { const o = { ...set(para[0], ...para), mid: !top && !book }; if (book && notes.length) o.tale += `<div class="notes">${remark(notes)}</div>`; put(0, 4, 0, o); } para = []; notes = []; top = 0; };
    /* the first picture, the words, then the rest, so words always sit between pictures. Half-width ones pair up when they're the same height, and a lone one changes sides each time */
    let side = 0; story.forEach((p, j) => { const Q = [...(G[j] || [])]; let words = p; if (!j || !Q.length) { para.push(p); words = null; } if (Q.length) flush();
      while (Q.length) { const g = Q.shift(), T = []; if (!/[Ns]/.test(g.k)) T.push(...tiles(k, g, c, 0, y, 1)); else { const n = Q.findIndex(q => q.k === g.k); if (n >= 0) T.push(...tiles(k, g, c, 0, y, 1), ...tiles(k, Q.splice(n, 1)[0], c, 2, y, 1)); else { T.push(...tiles(k, g, c, side ? 0 : 2, y, 1)); side ^= 1; } } out.push(...T); y += T[0].h; if (words) { para.push(words); if (book) notes = caps(G[j]); if (Q.length || book) flush(); words = null; } } });
    if (won.length) para.push(prize); flush(); put(2, 2, 0, F);
    if (more) { put(0, 4, 2, filmLink(nx, D)); put(0, 4, 0, nameLink(nx, D)); } out.push(all(0, y), talk(D, 0, y + 1, 1)); return hush(settle(out, 4));
  }
  if (won.length) story.push(prize); story.forEach((p, j) => { story[j] = book && !j ? set({ id: `${k}-lede` }, { id: `${k}-lede`, text: c.lede }, p) : set(p); });
  const turn = (T, on) => on ? T.map(t => ({ ...t, x: 12 - t.x - t.w })) : T, out = nav(0, 'work'); let side = i % 2 === 1, last = [], end = out;
  /* pictures of one size in one row keep their order when the set is mirrored, so a cover still comes before its pages and a strip stays whole */
  const mirror = (T, on) => { const R = turn(T, on), P = R.filter(t => /-g\d/.test(t.id)); if (on) for (const a of P) { const same = P.filter(b => b.y === a.y && b.w === a.w && b.h === a.h); if (same[0] === a) { const X = same.map(t => t.x).sort((p, q) => p - q); same.forEach((t, n) => { t.x = X[n]; }); } } return R; };
  const drop = T => { let y = Math.max(...out.map(t => t.y + t.h)); const go = d => T.map(t => ({ ...t, y: t.y + d })); while (y > 0 && !go(y - 1).some(a => out.some(b => hits(a, b)))) y--; const R = go(y); out.push(...R); return R; };
  /* a tile on its own goes in the first gap beside the last set, in line with its words if it can */
  const tuck = (w, h, o) => { const t = last.find(b => b.text !== undefined), top = Math.min(...last.map(b => b.y)), spots = []; for (let y = top; y <= Math.max(...last.map(b => b.y + b.h)); y++) for (let x = 0; x + w <= 12; x++) { const b = { x, y, w, h }; if (!out.some(a => hits(a, b)) && last.some(a => meets(a, b))) spots.push(b); } spots.sort((a, b) => a.y - b.y || Math.abs(a.x - (t?.x ?? 6)) - Math.abs(b.x - (t?.x ?? 6))); const s = spots[0], b = at(s.x, s.y, w, h, o); out.push(b); return [b]; };
  /* a note goes beside the words it's about, level with their first line: on the left if that's free, or the right, or else above them */
  const aside = (t, L) => { if (!book || !t || !L.length) return; const o = { id: t.id + '-n', note: remark(L) }, h = hold(rows, o, 2), s = [[t.x - 2, t.y], [t.x + t.w, t.y], [t.x, t.y - h], [t.x, t.y + t.h]].map(([x, y]) => at(x, y, 2, h, o)).find(b => b.x >= 0 && b.x + 2 <= 12 && b.y > 0 && !out.some(a => hits(a, b))); if (s) out.push(s); };
  if (book) { out.push(...spread(k, c), at(0, 1, 7, 4, mainFilm(k, D))); const t = at(7, 5, 4, high(story[0]), story[0]); out.push(t); last = [t]; aside(t, about); }
  else last = drop(turn([at(3, 0, 2, 2, head), at(5, 0, 7, 4, mainFilm(k, D)), ...(story[0] ? [at(1, 2, 4, high(story[0]), story[0])] : [])], side));
  /* the paragraphs after the last picture close the page in one row, with the details */
  const tail = story.reduce((n, p, j) => G[j]?.length ? j + 1 : n, 1);
  story.forEach((p, j) => {
    if (j >= tail) return; let Q = [...(G[j] || [])], words = j ? p : null; if (!Q.length) { if (words) last = tuck(4, high(words), words); return; }
    while (Q.length) { let n = Q.length; while (n > 1 && !SETS[Q.slice(0, n).map(g => g.k).join('')]) n--; const S = SETS[Q.slice(0, n).map(g => g.k).join('')], row = Q.splice(0, n); const P = row.flatMap((g, q) => tiles(k, g, c, ...S.at[q])), t = words && at(...S.t, 4, high(words), words); /* a long paragraph starts level with its pictures if there's room, so it ends with them too. If it still doesn't fit, it pushes down the pictures under it */
      if (t && t.h > 2 && t.y === 2 && !P.some(a => hits(a, { ...t, y: 0 }))) t.y = 0;
      const low = t ? P.filter(a => hits(a, t)) : []; if (low.length) { const top = Math.min(...low.map(a => a.y)), by = t.y + t.h - top; P.forEach(a => { if (a.y >= top) a.y += by; }); } last = drop(mirror([...P, ...(t ? [t] : [])], side)); if (t) aside(last.find(a => a.id === t.id), caps(last.filter(a => a.cap).sort((a, b) => a.x - b.x).map(a => ({ m: { c: a.cap } })))); words = null; if (!S.back) side = !side; }
  });
  const rest = story.slice(Math.max(1, tail)); if (rest.length) { const foot = [0, 0], T = rest.map((p, n) => { const h = high(p), t = at((n % 2) * 4, foot[n % 2], 4, h, p); foot[n % 2] += h; return t; }); if (F) T.push(at(rest.length > 1 ? 8 : 4, 0, 2, hold(rows, F, 2), F)); last = drop(turn(T, side)); side = !side; } else if (F) tuck(2, hold(rows, F, 2), F);
  drop(turn(more ? [at(5, 0, 7, 4, filmLink(nx, D)), at(3, 2, 2, 2, nameLink(nx, D)), all(2, 2), talk(D, 3, 4)] : [all(5, 0), talk(D, 6, 0)], !side)); return hush(settle(out, 12));
}

/* ---- ideas: the newest is large, the rest step down the page */
export function ideas(tall, D, rows) {
  const C = cards(D), out = nav(tall, 'ideas'); if (!C.length) return [...out, talk(D, tall ? 0 : 2, tall ? 2 : 1, tall)];
  if (tall) { let y = 2; C.forEach((c, i) => { const p = i ? 2 : 4, h = hold(rows, c.words, 4); out.push(at(0, y, 4, p, c.cover), at(0, y + p, 4, h, c.words)); y += p + h; }); out.push(talk(D, 0, y, 1)); return settle(out, 4); }
  out.push(at(4, 1, 4, 4, C[0].cover), at(8, 2, 4, 2, C[0].words)); const P = [[0, 5, 4, 5], [6, 6, 10, 6], [4, 8, 2, 8]];
  C.slice(1).forEach((c, i) => { const [x, y, a, b] = P[i % 3], o = Math.floor(i / 3) * 5; out.push(at(x, y + o, 4, 2, c.cover), at(a, b + o, 2, 2, c.words)); }); out.push(under(D, out, tall)); return settle(out, 12);
}

/* ---- the essay: each section is a tile, stepping left and right down the page */
export function essay(slug, tall, D, rows, E) {
  const e = D.ideas[slug], dom = new DOMParser().parseFromString(E.html, 'text/html'), art = dom.querySelector('.art') || dom.body, top = dom.querySelector('figure.hero'), parts = top && !art.contains(top) ? [{ fig: top.outerHTML }] : []; let cur = '', n = 0;
  const end = () => { if (cur) parts.push({ read: cur, part: n++ }); cur = ''; };
  for (const q of [...art.children]) { if (q.tagName === 'FIGURE') { end(); parts.push({ fig: q.outerHTML, part: n++ }); } else { if (q.tagName === 'H2') end(); cur += q.outerHTML + '\n'; } } end(); if (!parts.length) parts.push({ read: '<p></p>', part: 0 });
  /* some sentences stand on their own, large. The first of each section does if it's short, in black, and so does any listed as `lift` in the essay's file, in its color. The words stay in order */
  if (!D.edit) for (const p of parts) {
    if (!p.read) continue; const x = document.createElement('div'); x.innerHTML = p.read; const out = (f, t, more) => { const h = f.innerHTML, i = h.indexOf(t); if (i < 0) return; const mk = (v, c) => { if (!v.trim()) return; const n = document.createElement('p'); n.innerHTML = v.trim(); if (c) { n.className = c; if (more && e.tile?.bg) n.style.color = e.tile.bg; } f.before(n); }; mk(h.slice(0, i)); mk(t, 'lift' + (more ? ' mid' : '')); mk(h.slice(i + t.length)); f.remove(); };
    const f = x.querySelector('h2')?.nextElementSibling, m = f?.tagName === 'P' && f.innerHTML.match(/^[^<]{12,75}?[.?](?=\s|$)/); if (m) out(f, m[0]);
    for (const t of e.lift || []) for (const f of [...x.querySelectorAll('p:not(.lift)')]) if (f.innerHTML.includes(t)) { out(f, t, !(f.previousElementSibling?.tagName === 'H2' && f.innerHTML.startsWith(t))); break; }
    p.read = x.innerHTML;
  }
  const card = cards(D).find(c => c.cover.id === 'f-' + slug), cover = card && (card.cover.film || card.cover.photo) ? { ...card.cover, to: undefined, label: undefined } : null, tone = e.tile?.accents || [''];
  const T = { id: 'n-' + slug, name: e.title, sub: e.lede, by: e.byline, bg: e.tile?.bg, ink: e.tile?.ink, h1: 1, dim: e.hidden, cms: { name: `idea:${slug}:title`, sub: `idea:${slug}:lede`, by: `idea:${slug}:byline` } };
  const BY = { id: 'by', text: e.byline, cms: { text: `idea:${slug}:byline` } };
  const out = tall ? [...nav(1, 'ideas'), at(0, 2, 4, 2, { ...T, sub: '', by: '', cms: { name: T.cms.name } }), cover ? at(0, 4, 4, 4, cover) : null, at(2, cover ? 8 : 4, 2, 1, BY)].filter(Boolean) : [...nav(0, 'ideas'), at(4, 1, 4, 2, T), cover && at(8, 1, 4, 4, cover)].filter(Boolean); let y = tall ? cover ? 9 : 5 : 3;
  parts.forEach((p, i) => {
    const fig = !!p.fig, w = tall ? 4 : fig && i ? 8 : 4, x = tall ? 0 : i === 0 ? 4 : fig ? (y < 5 ? 0 : 2) : y < 5 ? 4 : [2, 4, 6, 5][i % 4], b = { id: 'e' + i, ...p }, h = Math.ceil(rows(b, w) / 2) * 2; out.push(at(x, y, w, h, b)); y += h; const bg = tone[i % tone.length];
    /* a small square steps beside each section. On a phone it sits between them, with white on either side */
    if (!fig && i < parts.length - 1) { if (tall) out.push(at([3, 1, 2, 0][i % 4], y++, 1, 1, { id: 'es' + i, bg, blank: 1 })); else if (i) out.push(at(x + w < 10 ? x + w : x - 1, y - 1, 1, 1, { id: 'es' + i, bg, blank: 1 })); }
  });
  const l = out.filter(b => /^e\d/.test(b.id)).at(-1); out.push(talk(D, l.x, tall ? y + 1 : y, tall), at(tall ? 0 : l.x + 6 <= 12 ? l.x + 4 : l.x - 2, y, 2, 1, { id: 'more', text: 'More ideas', to: 'ideas' })); return settle(out, tall ? 4 : 12);
}

/* ---- about. The label and the logos are one even block, in the order the editor lists them, with nothing in between. A hidden logo closes up and a new
   one takes the next place. */
const trusted = (D, x, y, across) => [{ id: 'by', text: D.site.trusted.label, fit: 2, cms: { text: 'trusted.label' } }, ...D.site.trusted.logos.filter(l => D.edit || !l.hidden).map((l, i) => ({ id: 'lg' + i, img: l, dim: l.hidden }))].map((o, i) => { const c = i % across, r = Math.floor(i / across); return at(x + c * 2, y + r, 2, 1, { ...o }); });
export function about(tall, D, rows) {
  const S = D.site, what = { id: 'what', text: S.about.text, h1: 1, fit: 2, run: 1, bare: 1, cms: { text: 'about.text' } }, place = { id: 'place', clock: S.footer.place, cms: { clock: 'footer.place' } }, h = tall ? hold(rows, what, 4) : 2, d = h - 2, by = trusted(D, tall ? 0 : 3, tall ? 12 + d : 7, tall ? 2 : 4), y = Math.max(...by.map(b => b.y)) + 1;
  if (tall) return settle([...nav(1, 'about'), at(0, 2, 4, h, what), at(2, 4 + d, 2, 4, CITY), at(0, 6 + d, 2, 2, place), at(0, 8 + d, 2, 4, clip('sy', 'synth')), at(2, 8 + d, 2, 2, clip('sky', 'sky')), at(2, 10 + d, 2, 2, DOG), ...by, at(0, y, 4, 2, mail(D)), talk(D, 0, y + 2, 1)], 4);
  return settle([...nav(0, 'about'), at(3, 1, 4, 2, what), at(7, 1, 2, 4, CITY), at(9, 3, 2, 1, place), at(5, 3, 2, 4, clip('sy', 'synth')), at(9, 4, 2, 2, clip('sky', 'sky')), at(3, 5, 2, 2, DOG), at(2, 6, 1, 1, clip('c2', 'tower')), ...by, at(3, y, 4, 2, mail(D)), talk(D, 7, y)], 12);
}

/* the answers' colors, all from the moving mark's sets (COLORS in mark.js). Only ones light enough for black words, so a picked answer, which is black, stands out */
const ANSWERS = ['#a5d1ff', '#fbb047', '#c992de', '#a7cea7', '#ffd5a6', '#5499ff', '#d8f1d1', '#e0cebe'];
/* ---- get in touch: answers stay on the board and the next question grows out of them */
export function contact(tall, D, A, pick) {
  const { steps, end } = D.site.contact, out = nav(tall, 'contact'), n = A.length; let y = tall ? 2 : 1;
  A.forEach((a, i) => { const l = { id: 'q' + i, text: steps[i].label, undo: i }, v = { id: 'a' + i, text: a.join(', ') || 'Skipped', bg: '#000', ink: '#fff', undo: i, label: `${steps[i].label}: ${a.join(', ') || 'skipped'}. Change it` }; const h = v.text.length > 34 ? 2 : 1, x = tall ? 0 : 3 + i % 2; out.push(at(x, y, 2, 1, l), at(x + 2, y, 2, h, v)); y += h; });
  const s = steps[n];
  if (!s) { const q = { id: 'q' + n, name: end.question, sub: end.hint, cms: { name: 'contact.end.question', sub: 'contact.end.hint' } }, book = { id: 'book', name: 'Book a call', sub: 'Opens our calendar', href: D.site.contact.booking, bg: '#f4ed3a', ink: '#000' }; if (tall) out.push(at(0, y, 4, 2, q), at(0, y + 2, 4, 2, book), at(0, y + 4, 4, 2, mail(D)), at(0, y + 6, 2, 4, CITY)); else out.push(at(3, y, 4, 2, q), at(7, y + 1, 4, 2, book), at(5, y + 2, 2, 4, CITY), at(7, y + 3, 4, 2, mail(D))); return settle(out, tall ? 4 : 12); }
  const q = { id: 'q' + n, name: s.question, sub: s.hint, cms: { name: `contact.steps.${n}.question`, sub: `contact.steps.${n}.hint` } }, O = (s.options || []).map((o, i) => ({ id: `o${n}-${i}`, text: o, opt: o, on: pick.includes(o), bg: ANSWERS[(i + n * 3) % ANSWERS.length], ink: '#000' })), next = s.multiple || s.optional ? { id: 'next', text: s.multiple ? 'Continue' : 'Skip', next: 1, bg: '#000', ink: '#fff', off: s.multiple && !pick.length } : null;
  const W = [[4, 6, 8], [3, 5, 7], [5, 7, 9]], spot = i => { const r = Math.floor(i / 3); return tall ? [[0, 2, 1][i % 3], 2 + 2 * r + (i % 3 === 2)] : [W[r % 3][i % 3], r + 2]; };
  out.push(at(tall ? 0 : 4 + n % 2, y, 4, 2, q)); O.forEach((o, i) => { const [a, b] = spot(i); out.push(at(a, y + b, 2, 1, o)); }); const l = O.length ? spot(O.length - 1) : [4, 1];
  if (next) out.push(tall ? at(l[0] === 2 ? 2 : l[0], y + l[1] + 1, 2, 1, next) : l[0] + 4 <= 12 ? at(l[0] + 2, y + l[1], 2, 1, next) : at(l[0], y + l[1] + 1, 2, 1, next)); return settle(out, tall ? 4 : 12);
}
