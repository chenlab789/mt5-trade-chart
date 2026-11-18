# Trade Replay

ดึงประวัติเทรดทั้งหมดจาก MetaTrader 5 มาดูย้อนบนกราฟแท่งเทียน พร้อมสถิติ วินัย และเงินเข้า-ออก ให้รู้ว่าเทรดดีตรงไหน รั่วตรงไหน ใช้ได้ทุกสินค้า (ทอง เงิน คริปโต ดัชนี ค่าเงิน) และหลายบัญชีพร้อมกัน

Replay your whole MetaTrader 5 history on candlestick charts, with statistics, discipline checks and cash-flow tracking. Works with any symbol (gold, silver, crypto, indices, FX) and many accounts at once.

[ภาษาไทย](#ภาษาไทย) · [English](#english)

![Trade Replay summary](docs/summary-en.png)

<sub>ภาพทั้งหมดใช้ข้อมูลตัวอย่าง (บัญชี demo บนราคาทองจริง) · Screenshots use sample data on real gold prices.</sub>

---

## ภาษาไทย

### ทำอะไรได้บ้าง
- **สรุป**: กำไรจริง (คิดจากเงินในพอร์ต หักฝาก/ถอน) กราฟกำไรสะสม ปฏิทินกำไรรายวัน กำไรรายเดือน
- **ไม้ทั้งหมด**: ทุกไม้เป็นกล่องบนกราฟแท่งเทียน 15m / 1H / 4H / 1D เห็น SL, TP, จุดที่ราคาเคยวิ่งไปไกลสุด (MFE) กดไม้ไหนกราฟสลับไปสินค้านั้นเอง
- **สถิติ**: ตัวเลขครบแบบรายงาน MT5 (Profit Factor, Sharpe, Sortino, Max DD, Run-up, Swap, ค่าคอม ฯลฯ) **กดทุกแถวได้** เพื่อดูว่าตัวเลขนั้นมาจากไม้ไหน ค่าเฉลี่ยต่อวัน/สัปดาห์/เดือน/ไตรมาส แยกตามสินค้า Buy เทียบ Sell ช่วงเวลา MFE/MAE
- **วินัย**: ตั้งกฎของตัวเอง (lot สูงสุด, แก้มือหลังแพ้, เติมไม้สวนทาง, ไม่ตัดขาดทุน) แล้วดูว่าไม้ผิดกฎทำเงินหรือเสียเงินเท่าไหร่
- **เลือกบัญชี / สินค้า / ช่วงเวลา** ได้ที่หัวเว็บ (1 / 3 / 6 / 12 เดือนแบบเดือนปฏิทิน เลื่อนย้อนหลังได้ หรือเลือกวันที่เอง)
- **ซ่อนยอดเงิน** แสดงเป็น % แทน ไว้แคปให้คนอื่นดู · **Export รูป** สรุปผลขนาดโพสต์
- **ไม้ที่เปิดอยู่แบบสด**: ยอดลอย ต้นทุนเฉลี่ย ถ้าโดน SL หมดเสียเท่าไหร่ อัปเดตทุกวินาทีจาก MT5 (ตั้งบัญชีที่ดึงสดในหน้าตั้งค่า ไม่สลับบัญชีให้)
- **ซ่อนหน้าต่าง MT5** ตอนเปิดโปรแกรม (MT5 ยังทำงานข้างหลัง ปิดโปรแกรมแล้วโผล่กลับ)
- **ภาษาไทย / English** เลือกได้ในหน้าตั้งค่า
- **มือถือ**: ขึ้นเว็บส่วนตัวบน Cloudflare Pages แบบมีรหัสผ่าน (ไม่บังคับ)

| สรุป + ไม้ที่เปิดอยู่ | ไม้ทั้งหมดบนกราฟ |
|---|---|
| ![สรุป](docs/summary-th.png) | ![ไม้ทั้งหมด](docs/trades-th.png) |
| **สถิติแบบรายงาน MT5** | **วินัย** |
| ![สถิติ](docs/stats-th.png) | ![วินัย](docs/discipline-th.png) |
| **ไม้ที่เปิดอยู่** | **ปฏิทินกำไรรายวัน** |
| ![ไม้ที่เปิดอยู่](docs/open-trades-th.png) | ![ปฏิทิน](docs/calendar-th.png) |

### สิ่งที่ต้องมี
- คอม **Windows** ที่ลงโปรแกรม **MetaTrader 5** (MT4 และแอปมือถือใช้ไม่ได้)

### ติดตั้ง (ไม่ต้องลงอะไรเพิ่ม)
1. ดาวน์โหลด **`TradeReplay-win.zip`** จากหน้า [Releases](../../releases) แล้วแตกไฟล์ไว้ที่ไหนก็ได้ (ทั้งโฟลเดอร์ `TradeReplay`)
2. เปิด MetaTrader 5 แล้ว login บัญชีที่เทรด (ติ๊ก **Save password**)
3. ดับเบิลคลิก `TradeReplay.exe` ในโฟลเดอร์นั้น → หน้า "เริ่มต้นใช้งาน" พาทำ 3 ขั้น: เช็คการเชื่อมต่อ MT5 → ติ๊กบัญชีที่โปรแกรมสแกนเจอใน MT5 → กด "ดึงข้อมูลเลย" เสร็จแล้วพาเข้าหน้าสรุปเอง

> Windows อาจขึ้น "Windows protected your PC" เพราะโปรแกรมยังไม่ได้ซื้อใบรับรอง กด **More info → Run anyway** (ตัวโปรแกรมอ่านข้อมูลอย่างเดียว ไม่ส่งอะไรออกนอกเครื่อง โค้ดทั้งหมดอยู่ใน repo นี้)

หลายบัญชี: โปรแกรมสแกนหาทุกบัญชีที่ MT5 เครื่องนั้นเคย login ให้ติ๊กเลือก (บัญชีที่ไม่เจอ: login ใน MT5 + ติ๊ก Save password แล้วกดสแกนใหม่) ตอนดึงข้อมูลโปรแกรมสลับบัญชีให้เองแล้วสลับกลับ ไม่เก็บรหัสผ่าน

### ใช้งาน
- ดับเบิลคลิก **Trade Replay** — เห็นข้อมูลรอบก่อนทันที แล้วดึงข้อมูลใหม่ข้างหลัง หน้าจออัปเดตเองเมื่อเสร็จ
- เพิ่ม/ลบบัญชี, ดึงใหม่ทั้งหมด, บัญชีที่ดึงสด, ซ่อน MT5, ภาษา, เขตเวลา: ⚙ → บัญชี · ดึงข้อมูลใหม่
- ข้อมูลเก็บที่ `%LOCALAPPDATA%\TradeReplay` · คู่มือในแอป: ⚙ → วิธีใช้

### สำหรับนักพัฒนา (รันจากโค้ด)
ต้องมี Python 3.10+ → `pip install -r requirements.txt` → `python app.py` (ข้อมูลอยู่ในโฟลเดอร์โปรเจกต์) · สร้าง .exe: `make_exe.bat` → `dist\TradeReplay\TradeReplay.exe` + `dist\TradeReplay-win.zip` · ทางเก่าแบบหน้าจอดำ: `setup.bat` / `open_v4.bat` / `python build.py --full`

### `config.json`
โปรแกรมสร้างให้ (อยู่ในโฟลเดอร์ข้อมูล) แก้เองได้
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


## ข้อควรรู้
- **รองรับเต็มที่เฉพาะโบรก XM** ตอนนี้ — โบรกอื่นที่ใช้ MT5 ดึงไม้/สถิติได้ แต่ยอดฝาก/ถอน/โบนัสอาจแยกไม่ถูก
- เปิดครั้งแรก Windows อาจขึ้น "Windows protected your PC" (โปรแกรมยังไม่มีใบรับรองผู้พัฒนา) → **More info → Run anyway**
- บัญชีหลายสกุลเงิน: แสดงตามสกุลของแต่ละบัญชี · "ทุกบัญชีรวมกัน" รวมเฉพาะสกุลหลัก
- ใช้ EA อยู่ + หลายบัญชี: ปิด "ดึงข้อมูลทุกครั้งที่เปิดโปรแกรม" (ตอนดึงต้องสลับบัญชีใน MT5)
- ลบโปรแกรม: ตั้งค่า → "ลบโปรแกรมออกจากเครื่อง" (ลบข้อมูล + ตัวอัปเดตอัตโนมัติ + exe)
- ไม่ส่งข้อมูลพอร์ตออกนอกเครื่อง · ต่อเน็ตแค่เช็คเวอร์ชันใหม่จาก GitHub Releases · ฟอนต์/ไลบรารีกราฟอยู่ในตัวโปรแกรม

## English

### Features
- **Summary**: real P/L (from equity, net of deposits/withdrawals), equity curve, daily P/L calendar, monthly bars
- **All trades**: every trade drawn as a box on 15m / 1H / 4H / 1D candles with SL, TP and MFE; picking a trade switches the chart to its symbol
- **Statistics**: the full MT5 report set (Profit Factor, Sharpe, Sortino, Max DD, run-up, swap, commission…), **every row is clickable** to see which trades drive it; per-day/week/month/quarter averages, per-symbol breakdown, Buy vs Sell, sessions, MFE/MAE
- **Discipline**: set your own rules (max lot, revenge trades, averaging down, no stop loss) and see what rule-breaking trades cost you
- Account / symbol / period pickers (calendar months with back/forward, or a custom range), hide-money mode, PNG export
- **Live open trades**: floating P/L, average cost and the loss if every SL hits, updated every second from MT5 (pick the live account in Settings; the app never switches accounts for it)
- **Hide the MT5 window** while the app is open (MT5 keeps running; it comes back when you close the app)
- **Thai / English** UI, switch in Settings
- Optional password-protected mobile site on Cloudflare Pages

| Summary + open trades | Every trade on the chart |
|---|---|
| ![Summary](docs/summary-en.png) | ![All trades](docs/trades-en.png) |
| **MT5-style statistics** | **Discipline** |
| ![Stats](docs/stats-en.png) | ![Discipline](docs/discipline-en.png) |
| **Open trades** | **Daily P/L calendar** |
| ![Open trades](docs/open-trades-en.png) | ![Calendar](docs/calendar-en.png) |

### Requirements
A **Windows** PC with **MetaTrader 5** (MT4 and the mobile apps are not supported).

### Install (nothing else needed)
1. Download **`TradeReplay-win.zip`** from [Releases](../../releases) and unzip it anywhere (keep the whole `TradeReplay` folder)
2. Open MetaTrader 5 and log in (tick **Save password**)
3. Double-click `TradeReplay.exe` – the "Get started" page walks you through 3 steps: MT5 connection check → tick the accounts it found in MT5 → "Pull data", then opens your summary

Windows SmartScreen may warn because the app is unsigned: **More info → Run anyway**. The app is read-only and never sends data off your PC.

### Use
Double-click Trade Replay: it opens instantly with your last data and refreshes in the background. Accounts, full refresh, daily auto-update and timezone live under ⚙ → Accounts. Data is stored in `%LOCALAPPDATA%\TradeReplay`.
Developers: `pip install -r requirements.txt`, `python app.py`; build the exe with `make_exe.bat`.

### Brokers
Any MT5 broker works (deposits/withdrawals come from MT5 balance deals). **XM** accounts get extras automatically (detected from the server name): deposit/withdrawal channels, withdrawal-order planning, bonus and negative-balance-reset handling, and importing archived accounts from XM Tax Report HTML files (`python import_taxreport.py <folder>`). Broker-specific symbol names (GOLD#, XAUUSDm, US500Cash#) are merged into one asset.

### Privacy
Everything stays on your PC unless you configure `web` yourself. `config.json`, `data.js`, `cache/` and `sl_log.json` are git-ignored.
