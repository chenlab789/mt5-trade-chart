// Cloudflare Pages Functions: ทุก request ต้องล็อกอินก่อน (ยกเว้นไอคอน) / every request needs a login cookie
// ตั้ง secret 2 ตัวใน Pages project: APP_PASSWORD (รหัสเข้า) + SESSION_KEY (สุ่มยาวๆ ไว้เซ็นคุกกี้)
const COOKIE = 'xau_s', DAYS = 90, OPEN = new Set(['/icon.png', '/v4/icon.png', '/favicon.ico', '/v4/manifest.webmanifest']);
const enc = new TextEncoder();
async function sign(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
const safeNext = n => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//')) ? n : '/v4/index.html';

function page(err, next) {
  const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>XAU Trade Replay</title><link rel="icon" href="/v4/icon.png"><link rel="apple-touch-icon" href="/v4/icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="XAU Replay"><meta name="robots" content="noindex">
<style>:root{--bg:#f5f5f7;--card:#fff;--tx:#1d1d1f;--mute:#6e6e73;--acc:#0071e3;--loss:#e30000}
@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--tx:#f5f5f7;--mute:#a1a1a6;--acc:#2997ff;--loss:#ff453a}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--tx);font:17px/1.47 -apple-system,"SF Pro Text",Inter,"Noto Sans Thai",sans-serif;-webkit-font-smoothing:antialiased;padding:24px 16px}
form{width:min(380px,100%);background:var(--card);border-radius:28px;padding:40px 28px 30px;text-align:center;box-shadow:0 22px 48px -12px rgba(0,0,0,.16)}
img{width:76px;height:76px;border-radius:18px}h1{font-size:28px;letter-spacing:-.03em;margin:16px 0 4px}p{color:var(--mute);margin:0 0 24px;font-size:15px}
input{width:100%;font:17px inherit;padding:14px 16px;border-radius:14px;border:1px solid rgba(128,128,128,.3);background:var(--bg);color:var(--tx);outline:none}
input:focus{border-color:var(--acc);box-shadow:0 0 0 4px rgba(0,113,227,.18)}
button{width:100%;margin-top:14px;font:600 17px inherit;padding:14px;border:0;border-radius:99px;background:var(--acc);color:#fff;cursor:pointer}button:active{transform:scale(.98)}
.e{color:var(--loss);font-size:14px;margin-top:12px}</style></head><body>
<form method="post" action="/login"><img src="/v4/icon.png" alt=""><h1>XAU Trade Replay</h1><p>ใส่รหัสเพื่อดูพอร์ต</p>
<input type="password" name="pw" placeholder="รหัสผ่าน" autocomplete="current-password" autofocus required>
<input type="hidden" name="next" value="${String(next || '').replace(/"/g, '&quot;')}"><button>เข้า</button>${err ? '<div class="e">รหัสไม่ถูก</div>' : ''}</form></body></html>`;
  return new Response(html, { status: err ? 401 : 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Login': '1' } });
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url), key = env.SESSION_KEY;
  if (!key || !env.APP_PASSWORD) return new Response('ยังไม่ได้ตั้ง APP_PASSWORD / SESSION_KEY', { status: 500 });
  if (OPEN.has(url.pathname)) return next();
  if (url.pathname === '/login' && request.method === 'POST') {
    const f = await request.formData();
    const ok = (await sign(key, 'p' + (f.get('pw') || ''))) === (await sign(key, 'p' + env.APP_PASSWORD));
    if (!ok) { await new Promise(r => setTimeout(r, 900)); return page(true, f.get('next')); }
    const exp = Date.now() + DAYS * 864e5, tok = exp + '.' + await sign(key, 's' + exp);
    return new Response(null, { status: 303, headers: { Location: safeNext(f.get('next')), 'Set-Cookie': `${COOKIE}=${tok}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (url.pathname === '/logout')
    return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)xau_s=([^;]+)/);
  if (m) {
    const [exp, sig] = m[1].split('.');
    if (+exp > Date.now() && sig === await sign(key, 's' + exp)) {
      if (url.pathname === '/' ) return Response.redirect(url.origin + '/v4/index.html', 302);
      const r = await next(), h = new Headers(r.headers);
      h.set('Cache-Control', 'private, no-cache');  // เก็บในเครื่องได้ แต่เช็คกับเซิร์ฟเวอร์ทุกครั้ง (ETag -> 304) ไม่โหลดซ้ำถ้าไม่เปลี่ยน h.set('X-Robots-Tag', 'noindex');
      return new Response(r.body, { status: r.status, headers: h });
    }
  }
  return page(false, url.pathname === '/' ? '/v4/index.html' : url.pathname + url.search);
}
