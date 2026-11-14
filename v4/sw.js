// Trade Replay — service worker: เปิดเร็ว + ดูได้ตอนไม่มีเน็ต
// ทุกไฟล์ (รวม data.js 2-3MB) = ใช้ของในเครื่องก่อน กดเปลี่ยนแท็บไม่ต้องโหลดใหม่ · อัปโหลดรอบใหม่ = ชื่อแคช (C) เปลี่ยน -> ทิ้งของเก่าทั้งหมด
// stamp.js = ขอใหม่ก่อน (ไฟล์เล็ก)
// หน้าล็อกอิน (header X-Login) ห้ามเก็บ ไม่งั้นคุกกี้หมดอายุแล้วจะเห็นหน้าล็อกอินแทนข้อมูลตลอด
const C = 'xau-v4-1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const ok = r => r && r.ok && !r.headers.get('X-Login');
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/login' || u.pathname === '/logout') return;
  const key = u.origin + u.pathname;
  if (/\/stamp\.js$/.test(u.pathname)) {
    e.respondWith(fetch(e.request).then(r => { if (ok(r)) { const c = r.clone(); caches.open(C).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.match(key).then(r => r || Response.error())));
    return;
  }
  const data = /\/(data|bars15)\.js$/.test(u.pathname);  // ข้อมูล: มีในเครื่อง = ใช้เลย ไม่ขอซ้ำ (แคชรุ่นนี้ = ข้อมูลรุ่นนี้)
  e.respondWith(caches.open(C).then(x => x.match(key).then(hit => {
    if (hit && data) return hit;
    const net = fetch(e.request).then(r => { if (ok(r)) x.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
