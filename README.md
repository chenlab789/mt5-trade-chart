# Trade Replay

ดึงประวัติเทรดทั้งหมดจาก MetaTrader 5 มาดูย้อนบนกราฟแท่งเทียน พร้อมสถิติ วินัย และเงินเข้า-ออก ให้รู้ว่าเทรดดีตรงไหน รั่วตรงไหน ใช้ได้ทุกสินค้า (ทอง เงิน คริปโต ดัชนี ค่าเงิน) และหลายบัญชีพร้อมกัน

Replay your whole MetaTrader 5 history on candlestick charts, with statistics, discipline checks and cash-flow tracking. Works with any symbol (gold, silver, crypto, indices, FX) and many accounts at once.

[ภาษาไทย](#ภาษาไทย) · [English](#english)

---

## ภาษาไทย

### ทำอะไรได้บ้าง
- **สรุป**: กำไรจริง (คิดจากเงินในพอร์ต หักฝาก/ถอน) กราฟกำไรสะสม ปฏิทินกำไรรายวัน กำไรรายเดือน
- **ไม้ทั้งหมด**: ทุกไม้เป็นกล่องบนกราฟแท่งเทียน 15m / 1H / 4H / 1D เห็น SL, TP, จุดที่ราคาเคยวิ่งไปไกลสุด (MFE) กดไม้ไหนกราฟสลับไปสินค้านั้นเอง
- **สถิติ**: ตัวเลขครบแบบรายงาน MT5 (Profit Factor, Sharpe, Sortino, Max DD, Run-up, Swap, ค่าคอม ฯลฯ) **กดทุกแถวได้** เพื่อดูว่าตัวเลขนั้นมาจากไม้ไหน ค่าเฉลี่ยต่อวัน/สัปดาห์/เดือน/ไตรมาส แยกตามสินค้า Buy เทียบ Sell ช่วงเวลา MFE/MAE
- **วินัย**: ตั้งกฎของตัวเอง (lot สูงสุด, แก้มือหลังแพ้, เติมไม้สวนทาง, ไม่ตัดขาดทุน) แล้วดูว่าไม้ผิดกฎทำเงินหรือเสียเงินเท่าไหร่
- **เลือกบัญชี / สินค้า / ช่วงเวลา** ได้ที่หัวเว็บ (1 / 3 / 6 / 12 เดือนแบบเดือนปฏิทิน เลื่อนย้อนหลังได้ หรือเลือกวันที่เอง)
- **ซ่อนยอดเงิน** แสดงเป็น % แทน ไว้แคปให้คนอื่นดู · **Export รูป** สรุปผลขนาดโพสต์
- **มือถือ**: ขึ้นเว็บส่วนตัวบน Cloudflare Pages แบบมีรหัสผ่าน (ไม่บังคับ)

### สิ่งที่ต้องมี
- Windows ที่ลง **MetaTrader 5** และ login บัญชีไว้ (ไลบรารี Python ของ MT5 ใช้ได้บน Windows เท่านั้น)
- **Python 3.10 ขึ้นไป** (ตอนลงติ๊ก "Add python.exe to PATH")

### ติดตั้ง (ครั้งแรก)
1. ดาวน์โหลดโปรเจกต์นี้ (Code → Download ZIP) แล้วแตกไฟล์
2. เปิด MetaTrader 5 แล้ว login บัญชีที่เทรด (ติ๊ก **Save password**)
3. ดับเบิลคลิก **`setup.bat`** มันจะลงไลบรารี ถามบัญชีที่จะดึง แล้วเปิดแอปให้

หลายบัญชี: login ทุกบัญชีใน MT5 สักครั้ง (ติ๊ก Save password) แล้วใส่เลขบัญชีตอน setup โปรแกรมจะสลับบัญชีให้เองตอนดึงข้อมูล แล้วสลับกลับ ไม่เก็บรหัสผ่าน

### ใช้งาน
ดับเบิลคลิก **`open_v4.bat`** เปิดแอปทันทีด้วยข้อมูลรอบก่อน แล้วดึงข้อมูลใหม่ข้างหลัง เสร็จแล้วหน้าเว็บโหลดใหม่เอง

- ดึงใหม่ทั้งหมด: `python build.py --full`
- บัญชีที่ปิดแล้ว (เงิน 0 ไม่มีไม้เปิด) เก็บไว้ใน `cache/` ไม่ต้องดึงซ้ำ
- อยากให้อัปเดตเองทุกวัน: ตั้ง Task Scheduler ให้รัน `python build.py` ตามเวลาที่ต้องการ

### `config.json`
`setup.bat` สร้างให้ แก้เองได้
| ช่อง | ความหมาย |
|---|---|
| `accounts` | รายการบัญชี `{"login": 123, "server": "Broker-Server", "name": "ชื่อเล่น"}` · `"cash_only": true` = บัญชีพักเงิน (ไม่มีไม้) · `"broker": "xm"` = บังคับโปรไฟล์โบรก · `"phase": 1` = ใช้เทียบพัฒนาการหลายช่วง |
| `utc_offset` | เวลาที่แสดง เช่น ไทย = `7` |
| `max_lot` | lot สูงสุดต่อไม้ เกินนี้ = ผิดกฎ (แก้ทีหลังในหน้าตั้งค่าของแอปก็ได้) |
| `web` | (ไม่บังคับ) ขึ้นเว็บส่วนตัว ดูหัวข้อด้านล่าง |

### ขึ้นเว็บดูบนมือถือ (ไม่บังคับ)
ต้องมีบัญชี Cloudflare (ฟรี) และ `npx wrangler login` สักครั้ง แล้วใส่ใน config.json:
```json
"web": {"project": "trade-replay", "branch": "preview", "password": "ตั้งรหัสเอง"}
```
ทุกครั้งที่ `build.py` เสร็จจะอัปโหลดให้เอง (หรือรัน `python deploy_web.py`) · `branch` = `main` คือเว็บหลัก อื่นๆ = ลิงก์ preview

### โบรก
- ทุกโบรกที่ใช้ MT5 ใช้ได้ ฝาก/ถอนดูจากรายการ balance ของ MT5
- **XM** มีของเพิ่ม (รู้จักจากชื่อ server เอง): แยกช่องทางฝาก/ถอน (ธนาคาร/คริปโต) ลำดับถอนคืนช่องทาง เงินรางวัล การล้างยอดติดลบ และนำเข้าบัญชีเก่าที่ login ไม่ได้แล้วจาก Tax Report: `python import_taxreport.py <โฟลเดอร์ที่มี taxReport_*.html>` แล้วใส่บัญชีนั้นใน config พร้อม `"source": "taxreport"`
- ชื่อ symbol ต่างกันแต่ละโบรก/บัญชี (GOLD#, XAUUSDm, US500Cash#) รวมเป็นสินค้าเดียวกันให้เอง

### ความเป็นส่วนตัว
ข้อมูลอยู่ในเครื่องคุณทั้งหมด ไม่ส่งไปไหน ยกเว้นตั้ง `web` เอง (ขึ้น Cloudflare ของคุณเอง มีรหัสผ่าน) · `config.json`, `data.js`, `cache/`, `sl_log.json` อยู่ใน `.gitignore`

---

## English

### Features
- **Summary**: real P/L (from equity, net of deposits/withdrawals), equity curve, daily P/L calendar, monthly bars
- **All trades**: every trade drawn as a box on 15m / 1H / 4H / 1D candles with SL, TP and MFE; picking a trade switches the chart to its symbol
- **Statistics**: the full MT5 report set (Profit Factor, Sharpe, Sortino, Max DD, run-up, swap, commission…), **every row is clickable** to see which trades drive it; per-day/week/month/quarter averages, per-symbol breakdown, Buy vs Sell, sessions, MFE/MAE
- **Discipline**: set your own rules (max lot, revenge trades, averaging down, no stop loss) and see what rule-breaking trades cost you
- Account / symbol / period pickers (calendar months with back/forward, or a custom range), hide-money mode, PNG export
- Optional password-protected mobile site on Cloudflare Pages

### Requirements
Windows with **MetaTrader 5** logged in (the MT5 Python API is Windows-only) and **Python 3.10+**.

### Install
1. Download this repo (Code → Download ZIP) and unzip it
2. Open MetaTrader 5 and log in to your trading account (tick **Save password**)
3. Double-click **`setup.bat`** – it installs the libraries, asks which accounts to track, then opens the app

### Use
Double-click **`open_v4.bat`**: opens instantly with the last data and refreshes in the background. `python build.py --full` re-pulls everything. Schedule `python build.py` in Task Scheduler for automatic updates.

### Brokers
Any MT5 broker works (deposits/withdrawals come from MT5 balance deals). **XM** accounts get extras automatically (detected from the server name): deposit/withdrawal channels, withdrawal-order planning, bonus and negative-balance-reset handling, and importing archived accounts from XM Tax Report HTML files (`python import_taxreport.py <folder>`). Broker-specific symbol names (GOLD#, XAUUSDm, US500Cash#) are merged into one asset.

### Privacy
Everything stays on your PC unless you configure `web` yourself. `config.json`, `data.js`, `cache/` and `sl_log.json` are git-ignored.
