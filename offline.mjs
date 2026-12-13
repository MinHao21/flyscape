import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";

const output = "dist";
const files = readdirSync(output, { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && file.name !== "sw.js")
  .map((file) => relative(output, join(file.parentPath, file.name)).split(sep).join("/"))
  .sort();
const hash = createHash("sha256");
for (const file of files) {
  hash.update(file + "\0");
  hash.update(readFileSync(join(output, file)));
}

writeFileSync(
  join(output, "sw.js"),
  `
const scope = new URL(self.registration.scope);
const prefix = scope.pathname === "/" ? "flyscape-shell-" : "flyscape:" + scope.pathname + ":";
const cacheName = prefix + "${hash.digest("hex").slice(0, 12)}";
const assets = new Set(
  ${JSON.stringify(files)}.map(file => new URL(file, scope).pathname),
);
const entry = new URL("index.html", scope).pathname;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...assets])));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith(prefix) && key !== cacheName)
        .map(key => caches.delete(key)),
    )).then(() => self.clients.claim()),
  );
});

self.addEventListener("notificationclick", event => {
  if (event.notification.data?.screen !== "Status") return;
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL("#Status", scope).href));
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  const path = url.pathname === scope.pathname ? entry : url.pathname;
  if (url.origin !== scope.origin || event.request.method !== "GET" || !assets.has(path)) return;
  event.respondWith(
    caches.open(cacheName).then(async cache =>
      (await cache.match(path)) || fetch(event.request),
    ),
  );
});
`,
);
