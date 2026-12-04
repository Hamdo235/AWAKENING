const V="impact-13-4omym",F=["./","./anims/mxf_block.json","./anims/mxf_getup.json","./anims/mxf_hit.json","./anims/mxf_idle.json","./anims/mxf_kick.json","./anims/mxf_knockdown.json","./anims/mxf_punch.json","./assets/index-ciQl-0eu.js","./icon-180.png","./icon-192.png","./index.html","./manifest.json","./models/fighter.vrm"];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('impact-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
