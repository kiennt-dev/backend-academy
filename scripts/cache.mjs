import { readdirSync, writeFileSync } from "node:fs";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath.slice(4).replaceAll("\\", "/") + "/" + f.name)
  .map((f) => "." + f);
writeFileSync(
  "dist/sw.js",
  `const prefix='academy:'+self.registration.scope+':',name=prefix+'${Date.now()}';
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(files)}))));
self.addEventListener('message',e=>{if(e.data==='upgrade')self.skipWaiting()})
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);await self.clients.claim()})()))
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request,{ignoreSearch:true})||fetch(e.request)))})`,
);
