/* GoodPoint site build.
   Turns content/ into index.html, work/*.html, ideas/*.html, sitemap.xml and robots.txt.
   The same file runs in node (tools/build.js) and in the editor at /admin, so both always make the same pages.

   index.html is the design. The build only rewrites the marked regions inside it:
   <!--cms:name--> ... <!--/cms:name--> in the markup, and the same names between cms comment marks in the script.
   Change the design in index.html as before, then run node tools/build.js. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GPBuild=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const SITE='https://goodpoint.nyc';
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const lines=t=>String(t==null?'':t).split('\n').map(esc).join('<br>');
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
function swap(src,a,b,html,name){
  const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
  if(i<0||j<0)throw new Error('index.html is missing the '+name+' region');
  if(src.indexOf(a,j)>=0)throw new Error('index.html has the '+name+' region twice');
  return src.slice(0,i+a.length)+html+src.slice(j);
}
const region=(src,n,html)=>swap(src,`<!--cms:${n}-->`,`<!--/cms:${n}-->`,html,n);
const code=(src,n,js)=>swap(src,`/*cms:${n}*/`,`/*/cms:${n}*/`,js,n);
const once=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('index.html changed where the build expects: '+a.slice(0,60));return s.replace(a,()=>b)};
const meta=(s,re,v)=>{if(!re.test(s))throw new Error('index.html is missing '+re);return s.replace(re,()=>v)};
const fill=(t,vals)=>t.replace(/\{\{([a-z:]+)\}\}/g,(m,k)=>k in vals?vals[k]:m);

/* the content, read from the files the caller hands over ({path: text}) */
function read(files){
  const need=p=>{if(!(p in files))throw new Error('missing '+p);return files[p]};
  const site=JSON.parse(need('content/site.json'));
  const cases={};for(const k of site.work.order){const p=`content/cases/${k}.json`;if(p in files)cases[k]=JSON.parse(files[p])}
  const ideas={};
  for(const p of Object.keys(files)){const m=p.match(/^content\/ideas\/([a-z0-9-]+)\.json$/);if(!m)continue;
    const e=JSON.parse(files[p]);e.slug=m[1];e.body=files[`content/ideas/${m[1]}.html`]||'';
    e.css=files[`content/ideas/${m[1]}.css`]||'';e.js=files[`content/ideas/${m[1]}.js`]||'';ideas[m[1]]=e}
  return{site,cases,ideas};
}

/* the case data the page script reads, in the shape it has always had */
function caseData(c){
  const d={hash:c.slug,format:'gallery',lede:c.lede,
    details:[...(c.details||[]).filter(r=>r.label||r.value).map(r=>[esc(r.label),lines(r.value)]),...((c.services||[]).length?[['Services',c.services.map(esc).join('<br>')]]:[])],
    gal:c.gallery||[],story:c.story||[]};
  if((c.awards||[]).length)d.awards=c.awards.map(a=>a.org?[a.title,a.org]:[a.title]);
  if(c.extra)d.extra=c.extra;
  return d;
}

/* a word group in the headline, {creative|technology}, becomes one word that reshapes into the next (morph.js).
   Screen readers and search engines read all of them; the editor shows the braces so they can be edited as text */
const morphWords=t=>esc(t).replace(/\{([^{}]+)\}/g,(m,g)=>{const w=g.split('|').map(x=>x.trim()).filter(Boolean);if(!w.length)return '';
  return w.length<2?w[0]:`<span class="mw" data-words="${w.join('|')}"><span class="mw-t" aria-hidden="true">${w[0]}</span><span class="vh">${w.slice(0,-1).join(', ')} and ${w[w.length-1]}</span></span><br class="mw-br">`});

function home(src,C,o){
  const ed=p=>o.edit?` data-cms="${p}"`:'',S=C.site;
  const shown=S.work.order.filter(k=>C.cases[k]&&(o.edit||!C.cases[k].hidden));
  src=meta(src,/<title>[^<]*<\/title>/,`<title>${esc(S.meta.title)}</title>`);
  src=meta(src,/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(S.meta.description)}">`);
  src=meta(src,/<meta property="og:title" content="[^"]*">/,`<meta property="og:title" content="${esc(S.meta.title)}">`);
  src=meta(src,/<meta property="og:description" content="[^"]*">/,`<meta property="og:description" content="${esc(S.meta.description)}">`);
  src=region(src,'hero',`<h1${/\{[^{}]+\}/.test(S.hero.headline)?' class="big"':''}${ed('hero.headline')}>${o.edit?esc(S.hero.headline):morphWords(S.hero.headline)}</h1>\n  <p${ed('hero.intro')}>${esc(S.hero.intro)}</p>${o.edit?`\n  <span class="sigb"${ed('hero.button')}>${esc(S.hero.button||'')}</span>`:S.hero.button?`\n  <button class="sigb" type="button" data-open="start">${esc(S.hero.button)}</button>`:''}`);
  src=region(src,'trusted',`\n    <p${ed('trusted.label')}>${esc(S.trusted.label)}</p>\n    <ul class="logos" id="logos">${S.trusted.logos.filter(l=>o.edit||!l.hidden).map(l=>
    `<li><img data-src="${esc(l.src)}" alt="${esc(l.name)}" style="--h:${esc(l.height)}${l.hidden?';opacity:.25':''}" width="${l.w}" height="${l.h}"></li>`).join('')}</ul>`);
  /* work and ideas share one grid. Case studies keep the order from the list of pages and ideas keep theirs;
     the build lays them into rows of different sizes from a repeating set of row shapes */
  const caseTile=(k,sz)=>{const c=C.cases[k];
    return `    <article class="proj tl ${sz}" data-case="${k}"${c.hidden?' style="opacity:.35"':''}><figure class="pv"><video data-src="media/work-${k}.mp4" data-poster="media/work-${k}.webp" muted loop playsinline preload="none" aria-label="${esc(c.filmLabel)}"></video></figure>
      <div class="pc"><h3><a class="pl" href="work/${c.slug}.html"${ed('case:'+k+':name')}>${esc(c.name)}</a></h3><p class="pd">${esc(c.lede)}</p><ul class="svc" aria-label="Services">${(c.services||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div></article>`};
  const ideaTile=(c,sz)=>{const e=c.essay&&C.ideas[c.essay],live=e&&(o.edit||!e.hidden),cv=c.cover||{},href=live?`ideas/${e.slug}.html`:'#',soon=live?'':' data-soon';
    const fig=cv.video?`<video class="in" data-src="${esc(cv.video)}.mp4" poster="${esc(cv.video)}.webp" muted loop playsinline preload="none" aria-hidden="true"></video>`:cv.image?`<img alt="" data-src="${esc(cv.image)}.webp">`:'';
    return `    <article class="idea tl ${sz}"${c.hidden?' style="opacity:.35"':''}><a class="sp" href="${href}"${soon} tabindex="-1" aria-hidden="true"><figure class="icv">${fig}</figure></a>
      <div class="pc"><h3><a class="pl" href="${href}"${soon}>${esc(live?e.title:c.title)}</a>${c.new&&live?'<span class="new">New</span>':''}</h3><p class="pd">${esc(c.text)}</p></div></article>`};
  const cq=shown.slice(),iq=S.ideas.cards.filter(c=>o.edit||!c.hidden);
  /* row shapes: c = case study, i = idea, then its width in twelfths and its shape */
  const SHAPES=[[['c',12,'w']],[['c',8,'l'],['i',4,'q']],[['i',4,'q'],['c',8,'l']],[['c',6,'l'],['c',6,'l']],[['i',4,'q'],['c',4,'q'],['i',4,'q']]];
  const need=sh=>({c:sh.filter(x=>x[0]==='c').length,i:sh.filter(x=>x[0]==='i').length});
  const tiles=[];let n=0;
  while(cq.length||iq.length){
    let sh=null;
    for(let t=0;t<SHAPES.length&&!sh;t++){const cand=SHAPES[(n+t)%SHAPES.length],q=need(cand);if(q.c<=cq.length&&q.i<=iq.length&&(q.c||!cq.length||!iq.length)){sh=cand;n+=t+1}}
    if(!sh)sh=cq.length?(cq.length>1?[['c',6,'l'],['c',6,'l']]:[['c',12,'w']]):[['i',4,'q'],['i',4,'q'],['i',4,'q']].slice(0,Math.min(3,iq.length));
    for(const[t,w,a]of sh){const sz=`s${w} a-${a}`;if(t==='c'&&cq.length)tiles.push(caseTile(cq.shift(),sz));else if(t==='i'&&iq.length)tiles.push(ideaTile(iq.shift(),sz))}
  }
  src=region(src,'work',`\n    <h2 class="mixh"${ed('work.label')}>${esc(S.work.label)}</h2>\n    <div class="mixg">\n`+tiles.join('\n')+`\n    </div>`);
  src=region(src,'place',`<p class="ft-r g ft-gap"${ed('footer.place')}>${esc(S.footer.place)}</p>`);
  src=code(src,'cases','const CASES={\n'+shown.map(k=>`    ${k}:${json(caseData(C.cases[k]))}`).join(',\n')+'\n  };');
  const Q=S.contact.steps.map(s=>{const q={k:esc(s.label),q:esc(s.question),h:esc(s.hint),o:s.options};if(s.multiple)q.multi=true;if(s.optional)q.skip=true;return q});
  src=code(src,'contact',`const Q=${json(Q)},QEND=${json({q:esc(S.contact.end.question),h:esc(S.contact.end.hint)})};`);
  return src;
}

/* a real page for each case study, so links and search engines land on it directly */
function casePage(src,c,next){
  const url=`${SITE}/work/${c.slug}`,paras=c.story||[],title=`${c.name} | GoodPoint`,img=`${SITE}/media/work-${c.key}.webp`;
  const desc=(c.lede+' '+(paras[0]||'')).replace(/\s+/g,' ').slice(0,300);
  const d=caseData(c);
  const ld={"@context":"https://schema.org","@type":"CreativeWork","name":c.name,"headline":c.lede,"description":paras.join(' '),
    "url":url,"image":img,"creator":{"@type":"Organization","name":"GoodPoint","url":SITE},
    ...(d.awards?{"award":d.awards.map(([t,o])=>t+(o?', '+o:''))}:{}),"keywords":(c.services||[]).join(', ')};
  let p=src;
  p=once(p,'<base href="./">','<base href="../">');
  p=meta(p,/<title>[^<]*<\/title>/,`<title>${esc(title)}</title>`);
  p=meta(p,/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(desc)}">`);
  p=meta(p,/<link rel="canonical" href="[^"]*">/,`<link rel="canonical" href="${url}">`);
  p=meta(p,/<meta property="og:title" content="[^"]*">/,`<meta property="og:title" content="${esc(title)}">`);
  p=meta(p,/<meta property="og:description" content="[^"]*">/,`<meta property="og:description" content="${esc(desc)}">`);
  p=meta(p,/<meta property="og:url" content="[^"]*">/,`<meta property="og:url" content="${url}">`);
  p=meta(p,/<meta property="og:image" content="[^"]*">/,`<meta property="og:image" content="${img}">`);
  p=meta(p,/<script type="application\/ld\+json">[\s\S]*?<\/script>/,`<script type="application/ld+json">${json(ld)}</script>`);
  p=once(p,'<main class="col hero" id="home">','<main class="col hero" id="home" hidden>');
  const body=`<div class="cs"><div class="chead"><h1 class="ctitle">${esc(c.name)}</h1><p class="clede g">${esc(c.lede)}</p></div>
<dl class="cmeta">${d.details.map(([a,b])=>`<div><dt class="g">${a}</dt><dd>${b}</dd></div>`).join('')}${d.awards?`<div><dt class="g">Recognition</dt><dd>${d.awards.map(([t,o])=>`<span class="aw">${esc(t)}${o?`<br><span class="g">${esc(o)}</span>`:''}</span>`).join('')}</dd></div>`:''}</dl>
<div class="cpeek">${paras.map(t=>`<p>${esc(t)}</p>`).join('\n')}</div>
<p class="cnext"><a href="work/${next.slug}.html">Next project: ${esc(next.name)}</a></p></div>`;
  p=once(p,'<main class="case" id="case" hidden aria-live="polite"></main>',`<main class="case" id="case" aria-live="polite">${body}</main>`);
  return p;
}

/* an Ideas essay: the homepage's frame, with the essay where a case study would go */
function ideaPage(src,e,tpl,o){
  const ed=p=>o.edit?` data-cms="idea:${e.slug}:${p}"`:'';
  const t=e.metaTitle||e.title,url=`${SITE}/ideas/${e.slug}`,img=e.image?`${SITE}/${e.image}`:`${SITE}/media/work-naihc.webp`;
  const foot=(src.match(/<footer class="sitefoot">([\s\S]*?)<\/footer>/)||[,''])[1];
  const ld={"@context":"https://schema.org","@type":"Article","headline":t,"description":e.description||e.lede,"author":{"@type":"Person","name":e.author||'Conor Ellis'},"publisher":{"@type":"Organization","name":"GoodPoint"},...(e.date?{"datePublished":e.date}:{})};
  let p=src;
  p=once(p,'<base href="./">','<base href="../">');
  p=meta(p,/<title>[^<]*<\/title>/,`<title>${esc(t)} | GoodPoint</title>`);
  p=meta(p,/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(e.description||e.lede)}">`);
  p=meta(p,/<link rel="canonical" href="[^"]*">/,`<link rel="canonical" href="${url}">`);
  p=meta(p,/<meta property="og:type" content="[^"]*">/,`<meta property="og:type" content="article">`);
  p=meta(p,/<meta property="og:title" content="[^"]*">/,`<meta property="og:title" content="${esc(t)}">`);
  p=meta(p,/<meta property="og:description" content="[^"]*">/,`<meta property="og:description" content="${esc(e.description||e.lede)}">`);
  p=meta(p,/<meta property="og:url" content="[^"]*">/,`<meta property="og:url" content="${url}">`);
  p=meta(p,/<meta property="og:image" content="[^"]*">/,`<meta property="og:image" content="${img}">`);
  p=meta(p,/<script type="application\/ld\+json">[\s\S]*?<\/script>/,`<script type="application/ld+json">${json(ld)}</script>`);
  /* arriving from an Ideas card, the title is already in place */
  p=once(p,"<script>(function(){var d=document.documentElement;d.classList.add('js');})()</script>",
    "<script>(function(){var d=document.documentElement;d.classList.add('js');try{if(sessionStorage.getItem('gpFly')){sessionStorage.removeItem('gpFly');if(!matchMedia('(prefers-reduced-motion:reduce)').matches)d.classList.add('fly','landed')}}catch(e){}})()</script>");
  p=once(p,'<main class="col hero" id="home">','<main class="col hero" id="home" hidden>');
  const main=fill(tpl,{css:e.css.replace(/\n$/,''),js:e.js.replace(/\n$/,''),body:e.body,footer:foot,title:esc(e.title),lede:esc(e.lede),byline:esc(e.byline),
    'ed:title':ed('title'),'ed:lede':ed('lede'),'ed:byline':ed('byline')}).replace(/\n$/,'');
  p=once(p,'<main class="case" id="case" hidden aria-live="polite"></main>',main);
  return p;
}

function sitemap(C,today){
  const cs=C.site.work.order.filter(k=>C.cases[k]&&!C.cases[k].hidden),ids=Object.values(C.ideas).filter(e=>!e.hidden).map(e=>e.slug).sort();
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod></url>
${cs.map(k=>`  <url><loc>${SITE}/work/${C.cases[k].slug}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
${ids.map(s=>`  <url><loc>${SITE}/ideas/${s}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`}
const ROBOTS=`User-agent: *
Allow: /
Disallow: /admin/

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${SITE}/sitemap.xml
`;

/* build(files, {edit, today, existing})
   files: {path: text} for index.html, content/** and tools/templates/idea.html
   edit: true for the editor's preview (hidden items show, text carries data-cms marks)
   existing: paths already in the repo, so pages for removed or hidden items can be deleted
   returns {files: {path: text}, remove: [paths]} */
function build(files,o={}){
  const C=read(files),today=o.today||new Date().toISOString().slice(0,10);
  for(const k of C.site.work.order)if(!C.cases[k])throw new Error('content/site.json lists a case study with no file: '+k);
  const out={};
  const idx=home(files['index.html'],C,o);
  out['index.html']=idx;
  const keys=C.site.work.order.filter(k=>o.edit||!C.cases[k].hidden);
  keys.forEach((k,n)=>{const c=C.cases[k];out[`work/${c.slug}.html`]=casePage(idx,c,C.cases[keys[(n+1)%keys.length]])});
  const tpl=files['tools/templates/idea.html'];
  for(const e of Object.values(C.ideas))if(o.edit||!e.hidden)out[`ideas/${e.slug}.html`]=ideaPage(idx,e,tpl,o);
  if(!o.edit){out['sitemap.xml']=sitemap(C,today);out['robots.txt']=ROBOTS}
  const remove=(o.existing||[]).filter(p=>/^(work|ideas)\/[^/]+\.html$/.test(p)&&!(p in out));
  return{files:out,remove};
}

/* new slugs and keys */
const slugify=t=>String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'untitled';

return{build,read,caseData,slugify,esc};
});
