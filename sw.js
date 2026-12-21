/* Service worker: giúp mở lại trang khi mạng chập chờn.
   - File của trang và lịch trình: LUÔN lấy bản mới nhất từ mạng; chỉ khi mất mạng mới dùng bản đã lưu.
   - Ảnh & nền bản đồ: lưu lại sau lần xem đầu tiên. */
const VERSION = "v5";
const SHELL = "shell-" + VERSION;
const RUNTIME = "runtime-" + VERSION;
const ASSETS = [
  "./", "index.html", "styles.css", "app.js", "itinerary.json", "manifest.webmanifest",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "vendor/maplibre/maplibre-gl.js", "vendor/maplibre/maplibre-gl.css", "vendor/maplibre/leaflet-maplibre-gl.js",
  "icons/icon-192.png", "icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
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

  if (url.origin === location.origin) {
    // mạng trước, mất mạng mới dùng bản lưu
    e.respondWith(fetch(req, { cache: "no-cache" }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("./"))));
    return;
  }

  if (/tiles\.openfreemap\.org|server\.arcgisonline\.com|upload\.wikimedia\.org/.test(url.host)) {
    e.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { c.put(req, res.clone()); trimRuntime(800); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
