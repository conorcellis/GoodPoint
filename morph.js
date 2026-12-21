/* The headline's changing word: "A {creative|technology} company".
   Letters the two words share (c, e and t) stay on screen and hop to their new places, changing colour on the way;
   the others tumble up and away and the new ones drop into the gaps. Letters are placed with the headline's own size,
   letter spacing and Saans kerning (fonts/saans-outlines.json, made from the page's font by tools/saans-outlines.py),
   so the moving word sets exactly like the type around it. The real word stays in the line, transparent, for layout,
   selection and search. Each word's colour is --mw-0, --mw-1… on .mw. Every letter moves with a little character of
   its own, and tapping or hovering the word changes it straight away. */
(function(){
'use strict';
const els=[...document.querySelectorAll('.mw[data-words]')];
if(!els.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;

const DUR=1350,HOLD=1500,FIRST=1700;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const spring=(x,d=4.5,f=7.5)=>x<=0?0:x>=1?1:1-Math.exp(-d*x)*(Math.cos(f*x)+d/f*Math.sin(f*x));
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
const rnd=(a,b)=>a+Math.random()*(b-a);
const mixOK=window.CSS&&CSS.supports('color','color-mix(in oklab, red 50%, blue)');
const tint=(a,b,k)=>k<=0?a:k>=1?b:mixOK?`color-mix(in oklab, ${b} ${(k*100).toFixed(1)}%, ${a})`:k<.5?a:b;
const pose=(s,x,y,r=0,sx=1,sy=1)=>{s.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`};

function place(F,word,fs,ls){const s=fs/F.upm,g=[];let x=0;
  for(let i=0;i<word.length;i++){const ch=word[i],gl=F.g[ch];if(!gl)return null;g.push({ch,x});x+=gl[0]*s+(F.k[ch+(word[i+1]||'')]||0)*s+ls}
  return{g,w:x}}

function init(el,F){
  const words=el.dataset.words.split('|'),txt=el.querySelector('.mw-t');
  if(words.length<2||!txt)return;
  const box=document.createElement('span');box.className='mw-l';box.setAttribute('aria-hidden','true');el.appendChild(box);
  const hue=i=>getComputedStyle(el).getPropertyValue('--mw-'+i).trim()||'currentColor';
  const measure=()=>{const cs=getComputedStyle(el);return{fs:parseFloat(cs.fontSize),ls:cs.letterSpacing==='normal'?0:parseFloat(cs.letterSpacing)||0}};
  const letter=(ch,x,col)=>{const s=document.createElement('span');s.textContent=ch;s.style.color=col;s.style.transform=`translate(${x}px,0)`;box.appendChild(s);return s};
  let cur=0,spans=[],seen=true,timer=0,busy=false;

  function rest(){if(busy)return;const{fs,ls}=measure(),P=place(F,words[cur],fs,ls);if(!P)return;
    box.textContent='';spans=P.g.map(q=>letter(q.ch,q.x,hue(cur)));el.classList.add('on')}

  function change(){
    const next=(cur+1)%words.length,{fs,ls}=measure(),A=place(F,words[cur],fs,ls),B=place(F,words[next],fs,ls);if(!A||!B)return;
    busy=true;const ca=hue(cur),cb=hue(next),cand=[],ua=new Set(),ub=new Set(),items=[],keep=[];
    A.g.forEach((p,i)=>B.g.forEach((q,j)=>{if(p.ch===q.ch)cand.push([i,j,Math.abs(i/A.g.length-j/B.g.length)])}));cand.sort((x,y)=>x[2]-y[2]);
    for(const[i,j]of cand){if(ua.has(i)||ub.has(j))continue;ua.add(i);ub.add(j);items.push({s:spans[i],type:'move',x0:A.g[i].x,x1:B.g[j].x,o:j});keep[j]=spans[i]}
    A.g.forEach((p,i)=>{if(!ua.has(i))items.push({s:spans[i],type:'out',x0:p.x,o:i})});
    B.g.forEach((q,j)=>{if(ub.has(j))return;const s=letter(q.ch,q.x,cb);s.style.opacity=0;items.push({s,type:'in',x1:q.x,o:j});keep[j]=s});
    /* each letter gets a little character of its own: travellers crouch, hop and land; leavers tumble up and away; newcomers drop in and bounce */
    items.forEach(it=>{it.r=rnd(18,38)*(Math.random()<.5?-1:1);it.dx=rnd(-.18,.18)*fs;it.h=rnd(.75,1.15)});
    const n=Math.max(A.g.length,B.g.length),sp=Math.min(.055,.28/(n-1)),t0=performance.now();
    (function step(now){const t=clamp((now-t0)/DUR,0,1);
      el.style.width=lerp(A.w,B.w,B.w>A.w?ease(clamp(t/.42,0,1)):ease(clamp((t-.35)/.55,0,1)))+'px';   // makes room early for a longer word, gives it back late for a shorter one
      for(const it of items){const lt=clamp((t-it.o*sp)/(1-sp*(n-1)),0,1);
        if(it.type==='move'){const e=ease(clamp((lt-.1)/.75,0,1)),land=clamp((lt-.85)/.15,0,1),dir=Math.sign(it.x1-it.x0)||1;
          const hop=Math.sin(Math.PI*e)*fs*.42*it.h,squash=.16*bell(lt,.06,.06)+.14*bell(lt,.86,.07)-.1*Math.sin(Math.PI*e);
          pose(it.s,lerp(it.x0,it.x1,spring(clamp((lt-.1)/.8,0,1))),-hop,Math.sin(Math.PI*e)*dir*9,1+squash*.6,1-squash);it.s.style.color=tint(ca,cb,e)}
        else if(it.type==='out'){const k=ease(clamp(lt/.6,0,1));pose(it.s,it.x0+it.dx*k,-k*fs*.7,it.r*k,1-.25*k,1-.25*k);it.s.style.opacity=1-k}
        else{const k=clamp((lt-.32)/.68,0,1),y=(1-spring(k,5,11))*-fs*.75,v=Math.abs(1-spring(k,5,11));
          pose(it.s,it.x1,y,it.r*.45*(1-spring(k,5,11)),1+.12*bell(k,.3,.09),1-.16*bell(k,.3,.09));it.s.style.opacity=clamp(k*3.5,0,1)}}
      if(t<1)return requestAnimationFrame(step);
      items.forEach(it=>{if(it.type==='out')it.s.remove()});spans=keep;cur=next;txt.firstChild.nodeValue=words[cur];el.style.width='';busy=false;queue(HOLD)})(t0)}

  /* tap or hover the word to change it now */
  const poke=()=>{if(busy)return;clearTimeout(timer);timer=0;change()};
  el.addEventListener('click',poke);el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')poke()});
  function queue(ms){clearTimeout(timer);timer=setTimeout(()=>{timer=0;if(seen&&!document.hidden)change()},ms)}
  rest();new ResizeObserver(rest).observe(el.parentElement);
  new IntersectionObserver(es=>{seen=es[0].isIntersecting;if(seen&&!timer&&!busy)queue(900)}).observe(el);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&seen&&!timer&&!busy)queue(900)});
  queue(FIRST);
}

(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>fetch('fonts/saans-outlines.json')).then(r=>r.ok?r.json():null)
  .then(F=>{if(F)els.forEach(el=>init(el,F))}).catch(()=>{});
})();
