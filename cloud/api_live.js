// Pages Function /api/live -> ข้อมูลสดจาก KV (Worker trade-replay-sync เขียนทุก 15 นาที) เป็นสคริปต์ const LIVED=...
// อยู่หลัง _middleware.js (ต้องล็อกอิน) · ยังไม่มีข้อมูล = LIVED=null หน้าเว็บใช้ data.js อย่างเดียว
export async function onRequestGet({ env }) {
  const v = env.LIVE ? await env.LIVE.get('live') : null;
  return new Response(`const LIVED=${v || 'null'};`, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' } });
}
