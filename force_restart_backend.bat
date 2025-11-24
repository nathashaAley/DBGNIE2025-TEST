@echo off
echo ==========================================
echo FORCE RESTARTING Django Backend
echo ==========================================

REM Kill any running Python processes
echo Killing existing Python processes...
taskkill /F /IM python.exe 2>nul
timeout /t 2 >nul

REM Clear Python cache
echo Clearing Python cache...
cd backend
for /d /r %%d in (__pycache__) do @if exist "%%d" rd /s /q "%%d"
del /s /q *.pyc 2>nul

REM Start fresh
echo Starting backend...
cd ..
call start_backend.bat
