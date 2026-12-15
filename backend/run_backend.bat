@echo off
rem Keeps the Visionix API running. Restarts it after any exit, logs to backend\logs.
cd /d "%~dp0"
if not exist logs mkdir logs
set PYTHONIOENCODING=utf-8
:loop
echo [%date% %time%] starting API>> logs\backend.log
venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 >> logs\backend.log 2>&1
echo [%date% %time%] API exited with code %errorlevel%, restarting in 10 s>> logs\backend.log
timeout /t 10 /nobreak >nul
goto loop
