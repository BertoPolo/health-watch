// Solo archivos públicos estáticos. No interceptar API, consultas o exportaciones.
const version='pulso-shell-06b';
const files=['./real/','./real/private.css','./real/app.mjs','./real/ble.mjs','./real/health.mjs','./real/archive.mjs','./real/report.mjs','./real/import-worker.mjs','./','./styles.css','./manifest.webmanifest','./assets/favicon.svg',
  './lib/context.mjs','./lib/ocr.mjs','./src/reader.mjs','./src/app.mjs','./lib/analysis.mjs','./lib/sleep.mjs','./lib/ai-contract.mjs','./lib/scenarios.mjs','./lib/daily.mjs'];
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

// El lector es opcional. Almacenar solo motores y modelo, nunca entradas.
const ocrAssets=['tesseract.min.js','worker.min.js','tesseract-core-lstm.wasm.js','eng.traineddata.gz']
  .map(name=>new URL('ocr/'+name,self.registration.scope).href);
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!ocrAssets.includes(event.request.url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    const hit=await cache.match(event.request);
    if(hit) return hit;
    const response=await fetch(event.request);
    if(response.ok && !response.redirected) await cache.put(event.request,response.clone()).catch(()=>{});
    return response;
  })());
});
