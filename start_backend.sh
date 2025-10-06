#!/bin/bash

# Navigate to backend directory
cd "$(dirname "$0")/backend"

echo "Setting up Django backend..."

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install requirements
echo "Installing Python packages..."
pip install -r requirements.txt

# Run migrations
echo "Running database migrations..."
python manage.py makemigrations
python manage.py migrate

# Create superuser (optional)
echo "To create a superuser, run: python manage.py createsuperuser"

# Start Django server
echo "Starting Django server on http://localhost:8000..."
python manage.py runserver