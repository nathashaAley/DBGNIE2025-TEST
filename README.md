# DB Monitoring Tool - Production Login System

A production-ready authentication system for database monitoring tool built with Django REST Framework and React.

## Features

### Backend (Django)
- **JWT Authentication**: Secure token-based authentication
- **Rate Limiting**: Protection against brute force attacks
- **Session Management**: Track user sessions and activities
- **Role-Based Access**: Admin, DBA, and User roles
- **Security Features**: CSRF protection, secure headers, password validation
- **User Management**: Registration, login, logout, profile management

### Frontend (React)
- **Modern UI**: Professional login interface with animations
- **Form Validation**: Real-time validation with error handling
- **Responsive Design**: Works on desktop and mobile devices
- **Token Management**: Automatic token refresh and storage
- **Protected Routes**: Role-based route protection
- **User Experience**: Loading states, toast notifications

## Project Structure

```
DBGNIE2025/
├── backend/
│   ├── db_monitoring_backend/
│   │   ├── __init__.py
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── authentication/
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── serializers.py
│   │   ├── urls.py
│   │   └── admin.py
│   ├── requirements.txt
│   ├── manage.py
│   └── .env
└── frontend/
    ├── src/
    │   ├── components/
    │   │   └── LoginForm.js
    │   ├── pages/
    │   │   ├── Login.js
    │   │   └── Dashboard.js
    │   ├── services/
    │   │   ├── api.js
    │   │   └── auth.js
    │   ├── utils/
    │   │   └── ProtectedRoute.js
    │   ├── App.js
    │   └── index.js
    ├── package.json
    └── .env
```

## Setup Instructions

### Backend Setup

1. **Install Python dependencies**:
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

2. **Configure environment variables**:
   - Update `.env` file with your settings
   - Change `SECRET_KEY` for production

3. **Run migrations**:
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   ```

4. **Create superuser**:
   ```bash
   python manage.py createsuperuser
   ```

5. **Start Django server**:
   ```bash
   python manage.py runserver
   ```

### Frontend Setup

1. **Install Node.js dependencies**:
   ```bash
   cd frontend
   npm install
   ```

2. **Start React development server**:
   ```bash
   npm start
   ```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000

## API Endpoints

### Authentication
- `POST /api/auth/login/` - User login
- `POST /api/auth/register/` - User registration
- `POST /api/auth/logout/` - User logout
- `GET /api/auth/profile/` - Get user profile
- `PUT /api/auth/profile/update/` - Update profile
- `POST /api/auth/password/change/` - Change password
- `GET /api/auth/sessions/` - Get user sessions
- `POST /api/auth/token/refresh/` - Refresh JWT token

## Security Features

### Backend Security
- JWT token authentication with refresh tokens
- Rate limiting (5 login attempts per minute)
- Password validation and hashing
- CSRF protection
- Secure headers (XSS, Content-Type, Frame options)
- Session tracking and monitoring

### Frontend Security
- Automatic token refresh
- Secure token storage
- Protected routes
- Form validation and sanitization
- Error handling without exposing sensitive data

## User Roles

- **Admin**: Full system access
- **DBA**: Database administration access
- **User**: Basic monitoring access

## Production Considerations

1. **Environment Variables**: Set production values in `.env`
2. **Database**: Configure PostgreSQL or MySQL for production
3. **Security**: 
   - Use HTTPS in production
   - Set strong SECRET_KEY
   - Configure CORS properly
   - Enable secure cookies
4. **Performance**: 
   - Enable caching
   - Use production build for React
   - Configure static file serving

## Development

To extend this system:

1. **Add new user fields**: Modify `User` model in `models.py`
2. **Add new endpoints**: Create views in `views.py` and add to `urls.py`
3. **Customize UI**: Modify React components in `src/components/`
4. **Add new pages**: Create components in `src/pages/`

## Testing

Run Django tests:
```bash
cd backend
python manage.py test
```

Run React tests:
```bash
cd frontend
npm test
```

## License

This project is for internal use at GapBlue Software Labs.