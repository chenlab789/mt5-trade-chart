"""สร้างไอคอนแอป (icon.ico สำหรับทางลัด + v4/icon.png สำหรับหน้าเว็บ) / build the app icon
แนว Apple: สี่เหลี่ยมมุมมนดำ แท่งเทียนขาว 3 แท่ง + เส้นกำไรสีน้ำเงินพุ่งขึ้น
"""
from PIL import Image, ImageDraw
import pathlib

HERE = pathlib.Path(__file__).parent
S = 1024


def draw(size):
    k = 4  # วาดใหญ่แล้วย่อ ขอบจะเนียน
    W = size * k
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    g = ImageDraw.Draw(im)
    u = W / 100
    g.rounded_rectangle([0, 0, W - 1, W - 1], radius=22.5 * u, fill=(29, 29, 31, 255))
    # แท่งเทียน (ไส้ + ตัว)
    for x, lo, hi, o, c in [(30, 50, 80, 56, 72), (50, 34, 66, 60, 42), (70, 20, 52, 44, 27)]:
        g.rounded_rectangle([(x - 1.2) * u, lo * u, (x + 1.2) * u, hi * u], radius=1.2 * u, fill=(245, 245, 247, 140))
        top, bot = min(o, c), max(o, c)
        g.rounded_rectangle([(x - 6) * u, top * u, (x + 6) * u, bot * u], radius=2.5 * u, fill=(245, 245, 247, 255))
    # เส้นกำไรสะสม น้ำเงิน Apple
    pts = [(16 * u, 78 * u), (36 * u, 66 * u), (52 * u, 70 * u), (84 * u, 24 * u)]
    g.line(pts, fill=(41, 151, 255, 255), width=int(5.5 * u), joint='curve')
    r = 4.2 * u
    g.ellipse([84 * u - r, 24 * u - r, 84 * u + r, 24 * u + r], fill=(41, 151, 255, 255))
    return im.resize((size, size), Image.LANCZOS)


big = draw(256)
big.save(HERE / 'icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
draw(512).save(HERE / 'v4' / 'icon.png')
draw(512).save(HERE / 'icon.png')
print('ok')
