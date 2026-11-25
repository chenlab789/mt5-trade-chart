"""Trade Replay — ตัวโปรแกรม (ดับเบิลคลิก TradeReplay.exe หรือ python app.py)
เปิดเซิร์ฟเวอร์เล็กๆ ในเครื่อง (127.0.0.1:8787) แล้วเปิดหน้าเว็บให้เอง หน้าเว็บคุยกับ MT5 ผ่าน /api/* :
เช็คว่าต่อ MT5 ติดไหม, อ่านบัญชีที่ login อยู่, เพิ่ม/ลบบัญชี, สั่งดึงข้อมูล (แถบความคืบหน้า), ตั้งอัปเดตอัตโนมัติทุกวัน
ข้อมูลผู้ใช้อยู่ใน %LOCALAPPDATA%\\TradeReplay (แอป .exe) — รันจากโค้ด = โฟลเดอร์โปรเจกต์ (หรือ TR_DATA_DIR)
ไม่มีอะไรออกนอกเครื่อง · ไม่เก็บรหัสผ่าน (สลับบัญชีด้วยรหัสที่ MT5 จำไว้)

python app.py            เปิดแอป
python app.py --build    ดึงข้อมูล (ที่ตัวอัปเดตอัตโนมัติเรียก) · --full = ดึงใหม่หมด
"""
import sys, os, json, pathlib, threading, time, subprocess, webbrowser, runpy, socket, shutil, urllib.request, urllib.error, re
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

FROZEN = getattr(sys, 'frozen', False)
CODE = pathlib.Path(getattr(sys, '_MEIPASS', pathlib.Path(__file__).parent))
DATA = pathlib.Path(os.environ.get('TR_DATA_DIR') or (pathlib.Path(os.environ.get('LOCALAPPDATA', pathlib.Path.home())) / 'TradeReplay' if FROZEN else CODE))
DATA.mkdir(parents=True, exist_ok=True)
CFG = DATA / 'config.json'
PORTS = range(8787, 8797)  # ใช้พอร์ตแรกที่ว่าง (โปรแกรมอื่นจองอยู่ก็ขยับไปเอง)
PORT = PORTS[0]
VERSION = '1.0.0'
UPDATE_REPO = 'chenlab789/trade-replay'  # เช็คเวอร์ชันใหม่จาก GitHub Releases ของ repo นี้
TASK = 'Trade Replay update'
LOG = DATA / 'app.log'
PORT_FILE = DATA / 'port'  # พอร์ตของตัวที่เปิดอยู่ (ลบตอนปิด)


def log(*a):
    try:
        with LOG.open('a', encoding='utf-8') as f:
            f.write(time.strftime('%Y-%m-%d %H:%M:%S ') + ' '.join(map(str, a)) + '\n')
    except Exception:
        pass


# ---------- โหมดอัปโหลดขึ้นเว็บ (build.py เรียกหลังดึงเสร็จ ถ้ามี "web" ใน config) ----------
if '--deploy' in sys.argv:
    os.environ['TR_DATA_DIR'] = str(DATA)
    sys.path.insert(0, str(CODE))
    sys.argv = [str(CODE / 'deploy_web.py')]
    runpy.run_path(str(CODE / 'deploy_web.py'), run_name='__main__')
    sys.exit(0)


# ---------- โหมดดึงข้อมูล (subprocess / Task Scheduler) ----------
if '--build' in sys.argv:
    os.environ['TR_DATA_DIR'] = str(DATA)
    sys.path.insert(0, str(CODE))
    import io  # .exe แบบไม่มีหน้าต่าง: stdout เป็นท่อจากตัวแอป ต้องบังคับ UTF-8 เอง (reconfigure ไม่ติด)
    if sys.stdout is not None and hasattr(sys.stdout, 'buffer'):
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace', line_buffering=True)
        sys.stderr = sys.stdout
    sys.argv = [str(CODE / 'build.py')] + [a for a in sys.argv[1:] if a in ('--full', '--nodeploy') or a.startswith('--only=')]
    runpy.run_path(str(CODE / 'build.py'), run_name='__main__')
    sys.exit(0)


def cfg_load():
    try:
        return json.loads(CFG.read_text(encoding='utf-8'))
    except Exception:
        return {}


def cfg_save(c):
    CFG.write_text(json.dumps(c, ensure_ascii=False, indent=2), encoding='utf-8')


# ---------- MT5 ----------
MT = threading.Lock()
_mt5_ok = False


def mt5_status():
    """ต่อ MT5 ได้ไหม + บัญชีที่ login อยู่ · ข้อความ error เป็นภาษาคน"""
    global _mt5_ok
    try:
        import MetaTrader5 as m
    except Exception as e:
        return {'ok': False, 'code': 'nolib', 'msg': 'โปรแกรมเสียหาย (ไม่มีไลบรารี MetaTrader5) — ดาวน์โหลด Trade Replay ใหม่', 'detail': str(e)}
    with MT:
        if not _mt5_ok:
            _mt5_ok = m.initialize(timeout=30000)
        if not _mt5_ok:
            code, msg = m.last_error()
            m.shutdown()
            if 'not found' in str(msg).lower():
                return {'ok': False, 'code': 'noinstall', 'msg': 'ไม่เจอโปรแกรม MetaTrader 5 ในเครื่องนี้', 'detail': f'{code} {msg}'}
            return {'ok': False, 'code': 'noconnect', 'msg': 'ต่อ MetaTrader 5 ไม่ได้ — เปิดโปรแกรม MT5 ทิ้งไว้ แล้วกดลองใหม่', 'detail': f'{code} {msg}'}
        a = m.account_info()
        ti = m.terminal_info()
        if a is None:
            _mt5_ok = False
            m.shutdown()
            return {'ok': False, 'code': 'nologin', 'msg': 'เปิด MT5 แล้ว แต่ยังไม่ได้ login บัญชี', 'detail': str(m.last_error())}
        return {'ok': True, 'account': {'login': a.login, 'server': a.server, 'name': a.name, 'balance': a.balance, 'equity': a.equity,
                                        'currency': a.currency, 'company': a.company, 'demo': a.trade_mode == 0},
                'connected': bool(ti and ti.connected)}


def mt5_release():
    """ปล่อย MT5 ก่อนตัวดึงข้อมูลสลับบัญชี (คนละโปรเซส)"""
    global _mt5_ok
    with MT:
        if _mt5_ok:
            try:
                import MetaTrader5 as m
                m.shutdown()
            except Exception:
                pass
            _mt5_ok = False


def mt5_scan():
    """บัญชีทั้งหมดที่ MT5 ในเครื่องนี้เคย login (โฟลเดอร์ bases/<เซิร์ฟเวอร์>/trades/<เลขบัญชี>) · ไม่ต้องสลับบัญชี ไม่ต้องใช้รหัส
    ใหม่สุดก่อน · บัญชีเดียวกันอยู่หลายเซิร์ฟเวอร์ = เอาอันที่ใช้ล่าสุด"""
    roots = set()
    try:
        import MetaTrader5 as m
        with MT:
            ti = m.terminal_info() if _mt5_ok else None
        if ti and ti.data_path:
            roots.add(pathlib.Path(ti.data_path))
    except Exception:
        pass
    base = pathlib.Path(os.environ.get('APPDATA', '')) / 'MetaQuotes' / 'Terminal'
    if base.is_dir():
        roots.update(d for d in base.iterdir() if (d / 'bases').is_dir())
    found = {}
    for r in roots:
        for sv in (r / 'bases').glob('*/trades/*'):
            if not (sv.is_dir() and sv.name.isdigit() and int(sv.name) > 0):
                continue
            server = sv.parent.parent.name
            if server.lower() in ('default', 'custom', 'signals'):
                continue
            try:  # โฟลเดอร์ว่าง (เคยแวะเซิร์ฟเวอร์นั้นแต่ไม่มีประวัติ) = อันดับท้าย ไม่ชนะโฟลเดอร์ที่มีข้อมูล
                mt = max([f.stat().st_mtime for f in sv.iterdir()] or [0])
            except OSError:
                mt = 0
            lg = int(sv.name)
            if lg not in found or mt > found[lg]['used']:
                found[lg] = {'login': lg, 'server': server, 'used': mt}
    return sorted(found.values(), key=lambda x: -x['used'])


# ---------- ดึงข้อมูล ----------
BUILD = {'running': False, 'lines': [], 'progress': None, 'rc': None, 'started': None, 'ended': None}


def build_cmd(full=False, only=0, nodeploy=False):
    base = [sys.executable, '--build'] if FROZEN else [sys.executable, str(CODE / 'app.py'), '--build']
    return base + (['--full'] if full else []) + ([f'--only={only}'] if only else []) + (['--nodeploy'] if nodeploy else [])


def start_build(full=False, only=0, nodeploy=False):
    if BUILD['running']:
        return False
    mt5_release()
    BUILD.update(running=True, lines=[], progress=None, rc=None, started=time.time(), ended=None)
    env = dict(os.environ, TR_DATA_DIR=str(DATA), TR_NO_POPUP='1', PYTHONIOENCODING='utf-8', PYTHONUNBUFFERED='1')

    def run():
        try:
            p = subprocess.Popen(build_cmd(full, only, nodeploy), cwd=str(CODE), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                 text=True, encoding='utf-8', errors='replace', creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            for ln in p.stdout:
                ln = ln.rstrip()
                g = re.match(r'PROGRESS (\d+)/(\d+) (.*)', ln)
                if g:
                    BUILD['progress'] = [int(g[1]), int(g[2]), g[3]]
                elif ln:
                    BUILD['lines'] = (BUILD['lines'] + [ln])[-80:]
            BUILD['rc'] = p.wait()
        except Exception as e:
            BUILD['lines'].append(f'เริ่มดึงข้อมูลไม่ได้: {e}'); BUILD['rc'] = -1
        BUILD.update(running=False, ended=time.time())
        log('build rc', BUILD['rc'], *BUILD['lines'][-3:])
    threading.Thread(target=run, daemon=True).start()
    return True


# ---------- ซ่อนหน้าต่าง MT5 (config "hide_mt5", ค่าเริ่ม = ซ่อน) ----------
# MT5 ต้องเปิดอยู่ถึงดึงข้อมูลได้ แต่ไม่ต้องเห็น: ซ่อนตอนแอปเปิด (MT5 เปิดทีหลังก็ซ่อนตาม) · ปิดแอป = โชว์กลับ
MT5W = {'hid': set()}


def mt5_windows():
    """หน้าต่างหลักของ terminal64.exe (class MetaQuotes::MetaTrader::5.00)"""
    import ctypes
    from ctypes import wintypes
    u, k = ctypes.windll.user32, ctypes.windll.kernel32
    out = []
    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def cb(h, _):
        cn = ctypes.create_unicode_buffer(64); u.GetClassNameW(h, cn, 64)
        if cn.value != 'MetaQuotes::MetaTrader::5.00':  # หน้าต่างหลักของ MT5 เท่านั้น
            return True
        pid = wintypes.DWORD(); u.GetWindowThreadProcessId(h, ctypes.byref(pid))
        ph = k.OpenProcess(0x1000, False, pid.value)  # QUERY_LIMITED_INFORMATION
        if ph:
            buf = ctypes.create_unicode_buffer(520); n = wintypes.DWORD(520)
            if k.QueryFullProcessImageNameW(ph, 0, buf, ctypes.byref(n)) and buf.value.lower().endswith('terminal64.exe'):
                out.append(h)
            k.CloseHandle(ph)
        return True
    u.EnumWindows(cb, 0)
    return out


def mt5_hide(hide):
    """hide=True ซ่อนทุกหน้าต่างหลักของ MT5 ที่ยังโชว์อยู่ · False = โชว์ตัวที่เราซ่อนไว้กลับ"""
    try:
        import ctypes
        u = ctypes.windll.user32
        if hide:
            for h in mt5_windows():
                if u.IsWindowVisible(h):
                    u.ShowWindow(h, 0); MT5W['hid'].add(h)
        else:  # โชว์ทุกหน้าต่างหลักที่ถูกซ่อน (รวมที่ค้างจากรอบก่อนที่แอปถูกปิดกะทันหัน)
            for h in mt5_windows():
                if not u.IsWindowVisible(h):
                    u.ShowWindow(h, 5)
            MT5W['hid'].clear()
    except Exception as e:
        log('mt5_hide', repr(e))


def want_hide():
    return bool(cfg_load().get('hide_mt5', True))


def watch_cmd():
    pid = str(os.getpid())
    return [sys.executable, '--watch', pid] if FROZEN else [sys.executable, str(CODE / 'app.py'), '--watch', pid]


def watch(pid):
    """ตัวเฝ้า (โปรเซสแยก): รอแอปตัวหลักปิด/แครช/โดน kill แล้วโชว์ MT5 กลับ ไม่ให้ซ่อนค้าง"""
    import ctypes
    k = ctypes.windll.kernel32
    h = k.OpenProcess(0x100000, False, pid)  # SYNCHRONIZE
    if h:
        k.WaitForSingleObject(h, 0xFFFFFFFF); k.CloseHandle(h)
    time.sleep(1)
    mt5_hide(False)


def recover_switch():
    """ดึงข้อมูลรอบก่อนตายกลางคันตอนสลับบัญชี -> สลับ MT5 กลับบัญชีเดิม (ไฟล์ switching.json ที่ build.py จดไว้)"""
    f = DATA / 'switching.json'
    if not f.exists():
        return
    try:
        o = json.loads(f.read_text(encoding='utf-8'))
        import MetaTrader5 as m
        with MT:
            if m.initialize(timeout=30000):
                a = m.account_info()
                if a is None or a.login != int(o['login']):
                    ok = m.login(int(o['login']), server=o['server'])
                    log('recover switch ->', o['login'], ok)
                m.shutdown()
        f.unlink(missing_ok=True)
    except Exception as e:
        log('recover_switch', repr(e))


def live_switch(c):
    """เปิดโปรแกรม: MT5 อยู่บัญชีอื่น -> สลับไปบัญชีดึงสด (live_login) ให้เอง (ใช้รหัสที่ MT5 Save password ไว้)"""
    lg = int(c.get('live_login') or 0)
    if not lg:
        return
    st = mt5_status()
    if not st.get('ok') or st['account']['login'] == lg:
        return
    srv = next((a.get('server') for a in c.get('accounts') or [] if int(a.get('login') or 0) == lg), None)
    try:
        import MetaTrader5 as m
        with MT:
            ok = m.login(lg, server=srv) if srv else m.login(lg)
            err = None if ok else m.last_error()
        log('live switch', st['account']['login'], '->', lg, ok, err or '')
    except Exception as e:
        log('live switch', repr(e))


# ---------- ข้อมูลสด (เฉพาะบัญชี config "live_login") ----------
# ทุก 1 วิ ตอนมีหน้าเปิดอยู่: อ่านไม้ที่เปิด + equity ของบัญชีที่ login อยู่ (อ่านอย่างเดียว ไม่สลับบัญชี)
# ไม้เปิด/ปิด/ลาก SL-TP/ปิดบางส่วน -> ดึงเฉพาะบัญชีนี้ (build --only) แล้วหน้าเว็บ reload เองผ่าน stamp
LIVE = {'ok': False, 'why': 'off'}


def live_read(lg):
    st = mt5_status()
    if not st.get('ok'):
        return {'ok': False, 'why': 'mt5', 'msg': st.get('msg')}
    if st['account']['login'] != lg:
        return {'ok': False, 'why': 'other', 'login': lg, 'cur': st['account']['login']}
    import MetaTrader5 as m
    with MT:
        a, ps = m.account_info(), m.positions_get() or ()
    if a is None:
        return {'ok': False, 'why': 'mt5'}
    return {'ok': True, 'login': lg, 'at': time.time(), 'balance': a.balance, 'equity': a.equity, 'currency': a.currency,
            'open': [{'id': p.identifier, 'sym': p.symbol, 'side': 'buy' if p.type == 0 else 'sell', 'vol': p.volume, 'entry': p.price_open,
                      'price': p.price_current, 'profit': round(p.profit + p.swap, 2), 'sl': p.sl or None, 'tp': p.tp or None} for p in ps]}


def live_loop():
    last = None
    while True:
        time.sleep(1)
        if want_hide():  # MT5 เปิดทีหลัง / ดึงข้อมูลแล้วเด้งขึ้นมา -> ซ่อนตาม
            mt5_hide(True)
        try:
            lg = int(cfg_load().get('live_login') or 0)
            if not lg:
                LIVE.clear(); LIVE.update(ok=False, why='off'); last = None; continue
            if BUILD['running'] or time.time() - LAST_HIT[0] > 30:  # กำลังดึง (MT5 ถูกใช้อยู่) / ไม่มีหน้าเปิด = พัก
                continue
            r = live_read(lg)
            LIVE.clear(); LIVE.update(r)
            if not r['ok']:
                continue
            sig = sorted((p['id'], p['vol'], p['sl'], p['tp']) for p in r['open'])
            if last is not None and sig != last:
                log('live change -> build only', lg)
                if not start_build(only=lg, nodeploy=True):
                    continue  # ดึงค้างอยู่ รอบหน้าลองใหม่
            last = sig
        except Exception as e:
            LIVE.clear(); LIVE.update(ok=False, why='error', msg=str(e)[:200])


# ---------- อัปเดตอัตโนมัติ (Task Scheduler ของ Windows) ----------
def sched_get():
    r = subprocess.run(['schtasks', '/Query', '/TN', TASK, '/FO', 'LIST'], capture_output=True, text=True, errors='replace',
                       creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    if r.returncode:
        return {'on': False}
    t = re.search(r'Next Run Time:\s*(.+)', r.stdout)
    return {'on': True, 'next': t[1].strip() if t else ''}


def sched_set(on, at='07:10'):
    nw = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
    if not on:
        subprocess.run(['schtasks', '/Delete', '/TN', TASK, '/F'], capture_output=True, creationflags=nw)
        return sched_get()
    if not re.fullmatch(r'\d\d:\d\d', at or ''):
        at = '07:10'
    tr = ' '.join(f'"{x}"' if ' ' in x else x for x in build_cmd())
    r = subprocess.run(['schtasks', '/Create', '/TN', TASK, '/TR', tr, '/SC', 'DAILY', '/ST', at, '/F'], capture_output=True, text=True,
                       errors='replace', creationflags=nw)
    if r.returncode:
        return {'on': False, 'error': (r.stderr or r.stdout).strip()[:200]}
    return sched_get()


# ---------- เวอร์ชันใหม่ / แจ้งปัญหา / ลบโปรแกรม ----------
_UPD = {}


def _vt(v):
    return tuple(int(x) for x in re.findall(r'\d+', v or '0')[:3])


def check_update():
    """ถาม GitHub ว่ามีเวอร์ชันใหม่ไหม (คำขอเปล่าๆ ไม่มีข้อมูลพอร์ต) · จำผลไว้ 6 ชม."""
    if _UPD.get('at', 0) > time.time() - 6 * 3600:
        return _UPD['r']
    r = {'current': VERSION, 'latest': None, 'newer': False}
    try:
        req = urllib.request.Request(f'https://api.github.com/repos/{UPDATE_REPO}/releases/latest',
                                     headers={'User-Agent': 'TradeReplay', 'Accept': 'application/vnd.github+json'})
        with urllib.request.urlopen(req, timeout=6) as f:
            j = json.loads(f.read())
        r.update(latest=j.get('tag_name'), url=j.get('html_url'), newer=_vt(j.get('tag_name')) > _vt(VERSION))
    except urllib.error.HTTPError as e:  # 404 = ยังไม่มี release ให้โหลด (ไม่ใช่เน็ตหลุด)
        r['error'] = 'norelease' if e.code == 404 else f'http {e.code}'
    except Exception as e:
        r['error'] = str(e)[:120]
    _UPD.update(at=time.time(), r=r)
    return r


def _mask(t):
    """เลขบัญชี (6 หลักขึ้นไป) เหลือ 3 ตัวท้าย · ตัวเลขเงิน (มีทศนิยม 2 ตำแหน่ง) ตัดทิ้ง"""
    t = re.sub(r'\b\d{3,}(\d{3})\b', r'***\1', t)
    return re.sub(r'(?<![\d.])[-−]?\$?\d[\d,]*\.\d{2}(?![\d.])', '#.##', t)


def diag():
    """ข้อความแจ้งปัญหา: เวอร์ชัน + Windows + สถานะ MT5 + log ท้ายๆ (ปิดเลขบัญชี/ยอดเงิน)"""
    import platform
    st = mt5_status() if not BUILD['running'] else {'ok': None, 'msg': 'building'}
    acc = st.get('account') or {}
    c = cfg_load()
    try:
        lg = LOG.read_text(encoding='utf-8').splitlines()[-25:]
    except Exception:
        lg = []
    L = [f'Trade Replay {VERSION} ({"exe" if FROZEN else "dev"}) · port {PORT}',
         f'Windows {platform.version()} · Python {platform.python_version()}',
         f'MT5: ok={st.get("ok")} code={st.get("code", "")} company={acc.get("company", "")} server={acc.get("server", "")} cur={acc.get("currency", "")}',
         f'accounts: {len(c.get("accounts") or [])} · servers: {sorted({str(x.get("server", "")) for x in c.get("accounts") or []})}',
         f'data.js: {(DATA / "data.js").exists()} · build rc={BUILD["rc"]} running={BUILD["running"]}',
         '--- build ---', *BUILD['lines'][-15:], '--- app.log ---', *lg]
    return _mask('\n'.join(map(str, L)))


WIN = [None]


def uninstall():
    """รอหน้าเว็บได้คำตอบก่อน แล้วปิดโปรแกรม · cmd ที่รันต่อหลังโปรแกรมปิด ลบโฟลเดอร์ข้อมูล (และไฟล์ exe)"""
    time.sleep(1.5)
    log('uninstall')
    if FROZEN or os.environ.get('TR_DATA_DIR'):  # รันจากโค้ดในโฟลเดอร์โปรเจกต์ = ไม่ลบให้ กันโค้ดหาย
        exe = pathlib.Path(sys.executable)
        app_dir = exe.parent if (exe.parent / '_internal').is_dir() else None  # แบบโฟลเดอร์ = ลบทั้งโฟลเดอร์โปรแกรม
        cmds = [f'rmdir /s /q "{DATA}"'] + ([f'rmdir /s /q "{app_dir}"' if app_dir else f'del /f /q "{exe}"'] if FROZEN else [])
        subprocess.Popen('cmd /c timeout /t 3 /nobreak >nul & ' + ' & '.join(cmds), shell=True,
                         creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    try:
        if WIN[0] is not None:
            WIN[0].destroy()
    except Exception:
        pass
    mt5_release()
    os._exit(0)


# ---------- เว็บเซิร์ฟเวอร์ ----------
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
         '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'}
LAST_HIT = [time.time()]


class Srv(ThreadingHTTPServer):
    allow_reuse_address = False  # Windows: SO_REUSEADDR ให้ 2 โปรแกรมจองพอร์ตเดียวกันได้ (คำขอสุ่มไปตัวไหนก็ได้) -> ปิด ให้ขยับพอร์ต


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body, ctype='application/json', extra=None):
        b = body if isinstance(body, bytes) else (json.dumps(body, ensure_ascii=False) if not isinstance(body, str) else body).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(b)))
        self.send_header('Cache-Control', 'no-store')
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        try:
            return json.loads(self.rfile.read(n) or b'{}')
        except Exception:
            return {}

    def cross_site(self):
        """คำขอจากเว็บอื่น (เช่นเว็บที่เปิดใน Chrome ฝังสคริปต์ 127.0.0.1/data.js) = ห้ามอ่านข้อมูลพอร์ต
        เบราว์เซอร์ส่ง Sec-Fetch-Site มาเสมอ · ไม่มี header (curl/โปรแกรมในเครื่อง) = ปล่อย"""
        return self.headers.get('Sec-Fetch-Site', 'same-origin') not in ('same-origin', 'none')

    def do_GET(self):
        path = self.path.split('?')[0]
        if (path.startswith('/api/') or path.endswith('.js') and not path.startswith('/v4/')) and self.cross_site():
            return self.send(403, {'error': 'cross-site'})
        LAST_HIT[0] = time.time()
        if path == '/':
            c = cfg_load()
            dest = '/v4/index.html' if c.get('accounts') and (DATA / 'data.js').exists() else '/v4/setup.html'
            return self.send(302, b'', 'text/plain', {'Location': dest})
        if path.startswith('/api/'):
            return self.api_get(path[5:])
        if path in ('/data.js', '/stamp.js', '/bars15.js'):
            f = DATA / path[1:]
            if not f.exists():  # ยังไม่เคยดึงข้อมูล -> พาไปหน้าตั้งค่า
                js = {"/data.js": "location.replace('/v4/setup.html');throw new Error('no data');", '/stamp.js': 'window.STAMP={};'}.get(path, '')
                return self.send(200, js, TYPES['.js'])
            return self.send(200, f.read_bytes(), TYPES['.js'])
        f = (CODE / path.lstrip('/')).resolve()
        if not str(f).startswith(str((CODE / 'v4').resolve())) and f.name != 'icon.png':
            return self.send(404, 'not found', 'text/plain')
        if not f.is_file():
            return self.send(404, 'not found', 'text/plain')
        return self.send(200, f.read_bytes(), TYPES.get(f.suffix, 'application/octet-stream'))

    def do_POST(self):
        LAST_HIT[0] = time.time()
        if self.headers.get('Origin') not in (None, f'http://127.0.0.1:{PORT}', f'http://localhost:{PORT}'):
            return self.send(403, {'error': 'origin'})  # กันเว็บอื่นยิงคำสั่งเข้ามา
        path = self.path.split('?')[0]
        if not path.startswith('/api/'):
            return self.send(404, {'error': 'not found'})
        return self.api_post(path[5:], self.body())

    def api_get(self, p):
        if p == 'ping':
            return self.send(200, {'app': 'trade-replay', 'ok': True, 'version': VERSION})
        if p == 'live':  # ข้อมูลสดมีแค่บนเว็บ (Cloudflare) · ในโปรแกรมตอบว่าง ไม่ให้ขึ้น 404
            return self.send(200, '', TYPES['.js'])
        if p == 'live.json':  # ข้อมูลสดในโปรแกรม (live_loop) · หน้าเว็บ poll ทุก 1 วิ
            return self.send(200, {**LIVE, 'mt5hide': want_hide()})
        if p == 'version':
            return self.send(200, check_update())
        if p == 'diag':
            return self.send(200, {'text': diag()})
        if p == 'status':
            c = cfg_load()
            st = {'accounts': c.get('accounts') or [], 'hasData': (DATA / 'data.js').exists(), 'dataDir': str(DATA),
                  'settings': {'utc_offset': c.get('utc_offset', round(-time.timezone / 3600, 1)), 'max_lot': c.get('max_lot', 0.01),
                               'auto_build': c.get('auto_build', True), 'live_login': int(c.get('live_login') or 0), 'hide_mt5': want_hide()},
                  'version': VERSION, 'frozen': FROZEN,
                  'build': {k: BUILD[k] for k in ('running', 'progress', 'rc', 'started', 'ended')} | {'tail': BUILD['lines'][-12:]},
                  'mt5': {'ok': None, 'msg': 'กำลังดึงข้อมูล…'} if BUILD['running'] else mt5_status()}
            return self.send(200, st)
        if p == 'schedule':
            return self.send(200, sched_get())
        if p == 'accounts/scan':
            st = mt5_status() if not BUILD['running'] else {'ok': False}
            cur = st['account'] if st.get('ok') else None
            saved = {int(x.get('login') or 0): x.get('name') or '' for x in (cfg_load().get('accounts') or [])}
            have = set(saved)
            L = mt5_scan()
            if cur and not any(x['login'] == cur['login'] for x in L):
                L.insert(0, {'login': cur['login'], 'server': cur['server'], 'used': time.time()})
            for x in L:
                x['added'] = x['login'] in have
                if saved.get(x['login']):  # ชื่อที่ตั้งในโปรแกรมก่อนชื่อเจ้าของบัญชีจาก MT5
                    x['name'] = saved[x['login']]
                x['current'] = bool(cur and x['login'] == cur['login'])
                if x['current'] and not saved.get(x['login']):
                    x['name'] = cur['name']
            L.sort(key=lambda x: not x['current'])  # บัญชีที่ login อยู่ขึ้นก่อน
            return self.send(200, {'accounts': L})
        return self.send(404, {'error': 'not found'})

    def api_post(self, p, b):
        c = cfg_load()
        accts = c.get('accounts') or []
        if p == 'account/add':  # เพิ่มบัญชีที่ login อยู่ใน MT5 ตอนนี้ (ไม่ต้องพิมพ์อะไร)
            s = mt5_status()
            if not s['ok']:
                return self.send(400, {'error': s['msg']})
            a = s['account']
            if any(int(x.get('login') or 0) == a['login'] for x in accts):
                return self.send(200, {'ok': True, 'dup': True, 'accounts': accts})
            accts.append({'login': a['login'], 'server': a['server'], 'name': (b.get('name') or a['name'] or str(a['login']))[:40],
                          **({'cash_only': True} if b.get('cash_only') else {})})
            c['accounts'] = accts
            c.setdefault('utc_offset', round(-time.timezone / 3600, 1))
            c.setdefault('max_lot', 0.01)
            cfg_save(c)
            return self.send(200, {'ok': True, 'accounts': accts})
        if p == 'account/add-many':  # จากหน้าสแกน: [{login, server}] · ชื่อเติมจาก MT5 ตอนดึงข้อมูล
            have = {int(x.get('login') or 0) for x in accts}
            for x in b.get('accounts') or []:
                lg = int(x.get('login') or 0)
                if lg > 0 and lg not in have:
                    accts.append({'login': lg, 'server': str(x.get('server') or '')[:80], 'name': str(x.get('name') or '')[:40]})
                    have.add(lg)
            c['accounts'] = accts
            c.setdefault('utc_offset', round(-time.timezone / 3600, 1))
            c.setdefault('max_lot', 0.01)
            cfg_save(c)
            return self.send(200, {'ok': True, 'accounts': accts})
        if p == 'account/remove':
            c['accounts'] = [x for x in accts if int(x.get('login') or 0) != int(b.get('login') or 0)]
            cfg_save(c)
            return self.send(200, {'ok': True, 'accounts': c['accounts']})
        if p == 'account/rename':
            for x in accts:
                if int(x.get('login') or 0) == int(b.get('login') or 0):
                    x['name'] = str(b.get('name') or x['name'])[:40]
            cfg_save(c)
            return self.send(200, {'ok': True, 'accounts': accts})
        if p == 'settings':
            if 'utc_offset' in b:
                c['utc_offset'] = max(-12, min(14, float(b['utc_offset'])))
            if 'max_lot' in b:
                c['max_lot'] = max(0.01, float(b['max_lot']))
            if 'auto_build' in b:
                c['auto_build'] = bool(b['auto_build'])
            if 'live_login' in b:
                c['live_login'] = int(b['live_login'] or 0)
            cfg_save(c)
            return self.send(200, {'ok': True})
        if p == 'build':
            if not accts:
                return self.send(400, {'error': 'ยังไม่มีบัญชี — เพิ่มบัญชีก่อน'})
            full = bool(b.get('full')) or not (DATA / 'data.js').exists()
            lg = int(c.get('live_login') or 0)
            st = mt5_status() if lg and not BUILD['running'] else {}
            on_live = bool(st.get('ok') and st['account']['login'] == lg)
            if b.get('full') and on_live and (LIVE.get('open') or []):  # ดึงใหม่ทั้งหมด = สลับบัญชี -> ไม่ให้ทำตอนมีไม้เปิด
                return self.send(409, {'error': f'มีไม้เปิดอยู่ {len(LIVE["open"])} ไม้ — "ดึงใหม่ทั้งหมด" ต้องสลับบัญชีใน MT5 รอปิดไม้ก่อน หรือกด "ดึงข้อมูลใหม่" (ดึงแค่บัญชีนี้)'})
            ok = start_build(full, only=lg if on_live and not b.get('full') else 0)
            return self.send(200, {'ok': ok, 'running': True})
        if p == 'mt5win':  # ปุ่มซ่อน/แสดง MT5 (จำไว้ใน config)
            c['hide_mt5'] = bool(b.get('hide'))
            cfg_save(c)
            mt5_hide(c['hide_mt5'])
            return self.send(200, {'ok': True, 'hide': c['hide_mt5']})
        if p == 'schedule':
            return self.send(200, sched_set(bool(b.get('on')), b.get('at') or '07:10'))
        if p == 'uninstall':  # ลบตัวอัปเดตอัตโนมัติ + ข้อมูลทั้งหมด (+ ตัว exe) แล้วปิดโปรแกรม
            sched_set(False)
            threading.Thread(target=uninstall, daemon=True).start()
            return self.send(200, {'ok': True})
        if p == 'open-url':  # ปุ่มดาวน์โหลดเวอร์ชันใหม่ -> เปิดหน้า Release ในเบราว์เซอร์ (เฉพาะ repo ของโปรแกรม)
            u = (_UPD.get('r') or {}).get('url') or ''
            if u.startswith(f'https://github.com/{UPDATE_REPO}/'):
                webbrowser.open(u)
            return self.send(200, {'ok': bool(u)})
        if p == 'open-folder':
            os.startfile(DATA)
            return self.send(200, {'ok': True})
        return self.send(404, {'error': 'not found'})


def already_running():
    """มีตัวเปิดอยู่แล้วไหม -> คืนพอร์ตของตัวนั้น (ไม่มี = None)
    ดูจากไฟล์ port ที่ตัวที่เปิดอยู่เขียนไว้ · ห้ามไล่ ping ทุกพอร์ต: Windows ต่อพอร์ตที่ไม่มีใครเปิดช้าเกือบวิละพอร์ต"""
    try:
        cand = [int(PORT_FILE.read_text().strip())]
    except Exception:
        return None
    for p in cand:
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{p}/api/ping', timeout=1.5) as r:
                if json.loads(r.read()).get('app') == 'trade-replay':
                    return p
        except Exception:
            continue
    return None


def open_ui(url):
    """เปิดเป็นหน้าต่างแอป (Chrome/Edge โหมด --app) ไม่มีก็ใช้เบราว์เซอร์หลัก · TR_NO_BROWSER = ไม่เปิด (ไว้เทสต์)"""
    if os.environ.get('TR_NO_BROWSER'):
        return
    pf = [os.environ.get(k, '') for k in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA')]
    for exe in [pathlib.Path(b) / 'Google/Chrome/Application/chrome.exe' for b in pf] + [pathlib.Path(b) / 'Microsoft/Edge/Application/msedge.exe' for b in pf]:
        if exe.is_file():
            subprocess.Popen([str(exe), f'--app={url}', '--window-size=1500,950'])
            return
    webbrowser.open(url)


# สีแถบหัวหน้าต่าง (Windows 11) ให้กลืนกับหน้า · ใช้ขอบหน้าต่างของ Windows จริง = ลาก snap ย่อขยายได้ครบ
CAP = {False: (0xF5F5F7, 0x6E6E73), True: (0x000000, 0x98989D)}  # (พื้น, ตัวหนังสือ) สว่าง / มืด


def _rgb(c):  # 0xRRGGBB -> COLORREF 0x00BBGGRR
    return ((c & 0xFF) << 16) | (c & 0xFF00) | (c >> 16)


def caption(hwnd, dark):
    try:
        import ctypes
        dw = ctypes.windll.dwmapi
        for attr, val in ((20, int(dark)), (35, _rgb(CAP[dark][0])), (36, _rgb(CAP[dark][1])), (34, _rgb(CAP[dark][0]))):
            v = ctypes.c_int(val)
            dw.DwmSetWindowAttribute(ctypes.c_void_p(hwnd), attr, ctypes.byref(v), ctypes.sizeof(v))

        class WTA(ctypes.Structure):
            _fields_ = [('flags', ctypes.c_uint32), ('mask', ctypes.c_uint32)]
        o = WTA(3, 3)  # ไม่วาดไอคอน + ชื่อบนแถบหัว (โลโก้อยู่ในแถบซ้ายแล้ว) · ทาสก์บาร์ยังขึ้นชื่อปกติ
        ctypes.windll.uxtheme.SetWindowThemeAttribute(ctypes.c_void_p(hwnd), 1, ctypes.byref(o), ctypes.sizeof(o))
        hide_icon(hwnd)
    except Exception as e:
        log('caption', repr(e))


_BLANK = []


def hide_icon(hwnd):
    """WinForms วาดไอคอนเล็กบนแถบหัวอยู่ดี -> เปลี่ยนไอคอนเล็ก (ICON_SMALL) เป็นไอคอนใส · ทาสก์บาร์ใช้ไอคอนใหญ่ ไม่โดน"""
    try:
        import ctypes
        u = ctypes.windll.user32
        if not _BLANK:
            u.CreateIcon.restype = ctypes.c_void_p
            _BLANK.append(u.CreateIcon(None, 16, 16, 1, 1, (ctypes.c_ubyte * 32)(*([0xFF] * 32)), (ctypes.c_ubyte * 32)()))
        u.SendMessageW.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_size_t, ctypes.c_void_p]
        u.SendMessageW(ctypes.c_void_p(hwnd), 0x80, 0, _BLANK[0])
    except Exception as e:
        log('icon', repr(e))


class WinApi:
    """หน้าเว็บ (v4/win.js) บอกธีม -> เปลี่ยนสีแถบหัวหน้าต่างตาม"""
    def __init__(self):
        self._w = None
        self._dark = False

    def _hwnd(self):
        return int(self._w.native.Handle.ToInt64())

    def theme(self, dark):
        self._dark = bool(dark)
        caption(self._hwnd(), self._dark)


def run_window(url):
    """หน้าต่างของโปรแกรมเอง (WebView2) · ทำไม่ได้ = False แล้วถอยไปใช้ Chrome/Edge
    บล็อกจนผู้ใช้ปิดหน้าต่าง · TR_NO_BROWSER / TR_CHROME = ไม่ใช้"""
    if os.environ.get('TR_NO_BROWSER') or os.environ.get('TR_CHROME'):
        return False
    try:
        import webview
        api = WinApi()
        w = api._w = WIN[0] = webview.create_window('Trade Replay', url, width=1440, height=920, min_size=(900, 600), js_api=api,
                                           background_color='#F5F5F7')
        def _shown():  # WinForms ใส่ไอคอนกลับมาทีหลัง -> สั่งซ้ำอีกรอบหลังหน้าต่างขึ้นเสร็จ
            caption(api._hwnd(), False)
            threading.Timer(1.5, lambda: hide_icon(api._hwnd())).start()
        w.events.shown += _shown
        webview.start(private_mode=False, storage_path=str(DATA / 'webview'))
        return True
    except Exception as e:
        log('webview failed', repr(e))
        return False


def main():
    global PORT
    run = already_running()
    if run:  # เปิดซ้ำ = แค่เปิดหน้าต่างใหม่
        url = f'http://127.0.0.1:{run}/'
        if not run_window(url):
            open_ui(url)
        return
    srv = None
    for p in PORTS:
        try:
            srv = Srv(('127.0.0.1', p), H)
            PORT = p
            break
        except OSError:
            log('port busy', p)
    if srv is None:
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, f'พอร์ต {PORTS[0]}–{PORTS[-1]} ถูกโปรแกรมอื่นใช้หมด — ปิดโปรแกรมอื่นบางตัวแล้วเปิด Trade Replay ใหม่', 'Trade Replay', 0x10)
        except Exception:
            pass
        return
    url = f'http://127.0.0.1:{PORT}/'
    PORT_FILE.write_text(str(PORT))
    import atexit
    atexit.register(lambda: PORT_FILE.unlink(missing_ok=True))
    atexit.register(lambda: mt5_hide(False))  # ปิดแอปทางไหนก็ตาม = MT5 โผล่กลับ
    recover_switch()
    try:  # ตัวเฝ้า: แอปตายแบบไหนก็ตาม MT5 โผล่กลับ
        subprocess.Popen(watch_cmd(), cwd=str(CODE), creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0) | getattr(subprocess, 'DETACHED_PROCESS', 0))
    except Exception as e:
        log('watch spawn', repr(e))
    if want_hide():
        mt5_hide(True)
    log('start', DATA, 'frozen' if FROZEN else 'dev')
    c = cfg_load()
    live_switch(c)
    if c.get('accounts') and (DATA / 'data.js').exists() and c.get('auto_build', True):
        # เปิดด้วยข้อมูลรอบก่อนทันที แล้วดึงใหม่ข้างหลัง (หน้าเว็บ reload เองเมื่อเสร็จ)
        # MT5 อยู่บัญชีสด (live_login) = ดึงแค่บัญชีนี้ ไม่สลับบัญชีระหว่างเทรด · อยู่บัญชีอื่น = ดึงทุกบัญชีตามปกติ
        lg = int(c.get('live_login') or 0)
        st = mt5_status() if lg else {}
        start_build(only=lg if st.get('ok') and st['account']['login'] == lg else 0)
    threading.Thread(target=live_loop, daemon=True).start()
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    if run_window(url):  # ปิดหน้าต่าง = ปิดโปรแกรม (ถ้ายังดึงข้อมูลอยู่ รอให้เสร็จก่อน)
        while BUILD['running']:
            time.sleep(1)
        srv.shutdown(); mt5_release(); mt5_hide(False); PORT_FILE.unlink(missing_ok=True); log('window closed'); return
    open_ui(url)
    # ปิดตัวเองเมื่อไม่มีหน้าเว็บเปิดอยู่ 3 นาที (หน้าเว็บ ping ทุก 30 วิ) และไม่ได้ดึงข้อมูลค้าง
    while True:
        time.sleep(15)
        if time.time() - LAST_HIT[0] > 180 and not BUILD['running']:
            log('idle exit'); break
    srv.shutdown()
    mt5_release()


if __name__ == '__main__':
    if '--watch' in sys.argv:
        watch(int(sys.argv[sys.argv.index('--watch') + 1]))
    else:
        main()
