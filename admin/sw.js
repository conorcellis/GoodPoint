/* The editor's preview. Pages the editor builds live in a cache under /admin/preview/,
   so they open at real addresses (work/…, ideas/…) and behave exactly like the site.
   Everything else under /admin/preview/ (media, fonts, logos) comes straight from the site. */
const CACHE='gp-preview',PRE='/admin/preview/';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==location.origin||!u.pathname.startsWith(PRE))return;
  e.respondWith((async()=>{
    let rel=decodeURIComponent(u.pathname.slice(PRE.length));
    if(rel===''||rel.endsWith('/'))rel+='index.html';
    if(/\.html$/.test(rel)||!/\.[a-z0-9]+$/i.test(rel)){
      const c=await caches.open(CACHE);
      const hit=await c.match(PRE+rel)||await c.match(PRE+rel+'.html');
      if(hit)return hit;
    }
    return fetch(new Request('/'+rel+u.search,{headers:e.request.headers,credentials:'same-origin'}));
  })());
});
