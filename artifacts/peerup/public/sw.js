// PeerUp service worker — omogućuje instalaciju aplikacije na mobitel.
// Statične datoteke (ikone, stilovi, skripte) spremaju se za brže učitavanje;
// /api zahtjevi uvijek idu na server (podaci su uvijek svježi).
const CACHE = "peerup-v2";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api") || url.pathname === "/version.json") return;

  // Stranice: najprije mreža, a bez interneta zadnja spremljena verzija
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { const kopija = res.clone(); caches.open(CACHE).then((c) => c.put("/", kopija)); return res; })
        .catch(() => caches.match("/")),
    );
    return;
  }

  // Ikone, skripte, stilovi: brzo iz spremišta, uz osvježavanje u pozadini
  e.respondWith(
    caches.match(req).then((spremljeno) => {
      const mreza = fetch(req).then((res) => {
        if (res.ok) { const kopija = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopija)); }
        return res;
      }).catch(() => spremljeno);
      return spremljeno || mreza;
    }),
  );
});
