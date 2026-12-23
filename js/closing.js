/* The closing tile: three designs to choose from. ?cta=1, 2 or 3 picks one, and it stays picked while you look around.
   1 ink: a black tile whose letters roll. 2 letters: each letter on a half square, in colors from Poetic Palettes captures.
   3 square: one blue square in the corner that doubles until it fills the tile. The words turn white where it covers them. */
export const CHOICE = (() => { const n = new URLSearchParams(location.search).get('cta'); try { if (/^[123]$/.test(n)) sessionStorage.setItem('gp-cta', n); return +(sessionStorage.getItem('gp-cta') || 3); } catch { return +n || 3; } })();
export const LOOK = { 1: { bg: '#000', ink: '#fff' }, 2: { bg: '#f7f6f4', ink: '#000' }, 3: { bg: '#f7f6f4', ink: '#000' } }[CHOICE];
const FLAT = ['#fbb047', '#a5d1ff', '#254c2c', '#f598b8', '#e0f59a', '#0070ff', '#ffd5a6', '#c992de', '#6b5c52', '#a7cea7', '#ff8d84', '#123671'], dark = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 < 135; };
const paint = (e, i) => { const c = FLAT[(i * 5) % FLAT.length]; e.style.background = c; e.style.color = dark(c) ? '#fff' : '#000'; };
/* the words, and the action under them */
export function closing(name, action, esc) {
  const say = `<p class="r big">${esc(name)}</p><p>${esc(action)}</p>`;
  if (CHOICE === 1) return `<p class="r big" aria-hidden="true">${name.split(' ').map(w => `<span class="wd">${[...w].map(c => `<span class="ro"><i data-x="${esc(c)}">${esc(c)}</i></span>`).join('')}</span>`).join(' ')}</p><p aria-hidden="true">${esc(action)}</p>`;
  if (CHOICE === 2) return `<span class="lt2" aria-hidden="true">${name.split(' ').map((w, y) => [...w].map((c, x) => `<b class="r" style="--x:${x};--y:${y}">${esc(c)}</b>`).join('')).join('')}</span><p class="foot" aria-hidden="true">${esc(action)}</p>`;
  return say;
}
/* sets up the motion. It returns one function: on(true) plays it, on(false) takes it back */
export function wake(i, tall, BEAT, EASE) {
  if (CHOICE === 2) { const L = [...i.querySelectorAll('.lt2 b')]; let n = 0, T = []; L.forEach((e, k) => paint(e, k)); return go => { if (!go) return; n++; T.forEach(clearTimeout); T = L.map((e, k) => setTimeout(() => paint(e, k + n * 3), (+e.style.getPropertyValue('--x') + +e.style.getPropertyValue('--y')) * BEAT / 2)); }; }
  let A = [];
  if (CHOICE === 1) A = [...i.querySelectorAll('.ro i')].map((e, k) => e.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 4 * BEAT, delay: k * BEAT / 4, easing: EASE, fill: 'both' }));
  else { const o = document.createElement('div'); o.className = 'fill3'; o.setAttribute('aria-hidden', 'true'); o.append(i.querySelector('.p').cloneNode(true)); i.append(o); const K = (tall ? [[1, 1], [2, 1], [2, 2], [4, 2], [4, 4]] : [[1, 1], [2, 1], [2, 2], [4, 2]]).map(([w, h]) => ({ clipPath: `inset(${(1 - h / (tall ? 4 : 2)) * 100}% 0 0 ${(1 - w / 4) * 100}%)`, easing: EASE })); A = [o.animate(K, { duration: (K.length - 1) * 2 * BEAT, fill: 'both' })]; }
  A.forEach(a => a.pause()); return go => A.forEach(a => { a.updatePlaybackRate(go ? 1 : -1); a.play(); });
}
