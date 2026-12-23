// Interface sounds: tiny, airy, sci-fi. It's silent until someone turns it on, and their browser remembers.
//
// They're all cut from one recording, the light interface glitches in the Brand Brain film (licensed from Splice), and are in media/sound. None of them has a note or a thud in it.
// Nothing is downloaded until the sound is on.
//
// One thing that happens makes one sound, however many tiles move. A sound never plays over another of its own kind: the new one takes over, and the old one fades out.

/* each sound: how many versions it has, which take turns, how loud it is, and its line. Only one sound plays on a line at a time */
const KIT = { tick: [4, .16, 'small'], press: [0, .4, 'small'], open: [3, .4, 'main'], word: [2, .34, 'main'], go: [0, .5, 'main'], new: [0, .45, 'main'] };
const VOLUME = .6, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const files = Object.entries(KIT).flatMap(([k, [n]]) => n ? Array.from({ length: n }, (_, i) => `${k}-${i + 1}`) : [k]);
let on = false, ctx, out, got, ready; const buffers = {}, turn = {}, lines = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

/* browsers keep these files for a week, so when one changes, raise the number after the ? */
const fetchAll = () => got ||= Promise.all(files.map(f => fetch(`media/sound/${f}.wav?3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)));
/* browsers only allow sound after a press, so this runs on the first one */
function start() {
  if (!on) return; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return ready; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOLUME; out.connect(ctx.destination);
  return ready = fetchAll().then(L => Promise.all(L.map((a, i) => a && ctx.decodeAudioData(a).then(b => { buffers[files[i]] = b; }).catch(() => { }))));
}
export function play(name, { vol = 1, wait = 0, pan = 0 } = {}) {
  if (!on || !ctx || document.hidden) return; const [many, level, line] = KIT[name], i = turn[name] = (turn[name] ?? -1) + 1, b = buffers[many ? `${name}-${i % many + 1}` : name]; if (!b) return;
  const at = ctx.currentTime + Math.max(0, wait), was = lines[line]; if (was && was.end > at) { was.g.gain.setTargetAtTime(0, at, .012); was.s.stop(at + .08); }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = vol * level; s.connect(g); lines[line] = { s, g, end: at + b.duration, long: name === 'go' };
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -.6, .6); g.connect(p); p.connect(out); } else g.connect(out); s.start(at);
}
/* tiles opening. The first one speaks for all that open with it, and they stay quiet while the call to action is still sounding */
let opened = 0; export function open(wait, fresh) { const now = performance.now(); if (fresh) { opened = now + wait * 1000; return play('new', { wait }); } if (now - opened < 450 || lines.main?.long && lines.main.end > ctx?.currentTime) return; opened = now; play('open', { wait }); }
/* the pointer crossing tiles: the quietest one. The same tile is silent for a while after it has sounded, and a fast sweep only ticks now and then */
let hovered = 0; const seen = {}; export function hover(id, pan) { const now = performance.now(), again = now - (seen[id] || -9999) < 1500; seen[id] = now; if (again || now - hovered < 110) return; hovered = now; play('tick', { pan }); }

/* the switch: a square on home, and words in the corner of the window everywhere else */
let corner; export const isOn = () => on;
function show() { document.documentElement.classList.toggle('sounding', on); if (corner) corner.textContent = on ? 'Sound on' : 'Sound off'; for (const b of [corner, document.querySelector('[data-id=sound]')]) b?.setAttribute('aria-pressed', on); }
export function toggle() { on = !on; show(); try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch { } if (on) start()?.then(() => play('word')); else ctx?.suspend(); }
export function control(b) {
  if (!b) return; corner = b; show(); b.hidden = false; if (on) fetchAll();
  b.addEventListener('pointerenter', fetchAll, { once: true });
  b.addEventListener('click', toggle);
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, start, { capture: true, passive: true });
}
