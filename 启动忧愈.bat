@echo off
rem YOUYU all-in-one launcher: backend + app + website
rem Move-proof: uses paths relative to this file's location
cd /d "%~dp0"

rem Clean old processes on our ports
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3002 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>&1

set NPM="C:\Users\R\AppData\Local\Programs\kimi-desktop\resources\resources\runtime\npm.cmd"

echo Starting YOUYU Backend  - http://localhost:8000/docs
start "YOUYU Backend" cmd /k "%~dp0companion\backend\start_server.bat"
timeout /t 3 /nobreak >nul

echo Starting YOUYU App      - http://localhost:3002
start "YOUYU App" cmd /k "cd /d %~dp0companion\frontend && %NPM% run dev"

echo Starting YOUYU Website  - http://localhost:3000
start "YOUYU Website" cmd /k "cd /d %~dp0ai-kb-website && %NPM% run dev -- -p 3000"

echo.
echo ============================================
echo  All 3 services starting in new windows:
echo   App     http://localhost:3002  (main)
echo   Website http://localhost:3000
echo   API     http://localhost:8000/docs
echo  Close those windows to stop services.
echo ============================================
timeout /t 8 >nul
start http://localhost:3002
