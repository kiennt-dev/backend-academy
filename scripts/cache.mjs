import { readdirSync, writeFileSync } from "node:fs";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath.slice(4).replaceAll("\\", "/") + "/" + f.name)
  .map((f) => "." + f);
writeFileSync(
  "dist/sw.js",
  `const scope = self.registration.scope;
const prefix = 'academy:' + scope + ':';
const name = prefix + '${Date.now()}';
const assets = new Set(${JSON.stringify(files)}.map(file => new URL(file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('message', event => {
  if (event.data === 'upgrade') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = request.mode === 'navigate' ? new URL('index.html', scope).href : url.href;
  if (!assets.has(key)) return;
  // Only statically bundled files have identical bytes across Origin variants.
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const hit = await cache.match(key, { ignoreVary: true });
    return hit || fetch(request);
  })());
});
`,
);
