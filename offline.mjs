import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) => f.parentPath.slice(4) + "/" + f.name);
const hash = createHash("sha256");
for (const f of files) hash.update(readFileSync("dist" + f));
writeFileSync(
  "dist/sw.js",
  `
const cache='flyscape-shell-${hash.digest("hex").slice(0, 12)}'
const assets=new Set(${JSON.stringify(files)})
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll([...assets]))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('flyscape-shell-')&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(url.origin===self.location.origin&&event.request.method==='GET'&&assets.has(path))
 event.respondWith(caches.open(cache).then(async c=>(await c.match(path))||fetch(event.request)))
})
`,
);
