@echo off
cd /d "%~dp0"
title Backend Academy
echo Open http://127.0.0.1:8360/ in your browser. Keep this window open.
py -3 -V >nul 2>&1
if not errorlevel 1 (
  py -3 scripts\start.py
  goto finish
)
python -V >nul 2>&1
if not errorlevel 1 (
  python scripts\start.py
  goto finish
)
wsl.exe python3 scripts/start.py
:finish
pause
