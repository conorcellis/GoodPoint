/* The closing tile: black, with the action under the words. Its letters roll, one after another */
export const LOOK = { bg: '#000', ink: '#fff' };
export function closing(name, action, esc) {
  return `<p class="r big" aria-hidden="true">${name.split(' ').map(w => `<span class="wd">${[...w].map(c => `<span class="ro"><i data-x="${esc(c)}">${esc(c)}</i></span>`).join('')}</span>`).join(' ')}</p><p aria-hidden="true">${esc(action)}</p>`;
}
/* sets up the motion. It returns one function: go(true) plays it, go(false) takes it back */
export function wake(i, BEAT, EASE) {
  const A = [...i.querySelectorAll('.ro i')].map((e, k) => e.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 4 * BEAT, delay: k * BEAT / 4, easing: EASE, fill: 'both' }));
  A.forEach(a => a.pause()); return go => A.forEach(a => { a.updatePlaybackRate(go ? 1 : -1); a.play(); });
}
