"""ข้อมูลตัวอย่างสำหรับแคปจอ README / คลิป — บัญชีปลอม ไม้ปลอม บนราคาทองจริง (ราคาตลาดไม่ใช่ข้อมูลส่วนตัว)
python tools/make_demo_data.py <โฟลเดอร์ปลายทาง>   (อ่านแท่งเทียนจาก data.js/bars15.js ในโปรเจกต์ · ไม่แตะข้อมูลจริง)
เขียน data.js, bars15.js, stamp.js ลงโฟลเดอร์ปลายทาง -> เปิด <ปลายทาง>/v4/index.html (ก๊อป v4 ไปไว้ข้างกัน)
"""
import json, re, sys, random, pathlib, datetime as dt
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
SRC = (ROOT / 'data.js').read_text(encoding='utf-8')
bars = json.loads(re.search(r'const BARS=(.*?);const RAW_TRADES', SRC, re.S).group(1))['XAUUSD']
b15 = json.loads(re.search(r'const BARS_M15=(.*);', (ROOT / 'bars15.js').read_text(encoding='utf-8'), re.S).group(1)).get('XAUUSD', [])
H1 = bars['H1'][-24 * 150:]  # 150 วันล่าสุด [t, o, h, l, c]
rnd = random.Random(20261118)
LOGIN, CS = 51234567, 100.0
trades, tid = [], 9100001
i, rev = 30, None
while i < len(H1) - 40:
    if rev is None:
        i += rnd.randint(14, 40)  # ไม้ละ ~1 วัน
    else:  # แก้มือ: เปิดไม้ใหม่ภายใน 30 นาทีหลังปิดไม้แพ้ (ให้หน้าวินัยมีของ)
        i = rev
    if i >= len(H1) - 40:
        break
    jx = i
    k = rnd.randint(2, 30)
    move = H1[i + k][4] - H1[i][4]
    d = (1 if move > 0 else -1) if rnd.random() < .66 else (-1 if move > 0 else 1)
    vol = rnd.choices([0.01, 0.02, 0.03, 0.05], [5, 3, 2, .4])[0]
    entry = round(H1[i][4] + rnd.uniform(-.8, .8), 2)
    risk = rnd.uniform(9, 26)
    sl = round(entry - d * risk, 2)
    tp = round(entry + d * risk * rnd.uniform(1.6, 2.8), 2) if rnd.random() < .7 else None
    hi = lo = entry; ex, t1, cm = None, None, ''
    for j in range(i + 1, i + k + 1):
        _, o, h, l, c = H1[j]; jx = j
        if (d > 0 and l <= sl) or (d < 0 and h >= sl):
            ex, t1, cm = sl, H1[j][0], f'[sl {sl:.2f}]'; hi, lo = max(hi, h if d > 0 else hi), min(lo, l if d < 0 else lo); break
        if tp and ((d > 0 and h >= tp) or (d < 0 and l <= tp)):
            ex, t1, cm = tp, H1[j][0], f'[tp {tp:.2f}]'; break
        hi, lo = max(hi, h), min(lo, l)
    if ex is None:
        ex, t1 = round(H1[i + k][4] + rnd.uniform(-.5, .5), 2), H1[i + k][0] + rnd.randint(0, 3500)
    mv = (ex - entry) * d
    mfe = max(0.0, (hi - entry) if d > 0 else (entry - lo)); mae = max(0.0, (entry - lo) if d > 0 else (hi - entry))
    t0 = (prev_t1 + rnd.randint(240, 1500)) if rev is not None else H1[i][0] + rnd.randint(60, 3500)
    if t0 >= t1:
        t1 = t0 + 3600
    trades.append({'id': tid, 'acct': LOGIN, 'sym': 'GOLD', 'cs': CS, 'side': 'buy' if d > 0 else 'sell', 'vol': vol, 'entry': entry, 't0': t0,
                   'tp': tp, 'exit': ex, 't1': t1, 'open': False, 'profit': round(mv * CS * vol, 2), 'swap': 0.0, 'comm': 0.0,
                   'sl': sl, 'comment': cm, 'pct': round(mv / entry * 100, 2), 'mfe': round(max(mfe, mv, 0), 2), 'mae': round(max(mae, -mv, 0), 2),
                   'asset': 'XAUUSD', 'ppu': round(CS * vol, 6), 'sl0': sl, 'slsrc': 'h' if cm.startswith('[sl') else 'o', 'slh': None})
    tid += 1
    rev, prev_t1 = (jx, t1) if (mv < 0 and rev is None and rnd.random() < .22) else (None, t1)
# ไม้ที่ยังเปิดอยู่ 2 ไม้ (ราคาปัจจุบัน = แท่งล่าสุด)
last = H1[-1]
for n, back in enumerate([30, 12]):  # ฝั่งที่กำลังกำไร (ภาพโปรโมต)
    e = round(H1[-back][4], 2); px = last[4]; d = 1 if px >= e else -1; mv = (px - e) * d
    trades.append({'id': tid + n, 'acct': LOGIN, 'sym': 'GOLD', 'cs': CS, 'side': 'buy' if d > 0 else 'sell', 'vol': 0.02, 'entry': e, 't0': H1[-back][0] + 900,
                   'tp': round(e + d * 45, 2), 'exit': px, 't1': last[0] + 1800, 'open': True, 'profit': round(mv * CS * .02, 2), 'swap': -0.42, 'comm': 0.0,
                   'sl': round(e - d * 18, 2), 'comment': 'OPEN', 'pct': round(mv / e * 100, 2), 'mfe': round(max(mv, 0) + 4.2, 2), 'mae': 6.1,
                   'asset': 'XAUUSD', 'ppu': 2.0, 'sl0': round(e - d * 18, 2), 'slsrc': 's', 'slh': None})
trades.sort(key=lambda t: t['t0'])
first = trades[0]['t0'] - 86400
cash = [{'t': first, 'amt': 1000.0, 'note': 'Deposit', 'acct': LOGIN},
        {'t': trades[len(trades) // 2]['t1'] + 3600, 'amt': 500.0, 'note': 'Deposit', 'acct': LOGIN},
        {'t': trades[-8]['t1'] + 7200, 'amt': -400.0, 'note': 'Withdrawal', 'acct': LOGIN}]
closed = sum(t['profit'] for t in trades if not t['open']); flo = sum(t['profit'] for t in trades if t['open'])
bal = round(sum(c['amt'] for c in cash) + closed, 2)
acct = {'login': LOGIN, 'server': 'Demo-Server', 'name': 'Demo account', 'currency': 'USD', 'balance': bal, 'equity': round(bal + flo, 2),
        'csize': CS, 'sym': 'GOLD', 'asset': 'XAUUSD', 'first': first, 'broker': 'generic'}
built = dt.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
B = {'XAUUSD': {**bars, 'M15': []}}
trades = [{k: v for k, v in t.items() if v is not None and v != ''} for t in trades]
(OUT / 'data.js').write_text('const BARS=%s;const RAW_TRADES=%s;const RAW_CASH=%s;const ACCTS=%s;const META=%s;const BUILT=%s;const RAW_OTHER=[];' % (
    json.dumps(B, separators=(',', ':')), json.dumps(trades, separators=(',', ':')), json.dumps(cash), json.dumps([acct]),
    json.dumps({'sig': 'demo', 'maxLot': 0.03, 'tz': 7, 'vaultPct': 0, 'primary': 'XAUUSD'}), json.dumps(built)), encoding='utf-8')
(OUT / 'bars15.js').write_text('const BARS_M15=%s;' % json.dumps({'XAUUSD': b15}, separators=(',', ':')), encoding='utf-8')
(OUT / 'stamp.js').write_text('window.STAMP=%s;' % json.dumps({'state': 'done', 'built': built, 'sig': 'demo'}), encoding='utf-8')
w = [t for t in trades if not t['open']]
print(f"{len(w)} closed + {len(trades) - len(w)} open · win {sum(t['profit'] > 0 for t in w) / len(w):.0%} · net {closed:+.2f} · balance {bal}")
