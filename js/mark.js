/* The moving mark: soft squares that start in the middle and grow outwards for as long as the page is open. It's drawn live, so it's sharp at any
   size and can change color. A change starts in the middle and travels out with the squares, so it never cuts.
   There's one canvas, and it goes wherever the mark's tile goes. */
export const COLORS = [
  ['#1c6296', '#b9e6d6', '#3aa2b2', '#90e2e0', '#3f86b8'],   // blue: at rest
  ['#d93a24', '#ffd8b4', '#f2714f', '#f9b3bd', '#bf2f5c'],   // creative
  ['#4d8a1e', '#f2f7b4', '#bfdc2c', '#9fdc7c', '#1f7358'],   // technology
];
const RINGS = 2.3, DRIFT = .34, RUSH = 900;                  // squares from the middle to the edge, squares born a second, and how long a change takes
const VS = 'attribute vec2 a;varying vec2 p;void main(){p=a;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;varying vec2 p;uniform float t;uniform vec2 cut;uniform vec3 c[15];
vec3 one(float n){float s=n<cut.y?10.:n<cut.x?5.:0.,k=mod(n*2.,5.);for(int i=0;i<15;i++)if(abs(float(i)-s-k)<.5)return c[i];return c[0];}
float hash(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=abs(p);float r=pow(pow(q.x,9.)+pow(q.y,9.),1./9.),s=r*${RINGS.toFixed(2)}-t,n=floor(s),f=s-n,w=.30+.14*r;
vec3 col=mix(one(n),one(n+1.),smoothstep(1.-w,1.,f));col+=(p.x*.6+p.y*.4)*.045+(hash(gl_FragCoord.xy)-.5)*.022;gl_FragColor=vec4(col,1.);}`;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export function mark(still) {
  const cv = document.createElement('canvas'); cv.className = 'mk'; cv.setAttribute('aria-hidden', 'true'); let now = 0, t = .62, last = 0, rush = 0, gl = null, L = {}, sets = [0, 0, 0], cut = [-1e6, -1e6];
  const plain = () => { cv.style.background = COLORS[now][0]; };
  const start = () => {
    gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return plain();
    const g = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(g, s); } gl.linkProgram(g); if (!gl.getProgramParameter(g, gl.LINK_STATUS)) { gl = null; return plain(); }
    gl.useProgram(g); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(g, 0, 'a'); const a = gl.getAttribLocation(g, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); L = { t: gl.getUniformLocation(g, 't'), cut: gl.getUniformLocation(g, 'cut'), c: gl.getUniformLocation(g, 'c') }; paint();
  };
  const paint = () => gl.uniform3fv(L.c, sets.flatMap(i => COLORS[i].flatMap(rgb)));
  const draw = () => { if (!gl || !cv.clientWidth) return; const w = Math.min(512, Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2))); if (cv.width !== w) { cv.width = cv.height = w; gl.viewport(0, 0, w, w); } gl.uniform1f(L.t, t); gl.uniform2f(L.cut, ...cut); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const step = at => {
    requestAnimationFrame(step); const dt = Math.min(.05, (at - last) / 1000 || 0); last = at; if (document.hidden || !cv.isConnected) return; const b = cv.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return;
    let v = DRIFT; if (rush > 0) { rush = Math.max(0, rush - dt * 1000 / RUSH); v += (RINGS + 1.1) * 1000 / RUSH * Math.sin(Math.PI * rush) * Math.PI / 2; } t += v * dt; draw();
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; plain(); }); cv.addEventListener('webglcontextrestored', start); start(); if (!still) requestAnimationFrame(step);
  return { cv, draw, get color() { return now; }, to(i) {
    i %= COLORS.length; if (i === now) return; now = i; if (!gl) return plain(); if (still) { sets = [i, i, i]; cut = [-1e6, -1e6]; paint(); return draw(); }
    /* squares not born yet take the new color. What's already on its way out keeps its own */
    sets = cut[1] > -1e5 ? [sets[1], sets[2], i] : cut[0] > -1e5 ? [sets[0], sets[1], i] : [sets[0], i, i]; cut = cut[1] > -1e5 ? [cut[1], Math.floor(-t)] : cut[0] > -1e5 ? [cut[0], Math.floor(-t)] : [Math.floor(-t), -1e6]; paint(); rush = 1;
  } };
}
