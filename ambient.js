// A few clips float around a piece of text, dissolve in and out, and end in a soft glass edge. They are loose objects: a passing
// pointer shoves them, they can be picked up and thrown, a tap scatters them, and they bump each other and the text.
// Use: ambient(canvasElement, [{ src, d, x, y, g }], { count, clear }). d is the length in seconds, x and y say where the subject
// sits (0 to 1), and clips that share a g are never on screen together. count() says how many to show. clear() returns boxes
// [x, y, w, h], in canvas pixels, that stay free of clips, the text first. floor keeps clips off the bottom edge.

const VS = `#version 300 es
in vec2 a; uniform vec4 box; uniform vec2 res; out vec2 px;
void main(){ px = mix(box.xy, box.zw, a); gl_Position = vec4(px / res * 2. - 1., 0, 1); gl_Position.y *= -1.; }`;

const FS = `#version 300 es
precision highp float;
in vec2 px; out vec4 o;
uniform sampler2D vid, under; uniform vec2 res, c, h, foc, rot; uniform float r, rim, show, ar, zoom, seed, time, dpr;
float box(vec2 p){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
vec3 film(vec2 p, float lod){                              // the clip, filling the pane around its subject
  vec2 s = h * 2.; vec2 im = s.x / s.y > ar ? vec2(s.x, s.x / ar) : vec2(s.y * ar, s.y); im *= zoom;
  vec2 org = clamp(foc * im - h, vec2(0), im - s), uv = (p + h + org) / im;
  vec3 a = textureLod(vid, uv, lod).rgb; if (lod < .05) return a;
  float e = exp2(lod) * .6; vec2 t = e / vec2(textureSize(vid, 0));
  return (a * 2. + textureLod(vid, uv + t * vec2(1,.4), lod).rgb + textureLod(vid, uv + t * vec2(-.4,1), lod).rgb + textureLod(vid, uv - t * vec2(1,.4), lod).rgb + textureLod(vid, uv - t * vec2(-.4,1), lod).rgb) / 6.;
}
vec3 below(vec2 p){ vec2 u = p / res; u.y = 1. - u.y; return texture(under, u).rgb; }
void main(){
  vec2 w = px - c, p = vec2(dot(w, rot), dot(w, vec2(-rot.y, rot.x))); mat2 out_ = mat2(rot.x, rot.y, -rot.y, rot.x); float d = box(p);
  vec3 bg = below(px);
  float shade = max(exp(-max(box(p - vec2(rot.y, rot.x) * 14. * dpr), 0.) / (24. * dpr)) - .07, 0.) * .10;   // the shadow it throws
  float e = .75 * dpr; vec2 n = normalize(vec2(box(p + vec2(e,0)) - box(p - vec2(e,0)), box(p + vec2(0,e)) - box(p - vec2(0,e))) + 1e-5);
  float t = clamp(-d / rim, 0., 1.), k = 1. - t, bend = k * k * k;                 // 0 flat middle, 1 outer lip
  // dissolve: a slow cloud decides which part arrives first
  float cloud = noise(p / (170. * dpr) + seed + time * .05) * .65 + noise(p / (62. * dpr) - seed) * .35;
  float on = smoothstep(0., 1., clamp(show * 1.9 - cloud * .9, 0., 1.)), lod = (1. - smoothstep(.0, .8, show)) * 4.;
  vec2 q = n * bend * rim * .8, qw = out_ * q;
  vec3 im; im.r = film(p - q * .955, lod + bend * 2.8).r; im.g = film(p - q, lod + bend * 2.8).g; im.b = film(p - q * 1.045, lod + bend * 2.8).b;
  vec3 gl = vec3(0); for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; gl += below(px - qw * 2.4 + vec2(cos(a), sin(a)) * bend * 5. * dpr); } gl /= 5.;
  vec3 col = mix(gl, im, mix(.30, 1., smoothstep(0., .55, t)));
  // light on the lip: bright toward the upper left, a fainter return on the far side
  float lip = smoothstep(0., .07, t) * (1. - smoothstep(.07, .3, t)), up = dot(out_ * n, normalize(vec2(-.55, -.83)));
  col += lip * (pow(max(up, 0.), 3.) * .30 + pow(max(-up, 0.), 4.) * .16);
  col *= 1. - (1. - smoothstep(0., .06, t)) * .045;
  float in_ = clamp(.5 - d / (1.2 * dpr), 0., 1.);
  o = vec4(mix(bg * (1. - shade * show * show * (1. - in_)), col, in_ * on), 1);
}`;

const COPY = `#version 300 es
precision highp float; in vec2 px; out vec4 o; uniform sampler2D under; uniform vec2 res;
void main(){ vec2 u = px / res; u.y = 1. - u.y; o = texture(under, u); }`;

export function ambient(cv, clips, opt = {}) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl || !clips.length) return false;
  const ground = opt.ground || [.996, .996, .996];
  const prog = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const glass = prog(FS), copy = prog(COPY);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const tex = (min = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  let W = 0, H = 0, D = 1, Q = 1; const A = tex(), B = tex(), fb = gl.createFramebuffer();
  function fit() {
    D = Math.min(devicePixelRatio || 1, 2) * Q; const w = Math.round(cv.clientWidth * D), h = Math.round(cv.clientHeight * D); if (w === W && h === H || !w) return false;
    W = cv.width = w; H = cv.height = h; for (const t of [A, B]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A, 0); return true;
  }

  // ---- who is on the canvas
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const SIZE = [.4, .25, .33, .19, .29, .36, .22], SHAPE = [.66, .8, .5625, 1, 1.3, .75, .5625];   // height as a share of the screen; width over height
  const IN = .85, OUT = 1.1, panes = [], deck = [], ready = []; let turn = 0, nextAt = 0;
  const small = () => cv.clientWidth < 700, count = () => opt.count ? opt.count(cv.clientWidth) : 6;
  function deal() {                                                           // every clip gets its turn; one that has to wait, because its twin is on screen, goes to the front of the line
    const shuffled = () => clips.filter(c => !deck.includes(c)).map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const free = c => ![...panes, ...ready].some(p => p.clip === c || (c.g && p.clip.g === c.g)); let i = deck.findIndex(free);
    if (i < 0) { deck.push(...shuffled()); i = deck.findIndex(free); }
    return deck.splice(Math.max(0, i), 1)[0];
  }
  function load() {                                                           // fetch the next clip before it is needed
    const clip = deal(), v = document.createElement('video'); Object.assign(v, { muted: true, loop: clip.d < 3, playsInline: true, preload: 'auto' }); v.setAttribute('muted', '');
    const q = { clip, v, ok: false, born: performance.now() }; v.onloadeddata = () => { q.ok = true; }; v.onerror = () => { q.bad = true; };
    (clip.file ??= fetch(clip.src).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => URL.createObjectURL(b))).then(u => { v.src = u; }, () => { clip.file = null; setTimeout(() => { q.bad = true; }, 1500); }); return q;
  }
  // how far a box must shift to leave the kept boxes alone, going only where there is room for most of it
  let words = [];
  const ROOM = .62;
  function around(X, Y, w, h) {
    let x = X, y = Y; const low = cv.clientHeight - (opt.floor || 0), wide = cv.clientWidth;
    for (const [a, b, c, d] of words) {
      const l = x + w / 2 - a, r = a + c - x + w / 2, t = y + h / 2 - b, u = b + d - y + h / 2; if (l <= 0 || r <= 0 || t <= 0 || u <= 0) continue;
      const ways = [[l, -l, 0, a > w * ROOM], [r, r, 0, wide - a - c > w * ROOM], [t, 0, -t, b > h * ROOM], [u, 0, u, low - b - d > h * .9]], open = ways.filter(q => q[3]);
      const best = (open.length ? open : ways).sort((m, n) => m[0] - n[0])[0]; x += best[1]; y += best[2];
    }
    return [x - X, y - Y];
  }
  function place(hh, ww) {                                                    // the best of ninety spots: clear of the text, close to it, and away from the others
    let best = null, low = 1e9; const w = cv.clientWidth, h = cv.clientHeight;
    for (let i = 0; i < 90; i++) {
      const X = rnd(ww * .2, w - ww * .2), Y = rnd(hh * .3, h - hh * .5 - (opt.floor || 0)), [kx, ky] = around(X, Y, ww, hh);
      let s = rnd(.08) + Math.hypot(kx, ky) / h * 5 + Math.hypot((X - w / 2) / w, (Y - h / 2) / h) * .55;
      for (const p of panes) {
        if (p.out) continue; const ox = (ww + p.w) / 2 - Math.abs(X - p.X), oy = (hh + p.h) / 2 - Math.abs(Y - p.Y);
        if (ox > 0 && oy > 0) s += Math.max(0, ox * oy / Math.min(ww * hh, p.w * p.h) - .06) * 4;
        s += .5 * Math.exp(-(((p.X - X) / w) ** 2 + ((p.Y - Y) / h) ** 2) / .05);
      }
      if (s < low) { low = s; best = [X + kx, Y + ky]; }
    }
    return best;
  }
  function add(q) {
    const k = turn++ % SIZE.length, hh = Math.min(SIZE[k] * cv.clientHeight * (small() ? .74 : 1), cv.clientWidth * (small() ? .56 : .3) / SHAPE[k]), ww = hh * SHAPE[k], [X, Y] = place(hh, ww);
    const t = tex(gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([240, 240, 240, 255]));
    const a = rnd(6.28), p = { ...q, t, X, Y, w: ww, h: hh, w0: ww, h0: hh, vx: Math.cos(a) * 14, vy: Math.sin(a) * 14, a: rnd(-.05, .05), va: 0, lean: rnd(-.05, .05), sway: rnd(6.28), grow: 0, turn: rnd() < .4 ? null : { at: rnd(1.4, 3), w: rnd(.8, 1.25), h: rnd(.82, 1.2) }, seed: rnd(50), at: now, life: q.clip.d < 3 ? rnd(4.5, 6) : Math.min(rnd(6.5, 10), q.clip.d + .2), z: 0, fresh: true };
    p.v.play().catch(() => { }); if (p.v.requestVideoFrameCallback) { const tick = () => { p.fresh = true; if (!p.gone) p.v.requestVideoFrameCallback(tick); }; p.v.requestVideoFrameCallback(tick); } else p.always = true;
    panes.push(p); order();
  }
  const order = () => panes.sort((a, b) => a.z - b.z || b.h0 * b.w0 - a.h0 * a.w0);   // big ones behind, the last one picked up in front
  function drop(p) { p.gone = true; p.v.pause(); p.v.removeAttribute('src'); p.v.load(); gl.deleteTexture(p.t); panes.splice(panes.indexOf(p), 1); }

  // ---- hands
  let held = null, grip = [0, 0], from = null, top = 0; const hand = { x: 0, y: 0, vx: 0, vy: 0, t: 0, on: false };
  const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const local = (p, x, y) => { const c = Math.cos(p.a), s = Math.sin(p.a), dx = x - p.X, dy = y - p.Y; return [dx * c + dy * s, dy * c - dx * s]; };
  const under = (x, y, pad = 0) => panes.findLast(p => { const [a, b] = local(p, x, y); return !p.out && p.grow > .3 && Math.abs(a) < p.w / 2 + pad && Math.abs(b) < p.h / 2 + pad; });
  const keep = p => { p.v.loop = true; if (p.v.ended) p.v.play().catch(() => { }); p.life = Math.max(p.life, now - p.at + 4); };   // a clip someone is playing with stays a while
  const track = e => { const [x, y] = at(e), t = performance.now(), d = Math.max(8, t - hand.t) / 1000; if (hand.on && d < .12) { hand.vx += ((x - hand.x) / d - hand.vx) * .5; hand.vy += ((y - hand.y) / d - hand.vy) * .5; } else hand.vx = hand.vy = 0; hand.x = x; hand.y = y; hand.t = t; hand.on = true; };
  addEventListener('pointermove', e => { if (!on || (e.pointerType === 'touch' && !held)) return; track(e); if (!held) cv.style.cursor = under(hand.x, hand.y) ? 'grab' : ''; }, { passive: true });
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; hand.on = false; track(e); from = [hand.x, hand.y]; held = under(hand.x, hand.y, e.pointerType === 'touch' ? 10 : 0); if (e.pointerType !== 'touch') e.preventDefault();
    if (!held) return; held.z = ++top; order(); keep(held); grip = [hand.x - held.X, hand.y - held.Y]; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
  });
  const letGo = e => {
    if (held) { if (e.type === 'pointerup' && performance.now() - hand.t < 90) { const k = Math.min(1, 1900 / (Math.hypot(hand.vx, hand.vy) || 1)); held.vx = hand.vx * k; held.vy = hand.vy * k; } keep(held); }
    held = null; cv.style.cursor = ''; if (e.pointerType === 'touch') hand.on = false;
    if (e.type !== 'pointerup' || !from) { from = null; return; } const [x, y] = at(e);
    if (Math.hypot(x - from[0], y - from[1]) < 7) for (const p of panes) {                  // a tap scatters whatever is near it
      const dx = p.X - x, dy = p.Y - y, d = Math.hypot(dx, dy) || 1, f = 1250 * Math.exp(-((d / (small() ? 210 : 330)) ** 2)); if (f < 20) continue; p.vx += dx / d * f; p.vy += dy / d * f; p.va += (dx > 0 ? 1 : -1) * f * .0016; keep(p);
    }
    from = null;
  };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);

  // ---- how they move
  function step(h) {
    const W1 = cv.clientWidth, H1 = cv.clientHeight - (opt.floor || 0), speed = Math.hypot(hand.vx, hand.vy);
    for (const p of panes) {
      p.sway += h * .5; const size = Math.sqrt(p.w * p.h), light = Math.min(1.25, 230 / size);
      if (p === held) {
        const tx = (hand.x - grip[0] - p.X) * 16, ty = (hand.y - grip[1] - p.Y) * 16; p.va += (grip[0] * (ty - p.vy) - grip[1] * (tx - p.vx)) / (size * size) * .14; p.vx = tx; p.vy = ty;
      } else {
        const drag = Math.exp(-h * 1.15); p.vx = p.vx * drag + Math.cos(p.sway) * 16 * h; p.vy = p.vy * drag + Math.sin(p.sway * 1.3) * 16 * h;
        if (hand.on && !held && speed > 40 && !p.out) {                        // a passing pointer carries them along
          const [a, b] = local(p, hand.x, hand.y);
          if (Math.abs(a) < p.w / 2 + 26 && Math.abs(b) < p.h / 2 + 26) {
            const along = (p.vx * hand.vx + p.vy * hand.vy) / speed;
            if (along < speed) { const k = Math.min(1, h * 20 * light) * Math.min(1, speed / 260), fx = (hand.vx - p.vx) * k, fy = (hand.vy - p.vy) * k; p.vx += fx; p.vy += fy; p.va += ((hand.x - p.X) * fy - (hand.y - p.Y) * fx) / (size * size) * 1.1; if (speed > 160) keep(p); }
          }
        }
      }
      const v = Math.hypot(p.vx, p.vy); if (v > 1900 && p !== held) { p.vx *= 1900 / v; p.vy *= 1900 / v; }
      p.va += ((p.lean - p.a) * 14 - p.va * 3.4) * h; p.va = Math.max(-3, Math.min(3, p.va)); p.a = Math.max(-.42, Math.min(.42, p.a + p.va * h)); p.X += p.vx * h; p.Y += p.vy * h;
    }
    const soft = Math.min(1, h * 12);
    for (let i = 0; i < panes.length; i++) for (let j = i + 1; j < panes.length; j++) {   // they bump, with a little overlap allowed
      const a = panes[i], b = panes[j]; if (a.out || b.out) continue;
      const dx = b.X - a.X, dy = b.Y - a.Y, ox = (a.w * a.grow + b.w * b.grow) * .43 - Math.abs(dx), oy = (a.h * a.grow + b.h * b.grow) * .43 - Math.abs(dy); if (ox <= 0 || oy <= 0) continue;
      const side = ox < oy, sgn = (side ? dx : dy) < 0 ? -1 : 1, deep = side ? ox : oy, ma = a === held ? 1e9 : a.w * a.h, mb = b === held ? 1e9 : b.w * b.h, sa = mb / (ma + mb), sb = 1 - sa, P = side ? 'X' : 'Y', V = side ? 'vx' : 'vy';
      a[P] -= sgn * deep * sa * soft; b[P] += sgn * deep * sb * soft;
      const meet = (a[V] - b[V]) * sgn; if (meet > 0) { const f = meet * 1.45; a[V] -= sgn * f * sa; b[V] += sgn * f * sb; const twist = (side ? dy : -dx) / (a.w + b.w) * meet * .0022 * sgn; if (a !== held) a.va -= twist * sa; if (b !== held) b.va -= twist * sb; if (meet > 120) { keep(a); keep(b); } }
    }
    for (const p of panes) {
      const c = Math.abs(Math.cos(p.a)), s = Math.abs(Math.sin(p.a)), w = p.w * c + p.h * s, h_ = p.h * c + p.w * s;
      const wall = (P, V, lo, hi) => { const o = p[P] < lo ? lo - p[P] : p[P] > hi ? hi - p[P] : 0; if (!o) return; p[P] += o * soft; if (p[V] * o < 0) p[V] *= -.45; };
      wall('X', 'vx', w * (ROOM - .5), W1 - w * (ROOM - .5)); wall('Y', 'vy', h_ * (ROOM - .5), H1 - h_ / 2);
      const [kx, ky] = around(p.X, p.Y, w, h_), k = Math.min(1, h * 26); if (kx) { p.X += kx * k; if (p.vx * kx < 0) p.vx *= -.5; } if (ky) { p.Y += ky * k; if (p.vy * ky < 0) p.vy *= -.5; }
    }
  }
  const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x)), land = x => x >= 1 ? 1 : 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2, glide = x => (x = Math.max(0, Math.min(1, x)), x < .5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4);
  let seated = 0, last = 0, slow = 0, seen = 0, lifts = 0, now = 0, on = false;

  function frame(ms) {
    if (!on) return; requestAnimationFrame(frame); if (fit()) words = opt.clear ? opt.clear() : []; if (!W) return; const dt = Math.min(.1, Math.max(0, ms / 1000 - last)); last = ms / 1000; now += dt;
    if (seen++ > 40) { slow += ((dt > .04) - slow) * .02; if (slow > .6 && Q > .45) { Q *= .78; slow = seen = 0; } else if (Q < 1 && slow < .02 && seen > 240 && lifts < 3) { Q = Math.min(1, Q / .78); lifts++; seen = 0; } }   // a machine that can't keep up gets fewer pixels, and gets them back if it was only a slow spell
    for (let i = ready.length; i--;) if (ready[i].bad) ready.splice(i, 1); while (ready.length < 4) ready.push(load());
    const full = panes.filter(p => !p.out).length >= count();
    const q = ready.find(r => r.ok && !panes.some(p => p.clip.g && p.clip.g === r.clip.g));
    if (q && now > nextAt && !full) { ready.splice(ready.indexOf(q), 1); add(q); nextAt = now + (seated < count() ? .16 : rnd(.35, .9)); seated++; }
    for (const p of [...panes]) { const age = now - p.at; if (!p.out && p !== held && age > p.life) p.out = now; if (p.out && now - p.out > OUT) drop(p); }
    if (performance.now() - hand.t > 70) hand.vx = hand.vy = 0;                // a still hand pushes nothing
    for (const p of panes) { const age = now - p.at, m = p.turn ? glide((age - p.turn.at) / 1.6) : 0; p.grow = p.ar ? land(age / (IN * 1.25)) : 0; p.w = p.w0 * (1 + m * ((p.turn?.w || 1) - 1)); p.h = p.h0 * (1 + m * ((p.turn?.h || 1) - 1)); }
    for (let n = Math.ceil(dt / .012), i = 0; i < n; i++) step(dt / n);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
    gl.useProgram(glass.p); const u = glass.u; gl.uniform1i(u.vid, 0); gl.uniform1i(u.under, 1); gl.uniform2f(u.res, W, H); gl.uniform1f(u.time, now % 1000); gl.uniform1f(u.dpr, D);
    for (const p of panes) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.t);
      if ((p.fresh || p.always) && p.v.readyState >= 2) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.v); } catch { p.out ||= now; continue; } gl.generateMipmap(gl.TEXTURE_2D); p.fresh = false; p.ar = p.v.videoWidth / p.v.videoHeight; }
      if (!p.ar) { p.at = Math.max(p.at, now); continue; }
      const age = now - p.at, off = p.out ? ease((now - p.out) / OUT) : 0, show = ease(age / IN) * (1 - off); if (show <= 0) continue;
      const s = (.8 + .2 * p.grow) * (1 + .07 * off), cx = p.X * D, cy = p.Y * D, hw = p.w / 2 * s * D, hh = p.h / 2 * s * D, least = Math.min(hw, hh), ca = Math.cos(p.a), sa = Math.sin(p.a), ex = hw * ca + hh * Math.abs(sa), ey = hh * ca + hw * Math.abs(sa);
      const x0 = Math.max(0, Math.floor(cx - ex - 70 * D)), y0 = Math.max(0, Math.floor(cy - ey - 60 * D)), x1 = Math.min(W, Math.ceil(cx + ex + 70 * D)), y1 = Math.min(H, Math.ceil(cy + ey + 100 * D)); if (x1 <= x0 || y1 <= y0) continue;
      gl.uniform4f(u.box, x0, y0, x1, y1); gl.uniform2f(u.c, cx, cy); gl.uniform2f(u.h, hw, hh); gl.uniform2f(u.rot, ca, sa); gl.uniform1f(u.r, Math.min(34 * D, least * .34)); gl.uniform1f(u.rim, Math.min(46 * D, least * .34)); gl.uniform1f(u.show, show); gl.uniform1f(u.ar, p.ar); gl.uniform1f(u.zoom, 1.03 + .022 * Math.min(age, 10)); gl.uniform2f(u.foc, p.clip.x ?? .5, p.clip.y ?? .48); gl.uniform1f(u.seed, p.seed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE1); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, H - y1, x0, H - y1, x1 - x0, y1 - y0);   // the next pane sees this one through its glass
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(copy.p); gl.uniform1i(copy.u.under, 1); gl.uniform2f(copy.u.res, W, H); gl.uniform4f(copy.u.box, 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // run only while it can be seen
  const run = v => { if (v === on) return; on = v; for (const p of panes) v ? !p.v.ended && p.v.play().catch(() => { }) : p.v.pause(); if (v) { last = performance.now() / 1000; requestAnimationFrame(frame); } };
  let near = false; const check = () => run(near && !document.hidden);
  new IntersectionObserver(e => { near = e.at(-1).isIntersecting; check(); }).observe(cv); document.addEventListener('visibilitychange', check);
  return true;
}
