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
const media = m => m && (m.v ? { film: src(m.v), nosm: !m.sm, pos: m.pos, cap: m.c, foot: m.footage } : { photo: src(m.i), pos: m.pos, cap: m.c });
/* our own footage, made by tools/film.py. foot adds the grain, and most is the widest the clip ever gets, since it keeps one file as it travels */
const clip = (id, n, most) => ({ id, film: 'media/film/' + n, foot: 1, most });
const CITY = clip('a-city', 'city', 2), DOG = clip('a-dog', 'dog', 2), HANDS = clip('a-hands', 'hands-tall', 2);
/* a case study shows four wide pictures, two tall ones, and two small squares, taken from its gallery in order. A picture's own shape decides
   where it goes unless the gallery says so with slot: 'l', 'p', or 's' */
export function picks(c) {
  const G = c.gallery || [], ar = m => { const [a, b] = String(m.ar || '16/10').split('/').map(Number); return a / b || 1.6; }, kind = m => m.slot || (ar(m) >= 1.15 ? 'l' : ar(m) <= .85 ? 'p' : 's');
  const by = k => G.filter(m => kind(m) === k), L = by('l'), P = by('p'), S = by('s'), spare = [...P.splice(2), ...L.splice(4), ...S.splice(2)];
  while (L.length < 4 && spare.some(m => ar(m) >= 1.15)) L.push(...spare.splice(spare.findIndex(m => ar(m) >= 1.15), 1)); while (P.length < 2 && spare.some(m => ar(m) < 1)) P.push(...spare.splice(spare.findIndex(m => ar(m) < 1), 1)); while (S.length < 2 && spare.length) S.push(spare.shift());
  /* the big standing place is for something shot that way. Phone screens, which are narrower, take the small one */
  if (P[1] && ar(P[0]) < .53 && ar(P[1]) >= .53) P.reverse();
  return { L: L.map(media), P: P.map(media), S: S.map(media) };
}

/* ---- the pieces every page shares */
const to = c => 'work/' + c.slug;
const mainFilm = (k, D) => ({ id: 'f-' + k, film: 'media/' + (D.cases[k].film || 'work-' + k), pos: D.cases[k].filmPos, dim: D.cases[k].hidden });
const title = (k, D) => { const c = D.cases[k]; return { id: 'n-' + k, name: c.name || (D.edit ? '' : 'Untitled'), sub: c.lede, bg: c.tile?.bg, ink: c.tile?.ink, dim: c.hidden, cms: { name: `case:${k}:name`, sub: `case:${k}:lede` } }; };
const filmLink = (k, D, o) => link({ ...mainFilm(k, D), ...o }, to(D.cases[k]), D.cases[k].name), nameLink = (k, D) => link(title(k, D), to(D.cases[k]));
const all = (x, y) => at(x, y, 1, 1, { id: 'all', text: 'All work', to: 'work' });
/* the closing tile: the one thing every page asks for. It's always four by two, with a two by one button in its corner */
const talk = (D, x, y) => at(x, y, 4, 2, { id: 'end', name: D.site.hero.button || 'Make anything', cta: D.site.hero.action || 'Start a project', to: 'contact', bg: '#fbb047', ink: '#000', cms: { name: 'hero.button', cta: 'hero.action' } });
/* under the lowest tile, a step to one side */
const under = (D, out, tall) => { const l = out.filter(Boolean).reduce((a, b) => b.y + b.h > a.y + a.h ? b : a), y = l.y + l.h; return talk(D, tall ? 0 : l.x + l.w + 2 <= 12 && l.w > 2 ? l.x + l.w - 2 : l.x + l.w + 3 <= 12 ? l.x + l.w - 1 : Math.max(0, l.x + 1 - 4 + 1), y); };
const NAV = [['work', 'Work'], ['ideas', 'Ideas'], ['about', 'About'], ['contact', 'Get in touch']];
const tab = (k, on) => ({ id: 't-' + k, text: NAV.find(n => n[0] === k)[1], to: k, bg: on ? '#000' : undefined, ink: on ? '#fff' : undefined, here: on });
const LOGO = { id: 'logo', logo: 1, to: '', label: 'GoodPoint, home' };
/* the moving mark (mark.js). It stays with the logo on every page: beside it on wide screens, under it on tall ones */
const MARK = { id: 'mark', mark: 1, label: 'Change the color' };
const nav = (tall, on) => [at(0, 0, 1, 1, LOGO), tall ? at(0, 1, 1, 1, MARK) : at(1, 0, 1, 1, MARK), ...NAV.map(([k], i) => tall && i === 3 ? at(3, 1, 1, 1, tab(k, on === k)) : at(i + (tall ? 1 : 2), 0, 1, 1, tab(k, on === k)))];
const mail = D => ({ id: 'mail', text: D.site.contact.email, copy: 1, fit: 3.6, low: 1 });

/* the Ideas cards: an essay with its cover, or one that is still to come */
const cards = D => D.cards.map(c => {
  const e = c.essay && D.ideas[c.essay], cv = c.cover || {}, id = e ? c.essay : 'card' + c.i, pic = cv.video ? { film: cv.video } : cv.image ? { photo: cv.image } : {}, dim = c.hidden || e?.hidden;
  const words = { id: 'n-' + id, name: e ? e.title : c.title, sub: e ? c.text : 'Coming soon', bg: e?.tile?.bg, ink: e?.tile?.ink, dim, cms: e ? { name: `idea:${c.essay}:title`, sub: `ideas.cards.${c.i}.text` } : { name: `ideas.cards.${c.i}.title` } }, cover = { id: 'f-' + id, dim, ...pic };
  return e ? { cover: link(cover, 'ideas/' + c.essay, e.title), words: link(words, 'ideas/' + c.essay) } : { cover, words };
});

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
export function home(tall, D, n, said = true) {
  const K = D.order, S = { id: 'say', say: 1, cms: { say: 'hero.headline' } }, film = (i, o) => K[i] && filmLink(K[i], D, o), still = (i, f) => { const p = K[i] && f(picks(D.cases[K[i]])); return p && film(i, { film: undefined, nosm: undefined, pos: undefined, ...p, cap: undefined }); };
  const steps = tall ? [
    [at(0, 0, 1, 1, LOGO), at(0, 1, 1, 1, MARK), said && at(0, 2, 4, 2, S)],
    [at(3, 4, 1, 1, tab('work')), film(0) && at(2, 5, 2, 2, film(0))],
    [at(0, 4, 1, 1, tab('ideas')), at(0, 5, 2, 2, clip('sy', 'synth', 2)), at(2, 7, 1, 1, tab('about')), at(2, 8, 1, 2, CITY), at(3, 9, 1, 1, DOG), at(0, 8, 2, 4, HANDS)],
    [at(1, 7, 1, 1, tab('contact')), film(2) && at(0, 12, 4, 2, film(2)), talk(D, 0, film(2) ? 14 : 12)],
  ] : [
    [at(3, 2, 1, 1, LOGO), at(3, 3, 1, 1, MARK), said && at(4, 3, 4, 2, S)],
    [at(8, 3, 1, 1, tab('work')), film(2) && at(8, 4, 4, 2, film(2)), film(0) && at(8, 1, 2, 2, film(0))],
    [at(2, 3, 1, 1, tab('ideas')), at(0, 2, 2, 2, clip('sy', 'synth', 2)), at(5, 5, 1, 1, tab('about')), at(5, 6, 1, 2, CITY), at(4, 6, 1, 1, DOG), at(1, 4, 2, 4, HANDS)],
    [at(7, 5, 1, 1, tab('contact')), talk(D, 8, 6), K[4] && at(0, 4, 1, 1, still(4, p => p.P[0])), K[3] && at(9, 3, 2, 1, still(3, p => p.L[0]))],
  ];
  return steps.slice(0, n + 1).flat().filter(t => t && t.id);
}

/* ---- work: one film after another, stepping from side to side. The name and a small picture fill the columns the film leaves */
export function work(tall, D) {
  const out = nav(tall, 'work'), n = D.order.length;
  D.order.forEach((k, i) => {
    const l = i % 2, small = picks(D.cases[k]).P[0], pic = (x, y) => small && out.push(at(x, y, 1, 1, { id: 'w-' + k, ...small, cap: undefined }));
    if (tall) { const y = 2 + i * 4; out.push(at(0, y, 4, 2, filmLink(k, D)), at(l ? 2 : 0, y + 2, 2, 2, nameLink(k, D))); pic(l ? 1 : 2, y + 2); return; }
    const y = 1 + i * 4, x = [4, 0, 5, 1][i % 4]; out.push(at(x, y, 7, 4, filmLink(k, D)), at(l ? x + 7 : x - 2, y + 1, 2, 2, nameLink(k, D))); pic(l ? x + 7 : x - 1, y + 3);
  });
  out.push(tall ? talk(D, 0, 2 + n * 4) : talk(D, n % 2 ? 5 : 4, 1 + n * 4)); return settle(out, tall ? 4 : 12);
}

/* ---- one project. Every other one is mirrored */
export function project(k, tall, D, rows) {
  const c = D.cases[k], K = picks(c), i = D.order.indexOf(k), nx = D.order[(i + 1) % D.order.length], more = nx && nx !== k, m = (id, o) => o && { id: `${k}-${id}`, ...o };
  const story = (c.story || []).map((t, j) => ({ id: `${k}-p${j}`, text: t, ...(j % 3 === 0 ? { fit: 1.75, base: 1.25 } : { low: j % 3 === 1 }), cms: { text: `case:${k}:story:${j}` } })); if ((c.awards || []).length) story.push({ id: `${k}-aw`, text: c.awards.map(a => a.title + (a.org ? `, ${a.org}` : '')).join('. ') + '.' });
  const p = j => story[j], facts = { id: `${k}-facts`, facts: [...(c.details || []).map((r, j) => ({ ...r, cms: `case:${k}:details:${j}` })).filter(r => D.edit || r.label || r.value), ...((c.services || []).length || D.edit ? [{ label: 'Services', list: c.services || [], cms: `case:${k}:services` }] : [])], bg: c.tile?.bg, ink: c.tile?.ink };
  const head = { ...title(k, D), h1: 1 }, F = facts.facts.length ? facts : null;
  if (tall) {
    const out = [...nav(1, 'work'), at(0, 2, 4, 2, { ...head, sub: '', cms: { name: head.cms.name } }), at(0, 4, 4, 2, mainFilm(k, D))]; let y = 6; const put = (x, w, h, o) => { if (o) { h = h || hold(rows, o, w); out.push(at(x, y, w, h, o)); y += h; } }, L = i => put(0, 4, 2, m('l' + i, K.L[i])), T = i => put(0, 4, 0, p(i));
    put(0, 4, 0, { id: `${k}-lede`, text: c.lede, fit: 2.2, base: 1.4, cms: { text: `case:${k}:lede` } }); L(0); T(0); put(0, 4, 7, m('u0', K.P[0])); T(1); L(1); T(2);
    if (K.P[1]) { if (K.S[0]) out.push(at(1, y + 1, 1, 1, m('s0', K.S[0]))); put(2, 2, 4, m('u1', K.P[1])); } T(3); L(2); T(4); L(3); for (let j = 5; p(j); j++) T(j); put(2, 2, 0, F);
    if (more) { put(0, 4, 2, filmLink(nx, D)); out.push(at(1, y, 2, 2, nameLink(nx, D)), all(0, y + 1), talk(D, 0, y + 2)); } else out.push(all(0, y), talk(D, 0, y + 1)); return settle(out, 4);
  }
  const flip = i % 2 === 1, X = (x, y, w, h, o) => o && at(flip ? 12 - x - w : x, y, w, h, o), extra = story.slice(6), z = 25 + 2 * Math.ceil(extra.length / 2);
  return settle([...nav(0, 'work'), X(3, 1, 2, 2, head), X(5, 1, 7, 4, mainFilm(k, D)), X(1, 3, 4, 2, p(0)), X(0, 5, 7, 4, m('l0', K.L[0])), X(7, 5, 4, 7, m('u0', K.P[0])), X(3, 9, 4, 2, p(1)), X(2, 9, 1, 1, m('s0', K.S[0])), X(1, 11, 4, 2, p(2)),
    X(5, 12, 7, 4, m('l1', K.L[1])), X(3, 13, 2, 4, m('u1', K.P[1])), X(7, 16, 4, 2, p(3)), X(0, 17, 7, 4, m('l2', K.L[2])), X(8, 18, 4, 2, p(4)), X(7, 18, 1, 1, m('s1', K.S[1])), X(4, 21, 7, 4, m('l3', K.L[3])), X(0, 21, 4, 2, p(5)), F && X(2, 23, 2, hold(rows, F, 2), F),
    ...extra.map((o, j) => X(4 + (j % 2) * 4, 25 + 2 * Math.floor(j / 2), 4, 2, o)), more && X(5, z, 7, 4, filmLink(nx, D)), more && X(3, z + 2, 2, 2, nameLink(nx, D)), X(more ? 2 : 5, z + (more ? 2 : 0), 1, 1, { ...all(0, 0), x: 0 }), talk(D, more ? (flip ? 5 : 3) : flip ? 2 : 6, z + (more ? 4 : 0))]
    .filter(Boolean).map(t => t.id === 'all' ? { ...t, w: 1, h: 1, x: more ? (flip ? 9 : 2) : flip ? 6 : 5, y: z + (more ? 2 : 0) } : t), 12);
}

/* ---- ideas: the newest is large, the rest step down the page */
export function ideas(tall, D) {
  const C = cards(D), out = nav(tall, 'ideas'); if (!C.length) return [...out, talk(D, tall ? 0 : 2, tall ? 2 : 1)];
  if (tall) { out.push(at(0, 2, 4, 4, C[0].cover), at(0, 6, 4, 2, C[0].words)); let y = 8; C.slice(1).forEach((c, i) => { out.push(at(0, y, 4, 2, c.cover), at(i % 2 ? 0 : 2, y + 2, 2, 2, c.words)); y += 4; }); out.push(talk(D, 0, y)); return settle(out, 4); }
  out.push(at(4, 1, 4, 4, C[0].cover), at(8, 2, 4, 2, C[0].words)); const P = [[0, 5, 4, 5], [6, 6, 10, 6], [4, 8, 2, 8]];
  C.slice(1).forEach((c, i) => { const [x, y, a, b] = P[i % 3], o = Math.floor(i / 3) * 5; out.push(at(x, y + o, 4, 2, c.cover), at(a, b + o, 2, 2, c.words)); }); out.push(under(D, out, tall)); return settle(out, 12);
}

/* ---- the essay: each section is a tile, stepping left and right down the page */
export function essay(slug, tall, D, rows, E) {
  const e = D.ideas[slug], dom = new DOMParser().parseFromString(E.html, 'text/html'), art = dom.querySelector('.art') || dom.body, top = dom.querySelector('figure.hero'), parts = top && !art.contains(top) ? [{ fig: top.outerHTML }] : []; let cur = '', n = 0;
  const end = () => { if (cur) parts.push({ read: cur, part: n++ }); cur = ''; };
  for (const q of [...art.children]) { if (q.tagName === 'FIGURE') { end(); parts.push({ fig: q.outerHTML, part: n++ }); } else { if (q.tagName === 'H2') end(); cur += q.outerHTML + '\n'; } } end(); if (!parts.length) parts.push({ read: '<p></p>', part: 0 });
  const card = cards(D).find(c => c.cover.id === 'f-' + slug), cover = card && (card.cover.film || card.cover.photo) ? { ...card.cover, to: undefined, label: undefined } : null, tone = e.tile?.accents || [''];
  const T = { id: 'n-' + slug, name: e.title, sub: e.lede, by: e.byline, bg: e.tile?.bg, ink: e.tile?.ink, h1: 1, dim: e.hidden, cms: { name: `idea:${slug}:title`, sub: `idea:${slug}:lede`, by: `idea:${slug}:byline` } };
  const BY = { id: 'by', text: e.byline, cms: { text: `idea:${slug}:byline` } };
  const out = tall ? [...nav(1, 'ideas'), at(0, 2, 4, 2, { ...T, sub: '', by: '', cms: { name: T.cms.name } }), cover ? at(0, 4, 4, 4, cover) : null, at(2, cover ? 8 : 4, 2, 1, BY)].filter(Boolean) : [...nav(0, 'ideas'), at(4, 1, 4, 2, T), cover && at(8, 1, 4, 4, cover)].filter(Boolean); let y = tall ? cover ? 9 : 5 : 3;
  parts.forEach((p, i) => {
    const fig = !!p.fig, w = tall ? 4 : fig && i ? 8 : 4, x = tall ? 0 : i === 0 ? 4 : fig ? (y < 5 ? 0 : 2) : y < 5 ? 4 : [2, 4, 6, 5][i % 4], b = { id: 'e' + i, ...p }, h = Math.ceil(rows(b, w) / 2) * 2; out.push(at(x, y, w, h, b)); y += h; const bg = tone[i % tone.length];
    /* a small square steps beside each section. On a phone it sits between them, with white on either side */
    if (!fig && i < parts.length - 1) { if (tall) out.push(at([3, 1, 2, 0][i % 4], y++, 1, 1, { id: 'es' + i, bg, blank: 1 })); else if (i) out.push(at(x + w < 10 ? x + w : x - 1, y - 1, 1, 1, { id: 'es' + i, bg, blank: 1 })); }
  });
  const l = out.filter(b => /^e\d/.test(b.id)).at(-1); out.push(talk(D, l.x, tall ? y + 1 : y), at(tall ? 0 : l.x + 6 <= 12 ? l.x + 4 : l.x - 2, y, 2, 1, { id: 'more', text: 'More ideas', to: 'ideas' })); return settle(out, tall ? 4 : 12);
}

/* ---- about. The label and the logos are one even block, in the order the editor lists them, with nothing in between. A hidden logo closes up and a new
   one takes the next place. */
const trusted = (D, x, y, across) => [{ id: 'by', text: D.site.trusted.label, fit: 2.4, cms: { text: 'trusted.label' } }, ...D.site.trusted.logos.filter(l => D.edit || !l.hidden).map((l, i) => ({ id: 'lg' + i, img: l, dim: l.hidden }))].map((o, i) => { const c = i % across, r = Math.floor(i / across); return at(x + c * 2, y + r, 2, 1, { ...o }); });
export function about(tall, D) {
  const S = D.site, what = { id: 'what', text: S.about.text, h1: 1, fit: 3.4, cms: { text: 'about.text' } }, place = { id: 'place', clock: S.footer.place, cms: { clock: 'footer.place' } }, by = trusted(D, tall ? 0 : 3, tall ? 12 : 7, tall ? 2 : 4), y = Math.max(...by.map(b => b.y)) + 1;
  if (tall) return settle([...nav(1, 'about'), at(0, 2, 4, 2, what), at(2, 4, 2, 4, CITY), at(0, 6, 2, 1, place), at(0, 7, 2, 4, clip('sy', 'synth')), at(2, 8, 2, 2, clip('sky', 'sky')), at(2, 10, 2, 2, DOG), ...by, at(0, y, 4, 2, mail(D)), talk(D, 0, y + 2)], 4);
  return settle([...nav(0, 'about'), at(3, 1, 4, 2, what), at(7, 1, 2, 4, CITY), at(9, 3, 2, 1, place), at(5, 3, 2, 4, clip('sy', 'synth')), at(9, 4, 2, 2, clip('sky', 'sky')), at(3, 5, 2, 2, DOG), at(2, 6, 1, 1, clip('c2', 'tower')), ...by, at(3, y, 4, 2, mail(D)), talk(D, 7, y)], 12);
}

/* ---- get in touch: answers stay on the board and the next question grows out of them */
export function contact(tall, D, A, pick) {
  const { steps, end } = D.site.contact, out = nav(tall, 'contact'), n = A.length; let y = tall ? 2 : 1;
  A.forEach((a, i) => { const l = { id: 'q' + i, text: steps[i].label, undo: i }, v = { id: 'a' + i, text: a.join(', ') || 'Skipped', bg: '#000', ink: '#fff', undo: i, label: `${steps[i].label}: ${a.join(', ') || 'skipped'}. Change it` }; const h = v.text.length > 34 ? 2 : 1, x = tall ? 0 : 3 + i % 2; out.push(at(x, y, 2, 1, l), at(x + 2, y, 2, h, v)); y += h; });
  const s = steps[n];
  if (!s) { const q = { id: 'q' + n, name: end.question, sub: end.hint, cms: { name: 'contact.end.question', sub: 'contact.end.hint' } }, book = { id: 'book', name: 'Book a call', sub: 'Opens our calendar', href: D.site.contact.booking, bg: '#f4ed3a', ink: '#000' }; if (tall) out.push(at(0, y, 4, 2, q), at(0, y + 2, 4, 2, book), at(0, y + 4, 4, 2, mail(D)), at(0, y + 6, 2, 4, CITY)); else out.push(at(3, y, 4, 2, q), at(7, y + 1, 4, 2, book), at(5, y + 2, 2, 4, CITY), at(7, y + 3, 4, 2, mail(D))); return settle(out, tall ? 4 : 12); }
  const q = { id: 'q' + n, name: s.question, sub: s.hint, cms: { name: `contact.steps.${n}.question`, sub: `contact.steps.${n}.hint` } }, O = (s.options || []).map((o, i) => ({ id: `o${n}-${i}`, text: o, opt: o, on: pick.includes(o) })), next = s.multiple || s.optional ? { id: 'next', text: s.multiple ? 'Continue' : 'Skip', next: 1, bg: '#000', ink: '#fff', off: s.multiple && !pick.length } : null;
  const W = [[4, 6, 8], [3, 5, 7], [5, 7, 9]], spot = i => { const r = Math.floor(i / 3); return tall ? [[0, 2, 1][i % 3], 2 + 2 * r + (i % 3 === 2)] : [W[r % 3][i % 3], r + 2]; };
  out.push(at(tall ? 0 : 4 + n % 2, y, 4, 2, q)); O.forEach((o, i) => { const [a, b] = spot(i); out.push(at(a, y + b, 2, 1, o)); }); const l = O.length ? spot(O.length - 1) : [4, 1];
  if (next) out.push(tall ? at(l[0] === 2 ? 2 : l[0], y + l[1] + 1, 2, 1, next) : l[0] + 4 <= 12 ? at(l[0] + 2, y + l[1], 2, 1, next) : at(l[0], y + l[1] + 1, 2, 1, next)); return settle(out, tall ? 4 : 12);
}
