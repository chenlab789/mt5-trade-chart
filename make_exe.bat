@echo off
chcp 65001 >nul
rem สร้าง dist\TradeReplay\TradeReplay.exe (แบบโฟลเดอร์ เปิดเร็ว ไม่ต้องแตกไฟล์ทุกครั้ง) + dist\TradeReplay-win.zip ไว้แจก
cd /d "%~dp0"
python -m pip install -q pyinstaller pywebview -r requirements.txt || (echo pip install failed & pause & exit /b 1)
python -m PyInstaller --noconfirm --onedir --windowed --name TradeReplay --icon "%~dp0icon.ico" ^
  --add-data "%~dp0v4;v4" --add-data "%~dp0build.py;." --add-data "%~dp0common.py;." --add-data "%~dp0deploy_web.py;." --add-data "%~dp0cloud\_middleware.js;cloud" --add-data "%~dp0cloud\api_live.js;cloud" --add-data "%~dp0icon.png;." ^
  --hidden-import MetaTrader5 --hidden-import numpy --hidden-import calendar --hidden-import statistics --hidden-import atexit --hidden-import ctypes --collect-all webview --hidden-import clr ^
  --workpath "%TEMP%\tr_pyi" --specpath "%TEMP%\tr_pyi" --distpath dist app.py
powershell -NoProfile -Command "Compress-Archive -Path dist\TradeReplay -DestinationPath dist\TradeReplay-win.zip -Force"
echo.
echo เสร็จ: dist\TradeReplay\TradeReplay.exe  (แจก: dist\TradeReplay-win.zip)
pause
