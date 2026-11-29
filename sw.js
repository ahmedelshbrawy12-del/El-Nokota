const CACHE = "elnokta-v2.4.0";
const SHELL = ["./","index.html","manifest.webmanifest","icon.svg"];
const SDK = ["app","auth","firestore"].map(n => "https://www.gstatic.com/firebasejs/10.12.2/firebase-" + n + "-compat.js");
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(SHELL);
    await Promise.all(SDK.map(u => fetch(u, {mode: "no-cors"}).then(r => c.put(u, r)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  const isSdk = SDK.includes(req.url);
  if (req.method !== "GET" || (url.origin !== location.origin && !isSdk)) return; // Firebase API traffic goes straight to the network
  e.respondWith(
    caches.open(CACHE).then(async c => {
      const cached = await c.match(req, {ignoreSearch: true});
      if (cached && isSdk) return cached;
      // app files: network first (so updates show up), cache when offline
      try {
        const r = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), 4000))]);
        if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone());
        return r;
      } catch (err) {
        return cached || (req.mode === "navigate" ? c.match("index.html") : Response.error());
      }
    })
  );
});
