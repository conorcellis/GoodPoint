// Clips float on a canvas at different sizes, dissolve in and out, and end in a soft glass edge.
// Use: ambient(canvasElement, [{ src, d, x, y, g }]). d is the length in seconds, x and y say where the subject sits (0 to 1),
// and clips that share a g are never on screen together. Options: count and size scale the crowd, floor keeps clips off the
// bottom edge, and clear() returns boxes [x, y, w, h], in canvas pixels, that the clips move around, such as a headline.

const VS = `#version 300 es
in vec2 a; uniform vec4 box; uniform vec2 res; out vec2 px;
void main(){ px = mix(box.xy, box.zw, a); gl_Position = vec4(px / res * 2. - 1., 0, 1); gl_Position.y *= -1.; }`;

const FS = `#version 300 es
precision highp float;
in vec2 px; out vec4 o;
uniform sampler2D vid, under; uniform vec2 res, c, h, foc; uniform float r, rim, show, ar, zoom, seed, time, dpr;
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
  vec2 p = px - c; float d = box(p);
  vec3 bg = below(px);
  float shade = max(exp(-max(box(p - vec2(0, 14.) * dpr), 0.) / (24. * dpr)) - .07, 0.) * .10;   // the shadow it throws
  float e = .75 * dpr; vec2 n = normalize(vec2(box(p + vec2(e,0)) - box(p - vec2(e,0)), box(p + vec2(0,e)) - box(p - vec2(0,e))) + 1e-5);
  float t = clamp(-d / rim, 0., 1.), k = 1. - t, bend = k * k * k;                 // 0 flat middle, 1 outer lip
  // dissolve: a slow cloud decides which part arrives first
  float cloud = noise(p / (170. * dpr) + seed + time * .05) * .65 + noise(p / (62. * dpr) - seed) * .35;
  float on = smoothstep(0., 1., clamp(show * 1.9 - cloud * .9, 0., 1.)), lod = (1. - smoothstep(.0, .8, show)) * 4.;
  vec2 q = n * bend * rim * .8;
  vec3 im; im.r = film(p - q * .955, lod + bend * 2.8).r; im.g = film(p - q, lod + bend * 2.8).g; im.b = film(p - q * 1.045, lod + bend * 2.8).b;
  vec3 gl = vec3(0); for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; gl += below(px - q * 2.4 + vec2(cos(a), sin(a)) * bend * 5. * dpr); } gl /= 5.;
  vec3 col = mix(gl, im, mix(.30, 1., smoothstep(0., .55, t)));
  // light on the lip: bright toward the upper left, a fainter return on the far side
  float lip = smoothstep(0., .07, t) * (1. - smoothstep(.07, .3, t)), up = dot(n, normalize(vec2(-.55, -.83)));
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
  const ground = opt.ground || [.996, .996, .996], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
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
  const SIZE = [.74, .34, .5, .22, .4, .6, .28, .44, .18, .36], SHAPE = [.5625, .75, .8, 1, 1.3, .5625, .5625, .6, 1, .7];   // height as a share of the screen; width over height
  const IN = calm ? .6 : .85, OUT = calm ? .6 : 1.1, panes = [], deck = []; const ready = []; let turn = 0, nextAt = 0;
  const count = () => opt.count || Math.round((cv.clientWidth < 700 ? 8 : cv.clientWidth < 1100 ? 12 : 16) * (Q < .7 ? .7 : 1));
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
  // how far a box must shift to leave the words and the bottom edge alone
  let words = [];
  function around(X, Y, w, h) {
    let x = X, y = Y; const low = cv.clientHeight - (opt.floor || 0);
    for (let i = 0; i < 3; i++) {
      if (opt.floor && y + h / 2 > low) y = low - h / 2;
      for (const [a, b, c, d] of words) {
        const l = x + w / 2 - a, r = a + c - x + w / 2, t = y + h / 2 - b, u = b + d - y + h / 2; if (l <= 0 || r <= 0 || t <= 0 || u <= 0) continue;
        const m = Math.min(l, r, t, opt.floor && b + d + h > low ? 1e9 : u); if (m === t) y -= t; else if (m === l) x -= l; else if (m === r) x += r; else y += u;
      }
    }
    return [x - X, y - Y];
  }
  function place(hh, ww) {                                                    // ninety spots; the winner overlaps its neighbours, leaves their middles clear, and goes where the canvas is thin
    let best = null, low = 1e9; const w = cv.clientWidth, h = cv.clientHeight, A = ww * hh;
    const held = !opt.clear || panes.some(p => !p.out && Math.abs((p.now ? p.now[0] + p.now[2] / 2 : p.x + p.w / 2) - w / 2) < w * .14);   // keep something above the words
    for (let i = 0; i < 90; i++) {
      const x = rnd(-ww * .15, w - ww * .85), y = rnd(-hh * .15, h - hh * .85), X = x + ww / 2, Y = y + hh / 2; let s = rnd(.06), touch = 0;
      const [kx, ky] = around(X, Y, ww, hh); s += Math.hypot(kx, ky) / h * 4; if (!held) s += Math.max(0, Math.abs(X + kx - w / 2) / w - .12) * 3;
      for (const p of panes) {
        if (p.out) continue; const [px, py, pw, ph] = p.now || [p.x, p.y, p.w, p.h], ox = Math.min(x + ww, px + pw) - Math.max(x, px), oy = Math.min(y + hh, py + ph) - Math.max(y, py), cx = px + pw / 2, cy = py + ph / 2, B = pw * ph;
        if (ox > 0 && oy > 0) { const a = ox * oy / Math.min(A, B); touch += Math.min(a, .35); if (a > .5) s += (a - .5) * 3; const top = A < B; if (top ? Math.abs(cx - X) < ww * .42 && Math.abs(cy - Y) < hh * .42 : Math.abs(cx - X) < pw * .42 && Math.abs(cy - Y) < ph * .42) s += .9; }
        s += .34 * Math.exp(-((cx - X) ** 2 + (cy - Y) ** 2) / (w * h * .035));
      }
      s -= Math.min(touch, .7) * .9 * Math.min(1, panes.length / 7);   // spread out first, then start to pile up
      if (s < low) { low = s; best = [x, y]; }
    }
    return best;
  }
  function add(q, now, head = 0) {
    const k = turn++ % SIZE.length, small = cv.clientWidth < 700, hh = Math.min(SIZE[k] * cv.clientHeight * (small ? .72 : 1) * (opt.size || 1), cv.clientWidth * (small ? .8 : .42) / SHAPE[k]), ww = hh * SHAPE[k], [x, y] = place(hh, ww);
    const t = tex(gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([240, 240, 240, 255]));
    const a = rnd(6.28), p = { ...q, t, x, y, w: ww, h: hh, dx: Math.cos(a) * rnd(9, 20) * (1.5 - SIZE[k]), dy: Math.sin(a) * rnd(7, 15) * (1.5 - SIZE[k]), sway: rnd(6.28), turn: calm || rnd() < .3 ? null : { at: rnd(1.1, 2.6), w: rnd(.72, 1.38), h: rnd(.74, 1.3) }, ox: 0, oy: 0, seed: rnd(50), at: now - head, life: q.clip.d < 3 ? rnd(4, 5.5) : Math.min(rnd(5, 9), q.clip.d + .2), deep: 1 - SIZE[k], fresh: true };
    p.v.play().catch(() => { }); if (p.v.requestVideoFrameCallback) { const tick = () => { p.fresh = true; if (!p.gone) p.v.requestVideoFrameCallback(tick); }; p.v.requestVideoFrameCallback(tick); } else p.always = true;
    panes.push(p); panes.sort((a, b) => b.h * b.w - a.h * a.w);                // big ones behind
  }
  function drop(p) { p.gone = true; p.v.pause(); p.v.removeAttribute('src'); p.v.load(); gl.deleteTexture(p.t); panes.splice(panes.indexOf(p), 1); }

  let mx = 0, my = 0, sx = 0, sy = 0, moved = false; addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { moved = true; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } }, { passive: true });
  const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x)), land = x => x >= 1 ? 1 : 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2, glide = x => (x = Math.max(0, Math.min(1, x)), x < .5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4);
  let last = 0, slow = 0, seen = 0, now = 0, on = false;

  function frame(ms) {
    if (!on) return; requestAnimationFrame(frame); if (fit()) words = opt.clear ? opt.clear() : []; if (!W) return; const dt = Math.min(.1, Math.max(0, ms / 1000 - last)); last = ms / 1000; now += dt;
    if (!opt.fixed && seen++ > 40) { slow += ((dt > .04) - slow) * .02; if (slow > .6 && Q > .45) { Q *= .78; slow = 0; seen = 0; } }   // a machine that can't keep up gets fewer pixels, then fewer clips
    for (let i = ready.length; i--;) if (ready[i].bad) ready.splice(i, 1); while (ready.length < 4) ready.push(load());
    const full = panes.filter(p => !p.out).length >= count();
    const q = ready.find(r => r.ok && !panes.some(p => p.clip.g && p.clip.g === r.clip.g));
    if (q && now > nextAt && !full) { ready.splice(ready.indexOf(q), 1); add(q, now); nextAt = now + (panes.length < count() * .6 ? .09 : rnd(.16, .5)); }
    for (const p of [...panes]) { const age = now - p.at; if (!p.out && age > p.life) p.out = now; if (p.out && now - p.out > OUT) drop(p); }
    sx += (mx - sx) * Math.min(1, dt * 3.5); sy += (my - sy) * Math.min(1, dt * 3.5);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
    gl.useProgram(glass.p); const u = glass.u; gl.uniform1i(u.vid, 0); gl.uniform1i(u.under, 1); gl.uniform2f(u.res, W, H); gl.uniform1f(u.time, now % 1000); gl.uniform1f(u.dpr, D);
    for (const p of panes) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.t);
      if ((p.fresh || p.always) && p.v.readyState >= 2 && !(calm && p.held)) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.v); } catch { p.out ||= now; continue; } gl.generateMipmap(gl.TEXTURE_2D); p.fresh = false; p.held = true; p.ar = p.v.videoWidth / p.v.videoHeight; if (calm) p.v.pause(); }
      if (!p.ar) { p.at = Math.max(p.at, now); continue; }
      const age = now - p.at, off = p.out ? ease((now - p.out) / OUT) : 0, show = ease(age / IN) * (1 - off); if (show <= 0) continue;
      const go = calm ? 0 : age, m = p.turn ? glide((age - p.turn.at) / 1.3) : 0, pw = p.w * (1 + m * ((p.turn?.w || 1) - 1)), ph = p.h * (1 + m * ((p.turn?.h || 1) - 1));
      const s = (.8 + .2 * land(age / (IN * 1.25))) * (1 + .07 * off), par = 16 + 62 * p.deep;
      let X = p.x + p.w / 2 + p.dx * go + Math.sin(go * .7 + p.sway) * 7 * p.deep, Y = p.y + p.h / 2 + p.dy * go + Math.cos(go * .6 + p.sway) * 7 * p.deep;
      p.now = [X - pw / 2, Y - ph / 2, pw, ph];
      const vx = X - (mx + .5) * cv.clientWidth, vy = Y - (my + .5) * cv.clientHeight, far = Math.hypot(vx, vy) || 1, push = moved && !calm ? 46 * p.deep * Math.exp(-((far / 260) ** 2)) : 0;   // they part a little around the pointer
      p.ox += (vx / far * push - p.ox) * Math.min(1, dt * 5); p.oy += (vy / far * push - p.oy) * Math.min(1, dt * 5);
      X += p.ox - sx * par; Y += p.oy - sy * par;
      const [kx, ky] = words.length || opt.floor ? around(X, Y, pw * 1.03, ph * 1.03) : [0, 0], k = p.kx === undefined ? 1 : Math.min(1, dt * 7); p.kx = (p.kx || 0) + (kx - (p.kx || 0)) * k; p.ky = (p.ky || 0) + (ky - (p.ky || 0)) * k; X += p.kx; Y += p.ky;
      const cx = X * D, cy = Y * D, hw = pw / 2 * s * D, hh = ph / 2 * s * D, small = Math.min(hw, hh);
      const x0 = Math.max(0, Math.floor(cx - hw - 70 * D)), y0 = Math.max(0, Math.floor(cy - hh - 60 * D)), x1 = Math.min(W, Math.ceil(cx + hw + 70 * D)), y1 = Math.min(H, Math.ceil(cy + hh + 100 * D)); if (x1 <= x0 || y1 <= y0) continue;
      gl.uniform4f(u.box, x0, y0, x1, y1); gl.uniform2f(u.c, cx, cy); gl.uniform2f(u.h, hw, hh); gl.uniform1f(u.r, Math.min(34 * D, small * .34)); gl.uniform1f(u.rim, Math.min(46 * D, small * .34)); gl.uniform1f(u.show, show); gl.uniform1f(u.ar, p.ar); gl.uniform1f(u.zoom, 1.03 + .022 * Math.min(go, 10)); gl.uniform2f(u.foc, p.clip.x ?? .5, p.clip.y ?? .48); gl.uniform1f(u.seed, p.seed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE1); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, H - y1, x0, H - y1, x1 - x0, y1 - y0);   // the next pane sees this one through its glass
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(copy.p); gl.uniform1i(copy.u.under, 1); gl.uniform2f(copy.u.res, W, H); gl.uniform4f(copy.u.box, 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // run only while it can be seen
  const go = v => { if (v === on) return; on = v; for (const p of panes) v ? !p.v.ended && p.v.play().catch(() => { }) : p.v.pause(); if (v) { last = performance.now() / 1000; requestAnimationFrame(frame); } };
  let near = false; const check = () => go(near && !document.hidden);
  new IntersectionObserver(e => { near = e.at(-1).isIntersecting; check(); }).observe(cv); document.addEventListener('visibilitychange', check);
  return true;
}
