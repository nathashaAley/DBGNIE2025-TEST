# SSH Credentials Setup for CPU Monitoring

## Overview
To enable real-time CPU monitoring, you need to configure SSH credentials in your database model so the Django backend can connect to the Linux servers hosting your database instances.

## Database Model Updates

You need to add SSH credential fields to your `Database` model in `/backend/authentication/models.py`:

```python
class Database(models.Model):
    # ... existing fields ...
    
    # SSH Credentials for System Monitoring
    ssh_user = models.CharField(max_length=100, blank=True, null=True, 
                               help_text="SSH username for system monitoring")
    ssh_password = models.CharField(max_length=255, blank=True, null=True,
                                   help_text="SSH password (encrypted)")
    db_username = models.CharField(max_length=100, blank=True, null=True,
                                  help_text="Database OS user (e.g., oracle, mysql)")
    
    # ... rest of your model ...
```

## Database Migration

After updating the model, create and run a migration:

```bash
cd /path/to/your/backend
python manage.py makemigrations authentication
python manage.py migrate
```

## Admin Interface Updates

Update your Django admin to manage SSH credentials:

```python
# In authentication/admin.py
@admin.register(Database)
class DatabaseAdmin(admin.ModelAdmin):
    list_display = ['db_name', 'client_name', 'db_hostname', 'ssh_user']
    fieldsets = [
        ('Database Configuration', {
            'fields': ('db_name', 'client_name', 'db_hostname', 'port', 'service_name')
        }),
        ('Database Credentials', {
            'fields': ('system_username', 'system_password')
        }),
        ('SSH Monitoring Credentials', {
            'fields': ('ssh_user', 'ssh_password', 'db_username'),
            'classes': ['collapse']
        }),
        # ... other fieldsets
    ]
```

## Security Considerations

### 1. Encrypt SSH Passwords
Consider encrypting SSH passwords in the database:

```python
from cryptography.fernet import Fernet
from django.conf import settings

class Database(models.Model):
    # ... other fields ...
    ssh_password_encrypted = models.TextField(blank=True, null=True)
    
    def set_ssh_password(self, password):
        """Encrypt and store SSH password"""
        if password:
            f = Fernet(settings.SSH_ENCRYPTION_KEY.encode())
            self.ssh_password_encrypted = f.encrypt(password.encode()).decode()
    
    def get_ssh_password(self):
        """Decrypt and return SSH password"""
        if self.ssh_password_encrypted:
            f = Fernet(settings.SSH_ENCRYPTION_KEY.encode())
            return f.decrypt(self.ssh_password_encrypted.encode()).decode()
        return None
```

### 2. SSH Key-Based Authentication (Recommended)
Instead of passwords, use SSH keys:

```python
class Database(models.Model):
    # ... other fields ...
    ssh_private_key_path = models.CharField(max_length=255, blank=True, null=True,
                                          help_text="Path to SSH private key file")
```

## Configure SSH Access on Linux Servers

For each database server, set up monitoring access:

### 1. Create Monitoring User
```bash
# On each Linux server
sudo useradd -m monitoring_user
sudo usermod -aG sudo monitoring_user
```

### 2. Configure Sudo Access
```bash
# Allow monitoring user to run system commands without password
sudo visudo

# Add this line:
monitoring_user ALL=(ALL) NOPASSWD: /bin/su, /usr/bin/ps, /bin/cat, /usr/bin/nproc, /usr/bin/free
```

### 3. SSH Key Setup (Recommended)
```bash
# Generate SSH key pair on Django server
ssh-keygen -t rsa -b 4096 -f /path/to/ssh_keys/monitoring_key

# Copy public key to each Linux server
ssh-copy-id -i /path/to/ssh_keys/monitoring_key.pub monitoring_user@server_hostname
```

## Testing the Setup

### 1. Test SSH Connection
```bash
# Test from Django server
ssh -i /path/to/ssh_keys/monitoring_key monitoring_user@database_server_hostname

# Test system commands
cat /proc/loadavg
nproc
ps aux | wc -l
```

### 2. Test API Endpoint
```bash
# Test the CPU monitoring endpoint
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:8000/api/auth/monitoring/cpu/1/
```

## Sample Database Entries

Here's how to populate your database with SSH credentials:

```python
# In Django shell or admin interface
database = Database.objects.get(id=1)
database.ssh_user = "monitoring_user"
database.ssh_password = "your_ssh_password"  # Or use encryption
database.db_username = "oracle"  # or "mysql", "postgres", etc.
database.save()
```

## Troubleshooting

### Common Issues:

1. **SSH Connection Failed**
   - Check network connectivity
   - Verify SSH credentials
   - Ensure SSH service is running on target server

2. **Permission Denied**
   - Check sudo configuration
   - Verify user has proper permissions
   - Test commands manually

3. **Command Not Found**
   - Ensure required commands are installed on Linux servers
   - Check PATH environment variable

### Debug Logging:
Enable Django logging to see SSH connection details:

```python
# In settings.py
LOGGING = {
    'version': 1,
    'handlers': {
        'file': {
            'level': 'DEBUG',
            'class': 'logging.FileHandler',
            'filename': 'cpu_monitoring.log',
        },
    },
    'loggers': {
        'authentication.monitoring_views': {
            'handlers': ['file'],
            'level': 'DEBUG',
        },
    },
}
```

## Expected Behavior

Once configured:

1. **Real-time Data**: Chart shows actual CPU utilization from the connected Linux server
2. **No Sample Data Message**: Error message disappears when real data is available  
3. **Automatic Updates**: Chart refreshes every 30 seconds with current data
4. **Instance-Specific**: Shows CPU data only for the database instance the user is connected to

The CPU monitoring will now fetch real-time data from your Linux servers based on which database instance (PRJ1, PRJ2, etc.) the user has connected to.