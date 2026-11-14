"""นำเข้าบัญชีเก่าจาก Tax Report ของ XM (HTML ที่ XM ส่งเมลมา) -> cache/<login>.json แบบเดียวกับที่ build.py เก็บ
Import closed/archived XM accounts from XM "Tax Report" HTML statements into cache/<login>.json

ใช้กับบัญชีที่ล็อกอิน MT5 ไม่ได้แล้ว (XM เก็บเข้าคลัง) — ใส่ใน config.json accounts พร้อม "source": "taxreport"
python import_taxreport.py <โฟลเดอร์ที่มี taxReport_*.html>   (หรือตั้ง "taxreport_dir" ใน config.json)
ต้องเปิด MT5 ไว้ (ใช้ดึงแท่งเทียน + MFE/MAE ของช่วงเก่า ไม่สลับบัญชี) · เฉพาะ XM (รูปแบบไฟล์ Tax Report ของ XM)
"""
import re, html, sys, json, pathlib, statistics, datetime as dt, calendar
import MetaTrader5 as m, collections
from common import asset_of, windows, fill_ppu

HERE = pathlib.Path(__file__).parent
if sys.stdout:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
cfg = json.loads((HERE / 'config.json').read_text(encoding='utf-8'))
_src = sys.argv[1] if len(sys.argv) > 1 else cfg.get('taxreport_dir')
if not _src:
    raise SystemExit('ระบุโฟลเดอร์ที่มี taxReport_<เลขบัญชี>.html: python import_taxreport.py <โฟลเดอร์>  (หรือใส่ "taxreport_dir" ใน config.json)')
SRC = pathlib.Path(_src)
TZ_OUT = float(cfg.get('utc_offset', 7))
TARGETS = [a for a in cfg['accounts'] if a.get('source') == 'taxreport']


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
# บัญชีเก่าล็อกอินไม่ได้แล้ว -> ดึงแท่งเทียน/MFE จาก symbol ของสินค้าเดียวกันที่มีในเครื่องตอนนี้ (GOLD# แทน GOLD ฯลฯ)
_ALL = [s.name for s in m.symbols_get() or []]
def local_sym(sym):
    for s in [sym] + [x for x in _ALL if asset_of(x) == asset_of(sym)]:
        if m.symbol_select(s, True) and m.symbol_info_tick(s):
            return s
    return None
TFS = {'M15': m.TIMEFRAME_M15, 'H1': m.TIMEFRAME_H1, 'H4': m.TIMEFRAME_H4, 'D1': m.TIMEFRAME_D1}
(HERE / 'cache').mkdir(exist_ok=True)

for a in TARGETS:
    login = int(a['login'])
    f = SRC / f'taxReport_{login}.html'
    if not f.exists():
        print(f'{login}: ไม่มีไฟล์ {f.name}'); continue
    raw, rawcash = parse(f)
    gold = raw  # ทุกสินค้า (เดิมเก็บแค่ทอง)
    # ขนาดสัญญาต่อ lot ต่อ symbol จาก กำไร ÷ (ระยะราคา × lot) (ไว้โชว์ · เงินต่อราคาขยับใช้ ppu ของแต่ละไม้)
    CS = {s: statistics.median([abs(x['pl']) / (abs(x['exit'] - x['entry']) * x['vol']) for x in raw if x['sym'] == s and abs(x['exit'] - x['entry']) > 1e-9 and x['vol'] and x['pl']] or [1])
          for s in {x['sym'] for x in raw}}
    LS = {s: local_sym(s) for s in CS}
    cs = max(CS.values()) if CS else 100
    trades = []
    for x in gold:
        d = 1 if x['side'] == 'buy' else -1
        hit_sl = x['sl'] and abs(x['exit'] - x['sl']) <= 0.2
        hit_tp = x['tp'] and abs(x['exit'] - x['tp']) <= 0.2
        t = {'id': x['ticket'], 'acct': login, 'sym': x['sym'], 'cs': round(CS[x['sym']], 4), 'side': x['side'], 'vol': x['vol'], 'entry': x['entry'],
             't0': L(x['t0']), 't1': L(x['t1']), 'exit': x['exit'], 'open': False, 'profit': round(x['pl'] + x['comm'] + x['swap'], 2),
             'swap': x['swap'], 'comm': x['comm'], 'sl0o': x['sl'] or None, 'tp': x['tp'] or None, 'src': 'taxreport',
             'comment': f"[sl {x['sl']}]" if hit_sl else f"[tp {x['tp']}]" if hit_tp else ''}
        t['pct'] = round((t['exit'] - t['entry']) / t['entry'] * 100 * d, 2)
        # MFE/MAE จากแท่งของ symbol ทองในเครื่อง (ช่วงเก่า M1 อาจไม่มี -> ถอยไป M15/H1)
        r = None
        for tf, sec in ((m.TIMEFRAME_M1, 60), (m.TIMEFRAME_M15, 900), (m.TIMEFRAME_H1, 3600)):
            r = rates(LS[x['sym']], tf, x['t0'] // sec * sec, x['t1']) if LS[x['sym']] else None
            if r is not None and len(r):
                break
        if r is None or not len(r):
            t['mfe'] = t['mae'] = None
        else:
            hi, lo = max(float(r['high'].max()), t['entry'], t['exit']), min(float(r['low'].min()), t['entry'], t['exit'])
            t['mfe'] = round(hi - t['entry'] if d > 0 else t['entry'] - lo, 5)
            t['mae'] = round(t['entry'] - lo if d > 0 else hi - t['entry'], 5)
        trades.append(t)
    cash = [{'t': L(c['t']), 'amt': c['amt'], 'note': c['note'], 'acct': login, **({'kind': c['kind']} if c.get('kind') else {})} for c in rawcash]
    for t in trades:
        t['asset'] = asset_of(t['sym'])
    fill_ppu(trades)
    if not trades and not a.get('cash_only'):
        print(f'{login}: ไม่มีไม้ (ใส่ "cash_only": true ถ้าเป็นบัญชีพักเงิน)'); continue
    if not trades:  # บัญชีพักเงิน: มีแค่เงินเข้าออก
        bal = round(sum(c['amt'] for c in cash), 2)
        info = {'login': login, 'server': a.get('server', ''), 'balance': 0.0, 'equity': 0.0, 'csize': 100, 'sym': '', 'first': min([c['t'] for c in cash] or [0]),
                'source': 'taxreport', 'cash_only': True, 'residual': bal}
        (HERE / 'cache' / f'{login}.json').write_text(json.dumps([info, [], cash, {}], separators=(',', ':')), encoding='utf-8')
        print(f'{login}: cash only {len(cash)} รายการ, ยอดคงเหลือคำนวณ {bal}'); continue
    first = min(t['t0'] for t in trades)
    # แท่งเทียนต่อสินค้า: สินค้าหลักเต็มช่วงของบัญชี · ตัวอื่น M15/H1 เฉพาะช่วงที่มีไม้ ±3 วัน
    bars, main = {}, collections.Counter(t['asset'] for t in trades).most_common(1)[0][0]
    for asset in {t['asset'] for t in trades}:
        L_ = [t for t in trades if t['asset'] == asset]
        s = LS[collections.Counter(t['sym'] for t in L_).most_common(1)[0][0]]
        if not s:
            continue
        a0, b0 = S(min(t['t0'] for t in L_)) - 5 * 86400, S(max(t['t1'] for t in L_)) + 3 * 86400
        sp = [[a0, b0]] if asset == main else windows([(S(t['t0']), S(t['t1'])) for t in L_], 3 * 86400)
        b = {}
        for k, tf in TFS.items():
            rows = {}
            for wa, wz in ([[a0, b0]] if k in ('H4', 'D1') else sp):
                x = rates(s, tf, wa, wz)
                for r in (x if x is not None else []):
                    rows[L(int(r['time']))] = [L(int(r['time'])), float(r['open']), float(r['high']), float(r['low']), float(r['close'])]
            b[k] = [rows[t] for t in sorted(rows)]
        if b['H1']:
            bars[asset] = b
    bal = round(sum(c['amt'] for c in cash) + sum(t['profit'] for t in trades), 2)
    msym = max(CS, key=lambda s: sum(t['sym'] == s for t in trades))
    info = {'login': login, 'server': a.get('server', ''), 'balance': 0.0, 'equity': 0.0, 'csize': round(CS[msym], 4), 'sym': msym, 'asset': main, 'first': first, 'source': 'taxreport',
            'residual': bal}
    (HERE / 'cache' / f'{login}.json').write_text(json.dumps([info, trades, cash, bars], separators=(',', ':')), encoding='utf-8')
    print(f'{login}: {len(trades)} ไม้ (cs={CS}), เงินเข้าออก {len(cash)} รายการ, ยอดคงเหลือคำนวณ {bal}, สินค้า {dict(collections.Counter(t['asset'] for t in trades))}, bars {list(bars)}')
m.shutdown()
