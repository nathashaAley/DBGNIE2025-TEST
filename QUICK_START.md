# Quick Start Guide - DB Monitoring Tool

## Option 1: Windows (Recommended)

### Start Backend (Django)
1. Open Command Prompt or PowerShell
2. Navigate to your project folder:
   ```
   cd "C:\Users\NathashaAleyamma\OneDrive - GapBlue Software Labs Pvt Ltd\Documents\DBGNIE2025"
   ```
3. Run the backend startup script:
   ```
   start_backend.bat
   ```

### Start Frontend (React)
1. Open another Command Prompt or PowerShell window
2. Navigate to your project folder:
   ```
   cd "C:\Users\NathashaAleyamma\OneDrive - GapBlue Software Labs Pvt Ltd\Documents\DBGNIE2025"
   ```
3. Run the frontend startup script:
   ```
   start_frontend.bat
   ```

## Option 2: Manual Setup

### Backend Setup
1. Open terminal in backend folder
2. Create virtual environment:
   ```
   python -m venv venv
   ```
3. Activate virtual environment:
   ```
   venv\Scripts\activate  # Windows
   source venv/bin/activate  # Linux/Mac
   ```
4. Install requirements:
   ```
   pip install -r requirements.txt
   ```
5. Run migrations:
   ```
   python manage.py makemigrations
   python manage.py migrate
   ```
6. Create superuser (optional):
   ```
   python manage.py createsuperuser
   ```
7. Start server:
   ```
   python manage.py runserver
   ```

### Frontend Setup
1. Open terminal in frontend folder
2. Install packages:
   ```
   npm install
   ```
3. Start development server:
   ```
   npm start
   ```

## Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **Admin Panel**: http://localhost:8000/admin

## Default Test User

You can create a test user through the registration form or admin panel.

## Troubleshooting

### Common Issues:
1. **Port already in use**: Change ports in settings
2. **Python/Node not found**: Install Python 3.8+ and Node.js 16+
3. **Permission errors**: Run as administrator
4. **Package installation fails**: Check internet connection

### Support
If you encounter any issues, check the main README.md file for detailed setup instructions.