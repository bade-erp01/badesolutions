// BADE ERP: service worker for the installed app. It keeps one thing on the device: the "You're offline"
// page. Pages, figures and scripts always come from the network, so nobody ever sees old stock, old
// balances or an old version of BADE. Notifications have their own worker (/push/onesignal/), and so do
// the merchant and delivery apps.
const CACHE = "bade-erp-offline-v1";
const OFFLINE = "/offline.html";
// what earlier workers at this address (next-pwa) may have left: whole pages, scripts and API answers
const OLD = /^(?:workbox-|bade-erp-|start-url$|pages|apis$|others$|cross-origin$|next-data$|next-image$|google-fonts|static-)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && OLD.test(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return; // everything else: straight to the network
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(OFFLINE)) || Response.error()));
});
