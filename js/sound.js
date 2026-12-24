// Interface sounds. It's silent until someone turns it on, and their browser remembers.
//
// Every sound is one Conor picked, licensed from Splice, and has one job. They're trimmed and set to the same loudness, and any with a clear note are tuned to the key of D. They're in media/sound.
// One action makes one sound, and only one plays at a time. A new one takes over and the old one fades out. The hovers are tiny, and they never interrupt anything. Scrolling is a soft speck underneath, and it steps back while another sound plays.
// Nothing is downloaded until the sound is on.

/* each sound and how loud it is */
const KIT = {
  start: .32,   // the first press: the mark comes out from behind the logo. It's the first note of `board`, on its own
  line: .32,    // the second press: the opening line comes out. It's the second note of `board`
  word: .28,    // the word in the opening line changes
  board: .35,   // the board opens. Two soft notes, D then A. Once a visit
  menu: .3,     // a word in the menu
  home: .27,    // the logo
  page: .26,    // a picture or a name opens its page
  go: .42,      // "Make anything"
  hover: .2, 'menu-hover': .2, 'go-hover': .2,       // the pointer reaches a tile, a word in the menu, and "Make anything"
  scroll: .045, // the page moving: one soft speck of sound, over and over
  pick: .34,    // an answer on the contact form
  next: .34,    // Continue, and the email address being copied
  on: .2,       // the sound is turned on
};
const VOLUME = .8, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), files = Object.keys(KIT);
let on = false, ctx, out, got, now = null; const buffers = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

/* the sounds are made ready ahead of time, so the first press already has one. Browsers keep the files for a week, so when one changes, raise the number after the ? */
const load = () => got ||= (async () => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; const d = new O(1, 1, 44100); await Promise.all(files.map(async f => { try { const r = await fetch(`media/sound/${f}.wav?11`); if (r.ok) buffers[f] = await d.decodeAudioData(await r.arrayBuffer()); } catch { } })); })();
/* the reverb, made live. There are four rooms, and each rings twice as long as the one before and spreads wider, the way the tiles double. The four presses that open the site go through them in order: the first is close and dry, and the board opens into the biggest. OPENING is how much of the room each press lets in.
   Everything else plays in the third room, quietly. WET is how much of it you hear, and SEND is how much of each sound goes in. The rooms are soft and dark, so a bright sound needs more to be heard in them, which is why the flutter on the third press gets so much. The small, detailed sounds hardly get any. A sound that's cut short still rings out.
   The rooms are made of noise, but from fixed SEEDS, so they're the same every time. These were picked because D and A ring evenly in them */
const RINGS = [.2, .4, .8, 1.6], WIDE = [.1, .4, .8, 1], SEEDS = [2753, 4887, 1801, 1095], OPENING = [.6, 1.3, 5.5, 1.5], WET = .7, SEND = { go: 1, next: .7, home: 1.2, page: 1.2, scroll: .1 }, LITTLE = .5, rooms = [];
/* one room's echo: noise that dies away. The highs go first and the lows linger, the way air and walls do it, and it swells in instead of starting at once. TOP and FLOOR are where the low-pass starts and ends, in Hz */
const TOP = 4500, FLOOR = 500;
function echo(k, rate, seed = SEEDS[k]) {
  const n = Math.round(RINGS[k] * rate), L = new Float32Array(n), R = new Float32Array(n), wide = WIDE[k], mid = Math.sqrt(1 - wide * wide), fade = Math.exp(-6.9 / n), rise = Math.min(.04, .06 * RINGS[k]) * rate; let s = seed, e = 1, a = 0, l = 0, r = 0, l2 = 0, r2 = 0;
  const dice = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; };
  for (let i = 0; i < n; i++) {
    if (!(i & 63)) a = 1 - Math.exp(-2 * Math.PI * (FLOOR + (TOP - FLOOR) * Math.exp(-5 * i / n)) / rate);
    l += a * (dice() - l); l2 += a * (l - l2); r += a * (dice() - r); r2 += a * (r - r2); const v = e * (i < rise ? Math.sin(i / rise * Math.PI / 2) ** 2 : 1); L[i] = l2 * v; R[i] = (l2 * mid + r2 * wide) * v; e *= fade;
  }
  return [L, R];
}
const room = k => rooms[k] ||= (() => {
  const E = echo(k, ctx.sampleRate), b = ctx.createBuffer(2, E[0].length, ctx.sampleRate), c = ctx.createConvolver(), gap = ctx.createDelay(.1); E.forEach((d, i) => b.getChannelData(i).set(d));
  c.buffer = b; gap.delayTime.value = Math.min(.03, .005 * 2 ** k); gap.connect(c); c.connect(ctx.destination); return gap;
})();
/* browsers only allow sound after a press, so this runs on the first one */
function start() {
  if (!on) return; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return load(); }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOLUME; out.connect(ctx.destination); room(2); return load();
}
/* `along` lets a sound play with the one before it. Only the fourth press of the mark does this, when the word changes back as the board opens. `step` is which of the four opening presses it is */
export function play(name, { vol = 1, wait = 0, pan = 0, along = false, step } = {}) {
  const b = buffers[name]; if (!on || !ctx || document.hidden || !b) return; const at = ctx.currentTime + Math.max(0, wait);
  if (!along && now && now.end > at) { now.g.gain.setTargetAtTime(0, at, .015); now.s.stop(at + .1); }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = vol * KIT[name]; s.connect(g); const w = ctx.createGain(); w.gain.value = VOLUME * (step === undefined ? WET * (SEND[name] ?? LITTLE) : OPENING[step] * (along ? 2 : 1)); g.connect(w); w.connect(room(step ?? 2)); if (step < 3) setTimeout(() => room(step + 1), 250); if (!along) now = { s, g, end: at + b.duration };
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
