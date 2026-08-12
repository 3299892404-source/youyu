@echo off
rem WarmIsle backend launcher - locked to port 8000
cd /d "%~dp0"

rem Kill any process already occupying port 8000
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>&1

echo ============================================
echo  WarmIsle backend starting on port 8000
echo  API docs: http://localhost:8000/docs
echo  Close this window to stop the server
echo ============================================
"%~dp0.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
