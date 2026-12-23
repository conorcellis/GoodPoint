// Interface sounds: tiny clicks and pops that count along with the board. It's silent until someone turns it on, and their browser remembers.
//
// They're the sounds from the Brand Brain film, in media/sound. The small ones (tap, key, dot, snap, press) are GoodPoint's own. They're all dry: a click or a thud with no note in it. Sounds that ring at a pitch were taken out, so only `unlock` and `sting` have one. The glitches, `unlock`, and the trumpet, `sting`, are licensed from Splice.
// Nothing is downloaded until the sound is on.
//
// The sound follows the count. Things that arrive close together make a run, and each one in the run is a little higher and a little quicker than the last. Then the run starts over.

/* each sound: how many versions it has, which take turns so none repeats back to back, and how loud it is */
const KIT = { tap: [4, .5], key: [5, .85], dot: [3, .9], snap: [6, 1.1], glitch: [6, .55], press: [0, .34], unlock: [0, .5, 'mp3'], sting: [0, .5, 'mp3'] };
const VOLUME = .6, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = () => Math.random() * 2 - 1;
const files = Object.entries(KIT).flatMap(([k, [n, , type = 'wav']]) => n ? Array.from({ length: n }, (_, i) => `${k}-${i + 1}.${type}`) : [`${k}.${type}`]);
let on = false, ctx, out, last = 0, count = 0, got, ready; const buffers = {}, turn = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

/* browsers keep these files for a week, so when one changes, raise the number after the ? */
const fetchAll = () => got ||= Promise.all(files.map(f => fetch(`media/sound/${f}?2`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)));
/* browsers only allow sound after a press, so this runs on the first one */
function start() {
  if (!on) return; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return ready; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOLUME; const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination);
  return ready = fetchAll().then(L => Promise.all(L.map((a, i) => a && ctx.decodeAudioData(a).then(b => { buffers[files[i].split('.')[0]] = b; }).catch(() => { }))));
}
export function play(name, { rate = 1, vol = 1, wait = 0, pan = 0, n } = {}) {
  if (!on || !ctx || document.hidden) return; const [many, level] = KIT[name], i = n ?? (turn[name] = (turn[name] ?? -1) + 1), b = buffers[many ? `${name}-${i % many + 1}` : name]; if (!b) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol * level; s.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -.6, .6); g.connect(p); p.connect(out); } else g.connect(out); s.start(ctx.currentTime + Math.max(0, wait));
}
/* where in the run this one is: back to the start after a pause */
const next = () => { const now = performance.now(); if (now - last > 900) count = 0; last = now; return count++; };
export const step = n => 1 + Math.min(n, 18) * .035;
/* a tile opens: a tick for each time it doubles, then a tap when it's whole, or a shutter if it's a picture */
export function land(doubles, wait, beat, pan, picture, big) {
  if (!on) return; const n = next(); if (n > 26) return; for (let i = 0; i < Math.min(3, doubles - 1); i++) play('dot', { rate: step(n) + i * .1, vol: .5, wait: wait + i * beat, pan });
  play(big ? 'unlock' : picture ? 'snap' : 'tap', { rate: big ? 1 : step(n), vol: big ? 1 : .8, wait: wait + doubles * beat, pan, n: picture ? n : undefined });
}
/* letters changing: one key a letter, a little faster as it goes */
export function letters(n, wait = 0) { let t = wait; for (let i = 0; i < n; i++) { play('key', { rate: .94 + i * .03, vol: .8, wait: t }); t += .062 - i * .0022; } play('tap', { vol: .7, wait: t + .02, n: 0 }); }
let hovered = 0; export function hover(pan) { const now = performance.now(); if (now - hovered < 45) return; hovered = now; play('tap', { rate: 1 + rnd() * .06, vol: .2, pan }); }

/* the switch: a square on home, and words in the corner of the window everywhere else */
let corner; export const isOn = () => on;
function show() { document.documentElement.classList.toggle('sounding', on); if (corner) corner.textContent = on ? 'Sound on' : 'Sound off'; for (const b of [corner, document.querySelector('[data-id=sound]')]) b?.setAttribute('aria-pressed', on); }
export function toggle() { on = !on; show(); try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch { } if (on) start()?.then(() => play('press')); else ctx?.suspend(); }
export function control(b) {
  if (!b) return; corner = b; show(); b.hidden = false; if (on) fetchAll();
  b.addEventListener('pointerenter', fetchAll, { once: true });
  b.addEventListener('click', toggle);
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, start, { capture: true, passive: true });
}
