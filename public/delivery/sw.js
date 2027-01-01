// BADE Deliveries: service worker for installing the app. Pages and data always come from the
// network (deliveries, stock and orders must be live); when the phone is offline a page
// opens the offline screen instead of the browser's error. Push notifications have their
// own worker (/push/onesignal/, the ERP's), so this one never handles them.
const CACHE = "bade-delivery-v1";
const OFFLINE = "/delivery/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("bade-delivery-")).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return; // API calls, scripts, images: straight to the network
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});
