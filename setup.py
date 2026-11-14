"""ตั้งค่าครั้งแรก: ถามทีละขั้นแล้วสร้าง config.json / first-run setup wizard -> writes config.json
python setup.py   (หรือดับเบิลคลิก setup.bat)
ต้องเปิด MetaTrader 5 และ login บัญชีไว้ก่อน (ติ๊ก Save password) · ไม่เก็บรหัสผ่านใดๆ
"""
import json, pathlib, subprocess, sys, time

HERE = pathlib.Path(__file__).parent
CFG = HERE / 'config.json'
if sys.stdout:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def ask(q, default=''):
    a = input(f'{q}' + (f' [{default}]' if default != '' else '') + ': ').strip()
    return a or str(default)


def yes(q, default=True):
    a = input(f'{q} ({"Y/n" if default else "y/N"}): ').strip().lower()
    return default if not a else a.startswith('y')


print('\n=== Trade Replay · ตั้งค่าครั้งแรก / first-run setup ===\n')
try:
    import MetaTrader5 as m
except ImportError:
    raise SystemExit('ยังไม่ได้ลงไลบรารี MetaTrader5 — รัน setup.bat หรือ: pip install -r requirements.txt')
if not m.initialize():
    raise SystemExit(f'เปิด MT5 ไม่ได้ ({m.last_error()}) — ลงโปรแกรม MetaTrader 5, login บัญชี แล้วรันใหม่\n'
                     'Cannot reach MetaTrader 5: install it, log in to your account, then run again.')

cfg = json.loads(CFG.read_text(encoding='utf-8')) if CFG.exists() else {}
accounts = cfg.get('accounts') or []
if accounts and not yes(f'มี config.json อยู่แล้ว ({len(accounts)} บัญชี) เพิ่มบัญชีต่อจากเดิมไหม / keep existing accounts?'):
    accounts = []
have = {int(a.get('login') or 0) for a in accounts}

cur = m.account_info()
if cur and cur.login not in have:
    print(f'\nบัญชีที่เปิดใน MT5 ตอนนี้ / currently logged in: {cur.login} · {cur.server} · {cur.name} · ${cur.balance:,.2f}')
    if yes('ใช้บัญชีนี้ไหม / add this account?'):
        accounts.append({'login': cur.login, 'server': cur.server, 'name': ask('ตั้งชื่อเล่นบัญชี / nickname', cur.name or str(cur.login))})
        have.add(cur.login)

print('\nบัญชีอื่น: ต้องเคย login ใน MT5 เครื่องนี้และติ๊ก Save password ไว้ (โปรแกรมสลับบัญชีให้เองตอนดึงข้อมูล)')
print('Other accounts must have been logged in once in this MT5 with "Save password" ticked.')
while True:
    lg = ask('เลขบัญชีเพิ่ม (Enter = พอแล้ว) / another login (Enter to finish)')
    if not lg:
        break
    if not lg.isdigit():
        print('  ใส่เป็นตัวเลขเท่านั้น'); continue
    if int(lg) in have:
        print('  มีบัญชีนี้แล้ว'); continue
    sv = ask('  server', accounts[-1]['server'] if accounts else (cur.server if cur else ''))
    acct = {'login': int(lg), 'server': sv, 'name': ask('  ชื่อเล่น / nickname', lg)}
    if yes('  เป็นบัญชีพักเงิน (ไม่มีไม้ เก็บแค่เงินเข้าออก) ไหม / savings-only account?', False):
        acct['cash_only'] = True
    accounts.append(acct); have.add(int(lg))

if not accounts:
    raise SystemExit('ยังไม่มีบัญชี — login บัญชีใน MT5 แล้วรันใหม่')
off = -time.timezone / 3600 if not time.localtime().tm_isdst else -time.altzone / 3600
cfg.update({
    'accounts': accounts,
    'utc_offset': float(ask('\nเวลาที่ให้แสดง (UTC+?) / display timezone', cfg.get('utc_offset', off))),
    'max_lot': float(ask('lot สูงสุดต่อไม้ของคุณ (เกิน = ติดธงผิดกฎ) / your max lot per trade', cfg.get('max_lot', 0.01))),
})
for k in ('login', 'server', 'symbol'):  # รูปแบบเก่า (บัญชีเดียว) ไม่ใช้แล้ว
    cfg.pop(k, None)
CFG.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'\nบันทึก {CFG.name} แล้ว ({len(accounts)} บัญชี) / saved')
m.shutdown()

if yes('\nดึงข้อมูลแล้วเปิดแอปเลยไหม / build and open now?'):
    print('กำลังดึงข้อมูลจาก MT5 (ครั้งแรกอาจนานหลายนาทีถ้ามีหลายบัญชี) ...')
    r = subprocess.run([sys.executable, str(HERE / 'build.py'), '--full'], cwd=HERE)
    if r.returncode == 0:
        subprocess.Popen(['cmd', '/c', str(HERE / 'open_v4.bat')], cwd=HERE)
    else:
        print('ดึงข้อมูลไม่สำเร็จ — ดูข้อความด้านบน')
