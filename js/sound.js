// Interface sounds. It's silent until someone turns it on, and their browser remembers.
//
// Every sound is one Conor picked, licensed from Splice, and has one job. They're trimmed and set to the same loudness, and any with a clear note are tuned to the key of D. They're in media/sound.
// One action makes one sound, and only one plays at a time. A new one takes over and the old one fades out. The hovers are tiny, and they never interrupt anything. Scrolling is a faint texture underneath, and steps back while another sound plays.
// Nothing is downloaded until the sound is on.

/* each sound and how loud it is */
const KIT = {
  start: .5,    // the first press: the mark comes out from behind the logo. It's the first note of `board`, on its own
  line: .5,     // the second press: the opening line comes out. It's the second note of `board`
  word: .4,     // the word in the opening line changes
  board: .6,    // the board opens. Two soft notes, D then A. Once a visit
  menu: .4,     // a word in the menu
  home: .4,     // the logo
  page: .4,     // a picture or a name opens its page
  go: .7,       // "Make anything"
  hover: .2, 'menu-hover': .2, 'go-hover': .25,      // the pointer reaches a tile, a word in the menu, and "Make anything"
  scroll: .22,  // the page moving. Not played whole: see `moved`
  pick: .45,    // an answer on the contact form
  next: .5,     // Continue, and the email address being copied
  on: .2,       // the sound is turned on
};
const VOLUME = .8, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), files = Object.keys(KIT);
let on = false, ctx, out, got, now = null; const buffers = {};
try { on = localStorage.getItem('gp-sound') === 'on'; } catch { }

/* the sounds are made ready ahead of time, so the first press already has one. Browsers keep the files for a week, so when one changes, raise the number after the ? */
const load = () => got ||= (async () => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; const d = new O(1, 1, 44100); await Promise.all(files.map(async f => { try { const r = await fetch(`media/sound/${f}.wav?7`); if (r.ok) buffers[f] = await d.decodeAudioData(await r.arrayBuffer()); } catch { } })); })();
/* browsers only allow sound after a press, so this runs on the first one */
function start() {
  if (!on) return; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return load(); }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOLUME; out.connect(ctx.destination); return load();
}
/* `along` lets a sound play with the one before it. Only the fourth press of the mark does this, when the word changes back as the board opens */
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

/* scrolling. Every GRAIN pixels of page that go by let out one tiny piece of `scroll`, so slow reading is a faint tick of air and a fast flick runs together into a shimmer. Faster is also brighter, a touch higher, and slightly louder. Scrolling back up sits a little lower.
   Only a person's scrolling makes a sound: `moved` is called when the site itself jumps to a new place on a page */
const GRAIN = 44; let Y0 = 0, T0 = 0, speed = 0, travel = 0, due = 0, air;
export const moved = y => { Y0 = y; travel = 0; };
function scrolled() {
  const y = clamp(scrollY, 0, document.documentElement.scrollHeight - innerHeight), t = performance.now(), d = y - Y0, gap = t - T0; Y0 = y; T0 = t;
  if (gap > 160) speed = 0; speed += (Math.abs(d) / clamp(gap, 8, 60) * 1000 - speed) * .3; travel += Math.abs(d); const n = Math.min(2, Math.floor(travel / GRAIN)); if (n) travel %= GRAIN;
  const b = buffers.scroll; if (!n || !on || !b || document.hidden || ctx?.state !== 'running') return; const c = ctx.currentTime, k = Math.min(1, speed / 3000), under = now && !now.soft && now.end > c ? .3 : 1;
  if (!air) { air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.Q.value = .3; air.frequency.value = 5000; air.connect(out); } air.frequency.setTargetAtTime(5000 + 9000 * k, c, .06);
  for (let i = 0; i < n; i++) {
    const at = due = Math.max(c + .015 + i * .008, due + .02); if (at > c + .07) { due = at - .02; break; }      // never more than 50 a second, and never a queue
    const s = ctx.createBufferSource(), g = ctx.createGain(), len = .07 + Math.random() * .04, top = KIT.scroll * under * (.7 + .3 * k) * (.7 + Math.random() * .3); s.buffer = b; s.playbackRate.value = 2 ** (((d < 0 ? -2 : 0) + 2 * k + Math.random() * .6 - .3) / 12);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(top, at + len * .4); g.gain.linearRampToValueAtTime(0, at + len); s.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.random() * .6 - .3; g.connect(p); p.connect(air); } else g.connect(air); s.start(at, Math.random() * (b.duration - .16)); s.stop(at + len + .01);
  }
}

/* the switch is a square on home */
export const isOn = () => on;
function show() { document.documentElement.classList.toggle('sounding', on); document.querySelector('[data-id=sound]')?.setAttribute('aria-pressed', on); }
export function toggle() { on = !on; show(); try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch { } if (on) start()?.then(() => play('on')); else ctx?.suspend(); }
export function control() {
  show(); if (on) load(); addEventListener('scroll', scrolled, { passive: true }); addEventListener('pointerover', e => { if (e.target.closest?.('[data-id=sound]')) load(); }, { passive: true });
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, start, { capture: true, passive: true });
}
