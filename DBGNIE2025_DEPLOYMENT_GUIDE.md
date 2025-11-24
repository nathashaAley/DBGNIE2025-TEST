# DBGNIE2025 Deployment Guide

## Complete Deployment Documentation
**Server:** ussjc-devops02.invcorp.invensense.com
**Date:** November 3, 2025
**Application:** DBGNIE2025 - Database Monitoring Tool

---

## Table of Contents
1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Deployment Steps](#deployment-steps)
4. [Architecture](#architecture)
5. [Configuration Files](#configuration-files)
6. [Troubleshooting](#troubleshooting)

---

## Overview

DBGNIE2025 is a full-stack database monitoring tool with:
- **Frontend:** React application (production build)
- **Backend:** Django REST API with Gunicorn
- **Database:** SQLite3
- **Web Server:** Nginx (reverse proxy)
- **Oracle Client:** Instant Client 21.15

**Access URL:** http://ussjc-devops02.invcorp.invensense.com

---

## Prerequisites

### System Requirements
- **OS:** Oracle Linux 8/RHEL 8
- **User:** jenkins
- **Python:** 3.9+
- **Node.js:** 16+
- **Nginx:** 1.14+

### Dependencies Installed
```bash
# System packages
- python3, python3-pip, python3-devel
- nodejs, npm
- nginx
- gcc, make

# Python packages (in virtual environment)
- Django 4.2.7
- djangorestframework
- gunicorn
- cx-Oracle 8.3.0
- And all packages from requirements.txt

# Oracle Instant Client
- Using existing installation: /home/jenkins/AIDB/instantclient_21_15
```

---

## Deployment Steps

### 1. Transfer Application to Server

**From Windows laptop:**
```bash
# On Windows: Create tar archive
cd C:\Users\NathashaAleyamma\OneDrive - GapBlue Software Labs Pvt Ltd\Documents\DBGNIE2025
tar -czf DBGNIE2025.tar.gz DBGNIE2025/

# Transfer to server
scp DBGNIE2025.tar jenkins@ussjc-devops02.invcorp.invensense.com:/home/jenkins/DBGNIE2025/
```

**On Server:**
```bash
cd /home/jenkins/DBGNIE2025
tar -xzf DBGNIE2025.tar.gz
```

### 2. Fix Permissions

```bash
# Fix directory permissions (tar from Windows had read-only dirs)
sudo chmod -R u+w /home/jenkins/DBGNIE2025/DBGNIE2025
sudo chown -R jenkins:jenkins /home/jenkins/DBGNIE2025/

# Make parent directories executable for Nginx
sudo chmod +x /home/jenkins
sudo chmod +x /home/jenkins/DBGNIE2025
sudo chmod +x /home/jenkins/DBGNIE2025/DBGNIE2025
```

### 3. Backend Setup

#### 3.1 Create Python Virtual Environment
```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend

# Remove Windows venv if exists
sudo rm -rf venv

# Temporarily disable SELinux for venv creation
sudo setenforce 0

# Create new Linux venv
python3 -m venv venv

# Re-enable SELinux
sudo setenforce 1

# Activate virtual environment
source venv/bin/activate
```

#### 3.2 Install Python Dependencies
```bash
# Set Oracle environment variables
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH
export PATH=$ORACLE_HOME:$PATH

# Upgrade pip
pip install --upgrade pip

# Install dependencies
pip install -r requirements.txt

# Install Gunicorn
pip install gunicorn

# Test cx-Oracle installation
python -c "import cx_Oracle; print('cx_Oracle version:', cx_Oracle.version)"
```

#### 3.3 Configure Backend Environment

**Edit `.env` file:**
```bash
vi /home/jenkins/DBGNIE2025/DBGNIE2025/backend/.env
```

**Contents:**
```ini
DEBUG=False
SECRET_KEY=bkwnn84=71y42@7+9pe@zv8a&kof#7_&8nas#h7h=#*kxc^*!@
DATABASE_URL=sqlite:///db.sqlite3
ALLOWED_HOSTS=ussjc-devops02.invcorp.invensense.com,ussjc-devops02,localhost,127.0.0.1,0.0.0.0,*

USE_CONSOLE_EMAIL=False
EMAIL_HOST_USER=nathashaabygapblue@gmail.com
EMAIL_HOST_PASSWORD=ryulctpexiangnze
```

#### 3.4 Update Django Settings

**File:** `/home/jenkins/DBGNIE2025/DBGNIE2025/backend/db_monitoring_backend/settings.py`

**Key changes:**
```python
# Read ALLOWED_HOSTS from .env
ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1').split(',')

# Update CORS settings for production
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://ussjc-devops02.invcorp.invensense.com",
    "http://ussjc-devops02",
]
```

#### 3.5 Run Database Migrations
```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate

# Run migrations
python manage.py makemigrations
python manage.py migrate

# Collect static files
python manage.py collectstatic --noinput

# Fix database permissions
sudo chown jenkins:jenkins db.sqlite3
sudo chmod 664 db.sqlite3
```

**Note:** The database already contained users from Windows laptop deployment.

#### 3.6 Create Gunicorn Startup Script

**File:** `/home/jenkins/DBGNIE2025/DBGNIE2025/backend/start_gunicorn.sh`

```bash
cat > /home/jenkins/DBGNIE2025/DBGNIE2025/backend/start_gunicorn.sh << 'EOF'
#!/bin/bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH
export PATH=$ORACLE_HOME:$PATH
exec gunicorn --workers 3 --bind 127.0.0.1:8000 --timeout 120 db_monitoring_backend.wsgi:application
EOF

chmod +x /home/jenkins/DBGNIE2025/DBGNIE2025/backend/start_gunicorn.sh
```

#### 3.7 Create Systemd Service

**File:** `/etc/systemd/system/dbgnie-backend.service`

```bash
sudo tee /etc/systemd/system/dbgnie-backend.service > /dev/null << 'EOF'
[Unit]
Description=DBGNIE2025 Django Backend
After=network.target

[Service]
Type=simple
User=jenkins
Group=jenkins
WorkingDirectory=/home/jenkins/DBGNIE2025/DBGNIE2025/backend
ExecStart=/bin/bash /home/jenkins/DBGNIE2025/DBGNIE2025/backend/start_gunicorn.sh
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
```

**Enable and start service:**
```bash
sudo systemctl daemon-reload
sudo systemctl enable dbgnie-backend
sudo systemctl start dbgnie-backend
sudo systemctl status dbgnie-backend
```

### 4. Frontend Setup

#### 4.1 Install Node Dependencies

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend

# Remove Windows node_modules
rm -rf node_modules package-lock.json

# Install dependencies
npm install
```

#### 4.2 Configure Frontend Environment

**Edit `.env` file:**
```bash
cat > /home/jenkins/DBGNIE2025/DBGNIE2025/frontend/.env << 'EOF'
REACT_APP_API_URL=http://ussjc-devops02.invcorp.invensense.com
GENERATE_SOURCEMAP=false
EOF
```

#### 4.3 Build Production Bundle

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend

# Clear old build
rm -rf build

# Build production bundle
npm run build

# Fix permissions for Nginx
sudo chmod -R 755 build
```

### 5. Nginx Configuration

#### 5.1 Create Clean nginx.conf

**File:** `/etc/nginx/nginx.conf`

```bash
sudo tee /etc/nginx/nginx.conf > /dev/null << 'EOF'
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log;
pid /run/nginx.pid;

include /usr/share/nginx/modules/*.conf;

events {
    worker_connections 1024;
}

http {
    log_format  main  '$remote_addr - $remote_user [$time_local] "$request" '
                      '$status $body_bytes_sent "$http_referer" '
                      '"$http_user_agent" "$http_x_forwarded_for"';

    access_log  /var/log/nginx/access.log  main;

    sendfile            on;
    tcp_nopush          on;
    tcp_nodelay         on;
    keepalive_timeout   65;
    types_hash_max_size 4096;

    include             /etc/nginx/mime.types;
    default_type        application/octet-stream;

    # Load our custom configurations
    include /etc/nginx/conf.d/*.conf;
}
EOF
```

#### 5.2 Create Application Configuration

**File:** `/etc/nginx/conf.d/dbgnie.conf`

```bash
sudo tee /etc/nginx/conf.d/dbgnie.conf > /dev/null << 'EOF'
server {
    listen 80;
    server_name ussjc-devops02.invcorp.invensense.com ussjc-devops02;

    client_max_body_size 100M;

    # Frontend static files (JS, CSS, etc.) - MUST come before root location
    location /static/ {
        alias /home/jenkins/DBGNIE2025/DBGNIE2025/frontend/build/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Backend API - Proxy to Django
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300;
        proxy_connect_timeout 300;
    }

    # Django admin
    location /admin/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Django static files (admin CSS, etc.)
    location /django-static/ {
        alias /home/jenkins/DBGNIE2025/DBGNIE2025/backend/staticfiles/;
    }

    # Frontend - Serve React build (MUST be last)
    location / {
        root /home/jenkins/DBGNIE2025/DBGNIE2025/frontend/build;
        try_files $uri $uri/ /index.html;
    }
}
EOF
```

#### 5.3 Configure SELinux for Nginx

```bash
# Allow Nginx to connect to backend
sudo setsebool -P httpd_can_network_connect 1

# Allow Nginx to read user content
sudo setsebool -P httpd_read_user_content 1
```

#### 5.4 Test and Start Nginx

```bash
# Test configuration
sudo nginx -t

# Enable and start Nginx
sudo systemctl enable nginx
sudo systemctl start nginx
sudo systemctl status nginx
```

### 6. Firewall Configuration

```bash
# Note: Firewall was not running on this server
# If firewall is enabled, open HTTP port:
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --reload
```

---

## Architecture

### Application Stack

```
┌─────────────────────────────────────────┐
│         Browser (Any Device)            │
└──────────────┬──────────────────────────┘
               │ HTTP (Port 80)
               ▼
┌─────────────────────────────────────────┐
│    Nginx (Web Server & Reverse Proxy)   │
│  - Serves React Frontend (Static Files) │
│  - Proxies /api/ to Django Backend      │
└──────────────┬──────────────────────────┘
               │
               ├─── Static Files ──► /home/jenkins/.../frontend/build/
               │
               └─── API Requests ──► http://127.0.0.1:8000
                                     ▼
                    ┌─────────────────────────────┐
                    │  Gunicorn (WSGI Server)     │
                    │  - 3 Workers                │
                    │  - Port 8000 (localhost)    │
                    └──────────┬──────────────────┘
                               ▼
                    ┌─────────────────────────────┐
                    │   Django REST Framework     │
                    │   - Authentication (JWT)    │
                    │   - Database Monitoring API │
                    └──────────┬──────────────────┘
                               │
                    ┌──────────┴──────────┬──────────────┐
                    ▼                     ▼              ▼
            ┌──────────────┐    ┌──────────────┐  ┌──────────────┐
            │  SQLite DB   │    │ Oracle DBs   │  │  SSH/Remote  │
            │  (Users)     │    │ via cx_Oracle│  │  Servers     │
            └──────────────┘    └──────────────┘  └──────────────┘
```

### Directory Structure

```
/home/jenkins/DBGNIE2025/DBGNIE2025/
├── backend/
│   ├── venv/                          # Python virtual environment
│   ├── db_monitoring_backend/         # Django project
│   │   ├── settings.py               # Main settings
│   │   ├── urls.py
│   │   └── wsgi.py
│   ├── authentication/                # Auth app
│   ├── db.sqlite3                    # SQLite database
│   ├── staticfiles/                  # Collected Django static files
│   ├── .env                          # Environment variables
│   ├── manage.py
│   ├── requirements.txt
│   └── start_gunicorn.sh            # Startup script
└── frontend/
    ├── build/                        # Production build (served by Nginx)
    │   ├── static/
    │   │   ├── js/
    │   │   └── css/
    │   └── index.html
    ├── src/                          # Source code
    ├── package.json
    └── .env                          # Frontend environment
```

### Services

| Service | Purpose | Port | User | Auto-start |
|---------|---------|------|------|------------|
| dbgnie-backend | Django + Gunicorn | 8000 (localhost) | jenkins | Yes |
| nginx | Web server & reverse proxy | 80 | nginx | Yes |

---

## Configuration Files

### Backend Environment (.env)

**Location:** `/home/jenkins/DBGNIE2025/DBGNIE2025/backend/.env`

```ini
DEBUG=False
SECRET_KEY=<your-secret-key>
DATABASE_URL=sqlite:///db.sqlite3
ALLOWED_HOSTS=ussjc-devops02.invcorp.invensense.com,ussjc-devops02,localhost,127.0.0.1,0.0.0.0,*

USE_CONSOLE_EMAIL=False
EMAIL_HOST_USER=nathashaabygapblue@gmail.com
EMAIL_HOST_PASSWORD=<app-password>
```

### Frontend Environment (.env)

**Location:** `/home/jenkins/DBGNIE2025/DBGNIE2025/frontend/.env`

```ini
REACT_APP_API_URL=http://ussjc-devops02.invcorp.invensense.com
GENERATE_SOURCEMAP=false
```

### Key Django Settings

**Location:** `/home/jenkins/DBGNIE2025/DBGNIE2025/backend/db_monitoring_backend/settings.py`

```python
# Read from .env file
ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1').split(',')

# CORS Configuration
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://ussjc-devops02.invcorp.invensense.com",
    "http://ussjc-devops02",
]

CORS_ALLOW_CREDENTIALS = True
```

---

## Troubleshooting

### Backend Issues

**Service not starting:**
```bash
# Check logs
sudo journalctl -u dbgnie-backend -n 50 --no-pager

# Check syntax
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH
python manage.py check

# Test Gunicorn manually
./start_gunicorn.sh
```

**Database permission errors:**
```bash
sudo chown jenkins:jenkins db.sqlite3
sudo chmod 664 db.sqlite3
```

**Oracle connection errors:**
```bash
# Verify Oracle environment
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH
ls $ORACLE_HOME/libclntsh.so*
```

### Frontend Issues

**Blank page in browser:**
```bash
# Check Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Rebuild frontend
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend
rm -rf build
npm run build
sudo systemctl reload nginx
```

**Static files not loading:**
```bash
# Check permissions
ls -la /home/jenkins/DBGNIE2025/DBGNIE2025/frontend/build/
sudo chmod -R 755 /home/jenkins/DBGNIE2025/DBGNIE2025/frontend/build
```

### Nginx Issues

**Configuration test:**
```bash
sudo nginx -t
```

**Restart Nginx:**
```bash
sudo systemctl restart nginx
sudo systemctl status nginx
```

**Check logs:**
```bash
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log
```

### CORS Errors

If getting CORS errors in browser console:

1. Check CORS settings in `settings.py`
2. Ensure frontend domain is in `CORS_ALLOWED_ORIGINS`
3. Restart backend: `sudo systemctl restart dbgnie-backend`

### 400 Bad Request Errors

If login returns 400 error:

1. Check `ALLOWED_HOSTS` in settings.py
2. Verify `.env` has correct hostname
3. Restart backend after changes

---

## Users in Database

The following users were migrated from Windows laptop:

| Username | Email | Role | Status |
|----------|-------|------|--------|
| NABY | nathashaaby@gmail.com | DBA | Active |
| MUSHAH | muhammed.shah@tdk.com | User | Active |
| KABY | kesya2424@gmail.com | User | Active |
| anoop.vaikakkara@tdk.com | anoop.vaikakkara@tdk.com | User | Active |
| nathasha | nathashaabygapblue@gmail.com | Superuser | Active |

**Note:** Users login with their email address and password.

---

## Security Considerations

1. **SECRET_KEY:** Change to a strong, unique value in production
2. **Database:** SQLite is suitable for moderate traffic; consider PostgreSQL for high traffic
3. **HTTPS:** Consider adding SSL/TLS certificate for secure connections
4. **Firewall:** Currently disabled; consider enabling with appropriate rules
5. **SELinux:** Running in enforcing mode; properly configured
6. **Passwords:** Email password stored in `.env`; consider using environment variables

---

## Performance Notes

- **Gunicorn Workers:** 3 workers configured
- **Nginx Caching:** Static files cached for 1 year
- **Database:** SQLite with proper permissions
- **Timeouts:** 120 seconds for long-running queries

---

## Next Steps / Future Improvements

1. **SSL/TLS:** Add HTTPS support with Let's Encrypt
2. **Monitoring:** Add application monitoring (e.g., Prometheus, Grafana)
3. **Logging:** Centralize logs (e.g., ELK stack)
4. **Backup:** Implement automated database backups
5. **Database:** Consider migrating to PostgreSQL for better concurrency
6. **Load Balancer:** Add load balancing if scaling horizontally

---

**Deployed by:** Nathasha Aby
**Deployment Date:** November 3, 2025
**Documentation Version:** 1.0
