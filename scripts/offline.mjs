import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("out");
const routes = ["/", "/booth/", "/frames/", "/faq/", "/about/", "/privacy/"];
const assets = [];
for (const folder of ["_next/static", "icons", "images"]) {
  for (const file of await readdir(path.join(root, folder), {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!file.isFile() || file.name.endsWith(".map")) continue;
    assets.push(
      "/" +
        path
          .relative(root, path.join(file.parentPath, file.name))
          .split(path.sep)
          .join("/"),
    );
  }
}
assets.push("/manifest.webmanifest");
for (const route of routes) {
  const folder = path.join(root, route);
  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries) {
    if (
      entry.isFile() &&
      (entry.name === "index.txt" || entry.name.startsWith("__next."))
    ) {
      assets.push(route + entry.name);
    }
    if (!entry.isDirectory() || !entry.name.startsWith("__next.")) continue;
    for (const file of await readdir(path.join(folder, entry.name), {
      recursive: true,
      withFileTypes: true,
    })) {
      if (!file.isFile() || !file.name.endsWith(".txt")) continue;
      const source = path.join(file.parentPath, file.name);
      // Some static builds write nested segment files while the client requests dot-separated names.
      const target = path.relative(folder, source).split(path.sep).join(".");
      await writeFile(path.join(folder, target), await readFile(source), {
        flag: "wx",
      }).catch((error) => {
        if (error.code !== "EEXIST") throw error;
      });
      assets.push(route + target);
    }
  }
}
const identity = createHash("sha256");
for (const relative of [...routes, ...assets.sort()])
  identity.update(
    await readFile(
      path.join(
        root,
        relative.endsWith("/") ? relative + "index.html" : relative,
      ),
    ),
  );
const cache = "duxbooth-shell-" + identity.digest("hex").slice(0, 14);
const files = [...new Set([...routes, ...assets])];
await writeFile(
  path.join(root, "sw.js"),
  `
const key = ${JSON.stringify(cache)};
const files = ${JSON.stringify(files)};
const allow = new Set(files);
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(key).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((name) => name.startsWith("duxbooth-shell-") && name !== key).map((name) => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  const pathname = url.pathname;
  if (!allow.has(pathname)) return;
  event.respondWith(caches.open(key).then(async (cache) => {
    if (event.request.mode === "navigate") {
      // Serve the installed document with its matching assets until the next worker activates.
      const cached = await cache.match(pathname);
      if (cached) return cached;
      return fetch(event.request);
    }
    return (await cache.match(pathname)) || fetch(event.request);
  }));
});
`,
);
