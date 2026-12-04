// Offline cache for the phone web app (iPhone "Add to Home Screen"): everything is precached; no network needed.
const CACHE = 'almoalem-device-1a74a97e9c';
const FILES = ["./","css/app.css","fonts/cairo-arabic-400-normal.woff2","fonts/cairo-arabic-600-normal.woff2","fonts/cairo-arabic-700-normal.woff2","fonts/cairo-arabic-800-normal.woff2","fonts/cairo-latin-400-normal.woff2","fonts/cairo-latin-600-normal.woff2","fonts/cairo-latin-700-normal.woff2","fonts/cairo-latin-800-normal.woff2","icons/apple-touch-icon.png","icons/favicon-32.png","icons/favicon-64.png","icons/icon-192.png","icons/icon-512.png","icons/logo-full-dark.png","icons/logo-full.png","icons/mark.svg","icons/maskable-192.png","icons/maskable-512.png","index.html","js/api.js","js/app.js","js/en.js","js/i18n.js","js/icons.js","js/pages/attendance.js","js/pages/common.js","js/pages/curriculum.js","js/pages/dashboard.js","js/pages/exams.js","js/pages/finance.js","js/pages/grades.js","js/pages/groups.js","js/pages/homework.js","js/pages/notifications.js","js/pages/plan.js","js/pages/private.js","js/pages/reports.js","js/pages/schedule.js","js/pages/search.js","js/pages/settings.js","js/pages/students.js","js/pages/subjects.js","js/pages/syncpage.js","js/pages/whatsapp.js","js/platform.js","js/reminders.js","js/store.js","js/theme.js","js/ui.js","local/native.js","local/server.js","manifest.webmanifest","vendor/chart.umd.js","vendor/sql-wasm.wasm"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(caches.match('./index.html').then(x => x || fetch(r))); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); return res; })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./')));
});
