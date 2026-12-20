// Builds a real page for each case study from index.html, plus sitemap.xml and robots.txt.
// Run after every change to index.html: node build-pages.js <site dir>
const fs=require('fs'),path=require('path');
const dir=process.argv[2]||'.',SITE='https://goodpoint.nyc';
const src=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const i=src.indexOf('const CASES={');let d=0,j=i+12;
for(;j<src.length;j++){if(src[j]=='{')d++;if(src[j]=='}'){d--;if(d==0)break}}
const CASES=eval('('+src.slice(i+12,j+1)+')'),ORDER=Object.keys(CASES);
// names live in the homepage list, as the page reads them
ORDER.forEach(k=>{const m=src.match(new RegExp('<article class="proj" data-case="'+k+'">[\\s\\S]*?<div class="pc"><p>(?:<a[^>]*>)?([^<]*)'));CASES[k].name=m[1].replace(/&amp;/g,'&')});
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const once=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('anchor not unique: '+a.slice(0,60));return s.replace(a,()=>b)};
const img={naihc:'media/work-naihc.webp',ofa:'media/work-ofa.webp',nec:'media/work-nec.webp',rafi:'media/work-rafi.webp',drape:'media/work-drape.webp',pp:'media/work-pp.webp'};
fs.mkdirSync(path.join(dir,'work'),{recursive:true});
const today=new Date().toISOString().slice(0,10);
ORDER.forEach((k,n)=>{
  const c=CASES[k],nx=CASES[ORDER[(n+1)%ORDER.length]],url=`${SITE}/work/${c.hash}`;
  const paras=(c.story||[]).map(t=>Array.isArray(t)?t[1]:t);
  const desc=(c.lede+' '+(paras[0]||'')).replace(/\s+/g,' ').slice(0,300);
  const title=`${c.name} | GoodPoint`;
  const ld={"@context":"https://schema.org","@type":"CreativeWork","name":c.name,"headline":c.lede,"description":paras.join(' '),
    "url":url,"image":`${SITE}/${img[k]}`,"creator":{"@type":"Organization","name":"GoodPoint","url":SITE},
    ...(c.awards?{"award":c.awards.map(([t,o])=>t+(o?', '+o:''))}:{}),"keywords":(c.details||[]).filter(r=>r[0]==='Services').map(r=>r[1].replace(/<br>/g,', ')).join(', ')};
  let p=src;
  p=once(p,'<base href="./">','<base href="../">');
  p=once(p,'<title>GoodPoint | Creative studio in New York</title>',`<title>${esc(title)}</title>`);
  p=p.replace(/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(desc)}">`);
  p=p.replace(/<link rel="canonical" href="[^"]*">/,`<link rel="canonical" href="${url}">`);
  p=p.replace(/<meta property="og:title" content="[^"]*">/,`<meta property="og:title" content="${esc(title)}">`);
  p=p.replace(/<meta property="og:description" content="[^"]*">/,`<meta property="og:description" content="${esc(desc)}">`);
  p=p.replace(/<meta property="og:url" content="[^"]*">/,`<meta property="og:url" content="${url}">`);
  p=p.replace(/<meta property="og:image" content="[^"]*">/,`<meta property="og:image" content="${SITE}/${img[k]}">`);
  p=p.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>`);
  p=once(p,'<main class="col hero" id="home">','<main class="col hero" id="home" hidden>');
  const body=`<div class="cs"><div class="chead"><h1 class="ctitle">${esc(c.name)}</h1><p class="clede g">${esc(c.lede)}</p></div>
<dl class="cmeta">${(c.details||[]).map(([a,b])=>`<div><dt class="g">${esc(a)}</dt><dd>${b}</dd></div>`).join('')}${c.awards?`<div><dt class="g">Recognition</dt><dd>${c.awards.map(([t,o])=>`<span class="aw">${esc(t)}${o?`<br><span class="g">${esc(o)}</span>`:''}</span>`).join('')}</dd></div>`:''}</dl>
<div class="cpeek">${paras.map(t=>`<p>${esc(t)}</p>`).join('\n')}</div>
<p class="cnext"><a href="work/${nx.hash}.html">Next project: ${esc(nx.name)}</a></p></div>`;
  p=once(p,'<main class="case" id="case" hidden aria-live="polite"></main>',`<main class="case" id="case" aria-live="polite">${body}</main>`);
  fs.writeFileSync(path.join(dir,'work',c.hash+'.html'),p);
});
fs.writeFileSync(path.join(dir,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod></url>
${ORDER.map(k=>`  <url><loc>${SITE}/work/${CASES[k].hash}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
${(fs.existsSync(path.join(dir,'ideas'))?fs.readdirSync(path.join(dir,'ideas')).filter(f=>f.endsWith('.html')):[]).map(f=>`  <url><loc>${SITE}/ideas/${f.replace(/\.html$/,'')}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(dir,'robots.txt'),`User-agent: *
Allow: /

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
`);
console.log('built',ORDER.map(k=>'work/'+CASES[k].hash+'.html').join(' '));
