"""Trade Replay: ดึงประวัติไม้ทุกสินค้า + แท่งเทียนหลาย TF + ฝาก/ถอน + MFE/MAE จาก MT5 -> data.js (หน้าเว็บอยู่ใน v4/)
Trade Replay: pull every symbol's trade history, multi-TF candles, cash flows and MFE/MAE from MT5 -> data.js (app in v4/)

ตั้งค่าใน config.json (ก๊อปจาก config.example.json) / settings live in config.json
หลายบัญชี: ใส่ "accounts": [{"login":..,"server":"..","name":".."}] -> หน้าเว็บมี dropdown เลือกบัญชี / รวมทั้งหมด
Multiple accounts: list them under "accounts" -> the page gets an account picker with an "All" option
บัญชีที่ปิดแล้ว (เงิน 0 ไม่มีไม้เปิด) เก็บ cache ไว้ใน cache/ ไม่ต้อง login ใหม่ — `python build.py --full` = ดึงใหม่หมด
Closed accounts (zero equity, no open trades) are cached in cache/; `--full` forces a fresh pull
"""
import MetaTrader5 as m, datetime as dt, json, collections, pathlib, time, sys, atexit, re, calendar, os
from common import asset_of, windows, fill_ppu, broker_of, fix_cash

HERE = pathlib.Path(__file__).parent
# ที่เก็บข้อมูลผู้ใช้ (config/cache/data.js) — แอป .exe ส่ง TR_DATA_DIR มา (%LOCALAPPDATA%\TradeReplay) · รันจากโค้ด = โฟลเดอร์นี้
DATA = pathlib.Path(os.environ.get('TR_DATA_DIR') or HERE)
QUIET = bool(os.environ.get('TR_NO_POPUP'))  # แอปมีหน้าเว็บโชว์ error เอง ไม่ต้องเด้งกล่อง
CACHE = DATA / 'cache'
FULL = '--full' in sys.argv
# --only=<login> = ดึงสด (แอปสั่งตอนไม้เปิด/ปิด/ลาก SL): ดึงเฉพาะบัญชีนี้ ต้อง login อยู่ใน MT5 แล้ว ห้ามสลับบัญชี
# บัญชีอื่นใช้ cache รอบก่อน · --nodeploy = ไม่อัปโหลดขึ้นเว็บ (ดึงสดระหว่างวัน)
ONLY = next((int(a.split('=', 1)[1]) for a in sys.argv if a.startswith('--only=')), 0)
CFG_FILE = DATA / 'config.json'
cfg = json.loads(CFG_FILE.read_text(encoding='utf-8')) if CFG_FILE.exists() else {}
# 0 = ใช้บัญชีที่ login อยู่ใน MT5 ตอนนี้ / use the account currently logged in
ACCOUNTS = cfg.get('accounts') or [{'login': int(cfg.get('login') or 0), 'server': cfg.get('server') or '',
                                    'symbol': cfg.get('symbol') or ''}]
TZ_OUT = float(cfg.get('utc_offset', 7))  # เวลาที่แสดงบนกราฟ / display timezone
MAX_LOT = float(cfg.get('max_lot', 0.01)) # lot เกินนี้ติดธง / flag trades above this lot
# SL ที่ลากทีหลังไม่อยู่ในประวัติ MT5 -> จดเองทุกครั้งที่ build (ไม้ที่เปิดอยู่) / MT5 history has no SL edits -> snapshot open positions each build
SL_FILE = DATA / 'sl_log.json'
SLLOG = json.loads(SL_FILE.read_text(encoding='utf-8')) if SL_FILE.exists() else {}
NOW_LOCAL = lambda: int(time.time() + TZ_OUT * 3600)  # เวลาแบบเดียวกับ t0/t1 (นาฬิกา UTC+7 เขียนเป็น epoch)
TFS = {'M15': m.TIMEFRAME_M15, 'H1': m.TIMEFRAME_H1, 'H4': m.TIMEFRAME_H4, 'D1': m.TIMEFRAME_D1}
utc = lambda ts: dt.datetime.fromtimestamp(ts, dt.UTC)  # ต้อง tz-aware ไม่งั้น lib ตีเป็นเวลาเครื่อง


def fail(msg):
    try:
        if QUIET:
            raise RuntimeError
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, msg, 'Trade Replay', 0x10)
    except Exception:
        pass
    raise SystemExit(msg)


class Skip(Exception):
    pass


def eu_dst(u):
    """เวลาฤดูร้อนยุโรป: อาทิตย์สุดท้าย มี.ค. 01:00 UTC ถึง อาทิตย์สุดท้าย ต.ค. 01:00 UTC"""
    y = dt.datetime.fromtimestamp(u, dt.UTC).year
    def last_sun(mo):
        d = dt.datetime(y, mo, 31, 1, tzinfo=dt.UTC)
        return (d - dt.timedelta(days=(d.weekday() + 1) % 7)).timestamp()
    return last_sun(3) <= u < last_sun(10)


def srv_offset(sym):
    """offset เวลาเซิร์ฟเวอร์ (ชม.) จาก tick ล่าสุด, None ถ้า tick ค้างเกินจะเชื่อได้"""
    # เสาร์-อาทิตย์ (ตลาดปิด ศ. ~21 UTC ถึง อา. ~22 UTC) tick ค้างตั้งแต่คืนศุกร์ -> offset ผิด (เคยได้ UTC-6 ทำเวลาไม้เลื่อน 8 ชม.)
    u = dt.datetime.now(dt.UTC)
    if (u.weekday() == 4 and u.hour >= 21) or u.weekday() == 5 or (u.weekday() == 6 and u.hour < 23):
        return None
    tick = m.symbol_info_tick(sym)
    off = (tick.time - time.time()) / 3600 if tick else 99
    return round(off) if abs(off) <= 14 else None


def pull(login, server, sym, cash_only=False):
    """ดึงข้อมูลบัญชีที่ login อยู่ตอนนี้ / pull everything from the currently logged-in account"""
    acct = m.account_info()
    if acct is None or (login and acct.login != login):
        raise Skip(f'ยังไม่ได้อยู่บัญชี {login} / not on account {login}')

    H0, H1 = dt.datetime(2000, 1, 1, tzinfo=dt.UTC), dt.datetime.now(dt.UTC) + dt.timedelta(days=2)
    # หลัง login ประวัติ deal ซิงก์ตามมาทีละก้อน (บัญชีเก่าหลายวิ) -> รอจนไม้ที่เปิดอยู่มี deal ครบ และจำนวน deal นิ่ง 3 รอบติด
    open_ids = {p.identifier for p in m.positions_get() or []}
    prev, same = -1, 0
    for _ in range(60):
        all_deals = m.history_deals_get(H0, H1) or ()
        same = same + 1 if len(all_deals) == prev else 0
        prev = len(all_deals)
        if all_deals and same >= 3 and open_ids <= {d.position_id for d in all_deals if d.entry == 0}:
            break
        time.sleep(1)
    # ทุกสินค้าที่เคยเทรดในบัญชีนี้ (deal type 0/1 = buy/sell) · config "symbol" = จำกัดเฉพาะตัวนั้น (แบบเก่า)
    # cash_only (บัญชีพักเงิน/vault) = ไม่ดึงเป็นไม้ เก็บแค่เงินเข้าออก
    cnt = collections.Counter(d.symbol for d in all_deals if d.symbol and d.type in (0, 1))
    syms = [] if cash_only else [sym] if sym else [s for s, _ in cnt.most_common()]
    # ยังไม่เคยเทรด (บัญชีใหม่/บัญชีพักเงินที่ไม่ได้ติ๊ก) -> เก็บแค่เงินเข้าออก ไม่ข้ามทั้งบัญชี
    sym = syms[0] if syms else None  # ตัวที่เทรดเยอะสุด = ใช้หา offset เวลา + แท่งเทียนเต็มช่วง
    for s in syms:
        m.symbol_select(s, True)  # symbol ที่โบรกเลิกแล้วก็ยังเก็บไม้ได้ แค่ไม่มีแท่งเทียน/MFE

    # หา offset เวลาเซิร์ฟเวอร์ (tick.time เป็นเวลาเซิร์ฟเวอร์) — tick ค้างนาน (บัญชีเก่า) ใช้ค่าสำรอง
    srv_off_h = srv_offset(sym) if sym else None
    if srv_off_h is None:
        srv_off_h = FALLBACK_OFF
    shift = int((TZ_OUT - srv_off_h) * 3600)
    # เซิร์ฟเวอร์ XM = UTC+2 หน้าหนาว / UTC+3 หน้าร้อนตาม DST ยุโรป (เช็คจากแท่งเปิดสัปดาห์ 26/10/2026) -> ใช้ค่าคงที่ตัวเดียวทำให้ไม้หน้าร้อนช้าไป 1 ชม.
    eet = srv_off_h in (2, 3)
    L = (lambda ts: int(ts) - (3 if eu_dst(int(ts) - 3*3600) else 2)*3600 + int(TZ_OUT*3600)) if eet else (lambda ts: int(ts) + shift)
    S = (lambda lt: int(lt) - int(TZ_OUT*3600) + (3 if eu_dst(int(lt) - int(TZ_OUT*3600)) else 2)*3600) if eet else (lambda lt: int(lt) - shift)

    deals = [d for d in all_deals if d.symbol in syms]
    # ฝาก/ถอน/โอน (deal type 2 = balance)
    cash = [{'t': L(d.time), 'amt': d.profit, 'note': d.comment, 'acct': acct.login} for d in all_deals if d.type == 2]
    # ดีลที่ไม่ใช่ไม้ (ปันผล/ค่าธรรมเนียม/ปรับยอด ฯลฯ) + ไม้ของสินค้าที่ไม่ได้ดึง -> เงินในพอร์ตเปลี่ยนจริง แต่ไม่ใช่ไม้
    # ไม่นับรายการพวกนี้ = equity ที่คำนวณเพี้ยนจากของจริง
    for d in all_deals:
        v = d.profit + d.swap + d.commission + d.fee
        if d.type != 2 and not (d.type in (0, 1) and d.symbol in syms) and abs(v) >= 0.005:
            cash.append({'t': L(d.time), 'amt': round(v, 2), 'note': f'ไม้ {d.symbol}' if d.symbol else f'ดีลประเภท {d.type}', 'acct': acct.login, 'kind': 'other'})
    if not syms:  # บัญชีพักเงิน: เก็บแค่เงินเข้าออก
        info = {'login': acct.login, 'server': acct.server, 'name': acct.name, 'currency': acct.currency, 'balance': acct.balance, 'equity': acct.equity,
                'csize': 100, 'sym': '', 'first': min([c['t'] for c in cash] or [NOW_LOCAL()]), 'cash_only': True}
        print(f'{acct.login} cash only: {len(cash)} entries')
        return info, [], cash, {}
    csizes = {s: (lambda i: i.trade_contract_size if i else 1)(m.symbol_info(s)) for s in syms}
    csize = csizes[sym]
    orders = {o.ticket: o for o in m.history_orders_get(H0, H1) or []}

    pos = collections.defaultdict(lambda: {'in': [], 'out': []})
    for d in deals:
        pos[d.position_id]['in' if d.entry == 0 else 'out'].append(d)

    def vwap(ds):
        v = sum(x.volume for x in ds); return sum(x.price * x.volume for x in ds) / v, v

    trades = []
    for pid, p in pos.items():
        if not p['in']: continue
        ep, vol = vwap(p['in']); side = 'buy' if p['in'][0].type == 0 else 'sell'
        o = orders.get(p['in'][0].order)
        t = {'id': pid, 'acct': acct.login, 'sym': p['in'][0].symbol, 'cs': csizes[p['in'][0].symbol], 'side': side, 'vol': round(vol, 2), 'entry': ep,
             't0': L(min(x.time for x in p['in'])),
             'sl0o': (o.sl or None) if o else None, 'tp': (o.tp or None) if o else None}
        if p['out']:
            xp, _ = vwap(p['out'])
            t.update(exit=xp, t1=L(max(x.time for x in p['out'])), open=False,
                     profit=round(sum(x.profit + x.swap + x.commission + x.fee for x in p['out'] + p['in']), 2),
                     swap=round(sum(x.swap for x in p['out'] + p['in']), 2),
                     comm=round(sum(x.commission + x.fee for x in p['out'] + p['in']), 2),  # ค่าคอม+fee (ติดลบ = จ่าย)
                     comment=p['out'][-1].comment)
        trades.append(t)

    for op in [p for p in m.positions_get() or [] if p.symbol in syms]:
        if not any(t['id'] == op.identifier for t in trades):  # ประวัติยังไม่มา -> สร้างจาก position ตรงๆ
            trades.append({'id': op.identifier, 'acct': acct.login, 'sym': op.symbol, 'cs': csizes[op.symbol], 'side': 'buy' if op.type == 0 else 'sell',
                           'vol': op.volume, 'entry': op.price_open, 't0': L(op.time), 'sl': None, 'tp': None})
        for t in trades:
            if t['id'] == op.identifier:
                t.update(exit=op.price_current, t1=NOW_LOCAL(), open=True,
                         profit=round(op.profit + op.swap, 2), swap=round(op.swap, 2), sl=op.sl or None, tp=op.tp or None, comment='OPEN')
    for op in [p for p in m.positions_get() or [] if p.symbol in syms]:
        rec = SLLOG.setdefault(f'{acct.login}:{op.identifier}', [])
        val = [op.sl or 0, op.tp or 0]
        if not rec or rec[-1][1:] != val:
            rec.append([NOW_LOCAL(), *val])
    trades = [t for t in trades if 'exit' in t]
    if not trades:
        raise Skip(f'ไม่มีไม้ {sym} ในบัญชีนี้ / no {sym} trades in this account')
    for t in trades:
        d = 1 if t['side'] == 'buy' else -1
        t['pct'] = round((t['exit'] - t['entry']) / t['entry'] * 100 * d, 2)

    # MFE/MAE จากแท่ง M1 ระหว่างถือ (หน่วยราคา, บวก = ไปทางที่ได้เปรียบ)
    for t in trades:
        a, b = S(t['t0']), S(t['t1'])
        # ช่วงเก่าเกินที่เซิร์ฟเวอร์เก็บแท่ง M1 -> MT5 คืนแท่งช่วงล่าสุดมาแทน (MFE เพี้ยนเป็นพันดอลล์) -> กรองเวลาให้อยู่ในช่วงถือจริง แล้วถอยไป TF ใหญ่
        r = None
        for tf, sec in ((m.TIMEFRAME_M1, 60), (m.TIMEFRAME_M15, 900), (m.TIMEFRAME_H1, 3600)):
            x = m.copy_rates_range(t['sym'], tf, utc(a // sec * sec), utc(b))
            if x is not None and len(x):
                x = x[(x['time'] >= a // sec * sec) & (x['time'] <= b)]
            if x is not None and len(x):
                r = x; break
        if r is None:
            t['mfe'] = t['mae'] = None; continue
        hi, lo = float(r['high'].max()), float(r['low'].min())
        hi, lo = max(hi, t['entry'], t['exit']), min(lo, t['entry'], t['exit'])
        t['mfe'] = round(hi - t['entry'] if t['side'] == 'buy' else t['entry'] - lo, 5)  # 5 ตำแหน่ง: ค่าเงินขยับทีละ 0.0001
        t['mae'] = round(t['entry'] - lo if t['side'] == 'buy' else hi - t['entry'], 5)
    for t in trades:
        t['asset'] = asset_of(t['sym'])
    fill_ppu(trades)
    bars = pull_bars(trades, sym, L, S)
    info = {'login': acct.login, 'server': acct.server, 'name': acct.name, 'currency': acct.currency, 'balance': acct.balance, 'equity': acct.equity,
            'csize': csize, 'sym': sym, 'asset': asset_of(sym), 'first': min(t['t0'] for t in trades)}
    print(f'{acct.login} {dict(collections.Counter(t["asset"] for t in trades))} bars={ {a: len(b["H1"]) for a, b in bars.items()} } srv_off=UTC{srv_off_h:+d}')
    return info, trades, cash, bars


def pull_bars(trades, main_sym, L, S):
    """แท่งเทียนต่อสินค้า {asset: {M15,H1,H4,D1}}
    สินค้าหลัก (เทรดเยอะสุด) = ดึงเต็มช่วง · ตัวอื่น = H4/D1 เต็มช่วง แต่ M15/H1 เฉพาะช่วงที่มีไม้ ±3 วัน (ไม่ให้ data.js บวม)
    ใช้ symbol ที่เทรดเยอะสุดของสินค้านั้นในบัญชีนี้ · symbol ที่โบรกเลิกแล้ว = ไม่มีแท่ง (ไม้ยังอยู่ครบ)"""
    out, now = {}, time.time() + 86400
    by = collections.defaultdict(list)
    for t in trades:
        by[t['asset']].append(t)
    for asset, L_ in by.items():
        s = collections.Counter(t['sym'] for t in L_).most_common(1)[0][0]
        first = S(min(t['t0'] for t in L_)) - 30 * 86400
        full = s == main_sym
        spans = [[first, now]] if full else windows([(S(t['t0']), S(t['t1'])) for t in L_], 3 * 86400) + [[time.time() - 7 * 86400, now]]
        b = {}
        for k, tf in TFS.items():
            rows = {}
            for a, z in ([[first, now]] if k in ('H4', 'D1') else spans):
                r = m.copy_rates_range(s, tf, utc(a), utc(min(z, now)))
                if r is not None:
                    for x in r[(r['time'] >= a) & (r['time'] <= z)]:
                        rows[L(x['time'])] = [L(x['time']), float(x['open']), float(x['high']), float(x['low']), float(x['close'])]
            b[k] = [rows[t] for t in sorted(rows)]
        if b['H1']:
            out[asset] = b
    return out


LOG_RE = re.compile(r"(\d\d:\d\d:\d\d)\.\d+\s+Notifications\s+notification 'position (buy|sell) ([\d.]+) (\S+) modified: "
                    r"sl: ([\d.]+), tp: ([\d.]+) -> sl: ([\d.]+), tp: ([\d.]+)'")


def log_mods(folder):
    """บรรทัดแจ้งเตือน 'position ... modified' ใน log ของ MT5 (มีเฉพาะตอนเครื่องนี้อยู่บัญชีนั้น, ไม่มีเลขไม้)"""
    out = set()
    for f in sorted(pathlib.Path(folder).glob('2*.log')):
        b = f.read_bytes()
        txt = b.decode('utf-16', 'ignore') if b[:2] == b'\xff\xfe' else b.decode('utf-8', 'ignore')
        day = dt.datetime.strptime(f.stem, '%Y%m%d')
        for ln in txt.splitlines():
            g = LOG_RE.search(ln)
            if g:
                hh, mm, ss = map(int, g[1].split(':'))
                t = calendar.timegm((day + dt.timedelta(hours=hh, minutes=mm, seconds=ss)).timetuple())  # นาฬิกาเครื่อง = UTC+7
                out.add((t, g[2], float(g[3]), g[4], float(g[5]), float(g[6]), float(g[7]), float(g[8])))
    return sorted(out)


def attach_sl(trades, mods):
    """รวมประวัติ SL ต่อไม้: order ตอนเปิด (o) + snapshot ตอน build (s) + log เครื่อง (l, จับคู่จากเวลา/ฝั่ง/lot) + โดน SL (h)
    -> sl0 = SL แรกที่รู้ (ใช้คิด R), sl = SL สุดท้ายก่อนปิด, slsrc = มาจากไหน"""
    H = {}
    for t in trades:
        h = []
        if t.get('sl0o'):
            h.append([t['t0'], t['sl0o'], 'o'])
        for ts, sl, tp in SLLOG.get(f"{t['acct']}:{t['id']}", []):
            h.append([ts, sl, 's'])
        H[id(t)] = h
    last = lambda t: next((x[1] for x in sorted(H[id(t)])[::-1]), 0)
    hit = lambda t: (lambda g: float(g[1]) if g else None)(re.search(r'\[sl\s*([\d.]+)', t.get('comment') or '', re.I))
    for ts, side, vol, sym, osl, otp, nsl, ntp in mods:
        if osl == nsl:
            continue  # แก้แค่ TP
        c = [t for t in trades if t['sym'] == sym and t['side'] == side and abs(t['vol'] - vol) < 1e-9 and t['t0'] - 90 <= ts <= t['t1'] + 90]
        # ไม้ซ้อนหลายตัว lot เท่ากัน -> คัดทีละชั้น (ชั้นไหนเหลือ 0 ตัว ข้ามชั้นนั้น)
        for f in (lambda t: abs(last(t) - osl) < 0.006,                      # SL ล่าสุดของไม้ = ค่า "จาก" ในบรรทัด
                  lambda t: abs((hit(t) or -1) - nsl) < 0.006,               # ไม้ที่สุดท้ายโดน SL ตรงค่านี้
                  lambda t: osl == 0 and t['t0'] == max(x['t0'] for x in c) and ts - t['t0'] <= 1800):  # เพิ่งเปิด แล้วตั้ง SL ทันที
            if len(c) > 1 and any(f(t) for t in c):
                c = [t for t in c if f(t)]
        if len(c) == 1:
            H[id(c[0])].append([ts, nsl, 'l'])
    for t in trades:
        h = sorted(H[id(t)])
        g = re.search(r'\[sl\s*([\d.]+)', t.get('comment') or '', re.I)
        if g:
            h.append([t['t1'], float(g[1]), 'h'])
        if t.get('open') and t.get('sl') is not None:
            h.append([t['t1'], t['sl'], 's'])
        nz = [x for x in h if x[1]]
        t['sl0'] = nz[0][1] if nz else None
        t['sl'] = (h[-1][1] or None) if h else None
        t['slsrc'] = h[-1][2] if h and h[-1][1] else None
        t['slh'] = [[x[0], x[1], x[2]] for x in h] if len(h) > 1 else None
        t.pop('sl0o', None)


def stamp(state, built=None):
    """หน้าเว็บ poll ไฟล์นี้ -> โชว์ 'กำลังอัปเดต' และ reload เองเมื่อข้อมูลใหม่ (built เปลี่ยน)"""
    if built is None:
        f = DATA / 'stamp.json'
        built = json.loads(f.read_text(encoding='utf-8'))['built'] if f.exists() else ''
    f = DATA / 'stamp.json'
    sig = (json.loads(f.read_text(encoding='utf-8')).get('sig') if f.exists() else '') or ''
    (DATA / 'stamp.js').write_text('window.STAMP=%s;' % json.dumps({'state': state, 'built': built, 'sig': sig}), encoding='utf-8')
    return built


def load_cache(login):
    f = CACHE / f'{login}.json'
    if FULL or not login or not f.exists():
        return None
    info, trades, cash, bars = json.loads(f.read_text(encoding='utf-8'))
    closed = info['balance'] == 0 and info['equity'] == 0 and not any(t.get('open') for t in trades)
    return (info, trades, cash, bars) if closed else None


stamp('building')
DONE = []
atexit.register(lambda: DONE or stamp('error'))  # พังกลางทาง -> หน้าเว็บเลิกโชว์ 'กำลังอัปเดต'
if not m.initialize():
    stamp('error')
    fail(f'เปิด MT5 ไม่ได้ / cannot start MT5: {m.last_error()}')
if ONLY and (m.account_info() is None or m.account_info().login != ONLY):  # MT5 อยู่บัญชีอื่น -> ไม่แตะอะไรเลย
    print(f'MT5 ไม่ได้อยู่บัญชี {ONLY} — ไม่ดึงสด')
    stamp('done'); DONE.append(1); sys.exit(3)

# สลับไปทีละบัญชี (ใช้รหัสที่ MT5 จำไว้) แล้วสลับกลับบัญชีเดิมตอนจบ
orig = m.account_info()
# จดบัญชีเดิมไว้ในไฟล์ระหว่างสลับ: โปรแกรมถูกปิดกลางคัน -> รอบหน้า (หรือแอปตอนเปิด) สลับกลับบัญชีนี้ ไม่ค้างบัญชีอื่น
SWITCH = DATA / 'switching.json'
if SWITCH.exists():  # รอบก่อนตายกลางคัน = บัญชีที่ login อยู่ตอนนี้ไม่ใช่บัญชีเดิมจริง
    try:
        o = json.loads(SWITCH.read_text(encoding='utf-8'))
        orig = type('A', (), {'login': int(o['login']), 'server': o['server']})()
    except Exception:
        pass
if orig is not None and not ONLY:
    SWITCH.write_text(json.dumps({'login': orig.login, 'server': orig.server}), encoding='utf-8')
# offset สำรองสำหรับบัญชีที่ tick ค้าง: วัดจาก symbol ใน Market Watch ของบัญชีที่เปิดอยู่ตอนนี้
FALLBACK_OFF = next((o for s in m.symbols_get() or [] if s.visible for o in [srv_offset(s.name)] if o is not None),
                    int(cfg.get('server_utc', 2)))
results, skipped = [], []
try:
    for i_acct, a in enumerate(ACCOUNTS):
        login, server = int(a.get('login') or 0), a.get('server') or ''
        print(f'PROGRESS {i_acct}/{len(ACCOUNTS)} {a.get("name") or login}', flush=True)  # แอปอ่านบรรทัดนี้ทำแถบความคืบหน้า
        if a.get('source') == 'taxreport':  # บัญชีเก่าที่ล็อกอินไม่ได้แล้ว: ใช้ cache จาก import_taxreport.py เสมอ (แม้ --full)
            f = CACHE / f'{login}.json'
            if f.exists():
                r = json.loads(f.read_text(encoding='utf-8')); r[0]['name'] = a.get('name') or ''
                results.append(tuple(r)); print(f'{login} from tax report'); continue
            skipped.append(f'{login}: ยังไม่ได้นำเข้า — รัน python import_taxreport.py'); continue
        hit = load_cache(login)
        if ONLY and login != ONLY:  # โหมดสด: บัญชีอื่นใช้ cache รอบก่อนเสมอ (ไม่สลับบัญชี)
            f = CACHE / f'{login}.json'
            hit = tuple(json.loads(f.read_text(encoding='utf-8'))) if f.exists() else None
            if not hit:
                skipped.append(f'{login}: ยังไม่มี cache (โหมดสดไม่สลับบัญชี)'); continue
        if hit:
            hit[0]['name'] = a.get('name') or hit[0].get('name') or ''
            results.append(hit); print(f'{login} cached (closed account)'); continue
        cur = m.account_info()
        if login and (cur is None or cur.login != login) and not m.login(login, server=server):
            skipped.append(f'{login}: สลับบัญชีไม่ได้ {m.last_error()} — login ใน MT5 แล้วติ๊ก Save password ก่อน'); continue
        try:
            info, trades, cash, bars = pull(login, server, a.get('symbol') or '', bool(a.get('cash_only')))
        except Skip as e:
            skipped.append(f'{login}: {e}'); continue
        info['name'] = a.get('name') or info.get('name') or ''  # สแกนเพิ่มมาไม่มีชื่อ = ใช้ชื่อจาก MT5
        results.append((info, trades, cash, bars))
        if login:
            CACHE.mkdir(exist_ok=True)
            (CACHE / f'{login}.json').write_text(json.dumps([info, trades, cash, bars], separators=(',', ':')), encoding='utf-8')
finally:
    if orig is not None and (m.account_info() is None or m.account_info().login != orig.login):
        m.login(orig.login, server=orig.server)
        print(f'switched back to {orig.login}')
    if orig is None or (m.account_info() is not None and m.account_info().login == orig.login):
        SWITCH.unlink(missing_ok=True)

if not results:
    stamp('error')
    fail('ดึงไม่ได้สักบัญชี — ไม่เขียนทับหน้าเว็บ / no account could be read, aborting\n' + '\n'.join(skipped))

PHASE = {int(a.get('login') or 0): a.get('phase') for a in ACCOUNTS}  # ช่วงพัฒนาการ (config "phase") ไว้เทียบในหน้าสถิติ
for r in results:
    r[0]['phase'] = PHASE.get(r[0]['login'])
# บัญชีเรียงเก่า -> ใหม่, แท่งเทียนช่วงที่ทับกันใช้ของบัญชีที่ใหม่กว่า (symbol ต่างกันเล็กน้อย เช่น Gold# vs GOLD24-7#)
results.sort(key=lambda r: r[0]['first'])
for info, tr, _, b in results:  # cache รูปแบบเก่า (แท่งของสินค้าเดียว {M15,H1,..} / ไม้ไม่มี asset, ppu)
    if 'H1' in b:
        b2 = {asset_of(info.get('sym')): b} if b.get('H1') else {}
        b.clear(); b.update(b2)
    for t in tr:
        t.setdefault('asset', asset_of(t['sym']))
    if tr and any('ppu' not in t for t in tr):
        fill_ppu(tr)
bars = {}
for asset in {a for r in results for a in r[3]}:
    bars[asset] = {}
    for k in TFS:
        merged = {}
        for _, _, _, b in results:
            merged.update({row[0]: row for row in b.get(asset, {}).get(k, [])})
        bars[asset][k] = [merged[t] for t in sorted(merged)]
trades = sorted((t for r in results for t in r[1]), key=lambda t: t['t0'])
cash = sorted((c for r in results for c in r[2]), key=lambda c: c['t'])
BROKER = {r[0]['login']: (cfg_b or ('xm' if r[0].get('source') == 'taxreport' else broker_of(r[0].get('server')))) for r in results for cfg_b in [next((a.get('broker') for a in ACCOUNTS if int(a.get('login') or 0) == r[0]['login']), None)]}
for r in results:
    r[0]['broker'] = BROKER[r[0]['login']]
for c in cash:  # กฎเฉพาะโบรก (ทำตอนรวม ใช้กับ cache ได้)
    fix_cash(c, BROKER.get(c['acct'], 'generic'))
for t in trades:  # cache เก่ายังใช้ชื่อ 'sl' = SL ตอนเปิด
    if 'sl0o' not in t and not t.get('open') and 'slsrc' not in t:
        t['sl0o'] = t.get('sl')
try:
    MODS = log_mods(pathlib.Path(m.terminal_info().data_path) / 'Logs')
except Exception as e:
    MODS = []; print('อ่าน log MT5 ไม่ได้', e)
attach_sl(trades, MODS)
SL_FILE.write_text(json.dumps(SLLOG, separators=(',', ':')), encoding='utf-8')
print(f"SL: snapshot {len(SLLOG)} ไม้, log {len(MODS)} บรรทัด, รู้ SL {sum(1 for t in trades if t['sl'])}/{len(trades)} ไม้ (จาก log {sum(1 for t in trades if t['slh'] and any(x[2]=='l' for x in t['slh']))})")
accts = [r[0] for r in results]

# ข้อมูลแยกไฟล์ data.js -> หน้าเว็บเปิดได้ทันทีด้วยข้อมูลรอบก่อน แล้ว reload เองเมื่อรอบนี้เสร็จ
built = dt.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
# ไม้ที่เปิดอยู่: t1 = เวลาตอน build เปลี่ยนทุกรอบ -> ไม่นับในลายเซ็น (ไม่งั้นเปิดแอปทีไรหน้ากระพริบ)
import hashlib  # ลายเซ็น: เปลี่ยนเมื่อมีไม้ปิดใหม่ / เงินเข้าออก / ไม้เปิด-ปิด / เพิ่มลบบัญชี (ราคาแท่งล่าสุด/กำไรลอยไม่นับ)
SIG = hashlib.md5(json.dumps([[(t.get('acct'), t.get('t0'), None if t.get('open') else t.get('t1'), None if t.get('open') else t.get('profit'), bool(t.get('open'))) for t in trades],
                              [(c.get('acct'), c.get('t'), c.get('amt')) for c in cash], sorted(a.get('login') for a in accts),
                              [(a.get('login'), a.get('name')) for a in accts]], default=str).encode()).hexdigest()[:12]
bars15 = {a: b.get('M15', []) for a, b in bars.items()}  # แท่ง 15 นาที = ครึ่งหนึ่งของไฟล์ ใช้แค่หน้าไม้ทั้งหมด -> แยกไฟล์
bars = {a: {**b, 'M15': []} for a, b in bars.items()}
trades = [{k: v for k, v in t.items() if v is not None and v != ''} for t in trades]  # ช่องว่างไม่ต้องส่ง (หน้าเว็บเช็คแบบ ==null อยู่แล้ว)
(DATA / 'bars15.js').write_text('const BARS_M15=%s;' % json.dumps(bars15, separators=(',', ':')), encoding='utf-8')
(DATA / 'data.js').write_text('const BARS=%s;const RAW_TRADES=%s;const RAW_CASH=%s;const ACCTS=%s;const META=%s;const BUILT=%s;const RAW_OTHER=%s;' % (
    json.dumps(bars, separators=(',', ':')), json.dumps(trades, separators=(',', ':')), json.dumps([c for c in cash if c.get('kind') != 'other'], separators=(',', ':')), json.dumps(accts),
    json.dumps({'sig': SIG, 'maxLot': MAX_LOT, 'tz': TZ_OUT, 'vaultPct': float(cfg.get('vault_pct', 0)), 'pivot': str(cfg.get('pivot') or ''), 'primary': collections.Counter(t['asset'] for t in trades).most_common(1)[0][0] if trades else ''}),
    json.dumps(built), json.dumps([c for c in cash if c.get('kind') == 'other'])), encoding='utf-8')
out = HERE / 'v4' / 'index.html'
(DATA / 'stamp.json').write_text(json.dumps({'built': built, 'sig': SIG}), encoding='utf-8')
stamp('done', built); DONE.append(1)
# ขึ้นเว็บ (Cloudflare Pages มีล็อกอิน) ข้างหลัง ถ้าตั้ง "web" ใน config.json / upload to the web in the background
if cfg.get('web') and '--nodeploy' not in sys.argv and (HERE / 'deploy_web.py').exists():  # ไม่มี "web" ใน config (คนทั่วไป) = ไม่อัปโหลดอะไร
    import subprocess
    cmd = [sys.executable, '--deploy'] if getattr(sys, 'frozen', False) else [sys.executable.replace('python.exe', 'pythonw.exe'), str(HERE / 'deploy_web.py')]
    subprocess.Popen(cmd, cwd=HERE, env=dict(os.environ, TR_DATA_DIR=str(DATA)),
                     creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0) | getattr(subprocess, 'DETACHED_PROCESS', 0))
print(f'{len(accts)} accounts, {len(trades)} trades -> {out}')
if skipped:
    msg = 'ข้ามบางบัญชี / skipped:\n' + '\n'.join(skipped)
    print(msg)
    try:
        if QUIET:
            raise RuntimeError
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, msg, 'Trade Replay', 0x30)
    except Exception:
        pass
