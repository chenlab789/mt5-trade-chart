@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Trade Replay - first-run setup: install Python libraries, then ask for your MT5 accounts
where python >nul 2>nul || (
  echo ไม่เจอ Python - ลง Python 3.10+ จาก https://www.python.org/downloads/ ^(ติ๊ก "Add python.exe to PATH"^) แล้วรันใหม่
  echo Python not found - install Python 3.10+ ^(tick "Add python.exe to PATH"^), then run this again.
  pause & exit /b 1
)
python -m pip install -q -r requirements.txt || (echo pip install failed & pause & exit /b 1)
python setup.py
pause
