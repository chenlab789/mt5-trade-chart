"""ดึงข้อความไทยจากหน้าเว็บ v4 + ข้อความจากโปรแกรมที่ขึ้นบนหน้าจอ -> tools/i18n_th.json (รายการท่อนที่ต้องแปล)
ท่อน = ตัวหนังสือระหว่างแท็ก HTML / ${...} / เครื่องหมายคำพูด ที่มีภาษาไทย (ตรงกับ text node ที่หน้าเว็บสร้าง)
python tools/i18n_extract.py   -> พิมพ์ท่อนที่ยังไม่มีคำแปลใน v4/i18n.js
"""
import re, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = [*sorted((ROOT / 'v4').glob('*.html')), ROOT / 'v4/app.js', ROOT / 'v4/detail.js', ROOT / 'v4/insights.js', ROOT / 'app.py', ROOT / 'build.py', ROOT / 'common.py']
TH = re.compile(r'[฀-๿]')


def strip_code(s, py):
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    if py:  # เฉพาะข้อความที่ขึ้นบนหน้าจอ: บรรทัดที่เป็น error/msg/print/note/Skip · ไม่เอา docstring/คอมเมนต์
        s = re.sub(r'""".*?"""', '', s, flags=re.S)
        s = re.sub(r'(?<=\s)#\s.*$|^\s*#.*$', '', s, flags=re.M)
        return '\n'.join(l for l in s.splitlines() if re.search(r"'msg'|'error'|print\(|'note'|note=|Skip\(|skipped|fail\(|c\.note|'name'", l))
    return re.sub(r'/\*.*?\*/', '', re.sub(r'(?<![:\'"`\\])//[^\n]*', '', s), flags=re.S)


def frags(s):
    s = re.sub(r'\$\{', '\x00', s)
    out = set()
    for part in re.split(r'[<>`\'"{}\x00\n\\]|\$(?=\d|\{)', s):
        for p in re.split(r'\s{2,}', part):
            p = p.strip(' ,;:=+()·|')
            if TH.search(p):
                out.add(p.strip())
    return out


def main():
    allf = set()
    for f in FILES:
        allf |= frags(strip_code(f.read_text(encoding='utf-8-sig'), f.suffix == '.py'))
    allf = sorted(allf, key=lambda x: (-len(x), x))
    (ROOT / 'tools' / 'i18n_th.json').write_text(json.dumps(allf, ensure_ascii=False, indent=0), encoding='utf-8')
    have = set()
    js = (ROOT / 'v4' / 'i18n.js')
    if js.exists():
        m = re.search(r'const I18N_EN=(\{.*?\});', js.read_text(encoding='utf-8'), re.S)
        if m:
            have = set(json.loads(m.group(1)))
    miss = [x for x in allf if x not in have]
    print(len(allf), 'fragments,', len(miss), 'missing')
    return miss


if __name__ == '__main__':
    main()
