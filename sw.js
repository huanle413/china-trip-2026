/* Service worker: cho phép mở lại trang khi mạng chập chờn.
   - itinerary.json: luôn lấy bản mới nhất từ mạng, mất mạng thì dùng bản đã lưu.
   - Các file của trang: dùng bản đã lưu, đồng thời cập nhật ngầm.
   - Ảnh & nền bản đồ: lưu lại sau lần xem đầu tiên. */
const VERSION = "v4";
const SHELL = "shell-" + VERSION;
const RUNTIME = "runtime-" + VERSION;
const ASSETS = [
  "./", "index.html", "styles.css", "app.js", "itinerary.json", "manifest.webmanifest",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "vendor/maplibre/maplibre-gl.js", "vendor/maplibre/maplibre-gl.css", "vendor/maplibre/leaflet-maplibre-gl.js",
  "icons/icon-192.png", "icons/icon-512.png",
  "fonts/be-vietnam-pro-vietnamese-400-normal.woff2", "fonts/be-vietnam-pro-latin-400-normal.woff2",
  "fonts/newsreader-vietnamese-400-normal.woff2", "fonts/newsreader-latin-400-normal.woff2",
  "fonts/newsreader-vietnamese-400-italic.woff2", "fonts/newsreader-latin-400-italic.woff2",
  "fonts/ibm-plex-mono-latin-500-normal.woff2", "fonts/ibm-plex-mono-vietnamese-500-normal.woff2"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== RUNTIME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trimRuntime(max) {
  const c = await caches.open(RUNTIME);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === location.origin && url.pathname.endsWith("itinerary.json")) {
    e.respondWith(fetch(req, { cache: "no-cache" }).then((res) => {
      const copy = res.clone(); caches.open(SHELL).then((c) => c.put("itinerary.json", copy)); return res;
    }).catch(() => caches.match("itinerary.json")));
    return;
  }

  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  if (/tiles\.openfreemap\.org|server\.arcgisonline\.com|upload\.wikimedia\.org/.test(url.host)) {
    e.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { c.put(req, res.clone()); trimRuntime(600); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
