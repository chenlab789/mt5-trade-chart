"""ของที่ build.py กับ import_taxreport.py ใช้ร่วมกัน / helpers shared by build.py and import_taxreport.py
รองรับทุกสินค้า (ทอง, เงิน, คริปโต, ดัชนี, ค่าเงิน ...) ไม่ผูกกับโบรกใดโบรกหนึ่ง
"""
import re, statistics

# ชื่อ symbol แต่ละโบรก/บัญชีต่างกัน (GOLD#, GOLD24-7#, XAUUSDm, US500Cash#) -> รวมเป็นสินค้าเดียวกัน
ASSET_ALIAS = [(('GOLD', 'XAU'), 'XAUUSD'), (('SILVER', 'XAG'), 'XAGUSD')]


def asset_of(sym):
    """ชื่อสินค้ากลางจากชื่อ symbol ของโบรก / broker symbol -> common asset code"""
    s = (sym or '').strip()
    u = s.upper()
    for keys, name in ASSET_ALIAS:
        if any(k in u for k in keys):
            return name
    s = re.sub(r'(?<=[A-Z0-9])[a-z]+$', '', s)        # ตัวพิมพ์เล็กท้ายชื่อ (XAUUSDm, EURUSDc ของบางโบรก)
    u = re.sub(r'(CASH)?[#.\-_+!].*$', '', s.upper())  # .pro  #  -7  _i ...
    u = re.sub(r'CASH$', '', u)
    return u or s.upper() or '?'


def windows(spans, pad):
    """รวมช่วง [a,b] ที่ทับ/ใกล้กัน (ไว้ดึงแท่งเทียนเฉพาะช่วงที่มีไม้) / merge overlapping time spans"""
    out = []
    for a, b in sorted((a - pad, b + pad) for a, b in spans):
        if out and a <= out[-1][1]:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


def fill_ppu(trades):
    """ppu = เงินที่ได้/เสีย ต่อราคาขยับ 1.0 ของไม้นั้น (สกุลเงินบัญชี) คิดจากกำไรจริงของไม้
    ใช้ได้ทุกสินค้าและทุกสกุลเงิน (ค่าเงินที่ quote ไม่ใช่ USD ก็ถูก) / account-currency value of a 1.0 price move
    ไม้ที่ราคาเข้า = ออก คิดจากค่ากลางต่อ lot ของสินค้าเดียวกันในบัญชีเดียวกัน"""
    per_lot = {}
    for t in trades:
        mv = (t['exit'] - t['entry']) * (1 if t['side'] == 'buy' else -1)
        raw = t['profit'] - (t.get('swap') or 0) - (t.get('comm') or 0)
        if abs(mv) > 1e-9 and t['vol'] and abs(raw) >= 0.01 and not t.get('open'):
            t['ppu'] = round(raw / mv, 6)
            per_lot.setdefault((t['acct'], t['sym']), []).append(t['ppu'] / t['vol'])
    med = {k: statistics.median(v) for k, v in per_lot.items()}
    for t in trades:
        if 'ppu' not in t:
            k = (t['acct'], t['sym'])
            t['ppu'] = round(med[k] * t['vol'], 6) if k in med else round((t.get('cs') or 1) * t['vol'], 6)


def broker_of(server):
    """โปรไฟล์โบรกจากชื่อ server (XMGlobal-MT5 7 -> xm) · ไม่รู้จัก = generic (ใช้กฎทั่วไป)
    เพิ่มโบรกใหม่: ใส่ชื่อที่นี่ + กฎใน fix_cash() และ v4/app.js (ckind/cmeth)"""
    u = (server or '').upper()
    if u.startswith('XM'):
        return 'xm'
    return 'generic'


def fix_cash(c, broker):
    """จัดประเภทรายการเงินเฉพาะโบรก: kind 'other' = กำไร/ขาดทุนที่ไม่ใช่ไม้ และไม่ใช่ฝาก/ถอน"""
    note = (c.get('note') or '').strip()
    if note.upper().startswith(('DIV-', 'FVA-', 'FEE')):  # ปันผล/ปรับราคาดัชนี-น้ำมัน/ค่าธรรมเนียม
        c['kind'] = 'other'
    if broker == 'xm':
        # EXP06 / EXP01 (ไม่มีรหัสต่อท้าย) = XM ล้างยอดติดลบเป็น 0 หลังพอร์ตแตก (Negative Balance Protection) ไม่ใช่เงินฝาก
        if note.upper() in ('EXP06', 'EXP01'):
            c['kind'] = 'other'; c['note'] = 'XM ล้างยอดติดลบ (' + note + ')'
        # (MW) เข้า = เงินจากกระเป๋า XM ที่ไม่มีบัญชีไหนโอนเข้าไป = เงินรางวัล/โบนัสที่ XM ให้ -> กำไร ไม่ใช่ทุน
        elif '(MW)' in note.upper() and c['amt'] > 0:
            c['kind'] = 'other'; c['note'] = 'XM เงินรางวัล (' + note + ')'
