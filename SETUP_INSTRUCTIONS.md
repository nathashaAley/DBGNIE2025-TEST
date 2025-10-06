# DBGNIE Setup Instructions

## Prerequisites
- Node.js (v14 or higher)
- Python (v3.8 or higher)
- pip (Python package manager)

## Quick Setup

### Frontend Setup
```bash
cd frontend
npm install
npm start
```

### Backend Setup
```bash
cd backend
# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run Django server
python manage.py runserver
```

## Alternative Startup Scripts
You can also use the provided startup scripts:
- `start_frontend.bat` (Windows) / `start_frontend.sh` (Linux/Mac)
- `start_backend.bat` (Windows) / `start_backend.sh` (Linux/Mac)

## Project Structure
- `frontend/` - React.js frontend application
- `backend/` - Django backend API
- `backend/downloaded_ldts/` - Generated LDT files (auto-created when needed)

## Notes
- The `node_modules/` and `venv/` directories are not included in the repository to reduce size
- Run the setup commands above to recreate these directories
- The application will work exactly the same after running the setup commands