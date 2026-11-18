"""รวมคำแปล -> v4/i18n.js
tools/i18n_th.json (ท่อนไทย ลำดับคงที่) + tools/i18n_en_*.tsv (เลขท่อน<TAB>อังกฤษ) + EXTRA ด้านล่าง
python tools/i18n_build.py
"""
import json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
TH = json.loads((ROOT / 'tools' / 'i18n_th.json').read_text(encoding='utf-8'))
EXTRA = {  # ข้อความที่เพิ่มทีหลัง (ไม่อยู่ใน i18n_th.json)
    'ภาษา': 'Language',
    'อื่นๆ': 'Other',
    'ๆ': '',
}


def main():
    d = {}
    for f in sorted((ROOT / 'tools').glob('i18n_en_*.tsv')):
        for line in f.read_text(encoding='utf-8').splitlines():
            if '\t' not in line:
                continue
            i, en = line.split('\t', 1)
            d[TH[int(i)]] = en.strip()
    for k, v in list(d.items()):  # ท่อนที่ขึ้นต้นด้วย — / • : เพิ่มแบบตัดหัวด้วย (หัวอาจถูกคำอื่นกินไปก่อน)
        k2 = re.sub(r'^[—•·\-]\s*', '', k)
        if k2 != k and k2 not in d:
            d[k2] = re.sub(r'^[—•·\-]\s*', '', v)
    d.update(EXTRA)
    d = {k: v for k, v in d.items() if re.search(r'[฀-๿]', k)}
    rt = (ROOT / 'tools' / 'i18n_runtime.js').read_text(encoding='utf-8')
    (ROOT / 'v4' / 'i18n.js').write_text(
        '// สร้างจาก tools/i18n_build.py — อย่าแก้ไฟล์นี้ตรงๆ (แก้คำแปลใน tools/i18n_en_*.tsv)\n'
        'const I18N_EN=' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n' + rt, encoding='utf-8')
    print(len(d), 'entries ->', ROOT / 'v4' / 'i18n.js')


if __name__ == '__main__':
    main()
