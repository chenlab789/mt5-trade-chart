"""แคปจอสำหรับ README จากข้อมูลตัวอย่าง (tools/make_demo_data.py) -> docs/<หน้า>-<th|en>.png
python tools/shoot_docs.py <โฟลเดอร์ข้อมูลตัวอย่างที่มี v4/ อยู่ข้างใน>
"""
import sys, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
DEMO = pathlib.Path(sys.argv[1]).resolve()
DOCS = ROOT / 'docs'
SHOTS = [('summary', 'index.html', None), ('open-trades', 'index.html', '#opensec'), ('calendar', 'index.html', '#calcard'),
         ('trades', 'trades.html', None), ('stats', 'stats.html', None), ('discipline', 'discipline.html', None)]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1600, 'height': 1000}, device_scale_factor=1)
    base = (DEMO / 'v4').as_uri() + '/'
    for lang in ('th', 'en'):
        pg.goto(base + 'index.html'); pg.evaluate(f"localStorage.clear();localStorage.setItem('v4-lang','{lang}');localStorage.setItem('v4-theme','light')")
        for name, page, sel in SHOTS:
            pg.goto(base + page); pg.wait_for_timeout(2500)
            pg.evaluate("document.querySelectorAll('.rv').forEach(e=>e.classList.add('on'))"); pg.wait_for_timeout(400)
            out = DOCS / f'{name}-{lang}.png'
            if sel:
                pg.locator(sel).scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.locator(sel).screenshot(path=str(out))
            else:
                pg.screenshot(path=str(out))
            Image.open(out).convert('RGB').save(out, optimize=True)
            print(out.name, out.stat().st_size // 1024, 'KB')
    b.close()
