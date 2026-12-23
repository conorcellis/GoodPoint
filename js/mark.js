/* The moving mark: the generator from the essay on agentic brand systems, drawn small. Six soft squares at a time are born in the middle, grow, drift, and
   fade, seen through a thick piece of glass. It's drawn live, so it's sharp at any size and can change color. A new color starts with the next
   square and travels out with it, so it never cuts. There's one canvas, and it goes wherever the mark's tile goes. */
/* each set is five colors from one Poetic Palettes capture */
export const COLORS = [
  ['#418da7', '#feefe4', '#6b5c52', '#e0cebe', '#a18e7b'],   // ceiling: at rest
  ['#0070ff', '#a5d1ff', '#123671', '#c4b5a1', '#5499ff'],   // screen: creative
  ['#c992de', '#d8f1d1', '#254c2c', '#a7cea7', '#b865a2'],   // toothpaste: technology
  ['#fbb047', '#ffd5a6', '#ce8834', '#ffbc80', '#e8a045'],   // lamps: the closing tile's own, which never changes. Every one is light enough for black words
];
/* spare sets, for a season or a project. Nothing uses them until one is moved into COLORS */
export const MORE = [
  ['#f598b8', '#e4e9ea', '#7e5861', '#e0f59a', '#b88291'],   // ivy, led by pink
  ['#acc868', '#e0f59a', '#6d8b37', '#b1c8e3', '#f598b8'],   // ivy, led by green
  ['#ff8d84', '#c3ceda', '#3c4c64', '#fbb1b1', '#919dae'],   // sidewalk
  ['#4177be', '#c7e3f7', '#163970', '#8acafa', '#2d61ad'],   // scaffolding
  ['#7b93b4', '#f7e493', '#3e4346', '#afc0da', '#ccb786'],   // dusk
  ['#4594cd', '#fdebc6', '#af9544', '#99c7dc', '#ffda8a'],   // plant
  ['#7295cc', '#e4d4bc', '#804c3f', '#d19289', '#6581ad'],   // paper bag
];
const SPEED = .35, HOVER = 2.4, RUSH = 1100, BORN = 5;     // squares born a second, how much faster under the pointer, how long a change takes, and how many squares it takes
const BLUR = .46;
const VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `#version 300 es
precision highp float;precision highp int;
uniform vec2 R;uniform float t,base;uniform vec2 cut;uniform vec3 c[15];out vec4 o;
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
float vnoise(vec2 q){
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
int set(float id){return id>cut.y?10:id>cut.x?5:0;}
vec3 pal(float x,int s){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);int k=int(i-5.*floor(i/5.)),n=k==4?0:k+1;return mix(c[s+k],c[s+n],f);}
vec3 squares(vec2 p){
  float f=fract(base),fb=floor(base);vec3 col=pal(t*.03+.37,set(fb));
  for(int k=0;k<6;k++){float kf=float(k),ph=max((f+5.-kf)/6.,1e-4),id=fb+kf,r2=h11(id+17.3),size=1.25*pow(ph,.8);
    vec2 ctr=vec2(sin(id*2.1+t*.31),cos(id*1.7+t*.27))*.0875*ph;float w=${BLUR}*(.15+ph*1.1),d=sdBox(p-ctr,vec2(size),size*.18);
    col=mix(col,pal(id+t*.06+r2*.3,set(id)),(1.-smoothstep(-w,w,d))*smoothstep(0.,.06,ph)*(1.-smoothstep(.86,1.,ph)));}
  return col;}
void main(){
  vec2 p=gl_FragCoord.xy/R*2.-1.;p.y=-p.y;const float T=.3;float k=.3*T+.03;vec4 dd=vec4(1.+p.x,1.-p.x,1.+p.y,1.-p.y);float m=min(min(dd.x,dd.y),min(dd.z,dd.w));vec4 ww=exp(-(dd-m)/k);float sw=ww.x+ww.y+ww.z+ww.w,dist=max(m-k*log(sw),0.);
  vec2 g=vec2(ww.y-ww.x,ww.w-ww.z)/sw;float x=exp(-pow(dist/(.6*T),2.));vec2 sp=p-g*(x*x*.75+pow(x,6.)*.5)*.9*T*.9;float ca=.035*(.12+pow(x,1.5)*1.5);
  vec3 acc=vec3(0.),ws=vec3(0.);for(int j=0;j<12;j++){float w=float(j)/11.,a=float(j)*2.39996;vec3 s=squares(sp-g*ca*(w-.5)*2.+vec2(cos(a),sin(a))*.05*sqrt((float(j)+.5)/12.)),q=vec3(smoothstep(.3,1.,w)+.15,1.-abs(w-.5)*1.4,smoothstep(.7,0.,w)+.15);acc+=s*q;ws+=q;}
  vec3 col=acc/ws;col=mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.12);col+=col*pow(x,3.)*.18;
  vec2 ld=vec2(-1.,0.);col+=((1.-smoothstep(0.,1.3,length(p-ld*.7)))*.16+(1.-smoothstep(0.,.55,abs(dot(p,ld)-.45)))*.06)*.8;
  vec2 seed=floor(t*24.)*vec2(113.,71.),q=gl_FragCoord.xy/1.25+seed;float n=(vnoise(q)+.6*vnoise(q*1.9+17.)+.45*hash2(gl_FragCoord.xy+seed*.37))/2.05-.5,l=dot(col,vec3(.299,.587,.114));col+=n*.06*(.5+2.*l*(1.-l));
  o=vec4(clamp(col,0.,1.),1.);}`;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), NEVER = 1e6;
/* the first three take turns. The last belongs to the closing tile */
const TURNS = COLORS.length - 1;
export function mark(still, own = 0) {
  const cv = document.createElement('canvas'); cv.className = 'mk'; cv.setAttribute('aria-hidden', 'true'); let now = own, t = 3, base = 3.6, last = 0, rush = 0, pace = 1, near = false, held = false, wide = 0, gl = null, L = {}, sets = [own, own, own], cut = [NEVER, NEVER];
  const plain = () => { cv.style.background = COLORS[now][2]; };
  const start = () => {
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return plain();
    const g = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); gl.attachShader(g, o); } gl.linkProgram(g); if (!gl.getProgramParameter(g, gl.LINK_STATUS)) { gl = null; return plain(); }
    gl.useProgram(g); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(g, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); for (const n of ['R', 't', 'base', 'cut', 'c']) L[n] = gl.getUniformLocation(g, n); paint();
  };
  const paint = () => gl.uniform3fv(L.c, sets.flatMap(i => COLORS[i].flatMap(rgb)));
  const draw = () => { if (!gl || !cv.clientWidth) return; const w = Math.min(512, Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2))); const h = Math.max(1, Math.round(w * cv.clientHeight / cv.clientWidth)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } gl.uniform2f(L.R, w, h); gl.uniform1f(L.t, t); gl.uniform1f(L.base, base); gl.uniform2f(L.cut, ...cut); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const step = at => {
    requestAnimationFrame(step); const dt = Math.min(.05, (at - last) / 1000 || 0); last = at; if (document.hidden || !cv.isConnected) return; const b = cv.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return; if (held && rush <= 0) { if (cv.clientWidth !== wide) { wide = cv.clientWidth; draw(); } return; } wide = cv.clientWidth;
    pace += ((near ? HOVER : 1) - pace) * (1 - Math.exp(-dt * 5)); t += dt * pace; let v = SPEED * pace; if (rush > 0) { rush = Math.max(0, rush - dt * 1000 / RUSH); v += BORN * 1000 / RUSH * Math.sin(Math.PI * rush) * Math.PI / 2; } base += v * dt; draw();
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; plain(); }); cv.addEventListener('webglcontextrestored', start); start(); if (!still) requestAnimationFrame(step);
  return { cv, draw, get color() { return now; }, get pace() { return pace; }, hover(on) { near = on; }, hold(on) { held = on; wide = 0; },     // held: it stands still, and only moves to finish a change of color
     to(i) {
    i %= TURNS; if (i === now) return; now = i; if (!gl) return plain(); if (still) { sets = [i, i, i]; cut = [NEVER, NEVER]; paint(); return draw(); }
    /* squares not born yet take the new color. What's already on its way out keeps its own */
    const born = Math.floor(base) + 5, n = cut[1] < NEVER ? 2 : cut[0] < NEVER ? 1 : 0; sets = n === 2 ? [sets[1], sets[2], i] : n ? [sets[0], sets[1], i] : [sets[0], i, i]; cut = n === 2 ? [cut[1], born] : n ? [cut[0], born] : [born, NEVER]; paint(); rush = 1;
  } };
}
