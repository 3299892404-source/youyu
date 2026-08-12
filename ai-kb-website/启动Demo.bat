@echo off
rem YOUYU website launcher - locked to port 3000
cd /d "%~dp0"

rem Kill any process already occupying port 3000
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>&1

echo ============================================
echo  YOUYU website starting on port 3000
echo  Open in browser: http://localhost:3000
echo  Close this window to stop the server
echo ============================================
"C:\Users\R\AppData\Local\Programs\kimi-desktop\resources\resources\runtime\npm.cmd" run dev -- -p 3000
pause
