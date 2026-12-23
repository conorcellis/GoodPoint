/* GoodPoint editor.
   Content lives in content/ in the GitHub repo. The editor reads it from the draft branch, lets you change it
   on the real page and in the sidebar, builds the pages with the same code as tools/build.js, and saves one
   commit to draft. Netlify then deploys the draft preview. Publish merges draft into main. */
(()=>{
'use strict';
const CFG={repo:'conorcellis/GoodPoint',draft:'draft',main:'main',api:'https://api.github.com',
  draftUrl:'https://draft--goodpoint-site-preview.netlify.app',liveUrl:'https://goodpoint-site-preview.netlify.app'};
/* local testing only: point the editor at a stand-in GitHub */
if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&localStorage.getItem('gp-api'))CFG.api=localStorage.getItem('gp-api');
const PRE='/admin/preview/',CACHE='gp-preview';
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const h=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const PT=(()=>{const e=document.createElement('div');try{e.contentEditable='plaintext-only'}catch(_){}return e.contentEditable==='plaintext-only'})();
const ICON={
  up:'<svg viewBox="0 0 16 16"><path d="M4 10l4-4 4 4"/></svg>',
  down:'<svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></svg>',
  x:'<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  back:'<svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5"/></svg>',
  grip:'<svg viewBox="0 0 10 14" fill="currentColor" stroke="none"><circle cx="2.5" cy="2.5" r="1.3"/><circle cx="7.5" cy="2.5" r="1.3"/><circle cx="2.5" cy="7" r="1.3"/><circle cx="7.5" cy="7" r="1.3"/><circle cx="2.5" cy="11.5" r="1.3"/><circle cx="7.5" cy="11.5" r="1.3"/></svg>'};

/* state */
const S={token:null,head:null,tree:{},files:{},blobs:{},base:{},site:null,cases:{},ideas:{},
  view:{kind:'list'},frameView:{kind:'home'},editing:true,stale:false,saving:false,unpublished:0,GP:window.GPBuild,lastSaved:null};

/* ---------- GitHub ---------- */
async function gh(path,o={}){
  const url=path.startsWith('http')?path:`${CFG.api}/repos/${CFG.repo}${path?'/'+path:''}`;
  const r=await fetch(url,{method:o.method||'GET',cache:'no-store',
    headers:{Authorization:'Bearer '+S.token,Accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(o.body?{'Content-Type':'application/json'}:{})},
    body:o.body?JSON.stringify(o.body):undefined});
  if(o.raw){if(!r.ok)throw Object.assign(new Error('GitHub said '+r.status+' for '+path),{status:r.status});return r.text()}
  if(r.status===204)return null;
  const j=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(new Error((j&&j.message)||('GitHub said '+r.status)),{status:r.status,body:j});
  return j;
}
const needed=p=>p==='tools/site-build.js'||p.startsWith('tools/templates/')||p.startsWith('content/');
async function readTree(sha){
  const c=await gh(`git/commits/${sha}`),t=await gh(`git/trees/${c.tree.sha}?recursive=1`);
  const tree={};t.tree.forEach(x=>{if(x.type==='blob')tree[x.path]=x.sha});
  return{tree,treeSha:c.tree.sha};
}
async function fetchFiles(paths,ref){
  const out={},q=[...paths];
  await Promise.all(Array.from({length:6},async()=>{while(q.length){const p=q.shift(),sha=S.tree[p];
    if(sha&&S.blobs[sha]!=null){out[p]=S.blobs[sha];continue}
    const t=await gh(`contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`,{raw:true});
    if(sha)S.blobs[sha]=t;out[p]=t}}));
  return out;
}
async function blobSha(text){
  const b=new TextEncoder().encode(text),hd=new TextEncoder().encode(`blob ${b.length}\0`),all=new Uint8Array(hd.length+b.length);
  all.set(hd);all.set(b,hd.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1',all))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function loadBuilder(src){
  try{const m={exports:{}};new Function('module','exports',src)(m,m.exports);if(m.exports.build)S.GP=m.exports}catch(e){console.warn('Using the site copy of the build',e)}
}

/* ---------- content model ---------- */
function parse(files){
  S.site=JSON.parse(files['content/site.json']);S.cases={};S.ideas={};
  for(const p in files){let m;
    if((m=p.match(/^content\/cases\/([A-Za-z0-9_]+)\.json$/)))S.cases[m[1]]=JSON.parse(files[p]);
    if((m=p.match(/^content\/ideas\/([a-z0-9-]+)\.json$/)))S.ideas[m[1]]={meta:JSON.parse(files[p]),body:files[`content/ideas/${m[1]}.html`]||'',
      css:files[`content/ideas/${m[1]}.css`],js:files[`content/ideas/${m[1]}.js`]};
  }
}
const J=v=>JSON.stringify(v,null,2)+'\n';
function contentFiles(){
  const o={'content/site.json':J(S.site)};
  for(const k in S.cases)o[`content/cases/${k}.json`]=J(S.cases[k]);
  for(const s in S.ideas){const e=S.ideas[s];o[`content/ideas/${s}.json`]=J(e.meta);o[`content/ideas/${s}.html`]=e.body;
    if(e.css!=null)o[`content/ideas/${s}.css`]=e.css;if(e.js!=null)o[`content/ideas/${s}.js`]=e.js}
  return o;
}
function dirtyPaths(){
  const now=contentFiles(),d=[];
  for(const p in now)if(now[p]!==S.base[p])d.push(p);
  for(const p in S.base)if(!(p in now))d.push(p);
  return d;
}
const templates=()=>({'tools/templates/page.html':S.files['tools/templates/page.html']});

/* paths: "hero.headline" for the pages in site.json, "case:<key>:field:…" and "idea:<slug>:field" */
function ref(path){
  const p=path.split(':');let root,rest;
  if(p[0]==='case'){root=S.cases[p[1]];rest=p.slice(2)}
  else if(p[0]==='idea'){root=S.ideas[p[1]]&&S.ideas[p[1]].meta;rest=p.slice(2)}
  else{root=S.site;rest=p[0].split('.')}
  if(!root)return null;
  let o=root;for(let i=0;i<rest.length-1;i++){const k=/^\d+$/.test(rest[i])?+rest[i]:rest[i];if(o[k]==null)o[k]=/^\d+$/.test(rest[i+1])?[]:{};o=o[k]}
  const k=rest[rest.length-1];return{o,k:/^\d+$/.test(k)?+k:k};
}
const LIST=new Set(['services','options']);
/* reading never adds anything, so looking at a page can't mark it as changed */
function getPath(path){const p=path.split(':'),k=p[p.length-1].split('.').pop();let v=p[0]==='case'?S.cases[p[1]]:p[0]==='idea'?S.ideas[p[1]]&&S.ideas[p[1]].meta:S.site;for(const q of p[0]==='case'||p[0]==='idea'?p.slice(2):p[0].split('.'))v=v==null?v:v[q];const r={k};return Array.isArray(v)&&LIST.has(r.k)?v.join('\n'):v==null?'':v}
function setPath(path,value,src){
  const r=ref(path);if(!r)return;
  if(LIST.has(r.k)&&typeof value==='string')value=value.split('\n').map(s=>s.trim()).filter(Boolean);
  if(r.o[r.k]===value)return;
  r.o[r.k]=value;
  const shown=Array.isArray(value)?value.join('\n'):value;
  $$(`[data-bind="${CSS.escape(path)}"]`).forEach(el=>{if(el!==src&&el!==document.activeElement){if(el.type==='checkbox')return;el.value=shown;grow(el)}});
  const d=doc();let seen=0;
  if(d)d.querySelectorAll(`[data-cms="${CSS.escape(path)}"]`).forEach(el=>{seen++;if(el!==src&&el!==d.activeElement)setText(el,shown)});
  if(path.endsWith(':name')||path.endsWith(':title'))refreshListNames();
  changed(false);
  /* a field with nothing to change on the page in view: rebuild once typing pauses */
  if(!seen&&!src?.ownerDocument?.defaultView?.frameElement)refreshSoon();
}
const MULTI=p=>/:details:\d+:value$|:services$/.test(p);
function setText(el,v){if(MULTI(el.dataset.cms))el.innerText=v;else el.textContent=v}

/* ---------- local safety copy ---------- */
const LKEY='gp-editor-work';
function keepLocal(){try{const d=dirtyPaths();if(!d.length){localStorage.removeItem(LKEY);return}
  const now=contentFiles(),files={};for(const p of d)files[p]=p in now?now[p]:null;
  localStorage.setItem(LKEY,JSON.stringify({head:S.head,files,at:Date.now()}))}catch(_){}}
function restoreLocal(){
  let w;try{w=JSON.parse(localStorage.getItem(LKEY)||'null')}catch(_){}
  if(!w||!w.files)return false;
  const now=contentFiles();for(const[p,t]of Object.entries(w.files)){if(t==null)delete now[p];else now[p]=t}
  try{parse(now);return true}catch(_){localStorage.removeItem(LKEY);return false}
}

/* ---------- preview ---------- */
const doc=()=>{try{return $('#frame').contentDocument}catch(_){return null}};
/* the pages whose words live in site.json, and which of its parts each one shows */
const PAGES={work:'Work',ideas:'Ideas',about:'About',contact:'Get in touch'};
const pageOf=p=>/^(about|trusted|footer)\./.test(p)?{kind:'page',key:'about'}:/^ideas\./.test(p)?{kind:'page',key:'ideas'}:/^contact\./.test(p)?{kind:'page',key:'contact'}:{kind:'home'};
const viewPath=v=>v.kind==='page'&&PAGES[v.key]?`${v.key}.html`:v.kind==='case'&&S.cases[v.key]?`work/${S.cases[v.key].slug}.html`:v.kind==='idea'&&S.ideas[v.key]?`ideas/${v.key}.html`:'index.html';
function viewFromPath(pn){
  const rel=pn.startsWith(PRE)?pn.slice(PRE.length):pn.replace(/^\//,'');let m;
  if((m=rel.match(/^work\/([a-z0-9-]+?)(?:\.html)?$/))){const k=Object.keys(S.cases).find(k=>S.cases[k].slug===m[1]);if(k)return{kind:'case',key:k}}
  if((m=rel.match(/^ideas\/([a-z0-9-]+?)(?:\.html)?$/))&&S.ideas[m[1]])return{kind:'idea',key:m[1]};
  if((m=rel.match(/^(work|ideas|about|contact)(?:\.html)?$/)))return{kind:'page',key:m[1]};
  return{kind:'home'};
}
let buildTimer=0,building=null;
async function writePreview(){
  const r=S.GP.build({...templates(),...contentFiles()},{edit:true});
  const c=await caches.open(CACHE);
  const keep=new Set(Object.keys(r.files).map(p=>location.origin+PRE+p));
  for(const q of await c.keys())if(!keep.has(q.url))await c.delete(q);
  await Promise.all(Object.entries(r.files).map(([p,t])=>c.put(PRE+p,new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}))));
}
let soonTimer=0;function refreshSoon(){clearTimeout(soonTimer);soonTimer=setTimeout(()=>refresh(),900)}
function quietBuild(){clearTimeout(buildTimer);buildTimer=setTimeout(()=>{building=writePreview().catch(showErr)},500)}
let frameN=0,keepScroll=null;
async function refresh(v){
  clearTimeout(buildTimer);clearTimeout(soonTimer);
  try{await writePreview()}catch(e){showErr(e);return}
  const d=doc(),same=v==null||viewPath(v)===viewPath(S.frameView);
  keepScroll=same&&d?d.defaultView.scrollY:0;
  if(v)S.frameView=v;
  S.stale=false;$('#view').classList.add('loading');
  $('#frame').src=PRE+viewPath(S.frameView)+'?v='+(++frameN);
  updateWhere();
}
const EDIT_CSS=`
[data-cms]{cursor:text;outline:1px dashed transparent;outline-offset:3px;transition:outline-color .15s ease;min-width:2em;min-height:1.3em;user-select:text;-webkit-user-select:text}
html.gp-edit [data-cms]:hover{outline-color:color-mix(in srgb,currentColor 45%,transparent)}
html.gp-edit [data-cms]:focus{outline:1.5px solid currentColor;outline-offset:3px}
html.gp-edit [data-cms]:empty::before{content:attr(data-ph);opacity:.5}`;
function wire(){
  const f=$('#frame'),w=f.contentWindow,d=f.contentDocument;if(!d||!d.body)return;
  $('#view').classList.remove('loading');
  const st=d.createElement('style');st.textContent=EDIT_CSS;d.head.appendChild(st);
  d.documentElement.classList.toggle('gp-edit',S.editing);
  /* the board lays itself out a moment after the page loads, so hand it the place to return to */
  if(keepScroll){w.gpKeep=keepScroll;w.dispatchEvent(new w.Event('gp-keep'))}keepScroll=null;
  for(const m of['pushState','replaceState']){const o=w.history[m];w.history[m]=function(...a){const r=o.apply(this,a);setTimeout(afterNav,0);return r}}
  w.addEventListener('popstate',()=>setTimeout(afterNav,0));
  d.addEventListener('click',onFrameClick,true);
  d.addEventListener('input',onFrameInput,true);
  d.addEventListener('keydown',onFrameKey,true);
  d.addEventListener('paste',onFramePaste,true);
  d.addEventListener('focusin',onFrameFocus,true);
  d.addEventListener('focusout',()=>setTimeout(()=>{const a=d.activeElement;if(!a||!a.dataset||!a.dataset.rich)$('#fmt').hidden=true},120),true);
  d.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save()}});
  let q=0;new MutationObserver(()=>{if(!q)q=w.requestAnimationFrame(()=>{q=0;annotate()})}).observe(d.body,{childList:true,subtree:true});
  annotate();afterNav(true);
}
function afterNav(first){
  const d=doc();if(!d)return;
  const v=viewFromPath(d.defaultView.location.pathname);
  const moved=viewPath(v)!==viewPath(S.frameView);
  S.frameView=v;updateWhere();
  if(moved&&S.stale){refresh(v);return}
  if(moved&&!first&&(S.view.kind!=='list'||v.kind!=='home'))openView(v,{fromFrame:true});
}
const PH=[[/:name$/,'Project name'],[/^case:.*:lede$/,'One line about the project'],[/:story:/,'A paragraph of the story'],[/:label$/,'Label'],[/:value$/,'Value'],[/:services$/,'Services'],[/:title$/,'Title'],[/:lede$/,'A line about the essay'],[/:byline$/,'Name and month'],[/\.hint$|\.text$/,'A short line'],[/question$/,'Question']];
const parts=d=>[...d.querySelectorAll('[data-part]')].sort((a,b)=>a.dataset.part-b.dataset.part);
/* the tiles say which piece of content their words are (data-cms, from js/boards.js). An essay is spread over several tiles, one for each section */
function annotate(){
  const d=doc();if(!d||!d.body)return;
  const v=S.frameView;
  if(v.kind==='idea'){let n=0;for(const p of parts(d)){
    p.querySelectorAll('figure').forEach(f=>{if(!f.parentElement.closest('figure'))f.dataset.cmsFig=n++});
    p.querySelectorAll('p,h2,h3,li,blockquote').forEach(el=>{if(el.closest('figure')||el.parentElement.closest('p,h2,h3,li,blockquote'))return;el.dataset.cms=`idea:${v.key}:body`;el.dataset.rich='1';el.dataset.ph=el.tagName==='H2'||el.tagName==='H3'?'Heading':'Write here'})}}
  d.querySelectorAll('[data-cms]').forEach(el=>{
    const ce=S.editing?(el.dataset.rich?'true':PT?'plaintext-only':'true'):'false';
    if(el.getAttribute('contenteditable')!==ce)el.setAttribute('contenteditable',ce);
    if(!el.hasAttribute('spellcheck'))el.spellcheck=true;
    if(!el.dataset.ph){const m=PH.find(([re])=>re.test(el.dataset.cms));el.dataset.ph=m?m[1]:'Text'}
  });
}
function onFrameClick(e){
  if(!S.editing)return;
  const el=e.target.closest&&e.target.closest('[data-cms]');
  if(el){e.stopPropagation();if(e.target.closest('a')||el.tagName==='A')e.preventDefault();return}
  if(e.target.closest&&e.target.closest('.read a'))e.preventDefault();
}
function onFrameFocus(e){const el=e.target;if(!el.dataset)return;
  $('#fmt').hidden=!el.dataset.rich;
  if(el.dataset.rich){const li=el.tagName==='LI';$$('#fmt [data-fmt]').forEach(b=>{const f=b.dataset.fmt;if(['p','h2','li'].includes(f))b.setAttribute('aria-pressed',String(f===el.tagName.toLowerCase()||(f==='h2'&&el.tagName==='H3')))})}
  const p=el.dataset.cms;if(p&&p.startsWith('case:')){const k=p.split(':')[1];if(S.view.kind!=='case'||S.view.key!==k)openView({kind:'case',key:k},{fromFrame:true})}
  else if(p&&p.startsWith('idea:')){const k=p.split(':')[1];if(S.view.kind!=='idea'||S.view.key!==k)openView({kind:'idea',key:k},{fromFrame:true})}
  else if(p){const v=pageOf(p);if(viewPath(v)!==viewPath(S.view)||S.view.kind==='list')openView(v,{fromFrame:true})}
  const b=$(`[data-bind="${CSS.escape(p||'')}"]`);if(b)b.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function onFrameInput(e){
  const el=e.target.closest&&e.target.closest('[data-cms]');if(!el)return;
  if(el.dataset.rich){essayChanged();return}
  const p=el.dataset.cms;
  setPath(p,MULTI(p)?el.innerText.replace(/\n+$/,''):el.textContent.replace(/\n/g,' '),el);
}
function onFramePaste(e){
  const el=e.target.closest&&e.target.closest('[data-cms]');if(!el)return;
  e.preventDefault();const t=(e.clipboardData||window.clipboardData).getData('text/plain');
  const d=doc();d.execCommand('insertText',false,el.dataset.rich||MULTI(el.dataset.cms)?t:t.replace(/\s*\n\s*/g,' '));
}
function onFrameKey(e){
  const el=e.target.closest&&e.target.closest('[data-cms]');if(!el)return;
  if(e.key==='Escape'){el.blur();return}
  if(el.dataset.rich){essayKey(e,el);return}
  if(e.key==='Enter'&&!MULTI(el.dataset.cms)){e.preventDefault();el.blur()}
}

/* ---------- essays: text blocks edited on the page, figures kept exactly as written ---------- */
function splitBody(body){
  const a=body.indexOf('<article class="art">'),b=body.lastIndexOf('</article>');
  if(a<0||b<a)return null;
  return{pre:body.slice(0,a),inner:body.slice(a+20,b),post:body.slice(b)};
}
function topFigures(html){
  const out=[],re=/<\/?figure\b[^>]*>/g;let m,depth=0,start=0;
  while((m=re.exec(html))){if(m[0][1]!=='/'){if(depth++===0)start=m.index}else if(--depth===0)out.push(html.slice(start,m.index+m[0].length))}
  return out;
}
let essayTimer=0;
function essayChanged(){clearTimeout(essayTimer);essayTimer=setTimeout(serializeEssay,250)}
function serializeEssay(){
  const v=S.frameView;if(v.kind!=='idea')return;
  const e=S.ideas[v.key],d=doc(),P=d?parts(d):[];if(!e||!P.length)return;
  const body0=splitBody(e.body);if(!body0){toast('This essay’s layout is custom, so edit it through chat.',true);return}
  const figs=topFigures(body0.inner),c=d.createElement('div');
  P.forEach(p=>{for(const n of p.childNodes)c.appendChild(n.cloneNode(true));c.appendChild(d.createTextNode('\n'))});
  const live=c.querySelectorAll('[data-cms-fig]');
  if(live.length!==figs.length){toast('Couldn’t match the essay’s figures, so this edit wasn’t kept. Reload to try again.',true);return}
  live.forEach(f=>f.replaceWith(d.createTextNode(`\u0001F${f.dataset.cmsFig}\u0001`)));
  c.querySelectorAll('*').forEach(x=>{['contenteditable','data-cms','data-ph','data-rich','spellcheck'].forEach(a=>x.removeAttribute(a));if(x.getAttribute('style')==='')x.removeAttribute('style')});
  c.querySelectorAll('p>br:only-child,h2>br:only-child,h3>br:only-child,li>br:only-child').forEach(b=>b.remove());
  const inner=c.innerHTML.replace(/\u0001F(\d+)\u0001/g,(m,i)=>figs[+i]);
  const body=body0.pre+'<article class="art">\n'+inner.replace(/\n{2,}/g,'\n').trim()+'\n'+body0.post;
  if(body.replace(/\s+/g,'')!==e.body.replace(/\s+/g,'')||(body!==e.body&&d.activeElement?.dataset?.rich)){e.body=body;changed(false)}
}
function caretAtStart(el){const s=el.ownerDocument.getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
  const r=s.getRangeAt(0),t=el.ownerDocument.createRange();t.selectNodeContents(el);t.setEnd(r.startContainer,r.startOffset);return t.toString().length===0&&!t.cloneContents().querySelector('img,br')}
function focusEnd(el,start){el.focus();const d=el.ownerDocument,r=d.createRange();r.selectNodeContents(el);r.collapse(!!start);const s=d.getSelection();s.removeAllRanges();s.addRange(r)}
function essayKey(e,el){
  const d=el.ownerDocument;
  if(e.key==='Enter'&&e.shiftKey){e.preventDefault();d.execCommand('insertLineBreak');return}
  if(e.key==='Enter'){e.preventDefault();
    const s=d.getSelection(),r=s.getRangeAt(0);r.deleteContents();
    const tail=d.createRange();tail.setStart(r.endContainer,r.endOffset);tail.setEnd(el,el.childNodes.length);
    const frag=tail.extractContents();
    if(el.tagName==='LI'&&!el.textContent.trim()&&!frag.textContent.trim()){toBlock(el,'p');return}
    const nw=d.createElement(el.tagName==='LI'?'li':'p');nw.appendChild(frag);
    [nw,el].forEach(x=>{if(!x.textContent&&!x.querySelector('img'))x.innerHTML=''});
    el.after(nw);annotate();focusEnd(nw,true);essayChanged();return}
  if(e.key==='Backspace'&&caretAtStart(el)){
    const prev=el.previousElementSibling&&el.previousElementSibling.dataset&&el.previousElementSibling.dataset.rich?el.previousElementSibling:null;
    if(!el.textContent.trim()&&!el.querySelector('img')){e.preventDefault();const list=el.tagName==='LI'&&el.parentElement;const before=prev||(list&&list.previousElementSibling);el.remove();if(list&&!list.children.length)list.remove();if(before&&before.dataset&&before.dataset.rich)focusEnd(before);essayChanged();return}
    if(prev&&prev.tagName!=='LI'&&el.tagName!=='LI'){e.preventDefault();const n=prev.childNodes.length;while(el.firstChild)prev.appendChild(el.firstChild);el.remove();
      const r=d.createRange();r.setStart(prev,n);r.collapse(true);const s=d.getSelection();s.removeAllRanges();s.addRange(r);prev.focus();essayChanged()}
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();linkIt()}
}
function activeRich(){const d=doc(),a=d&&d.activeElement;return a&&a.dataset&&a.dataset.rich?a:null}
function toBlock(el,tag){
  const d=el.ownerDocument;
  if(tag==='li'){if(el.tagName==='LI')return;const ul=d.createElement('ul'),li=d.createElement('li');while(el.firstChild)li.appendChild(el.firstChild);ul.appendChild(li);
    const p=el.previousElementSibling,n=el.nextElementSibling;
    if(p&&p.tagName==='UL'){p.appendChild(li);el.remove()}else{el.replaceWith(ul)}
    const host=li.parentElement;if(n&&n.tagName==='UL'&&n!==host){while(n.firstChild)host.appendChild(n.firstChild);n.remove()}
    annotate();focusEnd(li);essayChanged();return}
  if(el.tagName==='LI'){const ul=el.parentElement,nw=d.createElement(tag);while(el.firstChild)nw.appendChild(el.firstChild);
    const after=[...ul.children].slice([...ul.children].indexOf(el)+1);
    if(after.length){const ul2=d.createElement('ul');after.forEach(x=>ul2.appendChild(x));ul.after(ul2)}
    ul.after(nw);el.remove();if(!ul.children.length)ul.remove();annotate();focusEnd(nw);essayChanged();return}
  if(el.tagName.toLowerCase()===tag)return;
  const nw=d.createElement(tag);while(el.firstChild)nw.appendChild(el.firstChild);el.replaceWith(nw);annotate();focusEnd(nw);essayChanged();
}
async function linkIt(){
  const el=activeRich();if(!el)return;const d=el.ownerDocument,s=d.getSelection();
  if(!s.rangeCount||s.isCollapsed){toast('Select the words to link first.');return}
  const r=s.getRangeAt(0).cloneRange();
  const url=await ask({title:'Add a link',input:{label:'Web address',placeholder:'https://'},ok:'Add link'});
  if(!url)return;el.focus();s.removeAllRanges();s.addRange(r);
  d.execCommand('createLink',false,url.trim());
  el.querySelectorAll('a[href]').forEach(a=>{if(/^https?:/.test(a.getAttribute('href'))&&!a.getAttribute('href').startsWith(CFG.liveUrl)){a.target='_blank';a.rel='noopener'}});
  essayChanged();
}
$('#fmt').addEventListener('mousedown',e=>e.preventDefault());
$('#fmt').addEventListener('click',e=>{const b=e.target.closest('[data-fmt]');if(!b)return;const el=activeRich();if(!el)return;const f=b.dataset.fmt,d=el.ownerDocument;
  if(f==='bold'||f==='italic'){d.execCommand(f);essayChanged()}else if(f==='link')linkIt();else toBlock(el,f);
  onFrameFocus({target:activeRich()||el})});

/* ---------- the sidebar ---------- */
const panel=$('#panel');
function grow(t){if(t&&t.tagName==='TEXTAREA'){t.style.height='auto';t.style.height=t.scrollHeight+'px'}}
const fld=(label,path,o={})=>{const v=getPath(path)||(o.type==='color'?/:ink$/.test(path)?'#000000':'#e8e8e8':''),id='f'+Math.random().toString(36).slice(2,8);
  const ctl=o.area?`<textarea id="${id}" data-bind="${h(path)}" rows="1" placeholder="${h(o.ph||'')}">${h(v)}</textarea>`:`<input id="${id}" data-bind="${h(path)}" value="${h(v)}" placeholder="${h(o.ph||'')}"${o.type?` type="${o.type}"`:''}>`;
  return `<label class="f" for="${id}"><span>${h(label)}</span>${ctl}${o.hint?`<small>${h(o.hint)}</small>`:''}</label>`};
const tog=(label,path,inv)=>{const v=!!getPath(path);return `<label class="chk"><input type="checkbox" data-bind="${h(path)}" data-bool="${inv?'not':'yes'}"${(inv?!v:v)?' checked':''}><span>${h(label)}</span></label>`};
const tools=(list,i,n,extra='')=>`<div class="tools">${extra}<button class="ic" type="button" data-act="move" data-list="${h(list)}" data-i="${i}" data-d="-1" aria-label="Move up"${i===0?' disabled':''}>${ICON.up}</button><button class="ic" type="button" data-act="move" data-list="${h(list)}" data-i="${i}" data-d="1" aria-label="Move down"${i===n-1?' disabled':''}>${ICON.down}</button><button class="ic" type="button" data-act="del" data-list="${h(list)}" data-i="${i}" aria-label="Remove">${ICON.x}</button></div>`;
const inl=(path,ph,area)=>area?`<textarea class="in-line ta" data-bind="${h(path)}" rows="1" placeholder="${h(ph)}" aria-label="${h(ph)}">${h(getPath(path))}</textarea>`:`<input class="in-line" data-bind="${h(path)}" value="${h(getPath(path))}" placeholder="${h(ph)}" aria-label="${h(ph)}">`;
const pickOne=(path,label,opts)=>{const v=String(getPath(path));return `<select class="in-line" data-bind="${h(path)}" aria-label="${h(label)}">${opts.map(([k,t])=>`<option value="${h(k)}"${k===v?' selected':''}>${h(t)}</option>`).join('')}</select>`};
const backBtn=`<button class="back" type="button" data-act="list">${ICON.back}All pages</button>`;

function listName(k){return S.cases[k].name||'Untitled case study'}
function renderList(){
  const rows=S.site.work.order.filter(k=>S.cases[k]).map((k,i)=>`<button class="row" type="button" draggable="true" data-act="open" data-kind="case" data-key="${h(k)}" data-i="${i}"><span class="grip" aria-hidden="true">${ICON.grip}</span><span class="nm">${h(listName(k))}</span>${S.cases[k].hidden?'<span class="st">Hidden</span>':''}</button>`).join('');
  const ideas=Object.keys(S.ideas).sort((a,b)=>String(S.ideas[b].meta.date||'').localeCompare(String(S.ideas[a].meta.date||''))).map(s=>`<button class="row" type="button" data-act="open" data-kind="idea" data-key="${h(s)}"><span class="nm">${h(S.ideas[s].meta.title||'Untitled essay')}</span>${S.ideas[s].meta.hidden?'<span class="st">Hidden</span>':''}</button>`).join('');
  panel.innerHTML=`<div class="grp"><button class="row" type="button" data-act="open" data-kind="home"><span class="nm">Homepage</span></button>${Object.keys(PAGES).map(k=>`<button class="row" type="button" data-act="open" data-kind="page" data-key="${k}"><span class="nm">${PAGES[k]}</span></button>`).join('')}</div>
  <div class="grp"><h2>Case studies</h2><div id="worklist">${rows}</div><button class="txt add" type="button" data-act="newcase">Add a case study</button></div>
  <div class="grp"><h2>Essays</h2>${ideas}<button class="txt add" type="button" data-act="newidea">Write an essay</button></div>`;
  markOn();
}
function markOn(){const fv=S.frameView;$$('.row[data-act=open]',panel).forEach(r=>r.classList.toggle('on',r.dataset.kind===fv.kind&&(fv.kind==='home'||r.dataset.key===fv.key)))}
function refreshListNames(){if(S.view.kind==='list'){$$('.row[data-act=open]',panel).forEach(r=>{const n=r.querySelector('.nm');if(r.dataset.kind==='case'&&S.cases[r.dataset.key])n.textContent=listName(r.dataset.key);if(r.dataset.kind==='idea'&&S.ideas[r.dataset.key])n.textContent=S.ideas[r.dataset.key].meta.title||'Untitled essay'})}
  if(S.view.kind==='case'||S.view.kind==='idea'){const t=$('.ftitle',panel);if(t)t.textContent=S.view.kind==='case'?listName(S.view.key):(S.ideas[S.view.key].meta.title||'Untitled essay')}updateWhere()}

const top=(t,sub)=>`${backBtn}<h1 class="ftitle">${t}</h1><p class="fsub">${sub}</p>`;
function renderHome(){
  panel.innerHTML=`${top('Homepage','Click any words on the page to change them, or use these fields.')}
  <div class="sec">${fld('Opening line','hero.headline',{area:1,hint:'Words in braces, like {creative|technology}, change into each other when the tile is clicked.'})}${fld('Closing tile','hero.button',{hint:'The amber tile at the end of every page. It opens Get in touch.'})}${fld('Closing tile button','hero.action')}</div>
  <p class="note">The films on the homepage follow the order of the case studies: the first, third, fourth and fifth.</p>
  <div class="sec"><h3>Search and sharing</h3>${fld('Page title','meta.title')}${fld('Description','meta.description',{area:1,hint:'Shown by Google and when the link is shared.'})}</div>`;
}
function renderPage(k){
  const s=S.site;
  if(k==='work'){panel.innerHTML=`${top('Work','Case studies appear in the order of the list. Drag them in All pages to change it, and open one to edit its words or hide it.')}`;return}
  if(k==='ideas'){const essays=Object.keys(S.ideas);
    const cards=s.ideas.cards.map((c,i)=>`<div class="it"><div class="pair">
    <select class="in-line" data-bind="ideas.cards.${i}.essay" aria-label="Essay"><option value="">Coming soon, no essay yet</option>${essays.map(e=>`<option value="${h(e)}"${c.essay===e?' selected':''}>${h(S.ideas[e].meta.title)}</option>`).join('')}</select>
    ${c.essay&&S.ideas[c.essay]?inl(`ideas.cards.${i}.text`,'Line under the title',true):inl(`ideas.cards.${i}.title`,'Title')}
    <label class="chk"><input type="checkbox" data-bind="ideas.cards.${i}.hidden" data-bool="not"${c.hidden?'':' checked'}><span>Show</span></label>
    </div>${tools('ideas.cards',i,s.ideas.cards.length)}</div>`).join('');
    panel.innerHTML=`${top('Ideas','The first one is the large tile.')}<div class="sec"><div class="items">${cards}</div><p class="note">Covers come through chat.</p></div>`;return}
  if(k==='about'){const logos=s.trusted.logos.map((l,i)=>`<div class="it"><div class="pair">${inl(`trusted.logos.${i}.name`,'Name')}<label class="chk"><input type="checkbox" data-bind="trusted.logos.${i}.hidden" data-bool="not"${l.hidden?'':' checked'}><span>Show</span></label></div>${tools('trusted.logos',i,s.trusted.logos.length)}</div>`).join('');
    panel.innerHTML=`${top('About','Click any words on the page to change them, or use these fields.')}<div class="sec">${fld('What we do','about.text',{area:1})}${fld('Place','footer.place')}</div>
    <div class="sec"><h3>Clients</h3>${fld('Heading','trusted.label')}<div class="items">${logos}</div><p class="note">To add a logo, send the file to Claude in chat.</p></div>`;return}
  const steps=s.contact.steps.map((q,i)=>`<div class="it"><div class="pair">${inl(`contact.steps.${i}.question`,'Question')}${inl(`contact.steps.${i}.hint`,'Hint')}${inl(`contact.steps.${i}.label`,'Short name, shown beside the answer')}${inl(`contact.steps.${i}.options`,'Choices, one per line',true)}
    <label class="chk"><input type="checkbox" data-bind="contact.steps.${i}.multiple" data-bool="yes"${q.multiple?' checked':''}><span>Allow more than one</span></label>
    <label class="chk"><input type="checkbox" data-bind="contact.steps.${i}.optional" data-bool="yes"${q.optional?' checked':''}><span>Can be skipped</span></label></div>${tools('contact.steps',i,s.contact.steps.length)}</div>`).join('');
  panel.innerHTML=`${top('Get in touch','Answer the questions on the page to see the next one.')}<div class="sec"><div class="items">${steps}</div>
    <button class="txt add" type="button" data-act="add" data-list="contact.steps">Add a question</button></div>
    <div class="sec"><h3>Last step</h3>${fld('Question','contact.end.question')}${fld('Under it','contact.end.hint',{area:1})}${fld('Booking link','contact.booking')}${fld('Email','contact.email')}</div>`;
}
function mediaThumb(m){
  const n=m.i||m.v||'';const p=n.startsWith('cs:')?`media/cs/${n.slice(3)}.webp`:n.startsWith('bk:')?`media/book/${n.slice(3)}.webp`:`media/st/${n}.webp`;
  return `<span class="thumb${m.v?' v':''}" style="background-image:url('/${p}')"></span>`;
}
function renderCase(k){
  const c=S.cases[k],P=`case:${k}`;
  const story=(c.story||[]).map((t,i)=>`<div class="it">${inl(`${P}:story:${i}`,'A paragraph of the story',true)}${tools(`${P}:story`,i,c.story.length)}</div>`).join('');
  const det=(c.details||[]).map((r,i)=>`<div class="it"><div class="pair">${inl(`${P}:details:${i}:label`,'Label, like Client or Industry')}${inl(`${P}:details:${i}:value`,'Value, one per line',true)}</div>${tools(`${P}:details`,i,c.details.length)}</div>`).join('');
  const aw=(c.awards||[]).map((a,i)=>`<div class="it"><div class="pair">${inl(`${P}:awards:${i}:title`,'Award or honor')}${inl(`${P}:awards:${i}:org`,'Who gave it')}</div>${tools(`${P}:awards`,i,c.awards.length)}</div>`).join('');
  const gal=(c.gallery||[]).map((m,i)=>`<div class="it">${mediaThumb(m)}<div class="pair">${inl(`${P}:gallery:${i}:c`,'Caption')}${pickOne(`${P}:gallery:${i}:with`,'Goes with',[['','Not on the page'],...(c.story||[]).map((t,j)=>[String(j+1),`Paragraph ${j+1}`])])}${pickOne(`${P}:gallery:${i}:size`,'Shape',[['','Its own shape'],['film','Film, 7 by 4'],['square','Square, 4 by 4'],['tall','Tall, 4 by 7'],['slim','Slim, 2 by 4'],['small','Small, 2 by 2'],['strip','Strip, 10 by 4']])}${inl(`${P}:gallery:${i}:mat`,'Background, like #f6efe3')}</div>${tools(`${P}:gallery`,i,c.gallery.length)}</div>`).join('');
  const main=c.film||`work-${k}`,hasFilm=!!S.tree[`media/${main}.mp4`];
  panel.innerHTML=`${backBtn}<h1 class="ftitle">${h(listName(k))}</h1><p class="fsub">Click any text on the page to change it, or use these fields.</p>
  <div class="sec">${tog('Show on the site',`${P}:hidden`,true)}${fld('Name',`${P}:name`)}${fld('What changed for them',`${P}:change`,{hint:'Two to five words, like Everything finally matches. They run large down the top of the page, which you can see on the site but not here.'})}${fld('One line about it',`${P}:lede`,{area:1})}${fld('Services',`${P}:services`,{area:1,hint:'One per line. They show in the details tile.'})}</div>
  <div class="sec"><h3>Details</h3><div class="items">${det}</div><button class="txt add" type="button" data-act="add" data-list="${P}:details">Add a detail</button></div>
  <div class="sec"><h3>Recognition</h3><div class="items">${aw}</div><button class="txt add" type="button" data-act="add" data-list="${P}:awards">Add an award</button></div>
  <div class="sec"><h3>Story</h3><p class="hint">Each paragraph gets its own tile, up to about 400 characters. A tile with too many words gets a red outline.</p><div class="items">${story}</div><button class="txt add" type="button" data-act="add" data-list="${P}:story">Add a paragraph</button></div>
  <div class="sec gal"><h3>Gallery</h3><p class="hint">Each picture sits with the paragraph it goes with, in this order. Leave the shape alone unless a picture is cropped badly. A background color shows a picture whole, with that color around it, which suits white screens, covers, and sketches.</p><div class="items">${gal||'<p class="g">No pictures or films yet.</p>'}</div><button class="txt add" type="button" data-act="lib" data-key="${h(k)}">Add from the media library</button><p class="note">New photos and films come through chat. Ask Claude to add them to ${h(listName(k))}, and they’ll appear in the library.</p></div>
  <div class="sec"><h3>Main film</h3>${hasFilm?`<span class="thumb v" style="background-image:url('/media/${h(main)}.webp');width:120px;height:68px;margin:0 0 12px"></span>`:`<p class="note" style="margin:0 0 12px">No main film yet. Ask Claude in chat to add one for ${h(listName(k))}.</p>`}${fld('What the film shows',`${P}:filmLabel`,{area:1,hint:'Read aloud by screen readers.'})}</div>
  <div class="sec"><h3>Tile color</h3><div class="pair2">${fld('Tile',`${P}:tile:bg`,{type:'color'})}${fld('Words',`${P}:tile:ink`,{type:'color'})}</div></div>
  <div class="sec">${fld('Page address',`${P}:slug`,{hint:'goodpoint.nyc/work/'+c.slug+'. Changing it breaks links people have already shared.'})}</div>
  <div class="danger"><button class="txt red" type="button" data-act="delcase" data-key="${h(k)}">Delete this case study</button></div>`;
}
function cardFor(slug){return S.site.ideas.cards.findIndex(c=>c.essay===slug)}
function renderIdea(s){
  const e=S.ideas[s],P=`idea:${s}`,ci=cardFor(s);
  const custom=!splitBody(e.body);
  panel.innerHTML=`${backBtn}<h1 class="ftitle">${h(e.meta.title||'Untitled essay')}</h1><p class="fsub">Write on the page. Return starts a new paragraph, and the bar above the page sets headings, lists, bold, italic and links.</p>
  <div class="sec">${tog('Show on the site',`${P}:hidden`,true)}${fld('Title',`${P}:title`,{area:1})}${fld('Line under the title',`${P}:lede`,{area:1})}${fld('Byline',`${P}:byline`)}${fld('Date',`${P}:date`,{type:'date'})}</div>
  <div class="sec"><h3>Tile on the Ideas page</h3>${ci>=0?fld('Line under the title',`ideas.cards.${ci}.text`,{area:1}):`<p class="g">This essay isn’t on the Ideas page yet.</p><button class="txt add" type="button" data-act="addcard" data-key="${h(s)}">Add it</button>`}</div>
  <div class="sec"><h3>Tile color</h3><div class="pair2">${fld('Tile',`${P}:tile:bg`,{type:'color'})}${fld('Words',`${P}:tile:ink`,{type:'color'})}</div></div>
  <div class="sec"><h3>Search and sharing</h3>${fld('Title for search',`${P}:metaTitle`,{hint:'Leave it empty to use the title.'})}${fld('Description',`${P}:description`,{area:1})}</div>
  ${custom?'<p class="note">This essay has a custom layout. Its words still edit on the page.</p>':''}
  <p class="note">Charts, animations and pictures in essays come through chat.</p>
  <div class="danger"><button class="txt red" type="button" data-act="delidea" data-key="${h(s)}">Delete this essay</button></div>`;
}
function openView(v,o={}){
  S.view=v;
  if(v.kind==='list')renderList();else if(v.kind==='home')renderHome();else if(v.kind==='page'&&PAGES[v.key])renderPage(v.key);else if(v.kind==='case'&&S.cases[v.key])renderCase(v.key);else if(v.kind==='idea'&&S.ideas[v.key])renderIdea(v.key);else{S.view={kind:'list'};renderList()}
  $$('textarea',panel).forEach(grow);
  if(!o.keepScroll)panel.scrollTop=0;
  if(!o.fromFrame&&v.kind!=='list'&&viewPath(v)!==viewPath(S.frameView))goFrame(v);
  if(innerWidth<=820&&!o.fromFrame&&!o.keepScroll)pane('edit');
  markOn();
}
function goFrame(v){
  const d=doc(),w=d&&d.defaultView;
  /* in-page moves keep the site's own transitions while the preview is current */
  if(!S.stale&&w&&w.gpGo){w.gpGo(viewPath(v).replace(/\.html$/,'').replace(/^index$/,''));return}
  refresh(v);
}
function rerender(){openView(S.view,{keepScroll:true,fromFrame:true})}

panel.addEventListener('input',e=>{const t=e.target;if(!t.dataset.bind)return;grow(t);
  if(t.type==='checkbox')return;
  const p=t.dataset.bind;if(/:slug$/.test(p))return;setPath(p,t.value,t);
});
panel.addEventListener('change',e=>{const t=e.target;if(!t.dataset.bind)return;const p=t.dataset.bind;
  if(t.type==='checkbox'){const v=t.dataset.bool==='not'?!t.checked:t.checked;const r=ref(p);if(v)r.o[r.k]=true;else delete r.o[r.k];changed(true);if(/:hidden$/.test(p)&&S.view.kind!=='home')refreshListNames();return}
  if(t.tagName==='SELECT'){const r=ref(p);if(t.value)r.o[r.k]=t.value;else delete r.o[r.k];changed(true);rerender();return}
  if(/:slug$/.test(p)){const k=p.split(':')[1],v=S.GP.slugify(t.value);if(Object.keys(S.cases).some(x=>x!==k&&S.cases[x].slug===v)){toast('Another case study already uses that address.',true);t.value=S.cases[k].slug;return}
    S.cases[k].slug=v;t.value=v;changed(true,S.frameView.kind==='case'&&S.frameView.key===k?{kind:'case',key:k}:null);rerender();return}
  if(p.endsWith(':mat')||p.includes('.options')||/:tile:/.test(p))changed(true);
});
/* pictures stay with their paragraph when it moves. If it's removed, they join the one before it */
function follow(list,to){const m=list.match(/^case:([^:]+):story$/);if(m)for(const g of S.cases[m[1]].gallery||[])if(g.with)g.with=to(+g.with)}
panel.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act;
  if(a==='list')openView({kind:'list'});
  if(a==='open')openView({kind:b.dataset.kind,key:b.dataset.key});
  if(a==='move'||a==='del'||a==='add'){const r=ref(b.dataset.list),arr=r.o[r.k]||(r.o[r.k]=[]),i=+b.dataset.i;
    if(a==='move'){const j=i+ +b.dataset.d;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];follow(b.dataset.list,n=>n===i+1?j+1:n===j+1?i+1:n)}
    if(a==='del'){const it=arr[i];const empty=typeof it==='string'?!it.trim():false;if(!empty&&!(await ask({title:'Remove this?',text:'You can undo by not saving. Nothing changes on the site until you save.',ok:'Remove'})))return;arr.splice(i,1);follow(b.dataset.list,n=>n>i?Math.max(1,n-1):n)}
    if(a==='add'){const l=b.dataset.list;arr.push(l.endsWith(':story')?'':l.endsWith(':details')?{label:'',value:''}:l.endsWith(':awards')?{title:''}:l.endsWith('contact.steps')?{label:'Question',question:'',hint:'Pick one.',options:[]}:'')}
    changed(true);rerender();
    if(a==='add'){const ins=$$('.items',panel).find(x=>x.nextElementSibling===b)||b.previousElementSibling;const last=ins&&ins.lastElementChild&&ins.lastElementChild.querySelector('input,textarea');if(last)last.focus()}}
  if(a==='newcase')newCase();
  if(a==='newidea')newIdea();
  if(a==='delcase')delCase(b.dataset.key);
  if(a==='delidea')delIdea(b.dataset.key);
  if(a==='lib')library(b.dataset.key);
  if(a==='addcard'){S.site.ideas.cards.unshift({title:S.ideas[b.dataset.key].meta.title,text:'',essay:b.dataset.key,cover:{}});changed(true);rerender()}
});
/* drag to reorder the work list */
{let from=null;
panel.addEventListener('dragstart',e=>{const r=e.target.closest('#worklist .row');if(!r)return;from=+r.dataset.i;r.classList.add('drag');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',r.dataset.key)});
panel.addEventListener('dragover',e=>{const r=e.target.closest('#worklist .row');if(from==null||!r)return;e.preventDefault();$$('#worklist .row').forEach(x=>x.classList.remove('drop-above','drop-below'));const bx=r.getBoundingClientRect();r.classList.add(e.clientY<bx.top+bx.height/2?'drop-above':'drop-below')});
panel.addEventListener('drop',e=>{const r=e.target.closest('#worklist .row');if(from==null||!r)return;e.preventDefault();
  let to=+r.dataset.i;if(r.classList.contains('drop-below'))to++;const o=S.site.work.order.filter(k=>S.cases[k]);const [k]=o.splice(from,1);if(to>from)to--;o.splice(to,0,k);S.site.work.order=o;from=null;renderList();changed(true)});
panel.addEventListener('dragend',()=>{from=null;$$('#worklist .row').forEach(x=>x.classList.remove('drag','drop-above','drop-below'))});
panel.addEventListener('keydown',e=>{const r=e.target.closest('#worklist .row');if(!r||!e.altKey||!/Arrow(Up|Down)/.test(e.key))return;e.preventDefault();
  const o=S.site.work.order.filter(k=>S.cases[k]),i=+r.dataset.i,j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];S.site.work.order=o;renderList();changed(true);$(`#worklist .row[data-i="${j}"]`).focus()});
}

/* ---------- new, delete, media ---------- */
async function newCase(){
  const name=await ask({title:'Add a case study',text:'It starts hidden, so you can write it before it goes on the site.',input:{label:'Project or client name',placeholder:'Name'},ok:'Add'});
  if(!name||!name.trim())return;
  let slug=S.GP.slugify(name),n=2;const base=slug;while(Object.values(S.cases).some(c=>c.slug===slug))slug=base+'-'+n++;
  let key=slug.replace(/-/g,'').replace(/^[0-9]+/,'').slice(0,14)||'project';const kb=key;n=2;while(S.cases[key])key=kb+n++;
  S.cases[key]={key,slug,name:name.trim(),hidden:true,services:[],filmLabel:'',lede:'',details:[{label:'Industry',value:''}],awards:[],story:[''],gallery:[]};
  S.site.work.order.push(key);
  changed(true,{kind:'case',key});openView({kind:'case',key},{fromFrame:true});
}
async function newIdea(){
  const soon=S.site.ideas.cards.map((c,i)=>({c,i})).filter(x=>!x.c.essay||!S.ideas[x.c.essay]);
  const title=await ask({title:'Write an essay',text:'It starts hidden. Write it on the page, then switch on Show on the site.',input:{label:'Title',placeholder:'Title'},
    choices:soon.length?{label:'Tile on the Ideas page',options:[{v:'new',t:'Add a new tile'},...soon.map(x=>({v:String(x.i),t:'Use the coming-soon tile '+x.c.title}))]}:null,ok:'Start writing'});
  if(!title||!title.trim())return;const pick=S._choice||'new';
  let slug=S.GP.slugify(title),n=2;const b=slug;while(S.ideas[slug])slug=b+'-'+n++;
  const today=new Date().toISOString().slice(0,10),mon=new Date().toLocaleDateString('en-US',{month:'long',year:'numeric'});
  S.ideas[slug]={meta:{slug,title:title.trim(),metaTitle:'',lede:'',byline:`Conor Ellis, ${mon}`,author:'Conor Ellis',date:today,description:'',image:'',hidden:true},
    body:'<article class="art">\n<p></p>\n</article>\n',css:undefined,js:undefined};
  if(pick!=='new'&&S.site.ideas.cards[+pick]){const c=S.site.ideas.cards[+pick];c.essay=slug;const cv=c.cover||{};const im=cv.image||cv.video;if(im)S.ideas[slug].meta.image=im+'.webp'}
  else S.site.ideas.cards.unshift({title:title.trim(),text:'',essay:slug,cover:{}});
  changed(true,{kind:'idea',key:slug});openView({kind:'idea',key:slug},{fromFrame:true});
}
async function delCase(k){
  if(!(await ask({title:`Delete ${listName(k)}?`,text:'Its page comes off the site when you save. The pictures and films stay in the repo.',ok:'Delete',danger:true})))return;
  delete S.cases[k];S.site.work.order=S.site.work.order.filter(x=>x!==k);changed(true,{kind:'home'});openView({kind:'list'});
}
async function delIdea(s){
  if(!(await ask({title:`Delete ${S.ideas[s].meta.title||'this essay'}?`,text:'Its page comes off the site when you save. If it has a tile with a cover on the Ideas page, the tile goes back to coming soon.',ok:'Delete',danger:true})))return;
  delete S.ideas[s];S.site.ideas.cards=S.site.ideas.cards.filter(c=>{if(c.essay!==s)return true;delete c.essay;delete c.new;return !!(c.cover&&(c.cover.image||c.cover.video))});
  changed(true,{kind:'home'});openView({kind:'list'});
}
function library(k){
  const T=S.tree,items=[];
  for(const p of Object.keys(T).sort()){let m;
    if((m=p.match(/^media\/st\/(.+)\.webp$/))&&!/-sm$/.test(m[1])){const n=m[1];items.push(T[`media/st/${n}.mp4`]?{v:n,...(T[`media/st/${n}-sm.mp4`]?{sm:1}:{})}:{i:n})}
    if((m=p.match(/^media\/cs\/(.+)\.webp$/)))items.push({i:'cs:'+m[1]});
  }
  const dlg=$('#dlg');dlg.className='lib';
  dlg.innerHTML=`<h2>Add to the gallery</h2><p>Everything already in the site’s media folders. Films are marked with a play arrow.</p><div class="libg">${items.map((m,i)=>`<button type="button" data-i="${i}">${mediaThumb(m)}<span>${h((m.i||m.v).replace(/^cs:/,''))}</span></button>`).join('')}</div><div class="acts"><button class="btn line" type="button" value="cancel">Close</button></div>`;
  dlg.onclick=async e=>{if(e.target.closest('[value=cancel]')){dlg.close();return}const b=e.target.closest('.libg button');if(!b)return;
    const m=clone(items[+b.dataset.i]);const th=b.querySelector('.thumb'),url=th.style.backgroundImage.slice(5,-2);
    try{const im=new Image();im.src=url;await im.decode();m.ar=`${im.naturalWidth}/${im.naturalHeight}`}catch(_){}
    m.with=Math.max(1,(S.cases[k].story||[]).length);(S.cases[k].gallery||(S.cases[k].gallery=[])).push(m);dlg.close();changed(true);rerender();toast('Added to the last paragraph.')};
  dlg.showModal();
}

/* ---------- saving and publishing ---------- */
let localTimer=0;
function changed(structural,goTo){
  S.stale=true;clearTimeout(localTimer);localTimer=setTimeout(keepLocal,400);
  status();
  if(structural)refresh(goTo||undefined);else quietBuild();
}
function status(){
  const d=dirtyPaths().length,el=$('#status');
  $('#save').disabled=!d||S.saving;$('#publish').disabled=S.saving||(!d&&!S.unpublished);
  el.classList.toggle('dirty',!!d);
  el.textContent=S.saving?'Saving to the draft':d?'Unsaved changes':S.unpublished?(S.lastSaved?`Saved to the draft at ${S.lastSaved}. Not live yet.`:'The draft has changes that aren’t live yet.'):'Everything is saved and live.';
}
function summary(paths){
  const names=new Set();
  for(const p of paths){let m;if(p==='content/site.json')names.add('the main pages');
    else if((m=p.match(/^content\/cases\/(\w+)\.json$/)))names.add(S.cases[m[1]]?S.cases[m[1]].name:(S.base[p]?JSON.parse(S.base[p]).name:m[1]));
    else if((m=p.match(/^content\/ideas\/([a-z0-9-]+)\./)))names.add(S.ideas[m[1]]?S.ideas[m[1]].meta.title:m[1])}
  const l=[...names];return l.length<=1?(l[0]||'content'):l.slice(0,-1).join(', ')+' and '+l[l.length-1];
}
async function save(){
  if(S.saving)return;serializeEssayNow();
  const mine=dirtyPaths();if(!mine.length)return;
  S.saving=true;status();$('#save').textContent='Saving';
  try{
    const ref=await gh(`git/ref/heads/${CFG.draft}`),head=ref.object.sha;
    if(head!==S.head){
      const cmp=await gh(`compare/${S.head}...${head}`),theirs=(cmp.files||[]).map(f=>f.filename);
      const both=mine.filter(p=>theirs.includes(p));
      if(both.length&&!(await ask({title:'The draft changed while you were editing',text:`Someone also changed ${summary(both)} on the draft since you opened the editor. Saving now replaces their version of ${both.length>1?'those':'that'} with yours.`,ok:'Save mine',danger:true}))){S.saving=false;status();$('#save').textContent='Save';return}
      /* bring in everything else that moved, so the build uses the latest design and content */
      const t=await readTree(head);S.tree=t.tree;S.head=head;
      const fresh=await fetchFiles(Object.keys(t.tree).filter(needed),head);
      const now=contentFiles();
      for(const p of Object.keys(fresh))if(p.startsWith('content/')&&!mine.includes(p))now[p]=fresh[p];
      for(const p of Object.keys(now))if(p.startsWith('content/')&&!(p in fresh)&&!mine.includes(p))delete now[p];
      for(const p of Object.keys(fresh))if(!p.startsWith('content/'))S.files[p]=fresh[p];
      if(fresh['tools/site-build.js'])loadBuilder(fresh['tools/site-build.js']);
      parse(now);S.base={};for(const p in fresh)if(p.startsWith('content/'))S.base[p]=fresh[p];
    }
    const now=contentFiles();
    const r=S.GP.build({...templates(),...now},{existing:Object.keys(S.tree)});
    const out={...now,...r.files},del=[...r.remove,...Object.keys(S.tree).filter(p=>p.startsWith('content/')&&!(p in now))];
    const entries=[];
    for(const[p,t]of Object.entries(out)){if(S.tree[p]&&S.tree[p]===await blobSha(t))continue;entries.push({path:p,mode:'100644',type:'blob',content:t})}
    for(const p of new Set(del))if(S.tree[p])entries.push({path:p,mode:'100644',type:'blob',sha:null});
    if(entries.length){
      const base=await gh(`git/commits/${S.head}`);
      const tree=await gh('git/trees',{method:'POST',body:{base_tree:base.tree.sha,tree:entries}});
      const msg=`Edit ${summary(mine)}\n\nSaved from the editor at /admin.`;
      const cm=await gh('git/commits',{method:'POST',body:{message:msg,tree:tree.sha,parents:[S.head]}});
      await gh(`git/refs/heads/${CFG.draft}`,{method:'PATCH',body:{sha:cm.sha,force:false}});
      S.head=cm.sha;const t=await readTree(cm.sha);S.tree=t.tree;
    }
    for(const p of Object.keys(now))if(S.tree[p])S.blobs[S.tree[p]]=now[p];
    S.base=now;localStorage.removeItem(LKEY);
    S.lastSaved=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
    await checkPublished();
    toast('Saved. The draft preview updates in about a minute.');
  }catch(e){showErr(e)}
  S.saving=false;$('#save').textContent='Save';status();
}
function serializeEssayNow(){clearTimeout(essayTimer);serializeEssay()}
async function checkPublished(){try{const c=await gh(`compare/${CFG.main}...${CFG.draft}`);S.unpublished=c.ahead_by||0}catch(_){S.unpublished=0}status()}
async function publish(){
  if(dirtyPaths().length){if(!(await ask({title:'Save and publish?',text:'You have unsaved changes. They’ll be saved to the draft first, then everything on the draft goes live.',ok:'Save and publish'})))return;await save();if(dirtyPaths().length)return}
  else if(!(await ask({title:'Publish the draft?',text:`Everything saved to the draft goes to the live site at ${CFG.liveUrl.replace('https://','')}. It updates in a minute or two.`,ok:'Publish'})))return;
  S.saving=true;status();$('#publish').textContent='Publishing';
  try{
    const r=await gh('merges',{method:'POST',body:{base:CFG.main,head:CFG.draft,commit_message:'Publish the draft from the editor'}});
    toast(r?'Published. The live site updates in a minute or two.':'Nothing new to publish.');
  }catch(e){
    if(e.status===409)await ask({title:'Couldn’t publish',text:'The live site has changes that clash with the draft. Ask Claude in chat to bring the draft and main back in line, then publish again.',ok:'OK',noCancel:true});
    else showErr(e)}
  S.saving=false;$('#publish').textContent='Publish';await checkPublished();
}
$('#save').onclick=save;$('#publish').onclick=publish;
addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save()}});
addEventListener('beforeunload',e=>{if(S.site&&dirtyPaths().length){e.preventDefault();e.returnValue=''}});

/* ---------- small parts ---------- */
function ask(o){
  return new Promise(res=>{const dlg=$('#dlg');dlg.className='';S._choice=null;
    dlg.innerHTML=`<form method="dialog"><h2>${h(o.title)}</h2>${o.text?`<p>${h(o.text)}</p>`:''}${o.input?`<label class="f"><span>${h(o.input.label)}</span><input name="v" placeholder="${h(o.input.placeholder||'')}" autocomplete="off"></label>`:''}
    ${o.choices?`<label class="f"><span>${h(o.choices.label)}</span><select name="c">${o.choices.options.map(x=>`<option value="${h(x.v)}">${h(x.t)}</option>`).join('')}</select></label>`:''}
    <div class="acts">${o.noCancel?'':'<button class="btn line" value="cancel" type="submit" formnovalidate>Cancel</button>'}<button class="btn fill" value="ok" type="submit"${o.danger?' style="background:var(--red)"':''}>${h(o.ok||'OK')}</button></div></form>`;
    const f=dlg.querySelector('form'),inp=f.elements.v;
    dlg.onclose=()=>{const ok=dlg.returnValue==='ok';if(f.elements.c)S._choice=f.elements.c.value;res(ok?(inp?inp.value:true):(inp?null:false))};
    dlg.onclick=null;dlg.returnValue='';dlg.showModal();if(inp)inp.focus();
  });
}
let tt=0;function toast(m,err){const t=$('#toast');t.textContent=m;t.classList.toggle('err',!!err);t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),err?6000:3200)}
function showErr(e){console.error(e);
  const m=e&&e.status===401?'GitHub didn’t accept the token. Sign out and sign in again.':e&&e.status===403?'The token can’t write to the repo. Check it has Contents set to Read and write.':e&&e.status===422?'GitHub refused the save: '+(e.message||''):(e&&e.message)||String(e);
  toast(m,true)}
function updateWhere(){
  const v=S.frameView,name=v.kind==='page'?PAGES[v.key]:v.kind==='case'&&S.cases[v.key]?listName(v.key):v.kind==='idea'&&S.ideas[v.key]?S.ideas[v.key].meta.title||'Untitled essay':'Homepage';
  const path=viewPath(v).replace(/\.html$/,'').replace(/^index$/,'');
  $('#where').innerHTML=`<b>${h(name)}</b><a class="opendraft" href="${CFG.draftUrl}/${h(path)}" target="_blank" rel="noopener" title="Open the saved draft in a new tab">${h(CFG.draftUrl.replace('https://',''))}/${h(path)}</a>`;
  markOn();
}
function pane(p){$('#app').dataset.pane=p;$$('.mtabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===p)))}
$$('.mtabs button').forEach(b=>b.onclick=()=>pane(b.dataset.pane));
$$('[data-dev]').forEach(b=>b.onclick=()=>{$$('[data-dev]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('#view').classList.toggle('phone',b.dataset.dev==='phone')});
$$('[data-mode]').forEach(b=>b.onclick=()=>{S.editing=b.dataset.mode==='edit';$$('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const d=doc();if(d){d.documentElement.classList.toggle('gp-edit',S.editing);annotate()}});
$('#frame').addEventListener('load',wire);
$('#signout').onclick=async()=>{if(dirtyPaths().length&&!(await ask({title:'Sign out?',text:'Your unsaved changes stay in this browser and come back next time you sign in.',ok:'Sign out'})))return;keepLocal();localStorage.removeItem('gp-token');location.reload()};

/* ---------- start ---------- */
async function start(){
  S.token=localStorage.getItem('gp-token');
  if(!S.token){showSignin();return}
  $('#app').hidden=false;$('#status').textContent='Loading the draft';
  try{
    await navigator.serviceWorker.register('/admin/sw.js',{scope:'/admin/'});await navigator.serviceWorker.ready;
    const ref=await gh(`git/ref/heads/${CFG.draft}`);S.head=ref.object.sha;
    const t=await readTree(S.head);S.tree=t.tree;
    S.files=await fetchFiles(Object.keys(S.tree).filter(needed),S.head);
    if(S.files['tools/site-build.js'])loadBuilder(S.files['tools/site-build.js']);
    if(!S.files['content/site.json'])throw new Error('The draft branch has no content/site.json yet.');
    parse(S.files);S.base=contentFiles();
    for(const p of Object.keys(S.files))if(p.startsWith('content/')&&!(p in S.base))S.base[p]=S.files[p];
    const restored=restoreLocal();
    openView({kind:'list'});
    await refresh({kind:'home'});
    status();checkPublished();
    if(restored&&dirtyPaths().length)toast('Brought back your unsaved changes from last time.');
  }catch(e){
    if(e.status===401||e.status===404){localStorage.removeItem('gp-token');showSignin(e.status===401?'GitHub didn’t accept that token.':'That token can’t see the GoodPoint repo. Check its repository access.');return}
    showErr(e);$('#status').textContent='Couldn’t load the draft.';
  }
}
function showSignin(err){
  $('#app').hidden=true;$('#signin').hidden=false;
  if(err){$('#tokErr').textContent=err;$('#tokErr').hidden=false}
  $('#tokForm').onsubmit=async e=>{e.preventDefault();const v=$('#tok').value.trim();if(!v)return;
    $('#tokGo').disabled=true;$('#tokGo').textContent='Checking';S.token=v;
    try{await gh('');localStorage.setItem('gp-token',v);$('#signin').hidden=true;start()}
    catch(er){$('#tokErr').textContent=er.status===401?'GitHub didn’t accept that token.':'That token can’t see the GoodPoint repo. Check its repository access.';$('#tokErr').hidden=false}
    $('#tokGo').disabled=false;$('#tokGo').textContent='Sign in'};
  $('#tok').focus();
}
start();
})();
