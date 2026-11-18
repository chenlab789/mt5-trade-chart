"""โหมดอังกฤษ: เปิดทุกหน้า (รวมกดการ์ด/ชีตตั้งค่า) แล้วหาตัวหนังสือไทยที่ยังเหลือบนจอ
python tests/check_i18n.py [port]   (port = แอปที่เปิดอยู่ ไว้เช็คหน้าตั้งค่า · ไม่ใส่ = เช็คแบบไฟล์อย่างเดียว)
ไทยที่ตั้งใจเหลือ: ชื่อบัญชีที่ผู้ใช้ตั้ง, ปุ่มเลือกภาษา "ไทย", หมายเหตุเงินเข้าออกจากโบรก
"""
import pathlib, sys, collections, re
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
V4 = (ROOT / 'v4').as_uri() + '/'
PORT = sys.argv[1] if len(sys.argv) > 1 else None
GRAB = r"""()=>{const out=[],TH=/[฀-๿]+[฀-๿ .\/()0-9%-]*/g;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){const p=n.parentElement;if(!p||p.closest('script,style,option'))continue;const cs=getComputedStyle(p);if(cs.display==='none'||cs.visibility==='hidden')continue;
  const m=n.nodeValue.match(TH);if(m)m.forEach(x=>out.push([x.trim(),n.nodeValue.trim().slice(0,90)]))}
 document.querySelectorAll('[title]').forEach(e=>{const m=e.title.match(TH);if(m)m.forEach(x=>out.push([x.trim(),'title: '+e.title.slice(0,90)]))});return out}"""
SKIP = {'ไทย'}
found = collections.defaultdict(set)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(V4 + 'index.html'); pg.evaluate("localStorage.setItem('v4-lang','en');localStorage.setItem('v4-acct','all')")
    names = set(pg.evaluate("ACCTS.map(a=>a.name||'')"))
    pages = [(V4 + x + '.html', x) for x in ('index', 'trades', 'stats', 'discipline', 'help')]
    if PORT:
        base = f'http://127.0.0.1:{PORT}/v4/'
        pg.goto(base + 'index.html'); pg.evaluate("localStorage.setItem('v4-lang','en')")
        pages += [(base + 'setup.html', 'setup'), (base + 'index.html', 'app-index')]
    for url, name in pages:
        for acct in ('all', None):
            pg.goto(url)
            if acct is None:
                if name in ('help', 'setup'):
                    continue
                pg.evaluate("localStorage.setItem('v4-acct',String(ACCTS.filter(a=>!a.cash_only).at(-1).login))"); pg.goto(url)
            pg.wait_for_timeout(1500)
            pg.evaluate("document.querySelectorAll('.rv').forEach(e=>e.classList.add('on'))")
            for x, ctxs in pg.evaluate(GRAB):
                found[x].add(f'{name}: {ctxs}')
            # การ์ดที่กดขยายได้ + ชีตตั้งค่า
            n = pg.evaluate("document.querySelectorAll('.lift[data-x],.xrow[data-x]').length")
            for i in range(min(n, 40)):
                try:
                    pg.evaluate(f"document.querySelectorAll('.lift[data-x],.xrow[data-x]')[{i}].click()"); pg.wait_for_timeout(250)
                    for x, ctxs in pg.evaluate(GRAB):
                        found[x].add(f'{name} card{i}: {ctxs}')
                    pg.keyboard.press('Escape'); pg.evaluate("document.querySelectorAll('.scrim,.ov,.dlg').forEach(e=>e.remove())")
                except Exception:
                    pass
            if pg.evaluate("!!document.querySelector('#setBtn')"):
                pg.evaluate("document.querySelector('#setBtn').click()"); pg.wait_for_timeout(400)
                for x, ctxs in pg.evaluate(GRAB):
                    found[x].add(f'{name} settings: {ctxs}')
            pg.evaluate("localStorage.setItem('v4-acct','all')")
    b.close()
left = {k: v for k, v in found.items() if k not in SKIP and not any(k in nm for nm in names if nm)}
for k, v in sorted(left.items(), key=lambda kv: -len(kv[1])):
    print(f'{k!r}\t{len(v)}\t{sorted(v)[0]}')
print('ไทยที่เหลือ:', len(left), '· JS error:', errs[:3])
