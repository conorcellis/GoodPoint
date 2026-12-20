/* The headline's changing word: "A {creative|technology} company".
   The word reshapes into the next one, letter outlines and all. The outlines come from fonts/saans-outlines.json,
   made from the same Saans file the page uses (tools/saans-outlines.py), and are laid out with the headline's own size,
   letter spacing and kerning, so the moving word is the same type as the words around it.
   The real word stays in the line (transparent) for layout, selection and search, and the drawn one sits over it. Each letter shape travels as one solid piece
   (turning, scaling, lifting a little as it travels) while its outline reshapes, on a soft spring. */
(function(){
'use strict';
const els=[...document.querySelectorAll('.mw[data-words]')];
if(!els.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;

const K=112,HOLD=1300,DUR=1050,FIRST=1900,NS='http://www.w3.org/2000/svg';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const spring=x=>x<=0?0:x>=1?1:1-Math.exp(-4.5*x)*(Math.cos(7.5*x)+.6*Math.sin(7.5*x));

/* outlines: one closed ring of K points per contour, in px, baseline at y=0 */
function layout(F,word,fs,ls){
  const s=fs/F.upm,rings=[];let x=0;
  for(let i=0;i<word.length;i++){const ch=word[i],g=F.g[ch];if(!g)return null;
    for(const r of g[1]){const pts=[];for(let j=0;j<r.length;j+=2)pts.push([x+r[j]*s,-r[j+1]*s]);rings.push(pts)}
    x+=g[0]*s+(F.k[ch+(word[i+1]||'')]||0)*s+ls}
  return{rings,w:x};
}
function area(r){let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2}
function resample(r){const n=r.length,d=[0];for(let i=1;i<=n;i++){const p=r[i-1],q=r[i%n];d.push(d[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]))}
  const L=d[n],out=[];let j=0;for(let k=0;k<K;k++){const t=k/K*L;while(d[j+1]<t)j++;const p=r[j],q=r[(j+1)%n],u=(t-d[j])/((d[j+1]-d[j])||1);out.push([lerp(p[0],q[0],u),lerp(p[1],q[1],u)])}
  return out}
function inside(pt,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
/* each contour as K points; outers wind one way and counters the other, so the page fills them with the nonzero rule
   and a letter that grows out of its neighbour merges with it instead of cutting a hole in it */
function shapes(L){
  const raw=L.rings.filter(r=>Math.abs(area(r))>.05);
  const all=raw.map((r,i)=>{const pts=resample(r);if(area(pts)<0)pts.reverse();let cx=0,cy=0;for(const p of pts){cx+=p[0];cy+=p[1]}cx/=K;cy/=K;
    const holders=raw.map((o,j)=>j!==i&&inside(r[0],o)?j:-1).filter(j=>j>=0);
    return{pts,cx,cy,nx:cx/L.w,hole:holders.length%2===1,holders}});
  const outers=all.filter(r=>!r.hole);
  for(const o of outers)o.holes=[];
  for(const h of all.filter(r=>r.hole)){h.pts.reverse();const par=outers.find(o=>h.holders.includes(all.indexOf(o)));(par||outers[0]).holes.push(h)}
  return outers}
function align(a,b){let best=0,bd=Infinity;for(let o=0;o<K;o++){let s=0;for(let i=0;i<K;i+=2){const p=a[i],q=b[(i+o)%K];s+=(p[0]-q[0])**2+(p[1]-q[1])**2}if(s<bd){bd=s;best=o}}
  const out=new Array(K);for(let i=0;i<K;i++)out[i]=b[(i+best)%K];return out}
const dot=(x,y)=>Array.from({length:K},()=>[x,y]);
function frame(pts){let cx=0,cy=0;for(const p of pts){cx+=p[0];cy+=p[1]}cx/=K;cy/=K;
  let a=0,b=0,c=0;for(const p of pts){const dx=p[0]-cx,dy=p[1]-cy;a+=dx*dx;b+=dy*dy;c+=dx*dy}
  const s=Math.sqrt((a+b)/K),th=.5*Math.atan2(2*c,a-b);if(s<1e-6)return{cx,cy,th:0,s:0,n:null};
  const co=Math.cos(-th),si=Math.sin(-th);return{cx,cy,th,s,n:pts.map(p=>{const dx=(p[0]-cx)/s,dy=(p[1]-cy)/s;return[co*dx-si*dy,si*dx+co*dy]})}}
function greedy(xa,xb,cost){const c=[];xa.forEach((p,i)=>xb.forEach((q,j)=>c.push([i,j,cost(p,q)])));c.sort((x,y)=>x[2]-y[2]);
  const ua=new Set(),ub=new Set(),m=[];for(const[i,j]of c){if(ua.has(i)||ub.has(j))continue;ua.add(i);ub.add(j);m.push([i,j])}
  return{m,ra:xa.filter((_,i)=>!ua.has(i)),rb:xb.filter((_,j)=>!ub.has(j))}}
function nearest(ring,x,y){let b=ring[0],d=Infinity;for(const p of ring){const e=(p[0]-x)**2+(p[1]-y)**2;if(e<d){d=e;b=p}}return b}
const into=(F,pts,flip)=>pts.map(p=>{const dx=(p[0]-F.cx)/F.s,dy=(p[1]-F.cy)/F.s,c=Math.cos(-F.th),s=Math.sin(-F.th),x=c*dx-s*dy,y=s*dx+c*dy;return flip?[-x,-y]:[x,y]});
const mid=n=>{let x=0,y=0;for(const p of n){x+=p[0];y+=p[1]}return dot(x/K,y/K)};
/* letters pair with letters across the word. Each letter moves as one piece; its counters ride inside it,
   pairing with the other letter's counters and opening or closing where they sit */
function letter(a,b,nx,ha,hb,fs){
  const fa=frame(a),fb=frame(b);
  if(!fa.n){fa.n=fb.n;fa.th=fb.th;fa.ref=fb}if(!fb.n){fb.n=fa.n;fb.th=fa.th;fb.ref=fa}
  let d=fb.th-fa.th;while(d>Math.PI)d-=2*Math.PI;while(d<=-Math.PI)d+=2*Math.PI;
  let nb=fb.n,flip=false;if(Math.abs(d)>Math.PI/2){d-=Math.sign(d)*Math.PI;nb=nb.map(q=>[-q[0],-q[1]]);flip=true}
  const FA=fa.s?fa:fb,FB=fb.s?fb:fa,flipA=fa.s?false:flip,flipB=fb.s?flip:false,holes=[];
  const h=greedy(ha,hb,(p,q)=>Math.hypot(p.cx-q.cx,p.cy-q.cy));
  h.m.forEach(([i,j])=>holes.push({a:into(FA,ha[i].pts,flipA),b:into(FB,align(ha[i].pts,hb[j].pts),flipB),open:0}));
  h.ra.forEach(p=>{const n=into(FA,p.pts,flipA);holes.push({a:n,b:mid(n),open:-1})});
  h.rb.forEach(q=>{const n=into(FB,q.pts,flipB);holes.push({a:mid(n),b:n,open:1})});
  return{fa,fb,nb,dth:d,nx,holes}}
function pairUp(A,B,fs){const out=[];
  const g=greedy(A,B,(p,q)=>Math.abs(p.nx-q.nx)*6+Math.abs(p.cy-q.cy)/fs);
  for(const[i,j]of g.m){const a=A[i],b=B[j];out.push(letter(a.pts,align(a.pts,b.pts),(a.nx+b.nx)/2,a.holes,b.holes,fs))}
  /* a letter with no partner grows out of the nearest letter's edge, or folds back into it */
  const near=(list,o)=>list.reduce((best,r)=>Math.hypot(r.cx-o.cx,r.cy-o.cy)<Math.hypot(best.cx-o.cx,best.cy-o.cy)?r:best,list[0]);
  for(const a of g.ra){const n=B.length?nearest(near(B,a).pts,a.cx,a.cy):[a.cx,a.cy];out.push(letter(a.pts,dot(n[0],n[1]),a.nx,a.holes,a.holes.map(x=>x),fs))}
  for(const b of g.rb){const n=A.length?nearest(near(A,b).pts,b.cx,b.cy):[b.cx,b.cy];out.push(letter(dot(n[0],n[1]),b.pts,b.nx,b.holes.map(x=>x),b.holes,fs))}
  return out}

function init(el,F){
  const words=el.dataset.words.split('|'),txt=el.querySelector('.mw-t');
  if(words.length<2||!txt)return;
  const svg=document.createElementNS(NS,'svg'),paths=[];
  svg.setAttribute('class','mw-s');svg.setAttribute('aria-hidden','true');el.appendChild(svg);
  /* each word has its own colour (--mw-0, --mw-1… on .mw); every letter changes colour as it moves */
  const hue=i=>getComputedStyle(el).getPropertyValue('--mw-'+i).trim()||'currentColor';
  const mixOK=window.CSS&&CSS.supports('color','color-mix(in oklab, red 50%, blue)');
  const tint=(a,b,k)=>k<=0?a:k>=1?b:mixOK?`color-mix(in oklab, ${b} ${(k*100).toFixed(1)}%, ${a})`:k<.5?a:b;
  const mark=document.createElement('i');mark.className='mw-b';txt.appendChild(mark);
  let cur=0,seen=true,timer=0,running=false;const cache={};

  function measure(){const cs=getComputedStyle(el),fs=parseFloat(cs.fontSize),ls=cs.letterSpacing==='normal'?0:parseFloat(cs.letterSpacing)||0;return{fs,ls}}
  function plan(a,b){const{fs,ls}=measure(),key=a+'>'+b+'@'+fs+'/'+ls;if(cache[key])return cache[key];
    const La=layout(F,words[a],fs,ls),Lb=layout(F,words[b],fs,ls);if(!La||!Lb)return null;
    const edge=L=>L.rings.reduce((m,r)=>r.reduce((n,p)=>Math.max(n,p[0]),m),-1e9);
    return cache[key]={pairs:pairUp(shapes(La),shapes(Lb),fs),wa:La.w,wb:Lb.w,pa:La.w-edge(La),pb:Lb.w-edge(Lb),fs}}

  /* the box the word takes in the line never cuts into the next word: it grows ahead of the letters and shrinks behind them */
  function draw(P,t,ca,cb){let right=-1e9,n=0;
    for(const p of P.pairs){let d='';const x0=clamp((t-p.nx*.3)/.7,0,1),lt=ease(x0),st=spring(x0),fa=p.fa,fb=p.fb,dx=fb.cx-fa.cx;
      const cx=lerp(fa.cx,fb.cx,st),cy=lerp(fa.cy,fb.cy,st)-Math.sin(Math.PI*lt)*clamp(Math.abs(dx)/P.fs,0,1)*P.fs*.14;
      const th=fa.th+p.dth*st,s=Math.max(0,lerp(fa.s,fb.s,st)),co=Math.cos(th)*s,sn=Math.sin(th)*s;
      if(s<.01)continue;
      const ring=(na,nb,k)=>{for(let i=0;i<K;i++){const u=spring(clamp((k-(i/K)*.18)/.82,0,1)),nx=lerp(na[i][0],nb[i][0],u),ny=lerp(na[i][1],nb[i][1],u),x=cx+co*nx-sn*ny;
          if(x>right)right=x;d+=(i?'L':'M')+x.toFixed(2)+' '+(cy+sn*nx+co*ny).toFixed(2)}d+='Z'};
      ring(fa.n,p.nb,x0);
      /* counters ride inside their letter, scaled with it; new ones open a little ahead so letters never read as solid blobs */
      for(const h of p.holes){const k=h.open>0?clamp(x0/.6,0,1):h.open<0?clamp((x0-.15)/.6,0,1):x0;
        const ha=h.a,hb=h.b;if(!p.fa.s){ring(hb,hb,1);continue}if(!p.fb.s){ring(ha,ha,0);continue}ring(ha,hb,k)}
      const path=paths[n]||svg.appendChild(paths[n]=document.createElementNS(NS,'path'));n++;
      path.setAttribute('d',d);path.style.fill=tint(ca,cb,lt)}
    for(let i=n;i<paths.length;i++)paths[i].setAttribute('d','');
    return Math.max(lerp(P.wa,P.wb,ease(t)),right+lerp(P.pa,P.pb,t))}

  function morph(){
    const next=(cur+1)%words.length,P=plan(cur,next);if(!P){return}
    running=true;svg.style.top=mark.offsetTop+'px';const ca=hue(cur),cb=hue(next);
    el.style.width=P.wa+'px';draw(P,0,ca,cb);
    const t0=performance.now();
    (function step(now){const t=clamp((now-t0)/DUR,0,1);
      const w=draw(P,t,ca,cb);el.style.width=(t<1?w:P.wb)+'px';
      if(t<1){requestAnimationFrame(step);return}
      cur=next;txt.firstChild.nodeValue=words[cur];el.style.width='';running=false;queue(HOLD)})(t0)}
  /* at rest the drawn word sits exactly over the real text, which stays in place (transparent) for layout, selection and search */
  function rest(){if(running)return;const P=plan(cur,(cur+1)%words.length);if(!P)return;svg.style.top=mark.offsetTop+'px';const c=hue(cur);draw(P,0,c,c);el.classList.add('on')}
  rest();new ResizeObserver(rest).observe(el.parentElement);
  function queue(ms){clearTimeout(timer);timer=setTimeout(()=>{timer=0;if(seen&&!document.hidden)morph()},ms)}

  new IntersectionObserver(es=>{seen=es[0].isIntersecting;if(seen&&!timer&&!running)queue(900)}).observe(el);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&seen&&!timer&&!running)queue(900)});
  queue(FIRST);
}

(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>fetch('fonts/saans-outlines.json')).then(r=>r.ok?r.json():null)
  .then(F=>{if(F)els.forEach(el=>init(el,F))}).catch(()=>{});
})();
