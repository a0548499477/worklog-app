// יומן עבודה – מטמון מעטפת האפליקציה בלבד. לא נתונים ולא קריאות לשרת (אלה עוברים ישר לרשת).
const C="wl-shell-f3dda5c5";
const FILES=["./","index.html","shim.js","app.js","theme.css","config.js","manifest.webmanifest","logo.png","icon-192.png","icon-512.png","icon-180.png","icon-32.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL("./",location).pathname))return;
  // רשת קודם (גרסה עדכנית), מטמון רק כשאין רשת
  e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||caches.match("index.html"))));
});
