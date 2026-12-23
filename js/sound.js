// Interface sounds: tiny clicks and pops that count along with the board. It's silent until someone turns it on, and their browser remembers.
//
// The sounds are listed in KIT. A name with a file under media/sound plays that file. Anything without one is made here, in code, so the site always has a full set.
// To use a recorded sound, add it as media/sound/<name>.mp3 and put its name in FILES.
//
// The sound follows the count. Things that arrive close together make a run, and each one in the run is a little higher and a little quicker than the last. Then the run starts over.

const FILES = [];
const RATE = 44100, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
const make = (s, f) => { const a = new Float32Array(Math.ceil(s * RATE)); for (let i = 0; i < a.length; i++) a[i] = f(i / RATE, i) * Math.min(1, i / 24) * Math.min(1, (a.length - i) / 200); return a; };
const tone = (hz, d) => t => Math.sin(6.2832 * hz * t) * Math.exp(-t / d);
const slide = (a, b, d) => { let p = 0; return t => { p += 6.2832 * (b + (a - b) * Math.exp(-t / d)) / RATE; return Math.sin(p); }; };
const KIT = {
  tap: () => { const a = tone(2350, .006), b = tone(3710, .003); return make(.04, t => .5 * a(t) + .3 * b(t) + .25 * rnd() * Math.exp(-t / .0015)); },
  key: () => { let l = 0; return make(.022, t => { const n = rnd(), h = n - l; l = n; return .5 * h * Math.exp(-t / .003); }); },
  pop: () => { const s = slide(300, 980, .012); return make(.07, t => .7 * s(t) * Math.exp(-t / .016)); },
  press: () => { const s = slide(260, 88, .012); return make(.11, t => .8 * s(t) * Math.exp(-t / .028) + .22 * rnd() * Math.exp(-t / .002)); },
  check: () => { const a = tone(1480, .012), b = tone(2220, .02); return make(.16, t => .45 * a(t) + (t > .058 ? .5 * b(t - .058) : 0)); },
  /* the more detailed one: a quick run of blips that speeds up and lands */
  unlock: () => { const at = [0, .085, .155, .212, .258, .294, .322, .344], hz = [620, 740, 620, 930, 830, 1240, 1110, 1860]; return make(.62, t => { let v = 0; at.forEach((o, i) => { const u = t - o; if (u > 0) v += .3 * Math.sin(6.2832 * hz[i] * u + 1.6 * Math.exp(-u / .01) * Math.sin(6.2832 * hz[i] * 2.01 * u)) * Math.exp(-u / (i === 7 ? .09 : .013)); }); return Math.round(v * 40) / 40 + .02 * rnd() * Math.exp(-Math.abs(t - .34) / .03); }); },
};
/* the call to action. The brass hit from the Brand Brain film goes here */
KIT.sting = KIT.unlock;

let on = false, ctx, out, last = 0, count = 0; const buffers = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

function start() {
  if (!on) return; if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = .32; const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination);
  for (const k in KIT) { const d = KIT[k](), b = ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); buffers[k] = b; }
  for (const k of FILES) fetch(`media/sound/${k}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => ctx.decodeAudioData(a)).then(b => { buffers[k] = b; }).catch(() => { });
}
export function play(name, { rate = 1, vol = 1, wait = 0, pan = 0 } = {}) {
  if (!on || !ctx || ctx.state !== 'running' || document.hidden) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -.6, .6); g.connect(p); p.connect(out); } else g.connect(out); s.start(ctx.currentTime + Math.max(0, wait));
}
/* where in the run this one is: back to the start after a pause */
const next = () => { const now = performance.now(); if (now - last > 900) count = 0; last = now; return count++; };
export const step = n => 1 + Math.min(n, 18) * .045;
/* a tile opens: a tick for each time it doubles, and a pop when it's whole */
export function land(doubles, wait, beat, pan, big) {
  if (!on) return; const n = next(); if (n > 26) return; for (let i = 0; i < Math.min(3, doubles - 1); i++) play('key', { rate: step(n) + i * .12, vol: .35, wait: wait + i * beat, pan });
  play(big ? 'unlock' : 'pop', { rate: big ? 1 : step(n), vol: big ? .8 : .55, wait: wait + doubles * beat, pan });
}
/* letters changing: one key a letter, a little faster as it goes */
export function letters(n, wait = 0) { let t = wait; for (let i = 0; i < n; i++) { play('key', { rate: .9 + i * .04 + rnd() * .05, vol: .6, wait: t }); t += .062 - i * .0022; } play('tap', { vol: .6, wait: t + .02 }); }
let hovered = 0; export function hover(pan) { const now = performance.now(); if (now - hovered < 45) return; hovered = now; play('tap', { rate: .92 + (rnd() + 1) * .09, vol: .16, pan }); }

/* the switch, in the corner of the window */
export function control(b) {
  if (!b) return; const show = () => { b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on); }; show(); b.hidden = false;
  b.addEventListener('click', () => { on = !on; show(); try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch { } if (on) { start(); const go = () => play('check'); ctx?.state === 'running' ? go() : ctx?.resume().then(go); } });
  /* browsers only allow sound after a press, so it wakes on the first one */
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, start, { capture: true, passive: true });
}
export const kit = () => Object.fromEntries(Object.entries(KIT).map(([k, f]) => [k, f()]));
