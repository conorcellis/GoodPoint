// Interface sounds. It's silent until someone turns it on, and their browser remembers.
//
// Every sound is one Conor picked, licensed from Splice, and has one job. They're trimmed and set to the same loudness, and any with a clear note are tuned to the key of D. They're in media/sound.
// One action makes one sound, and only one plays at a time. A new one takes over and the old one fades out. The hovers are tiny, and they never interrupt anything.
// Nothing is downloaded until the sound is on.

/* each sound and how loud it is */
const KIT = {
  start: .5,    // the very first press of the moving mark. It's the first note of `board`, on its own
  press: .45,   // the moving mark on other pages
  word: .4,     // the word in the opening line changes
  board: .6,    // the board opens. Two soft notes, D then A. Once a visit
  menu: .4,     // a word in the menu
  home: .4,     // the logo
  page: .4,     // a picture or a name opens its page
  go: .7,       // "Make anything"
  hover: .2, 'menu-hover': .2, 'go-hover': .25,      // the pointer reaches a tile, a word in the menu, and "Make anything"
  pick: .45,    // an answer on the contact form
  next: .5,     // Continue
  new: .6,      // home has a tile that wasn't there before
  on: .2,       // the sound is turned on
};
const VOLUME = .8, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), files = Object.keys(KIT);
let on = false, ctx, out, got, now = null; const buffers = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

/* the sounds are made ready ahead of time, so the first press already has one. Browsers keep the files for a week, so when one changes, raise the number after the ? */
const load = () => got ||= (async () => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; const d = new O(1, 1, 44100); await Promise.all(files.map(async f => { try { const r = await fetch(`media/sound/${f}.wav?6`); if (r.ok) buffers[f] = await d.decodeAudioData(await r.arrayBuffer()); } catch { } })); })();
/* browsers only allow sound after a press, so this runs on the first one */
function start() {
  if (!on) return; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return load(); }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOLUME; out.connect(ctx.destination); return load();
}
/* `along` lets a sound play with the one before it. Only the third press of the mark does this, when the word changes back as the board opens */
export function play(name, { vol = 1, wait = 0, pan = 0, along = false } = {}) {
  const b = buffers[name]; if (!on || !ctx || document.hidden || !b) return; const at = ctx.currentTime + Math.max(0, wait);
  if (!along && now && now.end > at) { now.g.gain.setTargetAtTime(0, at, .015); now.s.stop(at + .1); }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = vol * KIT[name]; s.connect(g); if (!along) now = { s, g, end: at + b.duration };
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -.5, .5); g.connect(p); p.connect(out); } else g.connect(out); s.start(at);
}

/* the pointer reaching something. It has to be the pointer that moved, not a tile sliding under it. The same tile stays quiet for a second afterwards, and a fast sweep doesn't sound every tile */
let hovered = 0, X = -1, Y = -1; const met = {}; addEventListener('pointermove', e => { X = e.clientX; Y = e.clientY; }, { passive: true });
export function hover(name, id, pan, e) {
  if (e.clientX === X && e.clientY === Y) return; const t = performance.now(), again = t - (met[id] ?? -9999) < 1000; met[id] = t; if (again || t - hovered < 90 || (now && !now.soft && now.end > ctx?.currentTime)) return;
  hovered = t; play(name, { pan }); if (now) now.soft = true;
}

/* the switch: a square on home, and words in the corner of the window everywhere else */
let corner; export const isOn = () => on;
function show() { document.documentElement.classList.toggle('sounding', on); if (corner) corner.textContent = on ? 'Sound on' : 'Sound off'; for (const b of [corner, document.querySelector('[data-id=sound]')]) b?.setAttribute('aria-pressed', on); }
export function toggle() { on = !on; show(); try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch { } if (on) start()?.then(() => play('on')); else ctx?.suspend(); }
export function control(b) {
  if (!b) return; corner = b; show(); b.hidden = false; if (on) load();
  b.addEventListener('pointerenter', load, { once: true });
  b.addEventListener('click', toggle);
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, start, { capture: true, passive: true });
}
