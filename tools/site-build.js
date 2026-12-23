/* GoodPoint site build.
   Turns content/ into a page for every address: index.html, work.html, ideas.html, about.html, contact.html, work/*.html, ideas/*.html,
   plus sitemap.xml and robots.txt. The same file runs in node (tools/build.js) and in the editor at /admin, so both always make the same pages.

   Every page is the same frame, tools/templates/page.html, with three things in it: its own title and sharing details, a plain readable
   version of the page for search engines and anyone without JavaScript, and the site's content as data. js/app.js turns that into tiles. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GPBuild=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const SITE='https://goodpoint.nyc';
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const lines=t=>String(t==null?'':t).split('\n').map(esc).join('<br>');
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const fill=(t,vals)=>t.replace(/\{\{([a-z]+)\}\}/g,(m,k)=>k in vals?vals[k]:m);
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+(a.length>2?',':'')+' and '+a[a.length-1];
const short=(t,n=300)=>{t=String(t||'').replace(/\s+/g,' ').trim();if(t.length<=n)return t;const c=t.slice(0,n);return c.slice(0,Math.max(c.lastIndexOf('. ')+1,0))||c.slice(0,c.lastIndexOf(' '))};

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

/* what the page script reads. Hidden things are only in it for the editor, and essays' own words stay on their own pages */
function pageData(C,o){
  const S=C.site,order=S.work.order.filter(k=>C.cases[k]&&(o.edit||!C.cases[k].hidden)),cases={},ideas={};
  for(const k of order)cases[k]=C.cases[k];
  for(const e of Object.values(C.ideas))if(o.edit||!e.hidden)ideas[e.slug]={title:e.title,lede:e.lede,byline:e.byline,tile:e.tile,lift:e.lift,hidden:e.hidden};
  /* anything an older copy of the content might not have yet */
  const site={...S,hero:{headline:'',...S.hero},about:{text:S.meta.description,...S.about},contact:{email:'hello@goodpoint.nyc',booking:'https://calendar.app.google/5S49PwSvtAmK8soN9',...S.contact}};
  if(!o.edit){site.ideas={cards:S.ideas.cards.filter(c=>!c.hidden)};site.trusted={...S.trusted,logos:S.trusted.logos.filter(l=>!l.hidden)}}
  return{...(o.edit?{edit:true}:{}),site,order,cases,ideas};
}

/* ---- the plain version of each page */
const a=(to,t)=>`<a href="${to||'./'}">${esc(t)}</a>`;
const NAV=`<nav>${[['','GoodPoint'],['work','Work'],['ideas','Ideas'],['about','About'],['contact','Get in touch']].map(([p,t])=>a(p,t)).join(' ')}</nav>`;
const plain=(h,s='')=>`<div class="plain">\n${NAV}\n${h}\n</div>`;
const words=t=>esc(t).replace(/\{([^{}]+)\}/g,(m,g)=>list(g.split('|').map(x=>x.trim()).filter(Boolean)));

function sitemap(C,today){
  const D=pageData(C,{}),u=[ '','work','ideas','about','contact',...D.order.map(k=>'work/'+D.cases[k].slug),...Object.keys(D.ideas).sort().map(s=>'ideas/'+s)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${u.map(p=>`  <url><loc>${SITE}/${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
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
   files: {path: text} for tools/templates/page.html and content/**
   edit: true for the editor's preview (hidden items show, and the tiles carry the marks the editor needs)
   existing: paths already in the repo, so pages for removed or hidden items can be deleted
   returns {files: {path: text}, remove: [paths]} */
function build(files,o={}){
  const C=read(files),today=o.today||new Date().toISOString().slice(0,10),frame=files['tools/templates/page.html'];
  if(!frame)throw new Error('missing tools/templates/page.html');
  for(const k of C.site.work.order)if(!C.cases[k])throw new Error('content/site.json lists a case study with no file: '+k);
  const D=pageData(C,o),S=D.site,data=json(D),out={},org={"@type":"Organization","name":"GoodPoint","url":SITE};
  const live=D.order.filter(k=>!C.cases[k].hidden),essays=Object.keys(D.ideas).filter(s=>!C.ideas[s].hidden),film=k=>`media/${C.cases[k].film||'work-'+k}`;
  const page=(path,p)=>{const v=esc(p.title),url=`${SITE}/${path}`;
    out[(path||'index')+'.html']=fill(frame,{base:path==='404'?'/':path.includes('/')?'../':'./',title:v,description:esc(short(p.description)),url,type:p.type||'website',image:`${SITE}/${p.image||film(live[0]||'pp')+'.webp'}`,ld:json({"@context":"https://schema.org",...p.ld}),
      preload:(p.poster&&!o.edit?[['-sm','(max-width:600px)'],['','(min-width:601px)']].map(([s,m])=>`<link rel="preload" as="image" href="${p.poster}${s}.webp" media="${m}" fetchpriority="high">\n`).join(''):''),plain:p.plain,data,essay:p.essay||''})};
  const item=k=>`<h2>${a('work/'+C.cases[k].slug,C.cases[k].name)}</h2>\n<p>${esc(C.cases[k].lede)}</p>`,idea=s=>`<h2>${a('ideas/'+s,D.ideas[s].title)}</h2>\n<p>${esc(D.ideas[s].lede)}</p>`;
  const reach=`<p>Write to <a href="mailto:${esc(S.contact.email)}">${esc(S.contact.email)}</a> or <a href="${esc(S.contact.booking)}">book a call</a>.</p>`;

  page('',{title:S.meta.title,description:S.meta.description,ld:{...org,"email":S.contact.email,"description":S.meta.description,"founder":{"@type":"Person","name":"Conor Ellis"},"address":{"@type":"PostalAddress","addressLocality":"New York","addressRegion":"NY","addressCountry":"US"},"knowsAbout":["Brand strategy","Brand identity","Brand guidelines","Website design","Content","Podcast production"]},
    plain:plain(`<h1>${words(S.hero.headline)}</h1>\n<p>${esc(S.about.text)}</p>\n${live.map(item).join('\n')}\n${essays.map(idea).join('\n')}\n${reach}`)});
  page('work',{title:'Work | GoodPoint',description:`Work by GoodPoint for ${list(live.map(k=>C.cases[k].name))}.`,poster:live[0]&&film(live[0]),ld:{"@type":"CollectionPage","name":"Work","url":SITE+'/work',"publisher":org,"hasPart":live.map(k=>({"@type":"CreativeWork","name":C.cases[k].name,"url":`${SITE}/work/${C.cases[k].slug}`}))},plain:plain(`<h1>Work</h1>\n${live.map(item).join('\n')}`)});
  const soon=S.ideas.cards.filter(c=>!c.hidden&&!(c.essay&&D.ideas[c.essay]));
  page('ideas',{title:'Ideas | GoodPoint',description:list(essays.map(s=>D.ideas[s].title))+'. Essays from GoodPoint on brands, websites, and the systems behind them.',ld:{"@type":"CollectionPage","name":"Ideas","url":SITE+'/ideas',"publisher":org},plain:plain(`<h1>Ideas</h1>\n${essays.map(idea).join('\n')}${soon.length?`\n<h2>Coming soon</h2>\n<ul>${soon.map(c=>`<li>${esc(c.title)}</li>`).join('')}</ul>`:''}`)});
  page('about',{title:'About | GoodPoint',description:S.about.text,ld:{"@type":"AboutPage","name":"About GoodPoint","url":SITE+'/about',"about":org},plain:plain(`<h1>${esc(S.about.text)}</h1>\n<p>${esc(S.footer.place)}</p>\n<h2>${esc(S.trusted.label)}</h2>\n<ul>${S.trusted.logos.filter(l=>!l.hidden).map(l=>`<li>${esc(l.name)}</li>`).join('')}</ul>\n${reach}`)});
  page('contact',{title:'Get in touch | GoodPoint',description:`Tell us what you need and pick a time to talk, or write to ${S.contact.email}.`,ld:{"@type":"ContactPage","name":"Get in touch","url":SITE+'/contact',"about":org},plain:plain(`<h1>Get in touch</h1>\n${reach}`)});

  D.order.forEach((k,n)=>{const c=C.cases[k],P=c.story||[],nx=C.cases[D.order[(n+1)%D.order.length]],w=c.awards||[],aw=x=>x.title+(x.org?', '+x.org:'');
    page('work/'+c.slug,{title:`${c.name} | GoodPoint`,description:`${c.lede} ${P[0]||''}`,image:film(k)+'.webp',poster:film(k),ld:{"@type":"CreativeWork","name":c.name,"headline":c.lede,"description":P.join(' '),"url":`${SITE}/work/${c.slug}`,"image":`${SITE}/${film(k)}.webp`,"creator":org,...(w.length?{"award":w.map(aw)}:{}),"keywords":(c.services||[]).join(', ')},
      plain:plain(`<h1>${esc(c.name)}</h1>\n${c.change?`<h2>${esc(c.change)}</h2>\n`:''}<p>${esc(c.lede)}</p>\n${P.map(t=>`<p>${esc(t)}</p>`).join('\n')}\n${w.length?`<h2>Recognition</h2>\n<ul>${w.map(x=>`<li>${esc(aw(x))}</li>`).join('')}</ul>\n`:''}<dl>${(c.details||[]).filter(r=>r.label||r.value).map(r=>`<dt>${esc(r.label)}</dt><dd>${lines(r.value)}</dd>`).join('')}${(c.services||[]).length?`<dt>Services</dt><dd>${c.services.map(esc).join(', ')}</dd>`:''}</dl>\n${nx&&nx!==c?`<p>Next: ${a('work/'+nx.slug,nx.name)}</p>`:''}`)})});

  for(const s of Object.keys(D.ideas)){const e=C.ideas[s],t=e.metaTitle||e.title,cv=(C.site.ideas.cards.find(c=>c.essay===s)||{}).cover||{};
    page('ideas/'+s,{title:`${t} | GoodPoint`,description:e.description||e.lede,type:'article',image:e.image,poster:cv.video||cv.image,ld:{"@type":"Article","headline":t,"description":e.description||e.lede,"url":`${SITE}/ideas/${s}`,...(e.image?{"image":`${SITE}/${e.image}`}:{}),"author":{"@type":"Person","name":e.author||'Conor Ellis'},"publisher":org,...(e.date?{"datePublished":e.date}:{})},
      plain:plain(`<h1>${esc(e.title)}</h1>\n<p>${esc(e.lede)}</p>\n<p>${esc(e.byline)}</p>\n<div data-essay="${s}">${e.body}</div>`),
      essay:`${e.css?`<script type="text/plain" id="essay-css">\n${e.css.replace(/<\/script/gi,'<\\/script')}</script>\n`:''}${e.js?`<script type="text/plain" id="essay-js">\n${e.js.replace(/<\/script/gi,'<\\/script')}</script>\n`:''}`})}
  /* an address that doesn't exist gets the homepage, already open */
  if(!o.edit)page('404',{title:'Page not found | GoodPoint',description:S.meta.description,ld:org,plain:plain(`<h1>Page not found</h1>\n<p>That address doesn’t exist. Try ${a('work','our work')} or ${a('','the homepage')}.</p>`)});
  if(!o.edit){out['sitemap.xml']=sitemap(C,today);out['robots.txt']=ROBOTS}
  const remove=(o.existing||[]).filter(p=>/^(work|ideas)\/[^/]+\.html$/.test(p)&&!(p in out));
  return{files:out,remove};
}

/* new slugs and keys */
const slugify=t=>String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'untitled';

return{build,read,slugify,esc};
});
