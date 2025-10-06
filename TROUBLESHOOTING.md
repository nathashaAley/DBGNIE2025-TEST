# Troubleshooting Guide

## Common Issues and Solutions

### 1. "localhost refused to connect" Error

**Cause**: The servers are not running.

**Solution**:
1. Make sure both backend and frontend servers are running
2. Check if the servers started successfully without errors
3. Verify the correct ports are being used (8000 for backend, 3000 for frontend)

### 2. Python/Django Issues

**"python is not recognized"**:
- Install Python 3.8+ from https://python.org
- During installation, check "Add Python to PATH"
- Restart Command Prompt after installation

**"pip is not recognized"**:
- Python installation should include pip
- If missing, run: `python -m ensurepip --upgrade`

**Virtual environment errors**:
- Make sure you're running Command Prompt as Administrator
- Try: `python -m pip install --upgrade pip`

**Django migration errors**:
- Delete the `db.sqlite3` file and `migrations` folder
- Run: `python manage.py makemigrations authentication`
- Then: `python manage.py migrate`

### 3. Node.js/React Issues

**"node is not recognized"**:
- Install Node.js from https://nodejs.org (LTS version)
- Restart Command Prompt after installation

**npm install errors**:
- Clear npm cache: `npm cache clean --force`
- Delete `node_modules` folder and `package-lock.json`
- Run `npm install` again

**Port 3000 already in use**:
- Kill existing process: `taskkill /f /im node.exe`
- Or use different port: `npm start -- --port 3001`

### 4. CORS Errors

**"Access to fetch at 'http://localhost:8000' from origin 'http://localhost:3000' has been blocked by CORS policy"**:
- Make sure Django server is running
- Check CORS settings in Django settings.py
- Ensure `corsheaders` is installed

### 5. Database Issues

**"no such table" errors**:
- Run migrations: `python manage.py migrate`
- If still errors, delete `db.sqlite3` and run migrations again

### 6. Authentication Issues

**Login not working**:
- Check if backend server is running on port 8000
- Verify API endpoints are accessible: http://localhost:8000/api/auth/login/
- Check browser console for JavaScript errors

## Manual Installation Steps

### Backend
```cmd
cd "C:\Users\NathashaAleyamma\OneDrive - GapBlue Software Labs Pvt Ltd\Documents\DBGNIE2025\backend"
python -m venv venv
venv\Scripts\activate
pip install django djangorestframework djangorestframework-simplejwt django-cors-headers
python manage.py makemigrations authentication
python manage.py migrate
python manage.py runserver
```

### Frontend
```cmd
cd "C:\Users\NathashaAleyamma\OneDrive - GapBlue Software Labs Pvt Ltd\Documents\DBGNIE2025\frontend"
npm install
npm start
```

## Quick Test

### Test Backend
Visit: http://localhost:8000/admin
- Should show Django admin login page

### Test Frontend
Visit: http://localhost:3000
- Should show the login page

### Test API
Visit: http://localhost:8000/api/auth/login/
- Should show: "Method "GET" not allowed"

## Getting Help

1. Check the error messages carefully
2. Try running commands manually in Command Prompt
3. Make sure both Python and Node.js are properly installed
4. Restart your computer if PATH issues persist

## Creating a Test User

1. Start backend server
2. Run: `python manage.py createsuperuser`
3. Follow prompts to create admin user
4. Visit: http://localhost:8000/admin to login
5. Create regular users from admin panel