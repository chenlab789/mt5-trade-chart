// XAU Trade Replay — service worker: เปิดเร็ว + ดูได้ตอนไม่มีเน็ต
// หน้าเว็บ/สคริปต์/ไอคอน = ใช้ของในเครื่องก่อนแล้วอัปเดตข้างหลัง · data.js = ขอใหม่ก่อน ไม่มีเน็ตค่อยใช้ของเก่า
// หน้าล็อกอิน (header X-Login) ห้ามเก็บ ไม่งั้นคุกกี้หมดอายุแล้วจะเห็นหน้าล็อกอินแทนข้อมูลตลอด
const C = 'xau-v4-1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const ok = r => r && r.ok && !r.headers.get('X-Login');
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/login' || u.pathname === '/logout') return;
  const key = u.origin + u.pathname;
  if (/\/(data|stamp)\.js$/.test(u.pathname)) {
    e.respondWith(fetch(e.request).then(r => { if (ok(r)) { const c = r.clone(); caches.open(C).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.match(key).then(r => r || Response.error())));
    return;
  }
  e.respondWith(caches.open(C).then(x => x.match(key).then(hit => {
    const net = fetch(e.request).then(r => { if (ok(r)) x.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
