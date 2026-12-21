// Solo archivos públicos estáticos. No interceptar API, consultas o exportaciones.
const version='pulso-shell-04c';
const files=['./','./styles.css','./manifest.webmanifest','./assets/favicon.svg',
  './src/app.mjs','./lib/analysis.mjs','./lib/sleep.mjs','./lib/ai-contract.mjs','./lib/scenarios.mjs','./lib/daily.mjs'];
const urls=files.map(file=>new URL(file,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(urls))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('pulso-shell-') && key!==version) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method==='GET' && urls.includes(event.request.url)){
    event.respondWith(caches.open(version).then(async cache=>(await cache.match(event.request))||fetch(event.request)));
  }
});
