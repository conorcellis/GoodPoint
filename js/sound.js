// Interface sounds. It's silent until someone turns it on, and their browser remembers.
//
// Every sound is one Conor picked, licensed from Splice, and has one job. They're trimmed and set to the same loudness, and any with a clear note are tuned to the key of D. They're in media/sound.
// One action makes one sound, and only one plays at a time. A new one takes over and the old one fades out. The hovers are tiny, and they never interrupt anything. Scrolling is a soft speck underneath, and it steps back while another sound plays.
// Nothing is downloaded until the sound is on.

/* each sound and how loud it is. They're set by how loud they seem, in steps: "Make anything" and the board opening on top, then every click about 3 dB under, small details 2 more, and the hovers 4 more again. The scroll is far below */
const KIT = {
  start: .33,   // the first press: the mark comes out from behind the logo. It's the first note of `board`, on its own
  line: .32,    // the second press: the opening line comes out. It's the second note of `board`
  word: .2,     // the word in the opening line changes
  board: .38,   // the board opens. Two soft notes, D then A. Once a visit
  menu: .41,    // a word in the menu
  home: .3,     // the logo
  page: .28,    // a picture or a name opens its page
  go: .46,      // "Make anything"
  hover: .14, 'menu-hover': .14, 'go-hover': .16,      // the pointer reaches a tile, a word in the menu, and "Make anything"
  scroll: .045, // the page moving: one soft speck of sound, over and over
  pick: .22,    // an answer on the contact form
  next: .27,    // Continue, and the email address being copied
  on: .15,      // the sound is turned on
};
const VOLUME = .8, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), files = Object.keys(KIT);
let on = false, ctx, out, got, now = null; const buffers = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

/* the sounds are made ready ahead of time, so the first press already has one. Browsers keep the files for a week, so when one changes, raise the number after the ? */
const load = () => got ||= (async () => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; const d = new O(1, 1, 44100); await Promise.all(files.map(async f => { try { const r = await fetch(`media/sound/${f}.wav?11`); if (r.ok) buffers[f] = await d.decodeAudioData(await r.arrayBuffer()); } catch { } })); })();
/* browsers only allow sound after a press, so this runs on the first one */
function start() {
  if (!on) return; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return load(); }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOLUME; out.connect(ctx.destination); return load();
}
/* `along` lets a sound play with the one before it. Only the fourth press of the mark does this, when the word changes back as the board opens. */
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

/* scrolling. One soft speck, cut from `hover`, that repeats, closer together the faster the page moves: about 2 a second when reading, 5 at an ordinary scroll, 14 at a hard flick, and never more than 20. `beat` runs from one to the next.
   Only a person's scrolling makes a sound: `moved` is called when the site itself jumps to a new place on a page */
const MOST = 20, HALF = 2150; let Y0 = 0, T0 = 0, speed = 0, beat = 0;      // HALF is the speed, in pixels a second, that gives half of MOST
export const moved = y => { Y0 = y; };
function scrolled() {
  const y = clamp(scrollY, 0, document.documentElement.scrollHeight - innerHeight), t = performance.now(), d = Math.abs(y - Y0), rest = t - T0 > 160, dt = rest ? .05 : Math.max(.004, (t - T0) / 1000); Y0 = y; T0 = t; if (!d) return;
  if (rest) { speed = d / dt; beat = .7; } speed += (d / dt - speed) * .25; const was = beat; beat += MOST * speed / (speed + HALF) * dt; if (beat < 1) return;
  const late = clamp((1 - was) / (beat - was), 0, 1) * Math.min(dt, .03); beat %= 1; if (ctx?.state !== 'running') return;      // where in the frame it falls, so they stay even
  play('scroll', { vol: now && !now.soft && now.end > ctx.currentTime ? .3 : 1, wait: .004 + late, along: true });
}

/* the switch is a square on home */
export const isOn = () => on;
function show() { document.documentElement.classList.toggle('sounding', on); document.querySelector('[data-id=sound]')?.setAttribute('aria-pressed', on); }
export function toggle() { on = !on; show(); try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch { } if (on) start()?.then(() => play('on')); else ctx?.suspend(); }
export function control() {
  show(); if (on) load(); addEventListener('scroll', scrolled, { passive: true }); addEventListener('pointerover', e => { if (e.target.closest?.('[data-id=sound]')) load(); }, { passive: true });
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, start, { capture: true, passive: true });
}
