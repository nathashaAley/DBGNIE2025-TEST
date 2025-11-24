# DBGNIE2025 Operations & Maintenance Guide

## Quick Reference Guide for Daily Operations

**Server:** ussjc-devops02.invcorp.invensense.com
**Application URL:** http://ussjc-devops02.invcorp.invensense.com

---

## Table of Contents
1. [Starting and Stopping Services](#starting-and-stopping-services)
2. [Checking Service Status](#checking-service-status)
3. [Viewing Logs](#viewing-logs)
4. [Updating the Application](#updating-the-application)
5. [User Management](#user-management)
6. [Backup and Restore](#backup-and-restore)
7. [Common Tasks](#common-tasks)
8. [Emergency Procedures](#emergency-procedures)

---

## Starting and Stopping Services

### Backend Service (Django + Gunicorn)

```bash
# Start backend
sudo systemctl start dbgnie-backend

# Stop backend
sudo systemctl stop dbgnie-backend

# Restart backend (use after config changes)
sudo systemctl restart dbgnie-backend

# Check if backend is running
sudo systemctl status dbgnie-backend

# Enable auto-start on boot (already done)
sudo systemctl enable dbgnie-backend

# Disable auto-start on boot
sudo systemctl disable dbgnie-backend
```

### Nginx Service (Web Server)

```bash
# Start Nginx
sudo systemctl start nginx

# Stop Nginx
sudo systemctl stop nginx

# Restart Nginx
sudo systemctl restart nginx

# Reload configuration (no downtime)
sudo systemctl reload nginx

# Check if Nginx is running
sudo systemctl status nginx

# Test configuration before reloading
sudo nginx -t
```

### Starting Both Services After Server Reboot

**Note:** Services are configured to auto-start on boot. If you need to manually start them:

```bash
# Start both services
sudo systemctl start dbgnie-backend
sudo systemctl start nginx

# Check both are running
sudo systemctl status dbgnie-backend
sudo systemctl status nginx
```

---

## Checking Service Status

### Quick Health Check

```bash
# Check if backend is responding
curl http://localhost:8000/api/auth/login/

# Check if Nginx is serving the frontend
curl http://localhost/

# Check both services status
sudo systemctl status dbgnie-backend nginx
```

### Detailed Service Information

```bash
# Backend service details
sudo systemctl status dbgnie-backend -l

# Nginx service details
sudo systemctl status nginx -l

# Check backend process
ps aux | grep gunicorn

# Check Nginx process
ps aux | grep nginx

# Check listening ports
sudo netstat -tlnp | grep -E '(8000|80)'
# OR
sudo ss -tlnp | grep -E '(8000|80)'
```

---

## Viewing Logs

### Backend Logs

```bash
# View recent backend logs
sudo journalctl -u dbgnie-backend -n 100

# Follow backend logs in real-time
sudo journalctl -u dbgnie-backend -f

# View logs for last hour
sudo journalctl -u dbgnie-backend --since "1 hour ago"

# View logs for specific date
sudo journalctl -u dbgnie-backend --since "2025-11-03" --until "2025-11-04"

# Export logs to file
sudo journalctl -u dbgnie-backend > backend-logs.txt
```

### Nginx Logs

```bash
# View access logs (who visited the site)
sudo tail -f /var/log/nginx/access.log

# View error logs
sudo tail -f /var/log/nginx/error.log

# View last 100 lines of access log
sudo tail -100 /var/log/nginx/access.log

# Search for specific IP in logs
sudo grep "10.8.6.121" /var/log/nginx/access.log

# View logs from specific time
sudo grep "03/Nov/2025" /var/log/nginx/access.log
```

### Django Application Logs

```bash
# If Django is logging to files (check settings.py)
# Typically in backend directory
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
ls -la *.log
```

---

## Updating the Application

### Backend Code Updates

**When you make changes to Django code:**

```bash
# SSH to server
ssh jenkins@ussjc-devops02.invcorp.invensense.com

# Navigate to backend
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend

# Activate virtual environment
source venv/bin/activate

# Set Oracle environment
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH

# Pull latest code (if using git)
# git pull origin main

# Install any new dependencies
pip install -r requirements.txt

# Run migrations (if database schema changed)
python manage.py makemigrations
python manage.py migrate

# Collect static files (if static files changed)
python manage.py collectstatic --noinput

# Restart backend service
sudo systemctl restart dbgnie-backend

# Verify it started successfully
sudo systemctl status dbgnie-backend
```

### Frontend Code Updates

**When you make changes to React code:**

```bash
# SSH to server
ssh jenkins@ussjc-devops02.invcorp.invensense.com

# Navigate to frontend
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend

# Pull latest code (if using git)
# git pull origin main

# Install any new dependencies
npm install

# Build new production bundle
npm run build

# Fix permissions
sudo chmod -R 755 build

# Reload Nginx
sudo systemctl reload nginx

# Clear browser cache and test
```

### Configuration File Updates

**Backend .env file:**
```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
vi .env
# Make changes
# Save and exit

# Restart backend
sudo systemctl restart dbgnie-backend
```

**Backend settings.py:**
```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
vi db_monitoring_backend/settings.py
# Make changes
# Save and exit

# Test for syntax errors
source venv/bin/activate
python manage.py check

# Restart backend
sudo systemctl restart dbgnie-backend
```

**Nginx configuration:**
```bash
sudo vi /etc/nginx/conf.d/dbgnie.conf
# Make changes
# Save and exit

# Test configuration
sudo nginx -t

# If OK, reload
sudo systemctl reload nginx
```

---

## User Management

### View All Users

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH

python manage.py shell << 'EOF'
from authentication.models import User
users = User.objects.all()
print(f"\nTotal users: {users.count()}\n")
for user in users:
    print(f"Username: {user.username}")
    print(f"Email: {user.email}")
    print(f"Role: {user.role}")
    print(f"Active: {user.is_active}")
    print(f"Superuser: {user.is_superuser}")
    print("---")
EOF
```

### Create New Superuser

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH

python manage.py createsuperuser
# Follow prompts to enter email, username, password, etc.
```

### Reset User Password

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH

python manage.py shell << 'EOF'
from authentication.models import User

# Replace with actual username
username = 'NABY'
new_password = 'NewPassword123'

user = User.objects.get(username=username)
user.set_password(new_password)
user.save()
print(f"Password reset for {user.username}")
EOF
```

### Activate/Deactivate User

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH

# Deactivate user
python manage.py shell << 'EOF'
from authentication.models import User
user = User.objects.get(username='USERNAME')
user.is_active = False
user.save()
print(f"User {user.username} deactivated")
EOF

# Activate user
python manage.py shell << 'EOF'
from authentication.models import User
user = User.objects.get(username='USERNAME')
user.is_active = True
user.save()
print(f"User {user.username} activated")
EOF
```

---

## Backup and Restore

### Database Backup

```bash
# Backup SQLite database
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
cp db.sqlite3 db.sqlite3.backup-$(date +%Y%m%d-%H%M%S)

# OR with compression
tar -czf db-backup-$(date +%Y%m%d-%H%M%S).tar.gz db.sqlite3

# List backups
ls -lh db*.backup-* db-backup-*.tar.gz
```

### Automated Backup Script

**Create backup script:**
```bash
cat > /home/jenkins/backup-dbgnie.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/home/jenkins/backups"
DB_PATH="/home/jenkins/DBGNIE2025/DBGNIE2025/backend/db.sqlite3"
DATE=$(date +%Y%m%d-%H%M%S)

mkdir -p $BACKUP_DIR
cp $DB_PATH $BACKUP_DIR/db-$DATE.sqlite3

# Keep only last 30 days of backups
find $BACKUP_DIR -name "db-*.sqlite3" -mtime +30 -delete

echo "Backup completed: $BACKUP_DIR/db-$DATE.sqlite3"
EOF

chmod +x /home/jenkins/backup-dbgnie.sh

# Add to crontab for daily backup at 2 AM
crontab -e
# Add line: 0 2 * * * /home/jenkins/backup-dbgnie.sh
```

### Restore Database

```bash
# Stop backend first
sudo systemctl stop dbgnie-backend

# Restore from backup
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
cp db.sqlite3.backup-YYYYMMDD-HHMMSS db.sqlite3

# Fix permissions
sudo chown jenkins:jenkins db.sqlite3
sudo chmod 664 db.sqlite3

# Start backend
sudo systemctl start dbgnie-backend
```

### Full Application Backup

```bash
# Backup entire application directory
cd /home/jenkins
tar -czf DBGNIE2025-full-backup-$(date +%Y%m%d).tar.gz DBGNIE2025/

# Transfer to another server or storage
scp DBGNIE2025-full-backup-*.tar.gz user@backup-server:/backups/
```

---

## Common Tasks

### Rebuild Frontend After Changes

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend
rm -rf build
npm run build
sudo chmod -R 755 build
sudo systemctl reload nginx
```

### Clear Frontend Cache

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend
rm -rf node_modules/.cache
npm run build
```

### Update Python Dependencies

```bash
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH

pip install --upgrade -r requirements.txt
sudo systemctl restart dbgnie-backend
```

### Check Disk Usage

```bash
# Check overall disk usage
df -h

# Check application directory size
du -sh /home/jenkins/DBGNIE2025/

# Check database size
du -h /home/jenkins/DBGNIE2025/DBGNIE2025/backend/db.sqlite3

# Check log sizes
du -h /var/log/nginx/
sudo journalctl --disk-usage
```

### Rotate Logs

```bash
# Nginx logs rotate automatically via logrotate

# Manually truncate systemd logs if too large
sudo journalctl --vacuum-time=30d  # Keep last 30 days
sudo journalctl --vacuum-size=1G   # Keep max 1GB
```

### Test Backend API

```bash
# Test login endpoint
curl -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"username":"NABY","email":"nathashaaby@gmail.com","password":"PASSWORD"}'

# Test with actual server URL
curl -X POST http://ussjc-devops02.invcorp.invensense.com/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"username":"NABY","email":"nathashaaby@gmail.com","password":"PASSWORD"}'
```

---

## Emergency Procedures

### Application Not Responding

```bash
# 1. Check services
sudo systemctl status dbgnie-backend nginx

# 2. Check backend logs
sudo journalctl -u dbgnie-backend -n 50

# 3. Check Nginx logs
sudo tail -50 /var/log/nginx/error.log

# 4. Restart services
sudo systemctl restart dbgnie-backend
sudo systemctl restart nginx

# 5. Verify
curl http://localhost
```

### Backend Won't Start

```bash
# 1. Check for syntax errors
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
source venv/bin/activate
export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15
export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH
python manage.py check

# 2. Check logs for specific error
sudo journalctl -u dbgnie-backend -n 100 --no-pager

# 3. Try manual start to see errors
./start_gunicorn.sh

# 4. Check database permissions
ls -la db.sqlite3
sudo chown jenkins:jenkins db.sqlite3
sudo chmod 664 db.sqlite3

# 5. Restart
sudo systemctl restart dbgnie-backend
```

### Database Corruption

```bash
# 1. Stop backend
sudo systemctl stop dbgnie-backend

# 2. Check database integrity
cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend
sqlite3 db.sqlite3 "PRAGMA integrity_check;"

# 3. If corrupted, restore from backup
cp db.sqlite3 db.sqlite3.corrupted
cp db.sqlite3.backup-LATEST db.sqlite3

# 4. Fix permissions
sudo chown jenkins:jenkins db.sqlite3
sudo chmod 664 db.sqlite3

# 5. Start backend
sudo systemctl start dbgnie-backend
```

### Nginx Configuration Error

```bash
# 1. Test configuration
sudo nginx -t

# 2. If error, restore backup
sudo cp /etc/nginx/conf.d/dbgnie.conf.backup /etc/nginx/conf.d/dbgnie.conf

# 3. Restart Nginx
sudo systemctl restart nginx
```

### Port Already in Use

```bash
# Check what's using port 8000
sudo lsof -i :8000
# OR
sudo netstat -tlnp | grep 8000

# Kill the process if needed
sudo kill -9 <PID>

# Check what's using port 80
sudo lsof -i :80
sudo netstat -tlnp | grep 80

# Restart services
sudo systemctl restart dbgnie-backend nginx
```

### Complete Application Restart

```bash
# Stop everything
sudo systemctl stop dbgnie-backend
sudo systemctl stop nginx

# Wait a few seconds
sleep 5

# Start everything
sudo systemctl start dbgnie-backend
sleep 3
sudo systemctl start nginx

# Check status
sudo systemctl status dbgnie-backend nginx
```

---

## Monitoring and Alerts

### Setup Basic Monitoring

**Check service status every 5 minutes:**
```bash
cat > /home/jenkins/monitor-dbgnie.sh << 'EOF'
#!/bin/bash
if ! systemctl is-active --quiet dbgnie-backend; then
    echo "Backend is down! Attempting restart..."
    sudo systemctl start dbgnie-backend
    # Send email alert
    echo "DBGNIE Backend was down and restarted at $(date)" | mail -s "ALERT: DBGNIE Backend Down" your-email@example.com
fi

if ! systemctl is-active --quiet nginx; then
    echo "Nginx is down! Attempting restart..."
    sudo systemctl start nginx
    echo "Nginx was down and restarted at $(date)" | mail -s "ALERT: Nginx Down" your-email@example.com
fi
EOF

chmod +x /home/jenkins/monitor-dbgnie.sh

# Add to crontab
crontab -e
# Add: */5 * * * * /home/jenkins/monitor-dbgnie.sh
```

### Health Check Script

```bash
cat > /home/jenkins/health-check.sh << 'EOF'
#!/bin/bash
echo "=== DBGNIE2025 Health Check ==="
echo "Date: $(date)"
echo ""

echo "Backend Service:"
systemctl is-active dbgnie-backend && echo "✓ Running" || echo "✗ Stopped"

echo ""
echo "Nginx Service:"
systemctl is-active nginx && echo "✓ Running" || echo "✗ Stopped"

echo ""
echo "Backend API Test:"
if curl -s http://localhost:8000/api/auth/login/ > /dev/null; then
    echo "✓ Backend responding"
else
    echo "✗ Backend not responding"
fi

echo ""
echo "Frontend Test:"
if curl -s http://localhost/ > /dev/null; then
    echo "✓ Frontend responding"
else
    echo "✗ Frontend not responding"
fi

echo ""
echo "Disk Usage:"
df -h /home/jenkins/DBGNIE2025/ | tail -1

echo ""
echo "Database Size:"
du -h /home/jenkins/DBGNIE2025/DBGNIE2025/backend/db.sqlite3

echo ""
echo "Recent Backend Errors (last 10):"
sudo journalctl -u dbgnie-backend --since "10 minutes ago" | grep -i error | tail -10
EOF

chmod +x /home/jenkins/health-check.sh

# Run health check
./health-check.sh
```

---

## Performance Tuning

### Increase Gunicorn Workers

```bash
# Edit startup script
vi /home/jenkins/DBGNIE2025/DBGNIE2025/backend/start_gunicorn.sh

# Change --workers 3 to --workers 5 (or more)
# Formula: (2 x CPU cores) + 1

# Restart
sudo systemctl restart dbgnie-backend
```

### Adjust Nginx Workers

```bash
# Edit nginx.conf
sudo vi /etc/nginx/nginx.conf

# Change: worker_processes auto;
# to specific number based on CPU cores

sudo nginx -t
sudo systemctl reload nginx
```

---

## Quick Reference Commands

### Most Common Commands

```bash
# Restart backend after code change
sudo systemctl restart dbgnie-backend

# Reload Nginx after config change
sudo systemctl reload nginx

# Rebuild frontend
cd /home/jenkins/DBGNIE2025/DBGNIE2025/frontend && npm run build && sudo systemctl reload nginx

# View backend logs
sudo journalctl -u dbgnie-backend -f

# View Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Check service status
sudo systemctl status dbgnie-backend nginx

# Test backend API
curl http://localhost:8000/api/auth/login/

# Backup database
cp /home/jenkins/DBGNIE2025/DBGNIE2025/backend/db.sqlite3 /home/jenkins/backups/db-$(date +%Y%m%d).sqlite3
```

### Environment Variables Shortcut

Create this alias for faster development:

```bash
# Add to ~/.bashrc
alias activate-dbgnie='cd /home/jenkins/DBGNIE2025/DBGNIE2025/backend && source venv/bin/activate && export ORACLE_HOME=/home/jenkins/AIDB/instantclient_21_15 && export LD_LIBRARY_PATH=$ORACLE_HOME:$LD_LIBRARY_PATH && export PATH=$ORACLE_HOME:$PATH'

# Then just run:
activate-dbgnie
```

---

## Contact and Support

**System Administrator:** Nathasha Aby
**Email:** nathashaabygapblue@gmail.com
**Server:** ussjc-devops02.invcorp.invensense.com
**Application Path:** /home/jenkins/DBGNIE2025/DBGNIE2025/

**Documentation Location:**
- Deployment Guide: `DBGNIE2025_DEPLOYMENT_GUIDE.md`
- Operations Guide: `DBGNIE2025_OPERATIONS_GUIDE.md`

---

**Last Updated:** November 3, 2025
**Version:** 1.0
