"""ตรวจ v4 ทั้งชุดก่อนขึ้นเว็บ / full v4 check before publishing
python tests/check_v4.py        (ต้องมี data.js จาก build.py ก่อน · ใช้ Playwright + Chrome)

เช็ค: JS error ทุกหน้า (สว่าง/มืด) · กดการ์ดขยายครบทุกใบ · ยอดวันในปฏิทิน = ผลรวมไม้ของวันนั้น ·
กำไรจริง (เงินเข้า-ออก) = ผลรวมปฏิทินทุกช่วง · มือถือ 420px ไม่ล้นจอ + ตัวหนังสือในกราฟไม่ทับกัน
"""
import pathlib, sys
from playwright.sync_api import sync_playwright

V4 = (pathlib.Path(__file__).resolve().parent.parent / 'v4').as_uri() + '/'
PAGES = ['index', 'trades', 'stats', 'discipline']
num = lambda s: float(s.replace('⁠', '').replace('$', '').replace(',', '').replace('−', '-').replace('+', '') or 0)
FAIL = []
def check(ok, msg):
    print(('  ok  ' if ok else '  FAIL ') + msg)
    if not ok: FAIL.append(msg)

OVERLAP = """()=>{const T=[...document.querySelectorAll('svg text, .xax span, .xk b, .cd .am')].map(t=>{const b=t.getBoundingClientRect();return {l:b.left,r:b.right,t:b.top,b:b.bottom,s:t.textContent.trim()}}).filter(x=>x.r-x.l>0&&x.s);
 const o=[];for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i],c=T[j];if(a.l<c.r-1&&c.l<a.r-1&&a.t<c.b-2&&c.t<a.b-2)o.push(a.s+' | '+c.s)}return o.slice(0,5)}"""

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for scheme in ('light', 'dark'):
        ctx = b.new_context(viewport={'width': 420, 'height': 912}, is_mobile=True, has_touch=True, color_scheme=scheme)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: 'no trades' in str(e) or errs.append(str(e)))
        pg.goto(V4 + 'index.html')
        accts = pg.evaluate("ACCTS.filter(a=>!a.cash_only).map(a=>String(a.login))")
        for acct in ['all', accts[-1]]:
            for per in ['all', 'm3']:
                pg.evaluate(f"localStorage.setItem('v4-acct','{acct}');localStorage.setItem('v4-per','{per}')")
                for page in PAGES:
                    pg.goto(V4 + page + '.html'); pg.wait_for_timeout(700)
                    pg.evaluate("document.querySelectorAll('.rv').forEach(e=>e.classList.add('on'))"); pg.wait_for_timeout(300)
                    w = pg.evaluate('document.documentElement.scrollWidth')
                    if w > 421: check(False, f'{scheme} {acct} {per} {page}: ล้นจอ {w}px')
                    o = pg.evaluate(OVERLAP)
                    if o and scheme == 'light': check(False, f'{acct} {per} {page}: ตัวหนังสือทับ {o}')
                    if scheme == 'light' and per == 'all':
                        SEL = '.lift[data-x],.xrow[data-x]'
                        for i, k in enumerate(pg.eval_on_selector_all(SEL, 'e=>e.map(x=>x.dataset.x)')):
                            pg.evaluate(f"document.querySelectorAll('{SEL}')[{i}].click()"); pg.wait_for_timeout(450)
                            if not pg.locator('#xp.done').count() or len(pg.inner_text('#xp')) < 30: check(False, f'{acct} {page}: การ์ด/แถว {k} เปิดไม่ขึ้น')
                            pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
                if scheme == 'light':
                    r = pg.evaluate("""()=>{const D=dailyPL(),a=dStart(dkey(RANGE.a));let s=0;for(const [k,o] of D)if(PER==='all'||dStart(k)>=a)s+=o.pl;return [PCASH.pl,s]}""")
                    check(abs(r[0] - r[1]) < 0.02, f'{acct} {per}: กำไรจริง {r[0]:.2f} = ผลรวมปฏิทิน {r[1]:.2f}')
        # ยอดวันในปฏิทิน 3 เดือนล่าสุด (ทุกบัญชี)
        if scheme == 'light':
            pg.evaluate("localStorage.setItem('v4-acct','all');localStorage.setItem('v4-per','all');localStorage.setItem('v4-calm','eq')")
            pg.goto(V4 + 'index.html'); pg.wait_for_timeout(700); bad = n = 0
            for _ in range(3):
                for i in range(pg.locator('#calcard .cd.x').count()):
                    pg.evaluate(f"document.querySelectorAll('#calcard .cd.x')[{i}].click()"); pg.wait_for_timeout(400)
                    big = num(pg.locator('#xp .xp-big').inner_text())
                    s = sum(num(x) for x in pg.eval_on_selector_all('#xp .xr > span:nth-child(3) b', 'e=>e.map(x=>x.textContent)'))
                    n += 1; bad += abs(big - s) > 0.05
                    pg.keyboard.press('Escape'); pg.wait_for_timeout(350)
                if pg.locator('#cp:not([disabled])').count(): pg.evaluate("document.getElementById('cp').click()"); pg.wait_for_timeout(200)
            check(bad == 0, f'ปฏิทิน {n} วัน: ยอดวัน = ผลรวมไม้ (ไม่ตรง {bad})')
        # ทุกสินค้า: ทุกหน้าเปิดได้ + กำไรจริง = ผลรวมปฏิทิน เมื่อกรองสินค้า
        if scheme == 'light':
            for sym in pg.evaluate("ASSETS"):
                pg.evaluate(f"localStorage.setItem('v4-acct','all');localStorage.setItem('v4-per','all');localStorage.setItem('v4-sym','{sym}')")
                for page in PAGES:
                    pg.goto(V4 + page + '.html'); pg.wait_for_timeout(400)
                r = pg.evaluate("""()=>{const D=dailyPL();let s=0;for(const [k,o] of D)s+=o.pl;return [PCASH.pl,s,sum(TALL,t=>t.profit)+sum(OPEN,t=>t.profit)]}""")
                check(abs(r[0] - r[1]) < 0.02 and abs(r[0] - r[2]) < 0.02, f'สินค้า {sym}: กำไร {r[0]:.2f} = ปฏิทิน {r[1]:.2f} = ผลรวมไม้ {r[2]:.2f}')
            pg.evaluate("localStorage.setItem('v4-sym','all')")
        check(not errs, f'{scheme}: ไม่มี JS error {[e for e in errs if "no trades" not in e][:3]}')
        ctx.close()
    b.close()
print('\nผ่านหมด' if not FAIL else f'\nไม่ผ่าน {len(FAIL)} ข้อ')
sys.exit(1 if FAIL else 0)
