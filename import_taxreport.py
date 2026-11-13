"""นำเข้าบัญชีเก่าจาก Tax Report ของ XM (HTML ที่ XM ส่งเมลมา) -> cache/<login>.json แบบเดียวกับที่ build.py เก็บ
Import closed/archived XM accounts from XM "Tax Report" HTML statements into cache/<login>.json

ใช้กับบัญชีที่ล็อกอิน MT5 ไม่ได้แล้ว (XM เก็บเข้าคลัง) — ใส่ใน config.json accounts พร้อม "source": "taxreport"
python import_taxreport.py <โฟลเดอร์ที่มี taxReport_*.html>   (ค่าเริ่มต้น D:/Downloads/_xm_unzip)
ต้องเปิด MT5 ไว้ (ใช้ดึงแท่งเทียนทอง + MFE/MAE ของช่วงเก่า ไม่สลับบัญชี)
"""
import re, html, sys, json, pathlib, statistics, datetime as dt, calendar
import MetaTrader5 as m

HERE = pathlib.Path(__file__).parent
SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else r'D:\Downloads\_xm_unzip')
if sys.stdout:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
cfg = json.loads((HERE / 'config.json').read_text(encoding='utf-8'))
TZ_OUT = float(cfg.get('utc_offset', 7))
TARGETS = [a for a in cfg['accounts'] if a.get('source') == 'taxreport']
GOLD = lambda s: s and ('GOLD' in s.upper() or 'XAU' in s.upper())


def eu_dst(u):
    y = dt.datetime.fromtimestamp(u, dt.UTC).year
    def last_sun(mo):
        d = dt.datetime(y, mo, 31, 1, tzinfo=dt.UTC)
        return (d - dt.timedelta(days=(d.weekday() + 1) % 7)).timestamp()
    return last_sun(3) <= u < last_sun(10)


def srv_ts(s):  # เวลาในรายงาน = เวลาเซิร์ฟเวอร์ (เขียนเหมือน UTC)
    return calendar.timegm(dt.datetime.strptime(s.strip(), '%Y.%m.%d %H:%M:%S').timetuple())


# เซิร์ฟเวอร์ XM = UTC+2 หน้าหนาว / UTC+3 หน้าร้อน (DST ยุโรป) -> เวลาแสดงผล UTC+7 (เหมือน build.py)
L = lambda ts: int(ts) - (3 if eu_dst(int(ts) - 3 * 3600) else 2) * 3600 + int(TZ_OUT * 3600)
S = lambda lt: int(lt) - int(TZ_OUT * 3600) + (3 if eu_dst(int(lt) - int(TZ_OUT * 3600)) else 2) * 3600
utc = lambda ts: dt.datetime.fromtimestamp(ts, dt.UTC)
num = lambda s: float(s.replace(',', '').replace(' ', '') or 0)


def parse(path):
    t = path.read_text(encoding='utf-8', errors='replace')
    trades, cash = [], []
    for r in re.findall(r'<tr[^>]*>(.*?)</tr>', t, re.S):
        td = [html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for x in re.findall(r'<td[^>]*>(.*?)</td>', r, re.S)]
        if len(td) > 13 and td[0] == 'Ticket':  # แถวแรกของตารางติดหัวตารางมาด้วย (เคยทำรายการโอนหาย)
            td = td[13:]
        if len(td) == 13 and td[2] in ('buy', 'sell'):
            trades.append(dict(ticket=int(td[0]), t0=srv_ts(td[1]), side=td[2], vol=num(td[3]), sym=td[4], entry=num(td[5]),
                               sl=num(td[6]), tp=num(td[7]), t1=srv_ts(td[8]), exit=num(td[9]), comm=num(td[10]), swap=num(td[11]), pl=num(td[12])))
        elif len(td) >= 5 and td[2] == 'balance':  # credit (โบนัส) ไม่ใช่เงินจริง ข้าม
            cash.append(dict(t=srv_ts(td[1]), amt=num(td[4]), note=td[3]))
            if td[3].lower().startswith('fee'):  # ค่าธรรมเนียมรายวัน = ต้นทุน ไม่ใช่ถอน
                cash[-1]['kind'] = 'other'
    return trades, cash


def rates(sym, tf, a, b):
    x = m.copy_rates_range(sym, tf, utc(a), utc(b))
    return x[(x['time'] >= a) & (x['time'] <= b)] if x is not None and len(x) else None


if not m.initialize():
    raise SystemExit('เปิด MT5 ไม่ได้: %s' % (m.last_error(),))
BSYM = next(s for s in ('GOLD#', 'GOLD', 'XAUUSD', 'GOLD24-7#') if m.symbol_select(s, True) and m.symbol_info_tick(s))
TFS = {'M15': m.TIMEFRAME_M15, 'H1': m.TIMEFRAME_H1, 'H4': m.TIMEFRAME_H4, 'D1': m.TIMEFRAME_D1}
(HERE / 'cache').mkdir(exist_ok=True)

for a in TARGETS:
    login = int(a['login'])
    f = SRC / f'taxReport_{login}.html'
    if not f.exists():
        print(f'{login}: ไม่มีไฟล์ {f.name}'); continue
    raw, rawcash = parse(f)
    gold = [x for x in raw if GOLD(x['sym'])]
    # ขนาดสัญญาต่อ lot (Standard 100 / Micro 1) จาก กำไร ÷ (ระยะราคา × lot)
    cs = statistics.median([abs(x['pl']) / (abs(x['exit'] - x['entry']) * x['vol']) for x in gold if abs(x['exit'] - x['entry']) > 0.5 and x['vol'] and x['pl']] or [100])
    cs = min((1, 10, 100), key=lambda c: abs(c - cs))
    trades = []
    for x in gold:
        d = 1 if x['side'] == 'buy' else -1
        hit_sl = x['sl'] and abs(x['exit'] - x['sl']) <= 0.2
        hit_tp = x['tp'] and abs(x['exit'] - x['tp']) <= 0.2
        t = {'id': x['ticket'], 'acct': login, 'sym': x['sym'], 'cs': cs, 'side': x['side'], 'vol': x['vol'], 'entry': x['entry'],
             't0': L(x['t0']), 't1': L(x['t1']), 'exit': x['exit'], 'open': False, 'profit': round(x['pl'] + x['comm'] + x['swap'], 2),
             'sl0o': x['sl'] or None, 'tp': x['tp'] or None, 'src': 'taxreport',
             'comment': f"[sl {x['sl']}]" if hit_sl else f"[tp {x['tp']}]" if hit_tp else ''}
        t['pct'] = round((t['exit'] - t['entry']) / t['entry'] * 100 * d, 2)
        # MFE/MAE จากแท่งของ symbol ทองในเครื่อง (ช่วงเก่า M1 อาจไม่มี -> ถอยไป M15/H1)
        r = None
        for tf, sec in ((m.TIMEFRAME_M1, 60), (m.TIMEFRAME_M15, 900), (m.TIMEFRAME_H1, 3600)):
            r = rates(BSYM, tf, x['t0'] // sec * sec, x['t1'])
            if r is not None and len(r):
                break
        if r is None or not len(r):
            t['mfe'] = t['mae'] = None
        else:
            hi, lo = max(float(r['high'].max()), t['entry'], t['exit']), min(float(r['low'].min()), t['entry'], t['exit'])
            t['mfe'] = round(hi - t['entry'] if d > 0 else t['entry'] - lo, 2)
            t['mae'] = round(t['entry'] - lo if d > 0 else hi - t['entry'], 2)
        trades.append(t)
    cash = [{'t': L(c['t']), 'amt': c['amt'], 'note': c['note'], 'acct': login, **({'kind': c['kind']} if c.get('kind') else {})} for c in rawcash]
    for x in raw:  # ไม้ที่ไม่ใช่ทอง -> กำไร/ขาดทุนอื่น
        if not GOLD(x['sym']):
            v = round(x['pl'] + x['comm'] + x['swap'], 2)
            if abs(v) >= 0.005:
                cash.append({'t': L(x['t1']), 'amt': v, 'note': f"ไม้ {x['sym']}", 'acct': login, 'kind': 'other'})
    if not trades and not a.get('cash_only'):
        print(f'{login}: ไม่มีไม้ทอง (ใส่ "cash_only": true ถ้าเป็นบัญชีพักเงิน)'); continue
    if not trades:  # บัญชีพักเงิน: มีแค่เงินเข้าออก
        bal = round(sum(c['amt'] for c in cash), 2)
        info = {'login': login, 'server': a.get('server', ''), 'balance': 0.0, 'equity': 0.0, 'csize': 100, 'sym': '', 'first': min([c['t'] for c in cash] or [0]),
                'source': 'taxreport', 'cash_only': True, 'residual': bal}
        (HERE / 'cache' / f'{login}.json').write_text(json.dumps([info, [], cash, {k: [] for k in TFS}], separators=(',', ':')), encoding='utf-8')
        print(f'{login}: cash only {len(cash)} รายการ, ยอดคงเหลือคำนวณ {bal}'); continue
    first = min(t['t0'] for t in trades)
    bars = {}
    for k, tf in TFS.items():
        x = rates(BSYM, tf, S(first) - 5 * 86400, S(max(t['t1'] for t in trades)) + 3 * 86400)
        bars[k] = [[L(int(b['time'])), float(b['open']), float(b['high']), float(b['low']), float(b['close'])] for b in (x if x is not None else [])]
    bal = round(sum(c['amt'] for c in cash) + sum(t['profit'] for t in trades), 2)
    info = {'login': login, 'server': a.get('server', ''), 'balance': 0.0, 'equity': 0.0, 'csize': cs, 'sym': BSYM, 'first': first, 'source': 'taxreport',
            'residual': bal}
    (HERE / 'cache' / f'{login}.json').write_text(json.dumps([info, trades, cash, bars], separators=(',', ':')), encoding='utf-8')
    print(f'{login}: {len(trades)} ไม้ทอง (cs={cs}), เงินเข้าออก {len(cash)} รายการ, ยอดคงเหลือคำนวณ {bal}, bars {[len(v) for v in bars.values()]}')
m.shutdown()
