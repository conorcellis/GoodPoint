/* The headline's changing word: "A {creative|technology} company".
   Letters the two words share (c, e and t) stay on screen and step to their new places on right-angled paths,
   switching colour on the way; the others slide up and out and the new ones slide into the gaps along the line. Letters are placed with the headline's own size,
   letter spacing and kerning of the headline's font (fonts/saans-outlines.json, or the file named by data-outlines on <html>,
   such as fonts/reckless-m-outlines.json; each made from its font by tools/saans-outlines.py),
   so the moving word sets exactly like the type around it. The real word stays in the line, transparent, for layout,
   selection and search. The word is solid at rest; while its letters move they take the look set in --mw-0, --mw-1… on
   .mw (colours, one per letter in turn, or "outline": hollow letters), and keep it for a beat as they click into place. Tapping or hovering the word changes it
   straight away. */
(function(){
'use strict';
const els=[...document.querySelectorAll('.mw[data-words]')];
if(!els.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;

const DUR=900,HOLD=1250,FIRST=1400;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const sharp=t=>t<=0?0:t>=1?1:t<.5?Math.pow(2,20*t-10)/2:(2-Math.pow(2,-20*t+10))/2;   // exponential in and out: a quick, decisive move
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
  /* each word's colours: a list in --mw-0, --mw-1… on .mw; its letters take them in turn */
  const hue=i=>(getComputedStyle(el).getPropertyValue('--mw-'+i).trim()||'currentColor').split(/[\s,]+/).filter(Boolean);
  const pick=(list,k)=>list[k%list.length];
  const measure=()=>{const cs=getComputedStyle(el);return{fs:parseFloat(cs.fontSize),ls:cs.letterSpacing==='normal'?0:parseFloat(cs.letterSpacing)||0}};
  /* a colour of "invert" draws the letter as the inverse of whatever is behind it (white, difference blend) */
  /* "outline" draws the letter hollow, in the headline's own colour, until it lands */
  const tone=(s,c)=>{s.classList.toggle('ol',c==='outline');if(c==='invert'){s.style.color='#fff';s.style.mixBlendMode='difference'}else{s.style.color=c==='outline'?'':c;s.style.mixBlendMode=''}};
  const letter=(ch,x,col)=>{const s=document.createElement('span');s.textContent=ch;tone(s,col);s.style.transform=`translate(${x}px,0)`;box.appendChild(s);return s};
  let cur=0,spans=[],seen=true,timer=0,busy=false;

  function rest(){if(busy)return;const{fs,ls}=measure(),P=place(F,words[cur],fs,ls);if(!P)return;
    box.textContent='';spans=P.g.map(q=>letter(q.ch,q.x,''));el.classList.add('on')}

  function change(){
    const next=(cur+1)%words.length,{fs,ls}=measure(),A=place(F,words[cur],fs,ls),B=place(F,words[next],fs,ls);if(!A||!B)return;
    busy=true;const ca=hue(cur),cb=hue(next),cand=[],ua=new Set(),ub=new Set(),items=[],keep=[];
    A.g.forEach((p,i)=>B.g.forEach((q,j)=>{if(p.ch===q.ch)cand.push([i,j,Math.abs(i/A.g.length-j/B.g.length)])}));cand.sort((x,y)=>x[2]-y[2]);
    for(const[i,j]of cand){if(ua.has(i)||ub.has(j))continue;ua.add(i);ub.add(j);items.push({s:spans[i],type:'move',x0:A.g[i].x,x1:B.g[j].x,o:j,ia:i});keep[j]=spans[i]}
    A.g.forEach((p,i)=>{if(!ua.has(i))items.push({s:spans[i],type:'out',x0:p.x,o:i})});
    B.g.forEach((q,j)=>{if(ub.has(j))return;const c=pick(cb,j),s=letter(q.ch,q.x,c);s.style.opacity=0;items.push({s,type:'in',x1:q.x,o:j,c});keep[j]=s});
    /* angular, mechanical moves: a shared letter steps out of the line, slides across and steps back in, on right angles
       (letters moving right travel high, letters moving left travel low, so paths never cross and nothing drops into the line below); the others slide
       straight up and out, and the new ones slide in sideways along the line, so nothing crosses the line below. Sharp starts and stops, no bounce */
    const n=Math.max(A.g.length,B.g.length),sp=Math.min(.035,.18/(n-1)),t0=performance.now(),lift=fs*.74;
    /* colour: letters are black at rest. A letter takes its word's colour the moment it moves (a travelling letter switches
       from the old word's colour to the new one's halfway across), keeps it for a beat once it clicks into place, then snaps back to black */
    const span=1-sp*(n-1),FLASH=.26,paint=(it,c)=>{if(it.c!==c){it.c=c;tone(it.s,c)}};
    (function step(now){const T=(now-t0)/DUR,t=clamp(T,0,1);
      el.style.width=lerp(A.w,B.w,B.w>A.w?sharp(clamp(t/.35,0,1)):sharp(clamp((t-.55)/.35,0,1)))+'px';
      for(const it of items){const lt=clamp((t-it.o*sp)/(1-sp*(n-1)),0,1);
        if(it.type==='move'){const dir=Math.sign(it.x1-it.x0),off=it.x1===it.x0?0:dir>0?-lift:-lift*.26;
          const a=sharp(clamp(lt/.26,0,1)),b=sharp(clamp((lt-.24)/.5,0,1)),c=sharp(clamp((lt-.72)/.28,0,1));
          pose(it.s,lerp(it.x0,it.x1,b),off*(a-c));const land=it.o*sp+span;paint(it,lt<=0?'':T<land?(b<.5?pick(ca,it.ia):pick(cb,it.o)):T<land+FLASH?pick(cb,it.o):'')}
        else if(it.type==='out'){const k=sharp(clamp(lt/.4,0,1));pose(it.s,it.x0,-k*lift);it.s.style.opacity=k<.6?1-k*.5:clamp((1-k)*1.75,0,1);paint(it,lt>0?pick(ca,it.o):'')}
        else{const k=sharp(clamp((lt-.26)/.6,0,1));pose(it.s,it.x1+(1-k)*fs*.4,0);it.s.style.opacity=k<.01?0:clamp(k*2,0,1);paint(it,T<it.o*sp+.86*span+FLASH?pick(cb,it.o):'')}}
      if(T<1+FLASH)return requestAnimationFrame(step);
      items.forEach(it=>{if(it.type==='out')it.s.remove()});spans=keep;cur=next;txt.firstChild.nodeValue=words[cur];el.style.width='';busy=false;queue(HOLD)})(t0)}

  /* tap or hover the word to change it now */
  const poke=()=>{if(busy)return;clearTimeout(timer);timer=0;change()};
  el.addEventListener('click',poke);el.addEventListener('mw:next',poke);   // a page can change the word on its own beat (data-auto="off" stops the timer)el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')poke()});
  function queue(ms){clearTimeout(timer);if(el.dataset.auto==='off')return;timer=setTimeout(()=>{timer=0;if(seen&&!document.hidden)change()},ms)}
  rest();new ResizeObserver(rest).observe(el.parentElement);
  new IntersectionObserver(es=>{seen=es[0].isIntersecting;if(seen&&!timer&&!busy)queue(900)}).observe(el);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&seen&&!timer&&!busy)queue(900)});
  /* the first change waits for the opening: if the ring of clips is coming, until it is in (field-in), then a beat */
  const root=document.documentElement,go=()=>queue(FIRST);
  if(root.classList.contains('field-on')&&!root.classList.contains('field-in')){
    const mo=new MutationObserver(()=>{if(root.classList.contains('field-in')||!root.classList.contains('field-on')){mo.disconnect();clearTimeout(fb);go()}}),
      fb=setTimeout(()=>{mo.disconnect();go()},3500);
    mo.observe(root,{attributes:true,attributeFilter:['class']})}
  else go();
}

(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>fetch('fonts/'+(document.documentElement.dataset.outlines||'saans')+'-outlines.json')).then(r=>r.ok?r.json():null)
  .then(F=>{if(F)els.forEach(el=>init(el,F))}).catch(()=>{});
})();
