// A carousel of short clips that turns by itself. Clips come forward clear and large, then go small, pale and soft as they move
// away, and each one melts into another clip when it ends. A sideways drag or swipe spins it.
// Use: carousel(canvasElement, [{ src, d, x, y, g }], { look, words, middle, scroll }). d is the length in seconds, x and y say where the
// subject sits (0 to 1), and clips that share a g are never on screen together. look is 'arch', a row that rides over a shallow arch and
// fills the canvas from the top, given arch() = { top, h, drop }; 'ring', which circles the text, 'arc', a ring
// seen from above that turns in the space under a headline, 'band', a staggered row of clips that drifts sideways, or
// 'ribbon', a row that glides past. words() returns the height of the text in pixels; middle() the centre line of the ribbon;
// scroll() the page's scroll position, so scrolling spins it faster.
// Returns a handle: pick(x) finds a window near x that is free to leave the row, and guest = { i, kx, ky, kh, to } takes window i toward
// to (centre and size, in the canvas's own pixels), by kx sideways and in width, ky up and down, kh in height. A guest is drawn above the headline.
// shown() lists the stills of the clips now on screen, [{ img, x }], left to right in no particular order.

const VS = `#version 300 es
in vec2 a; uniform vec4 box; uniform vec2 res; out vec2 px;
void main(){ px = mix(box.xy, box.zw, a); gl_Position = vec4(px / res * 2. - 1., 0, 1); gl_Position.y *= -1.; }`;

const FS = `#version 300 es
precision highp float;
in vec2 px; out vec4 o;
uniform sampler2D vid, vid2, under; uniform vec2 res, c, h, foc, foc2, rot; uniform float r, rim, show, melt, haze, ar, ar2, zoom, seed, time, dpr;
float box(vec2 p){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
vec3 look(sampler2D v, vec2 p, float lod, float ar, vec2 foc){   // the clip, filling the pane around its subject
  vec2 s = h * 2.; vec2 im = s.x / s.y > ar ? vec2(s.x, s.x / ar) : vec2(s.y * ar, s.y); im *= zoom;
  vec2 org = clamp(foc * im - h, vec2(0), im - s), uv = (p + h + org) / im;
  vec3 a = textureLod(v, uv, lod).rgb; if (lod < .05) return a;
  float e = exp2(lod) * .6; vec2 t = e / vec2(textureSize(v, 0));
  return (a * 2. + textureLod(v, uv + t * vec2(1,.4), lod).rgb + textureLod(v, uv + t * vec2(-.4,1), lod).rgb + textureLod(v, uv - t * vec2(1,.4), lod).rgb + textureLod(v, uv - t * vec2(-.4,1), lod).rgb) / 6.;
}
float turn;                                                // how far this spot has melted into the next clip
vec3 film(vec2 p, float lod){
  if (turn <= 0.) return look(vid, p, lod, ar, foc);
  vec3 b = look(vid2, p, lod + (1. - melt) * 3., ar2, foc2); return turn >= 1. ? b : mix(look(vid, p, lod + melt * 3., ar, foc), b, turn);
}
vec3 below(vec2 p){ vec2 u = p / res; u.y = 1. - u.y; return texture(under, u).rgb; }
void main(){
  vec2 w = px - c, p = vec2(dot(w, rot), dot(w, vec2(-rot.y, rot.x))); mat2 out_ = mat2(rot.x, rot.y, -rot.y, rot.x); float d = box(p);
  vec3 bg = below(px);
  float shade = max(exp(-max(box(p - vec2(rot.y, rot.x) * 14. * dpr), 0.) / (24. * dpr)) - .07, 0.) * .10 * (1. - haze);   // the shadow it throws
  float e = .75 * dpr; vec2 n = normalize(vec2(box(p + vec2(e,0)) - box(p - vec2(e,0)), box(p + vec2(0,e)) - box(p - vec2(0,e))) + 1e-5);
  float t = clamp(-d / rim, 0., 1.), k = 1. - t, bend = k * k;   // a rounded bevel: flat in the middle, curving toward the lip
  // dissolve: a slow cloud decides which part arrives first
  float cloud = noise(p / (170. * dpr) + seed + time * .05) * .65 + noise(p / (62. * dpr) - seed) * .35;
  float on = smoothstep(0., 1., clamp(show * 1.9 - cloud * .9, 0., 1.)), lod = (1. - smoothstep(.0, .8, show)) * 4. + haze * 2.6;
  turn = melt <= 0. ? 0. : smoothstep(0., 1., clamp(melt * 1.9 - cloud * .9, 0., 1.));
  // the lens: toward the lip the glass looks further in, so the picture stretches and curves round the edge, and the colours part
  vec2 q = n * bend * rim * .46, qw = out_ * q; float soft = lod + bend * .5;   // .46 keeps the squeeze gentler than the slope of the bevel, so the picture never folds back on itself
  vec3 im; im.r = film(p - q * .95, soft).r; im.g = film(p - q, soft).g; im.b = film(p - q * 1.05, soft).b;
  vec3 gl = vec3(0); for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; gl += below(px - qw * 1.4 + vec2(cos(a), sin(a)) * bend * 4. * dpr); } gl /= 5.;
  vec3 col = mix(gl, im, mix(.82, 1., smoothstep(0., .2, t)));
  // light: a sharp bright line on the lip toward the upper left, a softer one opposite, a sheen across the bevel, and a dark seam inside it
  float up = dot(out_ * n, normalize(vec2(-.55, -.83))), lip = smoothstep(0., .035, t) * (1. - smoothstep(.035, .16, t)), bev = (1. - smoothstep(.05, .9, t)) * smoothstep(0., .05, t);
  col += lip * (pow(max(up, 0.), 2.) * .85 + pow(max(-up, 0.), 3.) * .45) + bev * (pow(max(up, 0.), 1.5) * .16 + .04);
  col *= 1. - smoothstep(.55, .85, t) * (1. - smoothstep(.85, 1., t)) * .1 * (1. - abs(up));
  col *= 1. - (1. - smoothstep(0., .04, t)) * .12;
  float in_ = clamp(.5 - d / (1.2 * dpr), 0., 1.);
  o = vec4(mix(bg * (1. - shade * show * show * (1. - in_)), col, in_ * on * (1. - haze)), 1);
}`;

const COPY = `#version 300 es
precision highp float; in vec2 px; out vec4 o; uniform sampler2D under; uniform vec2 res;
void main(){ vec2 u = px / res; u.y = 1. - u.y; o = texture(under, u); }`;

export function carousel(cv, clips, opt = {}) {
  /* the videos sit in a 1px, invisible bin on the page. If none can play after a while (an iPhone in Low Power Mode will not
     play video on its own), the page gets opt.fail and shows the still pile of clips instead */
  let everOk = false, entered = false; const bin = document.createElement('div'), later = [], born = performance.now();
  bin.setAttribute('aria-hidden', 'true'); bin.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1';
  document.body.appendChild(bin); let armed = false;
  const arm = () => { if (armed) return; armed = true; setTimeout(() => { if (!everOk) { bin.remove(); opt.fail?.(); } }, 7000); };   // the seven seconds count from when the clips are first on screen, so a page opened in a background tab is not given up on
  /* an iPhone in Low Power Mode won't start video by itself, but will once someone taps; the first tap anywhere starts the clips on show */
  const wake = () => { for (const q of slots.flatMap(s => [s.a, s.b])) if (q && !q.gone && q.v.paused && !q.v.ended) q.v.play().catch(() => { }); for (const q of ready) if (q.v.readyState < 2) q.v.play().then(() => { if (!q.t) q.v.pause(); }, () => { }); };
  for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true });
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl || !clips.length) return false;
  const ground = opt.ground || [.996, .996, .996];
  const prog = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const glass = prog(FS), copy = prog(COPY);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const tex = (min = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const api = { guest: null }; let row = [], over = null, ox = null;
  let W = 0, H = 0, D = 1, Q = 1; const A = tex(), B = tex(), fb = gl.createFramebuffer();
  const front = opt.look !== 'ribbon' && opt.front || null, fx = front?.getContext('2d');
  function fit() {
    D = Math.min(devicePixelRatio || 1, 2) * Q; const w = Math.round(cv.clientWidth * D), h = Math.round(cv.clientHeight * D); if (w === W && h === H || !w) return false;
    W = cv.width = w; H = cv.height = h; for (const t of [A, B]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A, 0); return true;
  }

  // ---- the clips
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), deck = [], ready = [], slots = [];
  const L = opt.look || 'ring', ring = L === 'ring' || L === 'arc', arc = L === 'arc', arch = L === 'arch', band = L === 'band' || arch, SHAPE = [.68, .8, .5625, .74, .92, .62, .8, .6], GROW = [1, .84, .95, .78, .74, 1, .78, .92], MELT = 1.7;
  const live = () => [...ready, ...slots.flatMap(s => [s.a, s.b])].filter(Boolean);
  function deal() {                                                           // every clip gets its turn; one that has to wait, because its twin is showing, goes to the front of the line
    const shuffled = () => clips.filter(c => !deck.includes(c)).map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const free = c => !live().some(p => p.clip === c || (c.g && p.clip.g === c.g)); let i = deck.findIndex(free);
    if (i < 0) { deck.push(...shuffled()); i = deck.findIndex(free); }
    if (i < 0) i = deck.findIndex(c => !shown(c));                            // short of clips: at least nothing that is already on screen
    return deck.splice(Math.max(0, i), 1)[0];
  }
  function load() {                                                           // fetch the next clip before it is needed
    const clip = deal(), v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, preload: 'auto' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    const q = { clip, v, ok: false }; v.onloadeddata = () => { q.ok = everOk = true; if (!q.t) { v.pause(); v.currentTime = 0; } }; v.onerror = () => { q.bad = true; };
    if (clip.still) { const im = new Image(); im.onload = () => { q.img = im; q.ok = everOk = true; }; im.src = clip.still; }   // a still frame, so the ring is never empty while a clip can't play
    bin.appendChild(v);                                                       // iPhones only decode a video that is on the page and has been asked to play, so each one waits, unseen, in the bin
    const get = () => (clip.file ??= fetch(clip.src).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => URL.createObjectURL(b))).then(u => { v.src = u; v.play().catch(() => { }); }, () => { clip.file = null; setTimeout(() => { q.bad = true; }, 1500); });
    entered ? get() : later.push(get); return q;                              // until the ring is in, the stills get the whole connection
  }
  const shown = c => slots.some(s => [s.a, s.b].some(p => p && (p.clip === c || (c.g && p.clip.g === c.g))));   // the clip, or its twin, is in a window now
  function start(first) {
    let i = ready.findIndex(q => q.ok && !shown(q.clip)); if (i < 0) i = ready.findIndex(q => q.ok); if (i < 0) return null; const q = ready.splice(i, 1)[0];
    q.t = tex(gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([240, 240, 240, 255]));
    q.fresh = true; q.left = Math.max(1.2, Math.min(q.clip.d - MELT - .1, first ? rnd(2.4, 8) : rnd(5, 8))); q.v.play().catch(() => { });
    if (q.v.requestVideoFrameCallback) { const tick = () => { q.fresh = true; if (!q.gone) q.v.requestVideoFrameCallback(tick); }; q.v.requestVideoFrameCallback(tick); } else q.always = true;
    return q;
  }
  function stop(q) { q.gone = true; q.v.pause(); q.v.removeAttribute('src'); q.v.load(); q.v.remove(); gl.deleteTexture(q.t); }
  function picture(q) {                                                       // the newest frame, if there is one; the still until the clip plays
    gl.bindTexture(gl.TEXTURE_2D, q.t);
    if (q.v.readyState < 2 || q.v.paused && q.img && !q.played) { if (q.img && !q.still) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q.img); gl.generateMipmap(gl.TEXTURE_2D); q.still = true; q.ar = q.img.naturalWidth / q.img.naturalHeight; } catch { } } return; }
    if (!q.v.paused) q.played = true; if (!(q.fresh || q.always)) return;
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q.v); gl.generateMipmap(gl.TEXTURE_2D); q.fresh = false; q.ar = q.v.videoWidth / q.v.videoHeight; } catch { }
  }
  const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x)), mix = (a, b, t) => a + (b - a) * t;

  // ---- where they go. spot(i) gives centre, size, haze (0 clear, 1 gone) and depth (1 nearest) for each slot
  let far = 0;                                                                // how far it has travelled, in slots
  const small = () => cv.clientWidth < 700, N = arc ? (small() ? 8 : 11) : band ? (small() ? 7 : 10) : ring ? (small() ? 10 : 9) : (small() ? 6 : 8);
  const LIFT = [-.13, .1, -.03, .15, -.1, .06, -.15, .09, -.05, .12], TALL = [.62, .5, .7, .46, .58, .66, .5, .56, .68, .52];   // the band's rise and height, clip by clip
  /* the band is one row, the same gap between every pair of windows: each slot's width is fixed, so the row's length L is too */
  let lay = null;
  const band_ = () => {
    const w = cv.clientWidth, bh = arch ? opt.arch().h : opt.middle?.()[1] || 300, key = w + '|' + bh; if (lay?.key === key) return lay;
    const G = Math.max(14, Math.min(30, w * .02)), hs = [], ws = [], at = []; let L = 0;
    for (let i = 0; i < N; i++) { const hh = arch ? bh : Math.min(bh * TALL[i % 10] * 1.32, small() ? w * .62 / SHAPE[i % 8] : 1e9); hs.push(hh); ws.push(hh * SHAPE[i % 8]); at.push(L + ws[i] / 2); L += ws[i] + G; }
    return lay = { key, hs, ws, at, L };
  }, bandGap = () => band_().L / N, arcRx = () => small() ? cv.clientWidth * .58 : Math.min(cv.clientWidth * .4, 820);
  function spot(i) {
    const w = cv.clientWidth, h = cv.clientHeight, bob = Math.sin(now * .45 + i * 2.1) * 5, word = opt.words?.() || 120;
    if (arc) {
      /* the arc: a ring lying in the space under the headline, seen from a little above. Near panes come round low, large and
         clear; far ones pass behind them, higher, small and pale */
      const [cy, bh] = opt.middle?.() || [h * .65, h * .5], a = (i + far) / N * Math.PI * 2, z = Math.sin(a), near = (z + 1) / 2;
      const big = Math.min(bh * (small() ? .66 : .8), w * (small() ? .66 : .3)), hh = big * GROW[i % 8] * mix(.4, 1, near ** 1.2), ry = Math.max(bh * .5 - big * .46, bh * .12);
      return { x: w / 2 + Math.cos(a) * arcRx(), y: cy + z * ry + bob, w: hh * SHAPE[i % 8], h: hh, haze: .82 * (1 - near) ** 1.05, z, tilt: -Math.cos(a) * .035 * near };
    }
    if (arch) {
      /* the arch: one row of clips of the same height riding over the top of a very large wheel, each leaning with the curve */
      const { top, h: hh, drop } = opt.arch(), B = band_(), X = (((B.at[i] - far * B.L / N) % B.L) + B.L) % B.L - B.L / 2, R = (w / 2) ** 2 / (2 * drop), a = X / (R - hh * .8), t = Math.abs(X) / (w / 2);
      return { x: w / 2 + Math.sin(a) * (R - hh / 2), y: top + R - Math.cos(a) * (R - hh / 2), w: hh * SHAPE[i % 8], h: hh, haze: ease((t - .8) / .7) * .5, z: -t, tilt: a };
    }
    if (band) {
      /* the band: clips of different heights at different rises, all clear, drifting sideways and fading only at the edges */
      const [cy, bh] = opt.middle?.() || [h * .65, h * .5], B = band_(), k = i % 10, hh = B.hs[i];
      const X = (((B.at[i] - far * B.L / N) % B.L) + B.L) % B.L - B.L / 2, t = Math.abs(X) / (w / 2);
      const y = Math.max(cy - bh / 2 + hh / 2 + 6, Math.min(cy + bh / 2 - hh / 2, cy + LIFT[k] * bh * .95 + bob * 1.4));   // never up into the headline
      return { x: w / 2 + X, y, w: hh * SHAPE[i % 8], h: hh, haze: ease((t - .72) / .5) * .8, z: -t + (k % 3) * .01, tilt: 0 };
    }
    if (ring) {
      const a = (i + far) / N * Math.PI * 2, z = Math.sin(a), near = (z + 1) / 2;
      if (opt.front && !small()) {
        /* the orbit: a tilted ring of larger panes; the far ones pass behind the statement, the near ones in front of it (drawn again on opt.front) */
        const big = Math.min(h * .42, w * .25, 540), rx = Math.max(Math.min(w * .44, 900), (opt.span?.() || 0) / 2 + big * .16), up = word * .3 + big * .52, T = -.13;
        const fx = Math.cos(a) * rx, fy = z * up + bob, hh = big * GROW[i % 8] * mix(.46, 1, near);
        return { x: w / 2 + fx * Math.cos(T) - fy * Math.sin(T), y: h / 2 + fx * Math.sin(T) + fy * Math.cos(T), w: Math.min(hh * SHAPE[i % 8], w * .5) * mix(.86, 1, Math.abs(z)), h: hh, haze: .8 * (1 - near) ** 1.1, z, tilt: -Math.cos(a) * z * .05 + T * .25 };
      }
      const room = h / 2 - word / 2, big = Math.min(room - 62, w * (small() ? .62 : .3), 430);
      /* the ring is always wide enough that the panes at its sides pass beside the statement, never over it */
      const rx = small() ? w * .98 : Math.max(Math.min(w * .43, 860), (opt.span?.() || 0) / 2 + big * .3 + 40), hh = big * GROW[i % 8] * mix(.5, 1, near), up = word / 2 + 36 + big / 2;
      return { x: w / 2 + Math.cos(a) * rx, y: h / 2 + z * up * (z < 0 ? .98 : 1) + bob, w: Math.min(hh * SHAPE[i % 8], w * .5) * mix(.86, 1, Math.abs(z)), h: hh, haze: .74 * (1 - near) ** 1.15, z, tilt: -Math.cos(a) * z * .05 };
    }
    const big = opt.middle?.()[1] || h * .5, gap = Math.max(big * .74, w / (N - 2.4)), x = ((i + .5 - far) % N + N) % N - N / 2, off = x * gap / (w / 2), t = Math.abs(off), hh = big * GROW[i % 8] * mix(1, .7, Math.min(1, t));
    return { x: w / 2 + x * gap, y: (opt.middle?.()[0] || h * .4) + t * t * big * .1 + bob, w: hh * SHAPE[i % 8], h: hh, haze: ease((t - .25) / .85) * .86, z: -t, tilt: off * .045 };
  }

  // ---- a sideways drag or swipe spins it
  let grip = null, push = 0, spin = 0; const PACE = arc ? N / 70 : band ? .16 : ring ? N / 78 : .13;       // slots a second; one turn of the ring takes 78 seconds
  const slotsPer = dx => -dx / (arc ? arcRx() * Math.PI * 2 / N : band ? bandGap() : ring ? (small() ? cv.clientWidth * .98 : Math.min(cv.clientWidth * .43, 860)) * Math.PI * 2 / N : Math.max((opt.middle?.()[1] || 300) * .74, cv.clientWidth / (N - 2.4)));
  cv.addEventListener('pointerdown', e => { if (e.button) return; const b = cv.getBoundingClientRect(); grip = { x: e.clientX, t: performance.now(), back: ring && e.clientY - b.top < b.height / 2 ? -1 : 1 }; push = spin = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('held'); });
  cv.addEventListener('pointermove', e => { if (!grip) return; const t = performance.now(), d = slotsPer(e.clientX - grip.x) * grip.back, dt = Math.max(8, t - grip.t) / 1000; far += d; push += (d / dt - push) * .4; grip.x = e.clientX; grip.t = t; });
  const letGo = () => { if (!grip) return; spin = performance.now() - grip.t < 90 ? Math.max(-5, Math.min(5, push)) : 0; grip = null; cv.classList.remove('held'); };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);

  let last = 0, slow = 0, seen = 0, lifts = 0, now = 0, on = false, pace = 0, rush = 0, lastY = opt.scroll?.() ?? 0;
  function frame(ms) {
    if (!on) return; requestAnimationFrame(frame); fit(); if (!W) return; const dt = Math.min(.1, Math.max(0, ms / 1000 - last)); last = ms / 1000; now += dt;
    if (seen++ > 40) { slow += ((dt > .04) - slow) * .02; if (slow > .6 && Q > .45) { Q *= .78; slow = seen = 0; } else if (Q < 1 && slow < .02 && seen > 240 && lifts < 3) { Q = Math.min(1, Q / .78); lifts++; seen = 0; } }   // a machine that can't keep up gets fewer pixels, and gets them back if it was only a slow spell
    for (let i = ready.length; i--;) if (ready[i].bad) ready.splice(i, 1); while (ready.length < (entered ? 3 : N + 2)) ready.push(load());
    spin *= Math.exp(-dt * 1.3); pace += ((grip ? 0 : PACE) - pace) * Math.min(1, dt * 1.6);
    // scrolling spins it faster, the way it is already turning when you scroll down and backward when you scroll up, then it eases back to its own pace
    const y = opt.scroll?.() ?? 0, vy = dt > 0 && seen > 1 ? (y - lastY) / dt : 0; lastY = y;
    rush += (Math.max(-4, Math.min(4, vy * (ring ? .0032 : .002))) - rush) * Math.min(1, dt * (Math.abs(vy) > 1 ? 7 : 1.8));
    far += (pace + spin + rush) * dt;
    while (slots.length < N) slots.push({ a: null, b: null, melt: 0, show: 0, seed: rnd(50) });
    const spots = slots.map((s, i) => ({ s, i, ...spot(i) })).sort((a, b) => a.z - b.z), shown = p => p.x + p.w / 2 > -40 && p.x - p.w / 2 < cv.clientWidth + 40;
    /* the opening: wait (up to two seconds) until every pane has at least its still, then bring the whole ring in at once,
       sweeping left to right; only then start downloading the videos, which take over from the stills as they play */
    if (!entered && (ready.filter(q => q.ok).length >= N || performance.now() - born > 2000)) {
      entered = true; [...spots].sort((a, b) => a.x - b.x).forEach((p, k) => { if (!p.s.a) { p.s.a = start(true); if (p.s.a) p.s.show = -k * .045; } });
      later.splice(0).forEach(f => f()); opt.onIn?.();
    }
    for (const p of [...spots].reverse()) {                                    // the nearest are filled first
      const s = p.s, near = !band || Math.abs(p.x - cv.clientWidth / 2) < cv.clientWidth / 2 + p.w * 1.2;   // the band only fills the windows on or near the screen
      if (!near) { if (s.a) { stop(s.a); if (s.b) stop(s.b); s.a = s.b = null; s.melt = 0; } continue; }
      if (!s.a) { if (entered) { s.a = start(true); if (s.a) s.show = 0; } continue; }
      if (s.a.ar) s.show = Math.min(1, s.show + dt / .9); s.a.left -= dt;
      if (!s.b && s.a.left < 0) s.b = start(); if (s.b?.ar && (s.melt += dt / MELT) >= 1) { stop(s.a); s.a = s.b; s.b = null; s.melt = 0; }
    }

    row = spots;
    const G = api.guest, g = G && spots.find(p => p.i === G.i && p.s.a?.ar) || null;                     // the window that has left the row, on its way to somewhere else
    if (g) {
      g.x = mix(g.x, G.to.x, G.kx); g.w = mix(g.w, G.to.w, G.kx); g.y = mix(g.y, G.to.y, G.ky); g.h = mix(g.h, G.to.h, G.kh); g.haze *= 1 - G.kx; g.tilt *= 1 - G.kx; g.show = 1;
      if (!g.s.b) g.s.a.left = Math.max(g.s.a.left, .4); spots.push(spots.splice(spots.indexOf(g), 1)[0]);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
    gl.useProgram(glass.p); const u = glass.u; gl.uniform1i(u.vid, 0); gl.uniform1i(u.under, 1); gl.uniform1i(u.vid2, 2); gl.uniform2f(u.res, W, H); gl.uniform1f(u.time, now % 1000); gl.uniform1f(u.dpr, D);
    for (const p of spots) {
      const { a, b, show, melt, seed } = p.s; if (!a || (!shown(p) && a.ar && (!b || b.ar))) continue;
      gl.activeTexture(gl.TEXTURE2); if (b) picture(b); else gl.bindTexture(gl.TEXTURE_2D, a.t); gl.activeTexture(gl.TEXTURE0); picture(a); if (!a.ar || show <= 0) continue;
      const s = .9 + .1 * ease(show), cx = p.x * D, cy = p.y * D, hw = p.w / 2 * s * D, hh = p.h / 2 * s * D, least = Math.min(hw, hh), ca = Math.cos(p.tilt), sa = Math.sin(p.tilt), ex = hw * ca + hh * Math.abs(sa), ey = hh * ca + hw * Math.abs(sa);
      const x0 = Math.max(0, Math.floor(cx - ex - 70 * D)), y0 = Math.max(0, Math.floor(cy - ey - 60 * D)), x1 = Math.min(W, Math.ceil(cx + ex + 70 * D)), y1 = Math.min(H, Math.ceil(cy + ey + 100 * D)); if (x1 <= x0 || y1 <= y0) continue;
      gl.uniform4f(u.box, x0, y0, x1, y1); gl.uniform2f(u.c, cx, cy); gl.uniform2f(u.h, hw, hh); gl.uniform2f(u.rot, ca, sa); gl.uniform1f(u.r, Math.min(34 * D, least * .34)); gl.uniform1f(u.rim, Math.min(64 * D, least * .42)); gl.uniform1f(u.show, ease(show)); gl.uniform1f(u.melt, b?.ar ? ease(melt) : 0); gl.uniform1f(u.haze, p.haze); gl.uniform1f(u.ar, a.ar); gl.uniform1f(u.ar2, b?.ar || a.ar); gl.uniform1f(u.zoom, 1.06); gl.uniform2f(u.foc, a.clip.x ?? .5, a.clip.y ?? .48); gl.uniform2f(u.foc2, b?.clip.x ?? .5, b?.clip.y ?? .48); gl.uniform1f(u.seed, seed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE1); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, H - y1, x0, H - y1, x1 - x0, y1 - y0);   // the next pane sees this one through its glass
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(copy.p); gl.uniform1i(copy.u.under, 1); gl.uniform2f(copy.u.res, W, H); gl.uniform4f(copy.u.box, 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (g || over?.width) {                                                   // the guest again, on a layer above the headline
      if (!over) { over = document.createElement('canvas'); over.setAttribute('aria-hidden', 'true'); over.style.cssText = 'position:absolute;pointer-events:none;z-index:2;animation:none'; cv.parentElement.append(over); ox = over.getContext('2d'); }
      if (!g) { over.width = 0; over.style.display = 'none'; }
      else {
        const s = .9 + .1 * ease(g.s.show), hw = g.w / 2 * s * D, hh = g.h / 2 * s * D, m = 2, x = Math.floor(g.x * D - hw) - m, y = Math.floor(g.y * D - hh) - m, w = Math.ceil(hw * 2) + m * 2 + 1, h = Math.ceil(hh * 2) + m * 2 + 1;
        over.width = w; over.height = h; Object.assign(over.style, { display: 'block', width: w / D + 'px', height: h / D + 'px', left: cv.offsetLeft - cv.clientWidth / 2 + x / D + 'px', top: cv.offsetTop + y / D + 'px' });
        ox.beginPath(); ox.roundRect(g.x * D - hw - x, g.y * D - hh - y, hw * 2, hh * 2, Math.min(34 * D, Math.min(hw, hh) * .34)); ox.clip(); ox.drawImage(cv, -x, -y);
      }
    }
    if (front) {                                                              // the near half of the orbit, copied onto the layer above the statement, pane by pane
      if (front.width !== W || front.height !== H) { front.width = W; front.height = H; }
      fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, W, H);
      for (const p of spots) {
        const { a, show } = p.s; if (p.z <= 0 || !a?.ar || show <= 0 || !shown(p)) continue;
        const s = .9 + .1 * ease(show), hw = p.w / 2 * s * D, hh = p.h / 2 * s * D, r = Math.min(34 * D, Math.min(hw, hh) * .34), k = Math.min(1, p.z * 3) * ease(show);
        const path = () => { fx.setTransform(Math.cos(p.tilt), Math.sin(p.tilt), -Math.sin(p.tilt), Math.cos(p.tilt), p.x * D, p.y * D); fx.beginPath(); fx.roundRect(-hw, -hh, hw * 2, hh * 2, r); };
        fx.save(); fx.globalAlpha = k; path(); fx.shadowColor = 'rgba(0,0,0,.16)'; fx.shadowBlur = 40 * D; fx.shadowOffsetY = 18 * D; fx.fillStyle = '#fff'; fx.fill(); fx.restore();
        fx.save(); fx.globalAlpha = k; path(); fx.clip(); fx.setTransform(1, 0, 0, 1, 0, 0); fx.drawImage(cv, 0, 0); fx.restore();
      }
    }
  }
  // run only while it can be seen
  const run = v => { if (v === on) return; on = v; if (v) arm(); for (const q of slots.flatMap(s => [s.a, s.b])) if (q) v ? !q.v.ended && q.v.play().catch(() => { }) : q.v.pause(); if (v) { last = performance.now() / 1000; lastY = opt.scroll?.() ?? 0; requestAnimationFrame(frame); } };
  let near = false; const check = () => run(near && !document.hidden);
  new IntersectionObserver(e => { near = e.at(-1).isIntersecting; check(); }).observe(cv); document.addEventListener('visibilitychange', check);
  api.box = () => cv.getBoundingClientRect();
  api.pick = x => {                                                           // the nearest window that is fully in, not melting into another clip, and has time left to play
    const w = cv.clientWidth, free = row.filter(p => p.s.a?.ar && p.s.show >= 1 && !p.s.b && p.x - p.w / 2 > -p.w * .35 && p.x + p.w / 2 < w + p.w * .35), long = free.filter(p => p.s.a.left > 2.2);
    return (long.length ? long : free).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]?.i ?? -1;
  };
  api.shown = () => row.filter(p => p.s.a?.img && p.s.show > .3 && p.haze < .5 && p.x > 0 && p.x < cv.clientWidth).map(p => ({ img: (p.s.melt > .5 && p.s.b?.img) || p.s.a.img, x: p.x }));
  return api;
}
