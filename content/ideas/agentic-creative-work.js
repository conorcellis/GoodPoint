/* one click: the cursor comes in, presses the button, and the three pieces snap onto the system. Runs while on screen */
{
  const st=document.getElementById('snap'),cur=document.getElementById('cur'),btn=document.getElementById('sbtn'),rip=document.getElementById('rip');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(reduce){st.classList.add('on');cur.style.display='none'}
  else{
    let run=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const at=()=>{const s=st.getBoundingClientRect(),b=btn.getBoundingClientRect();return {x:b.left-s.left+b.width*.62,y:b.top-s.top+b.height*.55,w:s.width,h:s.height}};
    const place=(x,y)=>{cur.style.transform=`translate(${x}px,${y}px)`};
    const glide=(x,y,ms)=>cur.animate([{transform:cur.style.transform||'translate(0,0)'},{transform:`translate(${x}px,${y}px)`}],{duration:ms,easing:'cubic-bezier(.45,0,.2,1)',fill:'forwards'}).finished.then(()=>place(x,y));
    async function loop(id){
      while(run===id){
        const p=at();st.classList.remove('on');place(p.w+40,p.h*.95);await wait(1600);if(run!==id)return;
        await glide(p.x,p.y,1200);if(run!==id)return;
        btn.classList.add('press');rip.style.left=p.x+'px';rip.style.top=p.y+'px';
        rip.animate([{opacity:.9,transform:'scale(.3)'},{opacity:0,transform:'scale(1.6)'}],{duration:600,easing:'ease-out'});
        await wait(160);btn.classList.remove('press');st.classList.add('on');
        await wait(700);if(run!==id)return;
        await glide(p.w*.82,p.h+60,1000);if(run!==id)return;
        await wait(2600);
      }
    }
    new IntersectionObserver(es=>{if(es[0].isIntersecting){if(!run)loop(run=Date.now())}else run=0},{threshold:.35}).observe(st);
  }
}

/* procedural square: color squares grow under a liquid glass edge, and the type is laid out by gestalt rules.
   Shuffle everything rerolls the palette, motion, glass and layout at once. */
{
  const cv = document.getElementById('pgc'), btn = document.getElementById('pggo');
  const gl = cv.getContext('webgl2', {antialias: false, alpha: false, preserveDrawingBuffer: false});
  if (!gl) { cv.closest('figure').hidden = true; } else {
  const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uA, uB, uC, uD, uE, uF, uG, uBg;
uniform vec4 uPal[6];
uniform sampler2D uTex;
out vec4 outColor;

float sdBox(vec2 p, vec2 b, float r0){
  float r = min(r0, min(b.x, b.y));
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float h11(float x){ return fract(sin(x * 12.9898 + 4.1414) * 43758.5453); }
float hash2(vec2 p){
  uvec2 q = uvec2(max(p, vec2(0.0)));
  uint h = q.x * 1664525u + q.y * 1013904223u;
  h ^= h >> 16u; h *= 2246822519u; h ^= h >> 13u; h *= 3266489917u; h ^= h >> 16u;
  return float(h) / 4294967295.0;
}
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 oklab(vec3 c){
  c = toLin(clamp(c, 0.0, 1.0));
  float l = pow(max(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b, 0.0), 1.0 / 3.0);
  float m = pow(max(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b, 0.0), 1.0 / 3.0);
  float s = pow(max(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b, 0.0), 1.0 / 3.0);
  return vec3(0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
              1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
              0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);
}
vec3 fromOklab(vec3 L){
  float l = L.x + 0.3963377774 * L.y + 0.2158037573 * L.z;
  float m = L.x - 0.1055613458 * L.y - 0.0638541728 * L.z;
  float s = L.x - 0.0894841775 * L.y - 1.2914855480 * L.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return toSrgb(vec3(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s));
}
float vnoise(vec2 q){
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec3 pal(float i){
  float n = max(uE.w, 1.0);
  int k = clamp(int(i - n * floor(i / n)), 0, 5);
  return uPal[k].rgb;
}
vec3 palSmooth(float x){
  float f = fract(x);
  float s = f * f * (3.0 - 2.0 * f);
  return mix(pal(floor(x)), pal(floor(x) + 1.0), s);
}
vec3 squares(vec2 p){
  float t = uA.z, n = uA.w;
  float base = t * uB.x;
  float f = fract(base), fb = floor(base);
  vec3 col = palSmooth(t * uF.w * 0.5 + 0.37);
  for (int k = 0; k < 16; k++) {
    float kf = float(k);
    if (kf >= n) break;
    float ph = max((f + (n - 1.0 - kf)) / n, 1e-4);
    float id = fb + kf;
    float r1 = h11(id), r2 = h11(id + 17.3);
    float size = uB.z * pow(ph, 0.8);
    vec2 ctr = vec2(sin(id * 2.1 + t * 0.31), cos(id * 1.7 + t * 0.27)) * uB.w * 0.25 * ph;
    vec2 q = rot(p - ctr, uF.z * (r1 - 0.5) * 1.6 * ph);
    float w = max(uB.y * (0.15 + ph * 1.1), 0.002);
    float d = sdBox(q, vec2(size), size * uE.y);
    float m = 1.0 - smoothstep(-w, w, d);
    float a = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.86, 1.0, ph));
    vec3 sc = palSmooth(id + t * uF.w + r2 * 0.6);
    col = mix(col, sc, m * a);
  }
  return col;
}
float gsd(vec2 p){
  float t = uA.z, wob = uD.z;
  vec2 q = p + wob * 0.025 * vec2(
    sin(p.y * 3.1 + t * 0.9) + 0.5 * sin(p.y * 5.3 - t * 1.3),
    sin(p.x * 2.7 - t * 0.8) + 0.5 * sin(p.x * 6.1 + t * 1.1));
  return sdBox(q, vec2(1.0), uC.y);
}

void main(){
  vec2 uv = gl_FragCoord.xy / uA.xy;
  uv.y = 1.0 - uv.y;
  float txt = texture(uTex, uv).a;
  vec2 p = uv * 2.0 - 1.0;
  float px = 2.0 / uA.x;
  vec3 col;

  if (uG.w < 0.5) {
    col = squares(p);
  } else {
    // the glass slab is the whole image: its rim sits on the canvas edge
    // soft distance to the image edge: a smooth minimum over the four sides, so the
    // edge direction turns gradually through the corners (no diagonal seams)
    float T = max(uF.x, 0.01);
    float k = 0.3 * T + 0.03;
    vec4 dd = vec4(1.0 + p.x, 1.0 - p.x, 1.0 + p.y, 1.0 - p.y);
    float dmin = min(min(dd.x, dd.y), min(dd.z, dd.w));
    vec4 ww = exp(-(dd - dmin) / k);
    float sw = ww.x + ww.y + ww.z + ww.w;
    float dist = max(dmin - k * log(sw), 0.0);
    vec2 g = (vec2(ww.y - ww.x, ww.w - ww.z)) / sw;
    // gaussian falloff: strongest at the edge, fading inward with no boundary
    float x = exp(-pow(dist / (0.6 * T), 2.0));
    float h = 1.0 - x;
    vec3 N = normalize(vec3(g * x * 0.9, 1.0));

    // thick-edge lensing: content near the rim is pulled inward, echoing the center
    float bend = (pow(x, 2.0) * 0.75 + pow(x, 6.0) * 0.5) * uC.z * T * 0.9;
    vec2 sp = p - g * bend;
    float ca = uC.w * 0.035 * (0.12 + pow(x, 1.5) * 1.5);
    float fr = uD.x * 0.05;
    vec3 gc;
    if (ca < 0.0004 && fr < 0.0004) {
      gc = squares(sp);
    } else {
      vec3 acc = vec3(0.0), ws = vec3(0.0);
      for (int j = 0; j < 12; j++) {
        float w = float(j) / 11.0;
        float ang = float(j) * 2.39996;
        vec2 jit = vec2(cos(ang), sin(ang)) * fr * sqrt((float(j) + 0.5) / 12.0);
        vec3 s = squares(sp - g * ca * (w - 0.5) * 2.0 + jit);
        vec3 wt = vec3(smoothstep(0.3, 1.0, w) + 0.15, 1.0 - abs(w - 0.5) * 1.4, smoothstep(0.7, 0.0, w) + 0.15);
        acc += s * wt; ws += wt;
      }
      gc = acc / ws;
    }
    float lum = dot(gc, vec3(0.299, 0.587, 0.114));
    gc = mix(vec3(lum), gc, 1.12);

    float la = uF.y;
    vec3 L = normalize(vec3(cos(la), sin(la), 0.75));
    vec2 ld = normalize(L.xy);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float gl = uD.y, sh = uG.y;
    float side = dot(g, ld);
    float lit = max(side, 0.0), far = max(-side, 0.0);

    gc *= 1.0 - pow(x, 2.0) * far * 0.28 * gl;
    gc += gc * pow(x, 3.0) * 0.18;
    gc += gc * pow(x, 7.0) * far * 0.9 * gl;
    float spec = pow(max(dot(N, H), 0.0), 18.0) * 0.45;
    float rim = pow(x, 6.0) * (0.12 + 1.1 * lit + 0.45 * far);
    vec3 R = reflect(vec3(0.0, 0.0, -1.0), N);
    float env = smoothstep(0.0, 1.0, dot(R.xy, ld)) * pow(x, 2.0) * 0.28;
    float fres = pow(x, 3.0) * 0.12;
    float st = dot(p, ld);
    float sheen = (1.0 - smoothstep(0.0, 1.3, length(p - ld * 0.7))) * 0.16
                + (1.0 - smoothstep(0.0, 0.55, abs(st - 0.45))) * 0.06;
    gc += vec3(spec + rim + env + fres) * gl + vec3(sheen) * sh;
    col = gc;
  }
  // film grain: two octaves of soft value noise plus a fine speck, heaviest in the midtones
  float gs = max(uA.x / 1080.0, 0.5);
  vec2 seed = floor(uA.z * 24.0) * vec2(113.0, 71.0);
  vec2 gp = gl_FragCoord.xy / (1.25 * gs) + seed;
  float n = (vnoise(gp) + 0.6 * vnoise(gp * 1.9 + 17.0) + 0.45 * hash2(gl_FragCoord.xy + seed * 0.37)) / 2.05 - 0.5;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col += n * uE.x * 1.2 * (0.5 + 2.0 * l * (1.0 - l));
  col = clamp(col, 0.0, 1.0);
  if (txt > 0.002) {
    vec3 tc;
    if (uG.x < 0.01) {
      tc = vec3(1.0) - col;
    } else {
      // complementary hue in OKLab, with lightness pushed away from the area behind the word
      vec3 lab = oklab(col);
      float Lt = uG.x;   // one lightness for all type, set from the palette, so every word reads the same
      float ang = 3.14159265 + uE.z;
      vec2 ab = vec2(cos(ang) * lab.y - sin(ang) * lab.z, sin(ang) * lab.y + cos(ang) * lab.z);
      float ch = length(ab);
      float room = 1.0 - pow(abs(Lt - 0.62) / 0.6, 2.0);
      ab = ch > 1e-4 ? ab / ch * min(ch * (1.1 + 0.5 * uG.z), 0.06 + 0.16 * max(room, 0.0)) : ab;
      tc = fromOklab(vec3(Lt, ab));
    }
    col = mix(col, clamp(tc, 0.0, 1.0), txt * uD.w);
  }
  outColor = vec4(col, 1.0);
}`;
  const VERT = `#version 300 es
void main(){ vec2 q = vec2(gl_VertexID == 2 ? 3.0 : -1.0, gl_VertexID == 0 ? -3.0 : 1.0); gl_Position = vec4(q, 0.0, 1.0); }`;
  const PALS = [
    ['#e7dfd5','#eaa84a','#f0c05a','#e8823a','#f3d39b','#e29b5f'],
    ['#dfe6e4','#2f8f9d','#7fc8c2','#1f5f8b','#b8e0d2','#4aa3a8'],
    ['#efe3e1','#e58a9a','#f2b8a2','#c95b78','#f6d4c8','#d97c8a'],
    ['#f1efe4','#d7e04a','#9cc84b','#f2d33a','#e9f0a8','#6fb25a'],
    ['#17120f','#7a2b1c','#e2533c','#f0a23a','#3a1d14','#c2462a'],
    ['#ece4f0','#a35cf0','#6a4ff0','#c06ef5','#5a3fd9','#8f5ae8']];
  const FIELDS = [{text: 'GoodPoint', size: 'auto'}, {text: 'Strategy, brand and digital', size: 'auto'}, {text: 'New York', size: 'auto'}];
  const S = {speed: .35, count: 9, blur: .4, spread: 1.25, drift: .35, twist: 0, shift: .06, round: .18,
    bevel: .3, refract: 2.5, chroma: 1, frost: 1, gloss: 0, sheen: .8, light: -180, grain: .05, tContrast: .6, tHue: 0,
    scale: 1, layout: 'caption', seed: 7, colors: PALS[5]};
  const tcv = document.createElement('canvas'), tctx = tcv.getContext('2d');
  let textDirty = true;
  const KINDS = ['anchor','diagonal','caption','column','stagger'];
const rng = seed => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const fontStr = (role, px) => `400 ${px}px GP, system-ui, sans-serif`;
function setFont(role, px){ tctx.font = fontStr(role, px); if ('letterSpacing' in tctx) tctx.letterSpacing = (-px * (role === 'hero' ? .035 : .005)).toFixed(2) + 'px'; }
function measure(text, role, px, indent){
  setFont(role, px);
  const lines = text.split('\n');
  const cap = tctx.measureText('H').actualBoundingBoxAscent || px * .7;
  const lh = px * (role === 'hero' ? .98 : 1.12);
  const w = Math.max(1, ...lines.map((l, i) => tctx.measureText(l).width + (i ? indent * px : 0)));
  return {lines, cap, lh, w, h: cap + (lines.length - 1) * lh + px * .22};
}
function box(m){ const x0 = m.align === 'left' ? m.x : m.x - m.w; return {x0, y0:m.y, x1:x0 + m.w, y1:m.y + m.h}; }
const hit = (a, b, p) => a.x0 < b.x1 + p && b.x0 < a.x1 + p && a.y0 < b.y1 + p && b.y0 < a.y1 + p;
function fits(ms, R, M){
  const bs = ms.map(box), lo = M - 1, hi = R - M + 1;
  if (bs.some(b => b.x0 < lo || b.y0 < lo || b.x1 > hi || b.y1 > hi)) return false;
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (hit(bs[i], bs[j], ms[i].role === 'hero' || ms[j].role === 'hero' ? R * .02 : -1)) return false;
  return true;
}
/* Gestalt rules: one dominant hero (scale contrast), details share one small size (similarity),
   details sit together as a tight group (proximity), and everything hangs off the hero's edge
   or one inner grid line (alignment). Nothing is centered. */
function compose(kind, ms, R, M, W, o){
  const H = ms.find(m => m.role === 'hero'); if (!H) return;
  const D = ms.filter(m => m.role === 'detail');
  const col = W / 12;
  const g = D.length ? D[0].px * .38 : 0;
  const dh = D.reduce((a, m) => a + m.h, 0) + g * Math.max(0, D.length - 1);
  const dw = Math.max(0, ...D.map(m => m.w));
  const axisX = M + Math.max(0, Math.min(o.axis, Math.floor((W - dw) / col))) * col;
  const stackD = (x, y, align) => { let yy = y; D.forEach(m => { m.x = x; m.y = yy; m.align = align; yy += m.h + g; }); };
  const ha = o.heroRight ? 'right' : 'left', hx = o.heroRight ? R - M : M;
  H.align = ha; H.x = hx; H.y = o.heroTop ? M : R - M - H.h;
  const farY = o.heroTop ? R - M - dh : M;
  if (kind === 'anchor') stackD(hx, farY, ha);
  else if (kind === 'diagonal') stackD(o.heroRight ? M : R - M, farY, o.heroRight ? 'left' : 'right');
  else if (kind === 'caption') {
    const gap = Math.max(H.px * .2, R * .035);
    const y = o.heroTop ? H.y + H.h + gap : H.y - gap - dh;
    if (o.capOwn) stackD(hx, y, ha); else stackD(axisX, y, 'left');
  }
  else if (kind === 'column') stackD(axisX, farY, 'left');
  else {
    const top = o.heroTop ? H.y + H.h + H.px * .35 : M, bot = o.heroTop ? R - M : H.y - H.px * .35;
    const n = D.length, tot = D.reduce((a, m) => a + m.h, 0), gap = n > 1 ? (bot - top - tot) / (n - 1) : 0;
    let y = n > 1 ? top : (o.heroTop ? bot - (D[0] ? D[0].h : 0) : top);
    D.forEach((m, i) => { m.align = 'left'; m.x = (i % 2 === 0) === o.capOwn ? M : axisX; m.y = y; y += m.h + gap; });
  }
}
function relayout(){
  const R = tcv.width, M = .04 * R, W = R - 2 * M;
  const items = FIELDS.filter(f => f.text.trim());
  const r0 = rng(S.seed + 1);
  const kind = S.layout === 'random' || !KINDS.includes(S.layout) ? KINDS[Math.floor(r0() * KINDS.length)] : S.layout;
  let hi = items.findIndex(f => f.size === 'hero');
  if (hi < 0) { const c = items.map((f, i) => i).filter(i => items[i].size !== 'detail'); hi = !c.length ? 0 : c[Math.floor(r0() * c.length)]; }
  const o = {
    heroSpan: .62 + r0() * .38, heroTop: r0() < .5, heroRight: r0() < .3, capOwn: r0() < .5,
    heroIndent: [0, 0, .2, .45][Math.floor(r0() * 4)], axis: [5, 6, 7, 8][Math.floor(r0() * 4)],
    detailPx: R * [.028, .032, .038][Math.floor(r0() * 3)]
  };
  let k = 1, ms = [];
  for (let t = 0; t < 20; t++) {
    ms = items.map((f, i) => {
      if (i === hi) {
        const base = measure(f.text, 'hero', 100, o.heroIndent);
        let px = 100 * W / base.w * Math.min(1, o.heroSpan * S.scale) * k;
        let m = measure(f.text, 'hero', px, o.heroIndent);
        if (m.h > W * .58) { px *= W * .58 / m.h; m = measure(f.text, 'hero', px, o.heroIndent); }
        return {...m, px, role: 'hero', indent: o.heroIndent};
      }
      let px = o.detailPx * S.scale * Math.min(1, k * 1.2);
      let m = measure(f.text, 'detail', px, 0);
      if (m.w > W * .9) { px *= W * .9 / m.w; m = measure(f.text, 'detail', px, 0); }
      return {...m, px, role: 'detail', indent: 0};
    });
    compose(kind, ms, R, M, W, o);
    if (fits(ms, R, M)) break;
    k *= .92;
  }
  tctx.clearRect(0, 0, R, R); tctx.fillStyle = '#fff'; tctx.textBaseline = 'alphabetic';
  for (const m of ms) {
    setFont(m.role, m.px); tctx.textAlign = m.align;
    m.lines.forEach((ln, i) => { const ind = i ? m.indent * m.px : 0; const x = m.align === 'left' ? m.x + ind : m.x - ind; tctx.fillText(ln, x, m.y + m.cap + i * m.lh); });
  }
  textDirty = true;
}
  const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  function okL(hex){
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), q = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return .2104542553 * l + .793617785 * m - .0040720468 * q;
}
function typeL(){
  const L = S.colors.slice(1).reduce((a, c) => a + okL(c), 0) / 5, d = .26 + .4 * S.tContrast;
  return L > .6 ? Math.max(.1, L - d) : Math.min(.97, L + d);
}
  function shuffleColor(){
    const R = Math.random;
    if (R() < .4) { const p = PALS[Math.floor(R() * PALS.length)]; S.colors = [p[0], ...p.slice(1).sort(() => R() - .5)]; }
    else {
      const h = R() * 360, dark = R() < .2, step = 12 + R() * 28;
      const cols = [0, 1, 2, 3, 4].map(i => hsl((h + (i - 2) * step + 360) % 360, 55 + R() * 30, dark ? 35 + R() * 25 : 52 + R() * 26));
      S.colors = [dark ? hsl(h, 20, 8) : hsl((h + 20) % 360, 18 + R() * 10, 88 + R() * 5), ...cols];
    }
  }
  function shuffleAll(){
    const R = Math.random, r = (a, b) => a + R() * (b - a), ri = (a, b) => Math.round(r(a, b));
    Object.assign(S, {
      speed: r(.15, .7), count: ri(5, 14), spread: r(.9, 1.8), drift: r(0, .8), twist: R() < .5 ? 0 : r(0, .6), shift: r(.02, .2), round: r(0, .5),
      bevel: r(.15, .5), refract: r(.8, 3), chroma: r(0, 1), frost: r(0, 1), gloss: r(0, .5), sheen: r(0, 1), light: ri(-180, 180),
      scale: r(.8, 1.3), tContrast: r(.4, 1), tHue: ri(-35, 35), layout: KINDS[Math.floor(R() * KINDS.length)], seed: Math.floor(R() * 99999)
    });
    shuffleColor(); relayout(); draw();
  }
  const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  const NAMES = ['uA', 'uB', 'uC', 'uD', 'uE', 'uF', 'uG', 'uBg'], loc = {};
  for (const n of [...NAMES, 'uPal', 'uTex']) loc[n] = gl.getUniformLocation(prog, n);
  gl.bindVertexArray(gl.createVertexArray());
  const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.useProgram(prog); gl.uniform1i(loc.uTex, 0);
  const U = new Float32Array(56);
  let t = 0, last = 0, on = false;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function draw(){
    if (textDirty) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tcv); textDirty = false; }
    const R = cv.width, c = S.colors;
    U.set([R, R, t, S.count, S.speed, S.blur, S.spread, S.drift, 1, 0, S.refract, S.chroma,
      S.frost, S.gloss, 0, 1, S.grain, S.round, S.tHue * Math.PI / 180, 5, S.bevel, S.light * Math.PI / 180, S.twist, S.shift,
      typeL(), S.sheen, S.tContrast, 1, ...rgb(c[0]), 1]);
    for (let i = 0; i < 6; i++) U.set([...rgb(c[1 + (i % 5)]), 1], 32 + i * 4);
    gl.viewport(0, 0, R, R);
    NAMES.forEach((n, i) => gl.uniform4fv(loc[n], U.subarray(i * 4, i * 4 + 4)));
    gl.uniform4fv(loc.uPal, U.subarray(32, 56));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now){
    if (!on) return;
    const held = document.documentElement.classList.contains('held');     // the page's pause button
    if (!held) t += Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (!held) draw(); requestAnimationFrame(frame);
  }
  function size(){
    const r = Math.min(1400, Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2)));
    if (r && r !== cv.width) { cv.width = cv.height = tcv.width = tcv.height = r; relayout(); draw(); }
  }
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !on && !still) { on = true; last = performance.now(); requestAnimationFrame(frame); } else if (!v) on = false; }).observe(cv);
  let used = false, nudges = 0, nt = 0;
  const go = () => { used = true; clearTimeout(nt); btn.classList.remove('nudge', 'spin'); void btn.offsetWidth; btn.classList.add('spin'); shuffleAll(); };
  btn.addEventListener('click', go); cv.addEventListener('click', go);
  btn.addEventListener('animationend', e => { if (e.target === btn || e.animationName === 'ndspin') btn.classList.remove('nudge', 'spin'); });
  // a gentle nudge on the button, a few times, until someone tries it
  const nudge = () => { if (used || still || nudges >= 3 || document.documentElement.classList.contains('held')) return; nudges++; btn.classList.remove('nudge'); void btn.offsetWidth; btn.classList.add('nudge'); nt = setTimeout(nudge, 6500); };
  new IntersectionObserver(es => { clearTimeout(nt); if (es[0].isIntersecting && !used) nt = setTimeout(nudge, 1800); }, {threshold: .6}).observe(cv);
  document.fonts.load('400 64px GP').then(() => { relayout(); draw(); });
  size(); relayout(); draw();
  }
}
