/* Clips that rearrange themselves.

   The rules:
   1. The frame is a row of blocks (a column on phones). Each block is four clips that meet at its seams.
   2. A clip is always a rectangle, and each of its corners is either square or fully round.
   3. One block at a time lines its four clips up into one figure: a circle, a leaf, an arch or a flower. The rest stay rectangles.
   4. Seams slide. Nothing overlaps, cuts or jumps, and the same figure never comes twice in a row.

   arrange(root, {blocks:[[clip,clip,clip,clip],…], …}) where a clip is
   {v:'path'|i:'path', p:poster, ar:width/height, x,y:focal point, z:zoom, t:caption, go:case slug} */
const FIG={ // corners per clip, clockwise from top left; clips run top left, top right, bottom left, bottom right
  circle:['1000','0100','0001','0010'],
  leaf:  ['1000','0000','0000','0010'],
  arch:  ['1000','0100','0000','0000'],
  flower:['0101','1010','1010','0101'],
};
const NONE=['0000','0000','0000','0000'];
export function arrange(root,o){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s=o.seed||(Math.random()*1e9|0);const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const pick=a=>a[rnd()*a.length|0];
  let W=0,H=0,G=8,col=false,n=0,scale=1;
  /* the clips */
  const blocks=o.blocks.map(cl=>({clips:cl.map(c=>{
    const el=document.createElement('a');el.className='ar-t';el.tabIndex=-1;if(c.go){el.href='work/'+c.go+'.html';el.dataset.go=c.go}
    const w=document.createElement('span');w.className='ar-m';w.style.width=(c.ar>=1?1200:1200*c.ar)+'px';w.style.height=(c.ar>=1?1200/c.ar:1200)+'px';
    const m=document.createElement(c.v?'video':'img');
    if(c.v){m.muted=true;m.defaultMuted=true;m.loop=true;m.playsInline=true;m.setAttribute('playsinline','');m.setAttribute('muted','');m.preload='none';m.poster=c.p}else{m.src=c.i;m.alt='';m.className='dr';m.style.animationDelay=(-rnd()*20)+'s';m.decoding='async'}
    if(c.f)m.style.filter=c.f;
    w.appendChild(m);el.appendChild(w);root.appendChild(el);
    return{...c,el,w,m,mw:c.ar>=1?1200:1200*c.ar,mh:c.ar>=1?1200/c.ar:1200}}),
    /* size along the frame, the upright seam, the level seam left and right, then sixteen corners */
    p:new Float64Array(20),v:new Float64Array(20),b:new Float64Array(20),t:new Float64Array(20)}));
  const setFig=(B,f)=>{const c=FIG[f]||NONE;for(let i=0;i<4;i++)for(let k=0;k<4;k++)B.b[4+i*4+k]=+c[i][k]};
  let focus=-1,fig='',lastRect=[];
  /* one of a few ways to divide a block into rectangles; never the way it is divided now */
  function rect(i,narrow){
    const Q=narrow?[[0,.38,.62],[1,.62,.4],[1,.36,.5],[0,.5,.64]]
      :[[.38,.62,.36],[.62,.36,.62],[.42,1,.4],[.6,.6,0],[.4,1,.62],[.58,.38,1],[.36,0,.6],[.64,1,0]];
    let k;do k=rnd()*Q.length|0;while(k===lastRect[i]);lastRect[i]=k;return Q[k]}
  function next(first){
    let f;do f=rnd()*n|0;while(n>1&&f===focus);if(first)f=o.first&&o.first.at<n?o.first.at:0;focus=f;blocks[f].at=performance.now()+(first?0:1050);
    let g;do g=pick(o.figures||['circle','leaf','arch','flower']);while(g===fig);if(first&&o.first)g=o.first.fig;fig=g;
    const L=col?H:W,X=col?W:H,free=L-G*(n-1);                       // along and across
    const f0=n===1?1:Math.min(.8,X*(fig==='arch'&&!col?.84:1)/free);  // a figure stands in a square, an arch a little narrower
    const cut=pick([.36,.42,.58,.64]);let r=0;
    for(let i=0;i<n;i++){const B=blocks[i];
      if(i===f){B.b[0]=f0;B.b[1]=B.b[2]=B.b[3]=.5;setFig(B,fig)}
      else{const share=(1-f0)*(n===3?(r++?1-cut:cut):1);B.b[0]=share;const px=share*free,[x,a,b]=rect(i,!col&&px<X*.62);B.b[1]=x;B.b[2]=a;B.b[3]=b;setFig(B,'')}}
    aim()}
  /* the clip under the pointer asks its seams for more room */
  let over=null;
  function aim(){
    for(let i=0;i<n;i++){const B=blocks[i];B.t.set(B.b);
      if(over&&over.b===i){const k=over.k,lf=k%2===0,up=k<2,yi=lf?2:3;
        if(B.b[1]>0&&B.b[1]<1)B.t[1]=lf?Math.max(.68,B.b[1]):Math.min(.32,B.b[1]);
        if(B.b[yi]>0&&B.b[yi]<1)B.t[yi]=up?Math.max(.68,B.b[yi]):Math.min(.32,B.b[yi])}}
    if(over&&n>1){const m=blocks[over.b].b[0],grow=Math.min(.12,(1-m)*.3);for(let i=0;i<n;i++)blocks[i].t[0]=i===over.b?m+grow:blocks[i].b[0]*(1-grow/(1-m))}
    wake()}
  const snap=()=>blocks.forEach(B=>{B.p.set(B.t);B.v.fill(0)});
  const smax=(a,b)=>Math.pow(Math.pow(a,6)+Math.pow(b,6),1/6);
  function box(c,x,y,w,h,cr){
    const st=c.el.style,on=w>1.5&&h>1.5;if(on!==c.on){c.on=on;st.visibility=on?'visible':'hidden';sync(c)}if(!on)return;
    st.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;st.width=w.toFixed(2)+'px';st.height=h.toFixed(2)+'px';
    const R=(k,a,b)=>cr[k]<.001?0:cr[k]*Math.min(w/(1+cr[a]),h/(1+cr[b]));   // a full corner takes the whole side, or half when its neighbour is round too
    st.borderRadius=`${R(0,1,3).toFixed(1)}px ${R(1,0,2).toFixed(1)}px ${R(2,3,1).toFixed(1)}px ${R(3,2,0).toFixed(1)}px`;
    const q=(col?W:H)*(o.floor||.5),z=c.z||1,S=smax(Math.max(w/c.mw,h/c.mh),Math.max(q/c.mw,q/c.mh))*z,fw=c.mw*S,fh=c.mh*S;
    const tx=Math.min(0,Math.max(w-fw,w/2-c.x*fw)),ty=Math.min(0,Math.max(h-fh,h/2-c.y*fh));
    c.w.style.transform=`translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${S.toFixed(5)})`}
  function draw(){
    const L=col?H:W,X=col?W:H,free=L-G*(n-1);let at=0;
    for(let i=0;i<n;i++){const B=blocks[i],p=B.p,len=p[0]*free,bw=col?X:len,bh=col?len:X,bx=col?0:at,by=col?at:0;at+=len+G;
      const seam=v=>G*Math.min(1,Math.max(0,Math.min(v,1-v))/.06),gx=seam(p[1]),lw=p[1]*(bw-gx),rw=(1-p[1])*(bw-gx);
      [[bx,lw,p[2]],[bx+lw+gx,rw,p[3]]].forEach(([x,w,f],s)=>{const gy=seam(f),th=f*(bh-gy);
        box(B.clips[s],x,by,w,th,p.subarray(4+s*4,8+s*4));
        box(B.clips[s+2],x,by+th+gy,w,(1-f)*(bh-gy),p.subarray(12+s*4,16+s*4))})}}
  /* critically damped springs: they leave slowly, arrive slowly, and can be redirected mid-way without a hitch */
  let raf=0,t0=0,seen=false,w0=o.pace||2.35;
  function tick(t){raf=0;const dt=Math.min(.034,(t-t0)/1000||.016);t0=t;const w=over?4.2:w0;let live=false;
    for(let i=0;i<n;i++){const B=blocks[i];for(let k=0;k<20;k++){const c=k>3&&!over?(B.t[k]?(t<B.at?0:w*1.15):w*1.9):w;if(!c){live=true;continue}   // corners square off first, and round only once the seams have nearly arrived
      const d=B.p[k]-B.t[k],a=-c*c*d-2*c*B.v[k];B.v[k]+=a*dt;B.p[k]+=B.v[k]*dt;if(Math.abs(d)>.0003||Math.abs(B.v[k])>.0003)live=true;else{B.p[k]=B.t[k];B.v[k]=0}}}
    draw();if(live&&seen)raf=requestAnimationFrame(tick)}
  const wake=()=>{if(!raf&&seen&&!reduce){t0=performance.now();raf=requestAnimationFrame(tick)}};
  /* films load once the frame is near and play only while it can be seen and their clip is open */
  function sync(c){if(!c.v)return;const go=c.on&&seen&&!document.hidden&&!reduce;
    if(go){if(!c.m.src){c.m.src=c.v;c.m.autoplay=true}c.m.play().catch(()=>{})}else c.m.pause()}
  const all=()=>blocks.forEach((B,i)=>B.clips.forEach(c=>{if(i>=n&&c.on!==false){c.on=false;c.el.style.visibility='hidden'}sync(c)}));
  let timer=0;const hold=o.hold||5600;
  const queue=(ms=hold)=>{clearTimeout(timer);if(!reduce&&seen&&!document.hidden)timer=setTimeout(()=>{if(over){queue(1200);return}next();queue()},ms)};
  function size(){const w=root.clientWidth,h=root.clientHeight;if(!w||!h||(w===W&&h===H))return;const was=n;W=w;H=h;col=o.blocks.length>1&&w<h*1.25;G=w<700?6:o.gap||8;
    n=o.blocks.length===1?1:col?2:Math.min(o.blocks.length,w/h>2.15?3:2);
    if(n!==was){focus=-1;fig='';next(true)}else{/* keep the arrangement, refit the figure to the new frame */
      const L=col?H:W,X=col?W:H,free=L-G*(n-1);if(n>1){const f=Math.min(.8,X*(fig==='arch'&&!col?.84:1)/free),old=blocks[focus].b[0];blocks.slice(0,n).forEach((B,i)=>B.b[0]=i===focus?f:B.b[0]*(1-f)/(1-old));aim()}}
    snap();draw();all()}
  new ResizeObserver(size).observe(root);size();
  new IntersectionObserver(es=>{seen=es[es.length-1].isIntersecting;all();if(seen){wake();queue(o.wait&&!root._ran?o.wait:hold);root._ran=1}else clearTimeout(timer)},{threshold:.15}).observe(root);
  document.addEventListener('visibilitychange',()=>{all();queue()});
  document.addEventListener('pointerdown',all,{once:true});     // phones that hold autoplay start on the first touch
  const cap=o.caption;
  if(matchMedia('(hover:hover)').matches)blocks.forEach((B,b)=>B.clips.forEach((c,k)=>{
    c.el.addEventListener('pointerenter',()=>{over={b,k};if(!reduce)aim();if(cap){cap.textContent=c.t;cap.classList.add('on')}});
    c.el.addEventListener('pointerleave',()=>{if(over&&over.b===b&&over.k===k)over=null;if(!reduce)aim();if(cap)cap.classList.remove('on')})}));
  root.addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey)return;if(window.gpCase){e.preventDefault();over=null;window.gpCase(a.dataset.go)}});
  return{next:()=>{next();queue()},still(f,at){fig='';focus=-1;const F=o.figures,A=o.first;o.figures=[f];o.first={at:at||0,fig:f};next(true);o.figures=F;o.first=A;snap();draw();clearTimeout(timer)},get state(){return{n,col,focus,fig}}};
}
