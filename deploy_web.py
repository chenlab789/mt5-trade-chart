"""อัปโหลดหน้าเว็บ + ข้อมูลล่าสุดขึ้น Cloudflare Pages (มีหน้าล็อกอินกันคนอื่นดู)
Upload the v4 app + latest data to Cloudflare Pages behind a password (functions/_middleware.js)

ตั้งค่าใน config.json:  "web": {"project": "trade-replay", "branch": "preview"}
  branch = "preview"  -> ขึ้นลิงก์ทดสอบ preview.<project>.pages.dev
  branch = "main"     -> ขึ้นจริง <project>.pages.dev
ครั้งแรก: python deploy_web.py --setup   (สร้าง project + ตั้งรหัส)
build.py เรียกไฟล์นี้เองหลัง build เสร็จ ถ้ามี "web" ใน config.json
"""
import json, pathlib, shutil, subprocess, sys, secrets, time, re

HERE = pathlib.Path(__file__).parent
if sys.stdout:  # pythonw (รันข้างหลังจาก build) ไม่มี stdout
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
cfg = json.loads((HERE / 'config.json').read_text(encoding='utf-8'))
web = cfg.get('web') or {}
PROJECT, BRANCH = web.get('project', 'trade-replay'), web.get('branch', 'preview')
STAGE = HERE / 'cache' / 'web'
LOG = HERE / 'cache' / 'deploy_web.log'


def wr(*args, inp=None):
    cmd = ['npx', '--yes', 'wrangler', *args]
    return subprocess.run(' '.join(f'"{a}"' if ' ' in a else a for a in cmd), shell=True, cwd=STAGE if STAGE.exists() else HERE,
                          input=inp, capture_output=True, text=True, encoding='utf-8', errors='replace')


def stage():
    if STAGE.exists():
        shutil.rmtree(STAGE)
    (STAGE / 'v4').mkdir(parents=True)
    for f in (HERE / 'v4').iterdir():
        if f.is_file():
            shutil.copy2(f, STAGE / 'v4' / f.name)
    for f in ('data.js', 'icon.png'):  # v3 (trade_chart.html) เลิกใช้บนเว็บแล้ว
        if (HERE / f).exists():
            shutil.copy2(HERE / f, STAGE / f)
    built = json.loads((HERE / 'stamp.json').read_text(encoding='utf-8'))['built'] if (HERE / 'stamp.json').exists() else ''
    sw = STAGE / 'v4' / 'sw.js'  # ชื่อแคชเปลี่ยนทุกครั้งที่อัปโหลด -> มือถือทิ้งไฟล์เก่า ไม่ใช้สคริปต์เก่ากับข้อมูลใหม่
    if sw.exists():
        sw.write_text(sw.read_text(encoding='utf-8').replace("const C = 'xau-v4-1';", "const C = 'xau-v4-%s';" % re.sub(r'\D', '', built)), encoding='utf-8')
    (STAGE / 'stamp.js').write_text('window.STAMP=%s;' % json.dumps({'state': 'done', 'built': built}), encoding='utf-8')
    (STAGE / 'index.html').write_text('<!doctype html><meta http-equiv="refresh" content="0;url=/v4/index.html">', encoding='utf-8')
    (STAGE / 'functions').mkdir()
    shutil.copy2(HERE / 'cloud' / '_middleware.js', STAGE / 'functions' / '_middleware.js')


def setup():
    stage()  # ต้องมีไฟล์ในโฟลเดอร์ + --force ไม่งั้น wrangler เดาเป็น Worker
    r = wr('pages', 'project', 'create', PROJECT, '--production-branch', 'main', '--force')
    print(r.stdout[-400:], r.stderr[-400:])
    pw = web.get('password') or secrets.token_urlsafe(9).replace('-', 'x').replace('_', 'k')
    for env in ('production', 'preview'):
        for name, val in (('APP_PASSWORD', pw), ('SESSION_KEY', secrets.token_hex(32))):
            r = wr('pages', 'secret', 'put', name, '--project-name', PROJECT, '--env', env, inp=val)
            print(name, env, 'ok' if r.returncode == 0 else r.stderr[-300:])
    web.update(project=PROJECT, branch=BRANCH, password=pw)
    cfg['web'] = web
    (HERE / 'config.json').write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding='utf-8')
    print('รหัสเข้าเว็บ:', pw)


def deploy():
    stage()
    r = wr('pages', 'deploy', '.', '--project-name', PROJECT, '--branch', BRANCH, '--commit-dirty=true')
    out = (r.stdout or '') + (r.stderr or '')
    LOG.write_text(time.strftime('%Y-%m-%d %H:%M:%S ') + f'branch={BRANCH} rc={r.returncode}\n' + out[-3000:], encoding='utf-8')
    url = next((w for w in out.split() if w.startswith('https://') and 'pages.dev' in w), '')
    print('rc', r.returncode, url)
    return r.returncode


if __name__ == '__main__':
    if '--setup' in sys.argv:
        setup()
    else:
        sys.exit(deploy())
