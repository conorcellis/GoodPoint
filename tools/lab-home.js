// Builds lab/home.html, a test of a new homepage, from the real one: node tools/lab-home.js
// It runs the normal site build with different copy and order in memory, then swaps the first screen, adds the new
// sections and sets the headlines in Reckless. index.html and content/ are only read, never written.
const fs=require('fs'),path=require('path'),{build}=require('./site-build.js');
const dir=path.resolve(__dirname,'..'),files={};
const walk=d=>fs.readdirSync(path.join(dir,d),{withFileTypes:true}).forEach(f=>{const p=d+'/'+f.name;f.isDirectory()?walk(p):files[p]=fs.readFileSync(path.join(dir,p),'utf8')});
walk('content');for(const p of['index.html','tools/templates/idea.html'])files[p]=fs.readFileSync(path.join(dir,p),'utf8');
const RK=JSON.parse(fs.readFileSync(path.join(dir,'tools/lab-headlines.json'),'utf8'));
const rk=t=>{if(!RK[t])throw new Error('no artwork for "'+t+'". Add it to tools/lab-headlines.py');return RK[t].html};
const once=(s,a,b)=>{if(s.split(a).length!==2)throw new Error(`expected once, found ${s.split(a).length-1}: ${a.slice(0,80)}`);return s.replace(a,()=>b)};
const between=(s,a,b,html)=>{const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw new Error('missing '+a.slice(0,60));return s.slice(0,i)+html+s.slice(j)};

/* copy and order */
const S=JSON.parse(files['content/site.json']);
const H1='Make something beautiful with us';
S.meta={title:'GoodPoint | A creative and technology company in New York',description:'GoodPoint is a creative and technology company in New York. We design and build your website, then stay on as your creative team.'};
S.hero={headline:H1,intro:''};
S.work={label:'Work and ideas',order:['drape','nec','pp','naihc','ofa','rafi']};
{const c=S.ideas.cards,by=t=>c.find(x=>x.title.startsWith(t));S.ideas.cards=[by('Make Guidelines'),by('Start With'),by('The Three'),by('Find Out')]}
files['content/site.json']=JSON.stringify(S);
let p=build(files,{}).files['index.html'];

/* head */
p=once(p,'<base href="./">','<base href="../">\n<meta name="robots" content="noindex, nofollow">\n<script>/* the width without the scrollbar, so the page lines up with the logo */(f=>{f();addEventListener("resize",f);document.addEventListener("DOMContentLoaded",f)})(()=>{const w=document.documentElement.clientWidth;if(w)document.documentElement.style.setProperty("--vw",w+"px")})</script>');
p=once(p,'<link rel="modulepreload" href="carousel.js">\n','<link rel="modulepreload" href="lab/arrange.js">\n');
p=once(p,'<link rel="preload" href="media/ambient/clips.json" as="fetch" crossorigin>\n','');
p=once(p,'<script src="morph.js" defer></script>\n','');

/* the first screen */
p=between(p,'<div class="fold">','<style>\n  .trusted{',`<section class="open">
    <div class="ar" id="arr" role="img" aria-label="Clips of our work being made. They slide into new arrangements, and one group at a time lines up into a single figure."></div>
    <h1 class="h-xl">${rk(H1)}</h1>
    <div class="open-b"><p>GoodPoint is a creative and technology company in New York. We design and build your website, then stay on as your creative team.</p><p class="ar-c" id="arrCap" aria-hidden="true"></p></div>
  </section>
  `);
/* art and technology, between the logos and the work */
p=once(p,`  <section class="mix" aria-label="Work and ideas">`,`  <section class="both">
    <div class="ar one" id="arrBoth" role="img" aria-label="Two things drawn by hand and two things built, sliding together into one figure"></div>
    <div class="both-t"><h2 class="h-l">${rk('Art and technology belong together')}</h2>
    <p>We drew Drape House’s inquiry form as a tailor’s ticket, then built it so your notes appear in handwriting. The National American Indian Housing Council’s brand guidelines came with a tool that makes the graphics for them.</p>
    <p>In our studio, the drawing and the building happen at the same table.</p></div>
  </section>
  <section class="mix" aria-label="Work and ideas">`);
p=once(p,`<p class="mixh">Work and ideas</p>`,`<h2 class="mixh h-l">${rk('Work and ideas')}</h2>`);
/* after launch, and the way in */
p=once(p,'  <footer class="sitefoot">',`  <section class="stay">
    <h2 class="h-l">${rk('It usually starts with a website')}</h2>
    <div><p>After launch we keep making things with you: reports, emails, graphics, and films, all through the year.</p>
    <p>Open Fields Alliance came to us for a website. In 2027 we’re their communications partner.</p></div>
  </section>
  <section class="end">
    <h2 class="h-xl2">${rk('Tell us what you’re working on')}</h2>
    <div class="end-b"><p>The first call is thirty minutes with Conor. Bring whatever you have.</p><button class="btn" type="button" data-open="start">Get in touch</button></div>
  </section>
  <footer class="sitefoot">`);

/* names in Reckless, on the tiles and on the case studies they open into */
for(const k of S.work.order){const c=JSON.parse(files[`content/cases/${k}.json`]);p=once(p,`<a class="pl" href="work/${c.slug}.html">${c.name}</a>`,`<a class="pl" href="work/${c.slug}.html">${rk(c.name)}</a>`)}
for(const c of S.ideas.cards){const a=`>${c.title}</a>`;p=once(p,a,`>${rk(c.title)}</a>`)}
const names=Object.fromEntries(S.work.order.map(k=>{const n=JSON.parse(files[`content/cases/${k}.json`]).name;return[n,rk(n)]}));
p=once(p,"const ORDER=Object.keys(CASES),byHash={};",`const RKN=${JSON.stringify(names).replace(/</g,'\\u003c')};const ORDER=Object.keys(CASES),byHash={};`);
p=once(p,'`<div class="chead"><p class="ctitle">${esc(c.name)}</p><div class="rvl"><p class="clede g">','`<div class="chead"><p class="ctitle">${RKN[c.name]}</p><div class="rvl"><p class="clede g">');
p=once(p,'<span class="nn">${esc(n.name)}</span>','<span class="nn">${RKN[n.name]}</span>');
p=once(p,"c.className='ctag';c.textContent=el.textContent;","c.className='ctag';c.innerHTML=el.innerHTML;c.style.fontSize=getComputedStyle(el).fontSize;c.style.lineHeight=getComputedStyle(el).lineHeight;");
p=once(p,"document.querySelectorAll('.mixg .idea').forEach(card=>{","[].forEach(card=>{");
/* this page has no carousel or pile, and its logo returns here */
p=once(p,"const field=!filmTest&&","const field=false&&");p=once(p,"if(!field){\n  const pile=","if(false){\n  const pile=");
p=once(p,"nav(location.protocol==='file:'?'index.html':'./')","nav('lab/home')");

/* style */
const em=t=>RK[t].em,w1=RK[H1].words,w2=RK['Tell us what you’re working on'].words.slice(3).reduce((a,b)=>a+b,.62);
p=once(p,'<main class="case" id="case" hidden aria-live="polite"></main>',`<style>
/* the test homepage. Black type on white; Reckless for headlines, Saans for the rest; colour comes only from the films */
:root{--bg:#fff;--m:24px;--w:min(var(--vw,100vw) - var(--m)*2,2200px);--nm:clamp(27px,2.35vw,38px)}
body{font-size:17px;line-height:1.45}
.rk{display:inline}.rk svg{display:inline-block;height:1.04em;vertical-align:-.24em;fill:currentColor;overflow:visible}
.rk .vh{font-size:16px}
#home.col{max-width:none;padding:0}
main.col>h1,main.col>p{text-align:left}
#home h1,#home h2{margin:0;text-align:left;text-wrap:balance}
.open,.both,.stay,.end{width:var(--w);margin:0 auto}
/* the first line runs margin to margin */
.h-xl{font-size:calc(var(--w)/${(em(H1)+.02).toFixed(3)});line-height:1;white-space:nowrap}
.h-xl2{font-size:calc(var(--w)/${(em('Tell us what you’re working on')+.02).toFixed(3)});line-height:1;white-space:nowrap}
.h-l{font-size:clamp(40px,4.7vw,80px);line-height:1.02}
.open{padding-top:72px}
.open .ar{height:clamp(320px,calc(100svh - 72px - var(--w)/${em(H1).toFixed(2)} - 128px),760px)}
.open .h-xl{margin-top:22px!important}
.open-b{display:flex;justify-content:space-between;align-items:flex-start;gap:32px;margin-top:14px}
.open-b p{margin:0;font-size:20px;line-height:1.4;max-width:35em;text-wrap:pretty}
.open-b .ar-c{font-size:17px;color:var(--g);text-align:right;opacity:0;transition:opacity .35s ease;white-space:nowrap}.ar-c.on{opacity:1}
/* the way in stays at hand on a small white label, so it reads over films too */
.dock.calm:not(.open) .dk-sh{background:#fff}.dock.calm:not(.open) .dk-dr{background:transparent}
/* the arrangement */
.ar{position:relative;overflow:hidden}
.ar-t{position:absolute;left:0;top:0;display:block;overflow:hidden;background:#eee;visibility:hidden;will-change:transform,width,height;contain:strict;-webkit-tap-highlight-color:transparent}
.ar-m{position:absolute;left:0;top:0;display:block;transform-origin:0 0;will-change:transform}
.ar-m>*{display:block;width:100%;height:100%;object-fit:cover}
.ar-m .dr{animation:arDrift 26s ease-in-out infinite alternate}
@keyframes arDrift{from{transform:scale(1.015)}to{transform:scale(1.1) translate(-1.4%,1%)}}
.js .open .ar{animation:softin 1.3s ease .1s both}.js .open .h-xl{animation:softin 1.3s ease .25s both}.js .open-b{animation:softin 1.3s ease .4s both}
/* logos: one quiet row the width of the page */
#home .trusted{width:var(--w);margin-top:150px;text-align:left}
#home .trusted p{margin:0 0 30px}
@media (min-width:1000px){#home .logos{flex-wrap:nowrap;justify-content:space-between;gap:28px}}
/* art and technology */
.both{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(32px,6vw,110px);align-items:center;margin-top:220px}
.ar.one{aspect-ratio:1;width:100%;max-width:640px}
.both-t p,.stay p,.end-b p{font-size:20px;line-height:1.45;max-width:29em;text-wrap:pretty;margin:0}
.both-t .h-l{margin-bottom:.55em!important}.both-t p:last-child{text-wrap:balance}.both-t p+p,.stay p+p{margin-top:1em}
/* work */
#home .mix{width:var(--w);margin-top:220px}
#home .mixh{color:inherit;margin:0 0 56px}
#home .mixg{column-gap:24px;row-gap:112px}
#home .tl .pc{margin-top:18px;max-width:none}
#home .tl .pc>p:first-child{font-size:var(--nm);line-height:1.06;text-wrap:balance}#home .tl .pl{display:block}
#home .tl .pd{margin-top:8px;max-width:33em}
#home .idea.s4 .pc>p:first-child{font-size:clamp(24px,1.75vw,29px)}
#home .tl .new{display:none}
/* case studies opened from here keep the same type */
.ctag,.case .ctitle,.case .nn{line-height:1.06}
.case .ctitle,.case .nn{font-size:var(--nm);text-wrap:balance}
.case .chead{max-width:900px}.case .clede{margin-inline:auto;max-width:500px}
/* after launch */
.stay{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:clamp(32px,6vw,110px);margin-top:240px;align-items:start}
.stay>div{padding-top:.5em}
/* the way in */
.end{margin-top:240px}
.end-b{display:flex;justify-content:space-between;align-items:center;gap:24px;margin-top:26px}
.end-b .btn{font:inherit;font-size:17px;height:52px;padding:0 26px;flex:none}
#home .sitefoot{display:flex;justify-content:space-between;align-items:baseline;width:var(--w);margin:0 auto;padding:180px 0 28px}
#home .sitefoot .ft-gap{margin:0}
@media (max-width:1000px){.open .ar{height:calc(var(--w)*.64)}#home .logos{justify-content:flex-start}.both,.stay{grid-template-columns:1fr}.both,.stay,#home .mix{margin-top:170px}.ar.one{max-width:none}}
@media (max-width:700px){
  :root{--m:18px;--nm:31px}
  .open{padding-top:64px}
  .open .ar{height:min(calc(100svh - 64px - (100vw - 36px)/${(w1[0]+w1[1]+.22).toFixed(3)}*2 - 176px),calc((100vw - 36px)*1.55));min-height:calc((100vw - 36px)*1.12)}
  .h-xl{font-size:calc(var(--w)/${(w1[0]+w1[1]+.22+.25).toFixed(3)});line-height:.98;white-space:normal;text-wrap:initial!important}
  .h-xl2{font-size:calc(var(--w)/${w2.toFixed(3)});line-height:.98;white-space:normal;text-wrap:initial!important}
  .h-l{font-size:44px}
  .open .h-xl{margin-top:18px!important}
  .open-b{margin-top:16px}.open-b p{font-size:18px}.open-b .ar-c{display:none}
  .both-t p,.stay p,.end-b p{font-size:18px}
  #home .trusted{margin-top:110px}#home .logos{margin:0;max-width:none;justify-items:start}
  .both,.stay,#home .mix{margin-top:140px}.end{margin-top:150px}
  #home .mixh{margin-bottom:36px}#home .mixg{row-gap:72px}#home .tl .pc{padding:0}
  .end-b{flex-direction:column;align-items:flex-start}.end-b .btn{width:100%}
  #home .sitefoot{flex-direction:column;gap:4px;padding:110px 0 24px}
  .dock{transition:translate .5s var(--e)}.tuck .dock.calm:not(.open){translate:0 -72px}
}
@media (prefers-reduced-motion:reduce){.ar-m .dr{animation:none}}
</style>
<main class="case" id="case" hidden aria-live="polite"></main>`);

/* the clips. Each block holds four; x and y say what to keep in view, z crops in */
const D='drape-house',N='naihc',P='poetic-palettes',C='the-new-energy-crisis',O='open-fields-alliance',R='rafi-haikal';
const vid=(n,ar,x,y,z,t,go,sm,f)=>({...(f?{f}:{}),v:`media/${n}${sm?'-sm':''}.mp4`,p:n.startsWith('ambient')?`media/${n}.jpg`:`media/${n}.webp`,ar,x,y,z,t,go});
const pic=(n,ar,x,y,z,t,go,f)=>({i:`media/${n}.webp`,ar,x,y,z,t,go,...(f?{f}:{})}),PAPER='brightness(.925)';   // white paper needs an edge on a white page
const HERO=[
  [pic('st/drape-muslin',.666,.5,.42,1,'Draping muslin at Drape House',D),vid('st/naihc-mark',16/9,.5,.5,1,'The housing council’s mark, drawn line by line',N),
   vid('ambient/7539',.5625,.45,.42,1,'Finding sounds for Poetic Palettes',P),pic('st/rafi-sketch-home',.727,.5,.55,1.05,'Rafi Haikal’s homepage, on paper first',R,PAPER)],
  [vid('st/ofa-open',16/9,.5,.62,1,'Opening shot for Open Fields Alliance',O,1),vid('ambient/7524',.5625,.52,.62,1.1,'Collecting colors on the street',P),
   vid('st/naihc-type',1.6,.4675,.55,2.02,'Typing a headline into the housing council’s tool',N),pic('st/drape-studio',1.5,.52,.5,1,'The Drape House studio on West 38th Street',D)],
  [vid('st/pp-grid',.563,.5,.42,1,'Sixteen colors from a shopfront on Canal Street',P),pic('book/b0',.755,.5,.7,1.16,'The New Energy Crisis, in print',C),
   vid('st/rafi-land',16/9,.5,.45,1,'A film of Rafi Haikal’s buildings',R,1),vid('st/nec-open',16/9,.45,.5,1,'Inside a data center for The New Energy Crisis',C,1)],
];
const BOTH=[[pic('st/rafi-sketch-map',.727,.5,.5,1.1,'',R,PAPER),vid('st/drape-ticket',16/9,.5,.52,1.35,'',D,0,PAPER),pic('st/drape-muslin',.666,.5,.42,1,'',D),vid('st/naihc-type',1.6,.4675,.55,2.02,'',N)]];
p=once(p,'</body>',`<script type="module">
import {arrange} from './lab/arrange.js';
const q=new URLSearchParams(location.search),seed=+q.get('seed')||0;
window.arr=arrange(document.getElementById('arr'),{blocks:${JSON.stringify(HERO)},first:{at:1,fig:'circle'},wait:3800,seed,caption:document.getElementById('arrCap')});
window.arrBoth=arrange(document.getElementById('arrBoth'),{blocks:${JSON.stringify(BOTH)},first:{at:0,fig:'circle'},figures:['circle','leaf','arch','flower'],hold:6400,gap:10,seed});
</script>
</body>`);
p=p.replace("from './lab/arrange.js'","from '/lab/arrange.js'");
fs.writeFileSync(path.join(dir,'lab/home.html'),p);console.log('lab/home.html',(p.length/1024|0)+' KB');
