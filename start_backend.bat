@echo off
echo ==========================================
echo Starting Django Backend Server
echo ==========================================

cd /d "%~dp0backend"

echo Current directory: %cd%
echo.

REM Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ from https://python.org
    pause
    exit /b 1
)

echo Creating virtual environment...
python -m venv venv
if %errorlevel% neq 0 (
    echo ERROR: Failed to create virtual environment
    pause
    exit /b 1
)

echo Activating virtual environment...
call venv\Scripts\activate
if %errorlevel% neq 0 (
    echo ERROR: Failed to activate virtual environment
    pause
    exit /b 1
)

echo Installing Django packages...
pip install django
pip install djangorestframework
pip install djangorestframework-simplejwt
pip install django-cors-headers
pip install python-decouple
pip install psycopg2-binary
pip install django-ratelimit

echo.
echo Running database migrations...
python manage.py makemigrations authentication
python manage.py migrate

echo.
echo ==========================================
echo Starting Django server...
echo Backend will be available at: http://localhost:8000
echo Admin panel at: http://localhost:8000/admin
echo ==========================================
echo.

python manage.py runserver

echo.
echo Server stopped. Press any key to exit...
pause