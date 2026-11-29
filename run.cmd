@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found on PATH.
  echo Open index.html in Chrome or Edge, or install Python 3 to use localhost.
  exit /b 1
)
echo Before the Queue is starting at http://127.0.0.1:3000
echo Open that address in Chrome or Edge. Press Ctrl+C here to stop the server.
python -m http.server 3000 --bind 127.0.0.1
