import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const names = (await readdir("out", { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) =>
    (f.parentPath + "/" + f.name)
      .replaceAll("\\", "/")
      .replace(/^.*?out\//, "/"),
  )
  .filter(
    (p) =>
      p === "/index.html" ||
      p.startsWith("/_next/static/") ||
      p.startsWith("/icons/") || p.startsWith('/art/') ||
      p === "/favicon.ico" ||
      p === "/manifest.webmanifest",
  )
  .sort();
const hash = createHash("sha256");
for (const path of names) hash.update(await readFile("out" + path));
const cache = "timeflow-" + hash.digest("hex").slice(0, 12);
await writeFile(
  "out/sw.js",
  `
const key=${JSON.stringify(cache)},assets=${JSON.stringify(names)};
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('timeflow-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(event.request.mode==='navigate'&&url.pathname==='/')event.respondWith(caches.open(key).then(c=>c.match('/index.html')).then(hit=>hit||fetch(event.request)));
 else if(assets.includes(url.pathname))event.respondWith(caches.open(key).then(c=>c.match(url.pathname)).then(hit=>hit||fetch(event.request)));
});
`,
);
console.log("Offline cache prepared:", names.length, "assets");
