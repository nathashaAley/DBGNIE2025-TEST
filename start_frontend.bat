@echo off
echo ==========================================
echo Starting React Frontend Server
echo ==========================================

cd /d "%~dp0frontend"

echo Current directory: %cd%
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org
    pause
    exit /b 1
)

REM Check if npm is installed
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: npm is not installed or not in PATH
    pause
    exit /b 1
)

echo Installing React packages...
npm install

echo.
echo ==========================================
echo Starting React development server...
echo Frontend will be available at: http://localhost:3000
echo ==========================================
echo.

npm start

echo.
echo Server stopped. Press any key to exit...
pause