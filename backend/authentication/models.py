from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone
from datetime import timedelta
import uuid


class User(AbstractUser):
    """
    Custom User model with additional fields for the DB monitoring tool
    """
    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=30)
    last_name = models.CharField(max_length=30)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)
    last_login = models.DateTimeField(blank=True, null=True)
    
    # Additional fields for DB monitoring tool
    role = models.CharField(
        max_length=20,
        choices=[
            ('admin', 'SuperAdmin'),
            ('superadmin', 'Super Administrator'),
            ('dba', 'Database Administrator'),
            ('user', 'Regular User'),
        ],
        default='user'
    )
    department = models.CharField(max_length=100, blank=True, verbose_name="Client")
    phone = models.CharField(max_length=20, blank=True)
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    class Meta:
        db_table = 'auth_user'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.email})"
    
    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()
    
    def save(self, *args, **kwargs):
        # Ensure department (client) is always uppercase for consistency
        if self.department:
            self.department = self.department.upper()
        super().save(*args, **kwargs)


class UserLoginAuth(models.Model):
    """
    Store user authentication information in custom table
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='auth_info')
    username = models.CharField(max_length=150, unique=True)
    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=30)
    last_name = models.CharField(max_length=30)
    role = models.CharField(
        max_length=20,
        choices=[
            ('admin', 'SuperAdmin'),
            ('superadmin', 'Super Administrator'),
            ('dba', 'Database Administrator'),
            ('user', 'Regular User'),
        ],
        default='user'
    )
    client = models.CharField(max_length=100, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    password_hash = models.CharField(max_length=255)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_login = models.DateTimeField(blank=True, null=True)
    
    class Meta:
        db_table = 'user_loginauth'
        verbose_name = 'User Login Auth'
        verbose_name_plural = 'User Login Auth'
    
    def save(self, *args, **kwargs):
        # Ensure client is always uppercase for consistency
        if self.client:
            self.client = self.client.upper()
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.email})"


class PasswordResetToken(models.Model):
    """
    Store password reset tokens
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_reset_tokens')
    token = models.UUIDField(default=uuid.uuid4, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    is_used = models.BooleanField(default=False)
    
    class Meta:
        db_table = 'password_reset_tokens'
        verbose_name = 'Password Reset Token'
        verbose_name_plural = 'Password Reset Tokens'
    
    def __str__(self):
        return f"{self.user.email} - {self.token}"
    
    def is_expired(self):
        return timezone.now() > self.expires_at


class UserSession(models.Model):
    """
    Track user sessions for security monitoring
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sessions')
    session_key = models.CharField(max_length=40, unique=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    last_activity = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        db_table = 'user_sessions'
        verbose_name = 'User Session'
        verbose_name_plural = 'User Sessions'
    
    def __str__(self):
        return f"{self.user.email} - {self.ip_address}"


class Database(models.Model):
    """
    Database registration for the monitoring tool
    """
    # Mandatory fields
    client_name = models.CharField(max_length=100, verbose_name="Client Name")
    db_name = models.CharField(max_length=100, verbose_name="Database Name")
    system_username = models.CharField(max_length=100, verbose_name="System Username")
    system_password = models.CharField(max_length=255, verbose_name="System Password")
    
    # Optional fields
    system_cdb_password = models.CharField(max_length=255, blank=True, verbose_name="System CDB Password")
    dsn = models.CharField(max_length=255, blank=True, verbose_name="DSN")
    dsn_for_cdb = models.CharField(max_length=255, blank=True, verbose_name="DSN for CDB")
    alert_log_path = models.CharField(max_length=500, blank=True, verbose_name="Alert Log Path")
    path_of_ebsapps_env = models.CharField(max_length=500, blank=True, verbose_name="Path of ebsapps.env")
    apps_username = models.CharField(max_length=100, blank=True, verbose_name="Apps Username")
    apps_password = models.CharField(max_length=255, blank=True, verbose_name="Apps Password")
    weblogic_password = models.CharField(max_length=255, blank=True, verbose_name="WebLogic Password")
    ssh_port = models.IntegerField(blank=True, null=True, verbose_name="SSH Port")
    os_user_name = models.CharField(max_length=100, blank=True, verbose_name="OS User Name")
    os_user_password = models.CharField(max_length=255, blank=True, verbose_name="OS User Password")
    service_name = models.CharField(max_length=100, blank=True, verbose_name="Service Name")
    port = models.IntegerField(blank=True, null=True, verbose_name="Port")
    application_user = models.CharField(max_length=100, blank=True, verbose_name="Application User")
    application_user_password = models.CharField(max_length=255, blank=True, verbose_name="Application User Password")
    application_hostname = models.CharField(max_length=255, blank=True, verbose_name="Application Hostname")
    db_user = models.CharField(max_length=100, blank=True, verbose_name="DB User")
    db_user_password = models.CharField(max_length=255, blank=True, verbose_name="DB User Password")
    db_hostname = models.CharField(max_length=255, blank=True, verbose_name="DB Hostname")
    
    # System fields
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='created_databases')
    
    class Meta:
        db_table = 'databases'
        verbose_name = 'Database'
        verbose_name_plural = 'Databases'
        unique_together = ['client_name', 'db_name']
    
    def save(self, *args, **kwargs):
        # Ensure client_name is always uppercase for consistency
        if self.client_name:
            self.client_name = self.client_name.upper()
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.db_name} ({self.client_name})"


class UserDatabaseAccess(models.Model):
    """
    Track which databases each user has access to
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='database_access')
    database = models.ForeignKey(Database, on_delete=models.CASCADE, related_name='user_access')
    access_level = models.CharField(
        max_length=20,
        choices=[
            ('read', 'Read Only'),
            ('write', 'Read/Write'),
            ('admin', 'Admin'),
        ],
        default='read'
    )
    granted_at = models.DateTimeField(auto_now_add=True)
    granted_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='granted_access')
    
    class Meta:
        db_table = 'user_database_access'
        verbose_name = 'User Database Access'
        verbose_name_plural = 'User Database Access'
        unique_together = ['user', 'database']
    
    def __str__(self):
        return f"{self.user.email} - {self.database.name} ({self.access_level})"


class Request(models.Model):
    """
    Track requests/tickets from users
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='requests')
    title = models.CharField(max_length=200)
    description = models.TextField()
    request_type = models.CharField(
        max_length=50,
        choices=[
            ('database_access', 'Database Access'),
            ('support', 'Support'),
            ('feature_request', 'Feature Request'),
            ('bug_report', 'Bug Report'),
            ('forms', 'Forms Server Listener'),
            ('ebs', 'EBS Application'),
            ('database', 'Database'),
            ('concurrent_manager', 'Concurrent Manager'),
            ('gsm', 'GSM Services'),
            ('http_server', 'HTTP Server'),
            ('http_server_process_manager', 'HTTP Server Process Manager'),
        ]
    )
    status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('in_progress', 'In Progress'),
            ('completed', 'Completed'),
            ('rejected', 'Rejected'),
        ],
        default='pending'
    )
    priority = models.CharField(
        max_length=20,
        choices=[
            ('low', 'Low'),
            ('medium', 'Medium'),
            ('high', 'High'),
            ('critical', 'Critical'),
        ],
        default='medium'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(blank=True, null=True)
    resolved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='resolved_requests')

    # Database reference for bounce requests
    database = models.ForeignKey('Database', on_delete=models.SET_NULL, null=True, blank=True, related_name='requests', verbose_name="Target Database", help_text="Database instance for bounce/access requests")

    # Date range for access requests (e.g., responsibility access duration)
    access_from_date = models.DateField(blank=True, null=True, verbose_name="Access From Date")
    access_to_date = models.DateField(blank=True, null=True, verbose_name="Access To Date")

    # Bounce operation tracking (for service bounce requests)
    execution_log = models.TextField(blank=True, verbose_name="Execution Log", help_text="Complete SSH/command output from bounce operation")
    pre_bounce_status = models.TextField(blank=True, verbose_name="Pre-Bounce Status", help_text="System status before bounce (process counts, service status, etc.)")
    post_bounce_status = models.TextField(blank=True, verbose_name="Post-Bounce Status", help_text="System status after bounce (verification of successful restart)")

    class Meta:
        db_table = 'requests'
        verbose_name = 'Request'
        verbose_name_plural = 'Requests'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.title} - {self.user.email}"


class RegistrationRequest(models.Model):
    """
    Track user signup/registration requests pending superadmin approval
    """
    email = models.EmailField()
    username = models.CharField(max_length=150, blank=True)
    first_name = models.CharField(max_length=30)
    last_name = models.CharField(max_length=30)
    phone = models.CharField(max_length=20, blank=True)
    department = models.CharField(max_length=100, blank=True, verbose_name="Client")
    requested_role = models.CharField(
        max_length=20,
        choices=[
            ('admin', 'SuperAdmin'),
            ('superadmin', 'Super Administrator'),
            ('dba', 'Database Administrator'),
            ('user', 'Regular User'),
        ],
        default='user'
    )
    password_hash = models.CharField(max_length=255)
    status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('approved', 'Approved'),
            ('rejected', 'Rejected'),
        ],
        default='pending'
    )
    requested_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(blank=True, null=True)
    processed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='processed_registration_requests'
    )
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = 'registration_requests'
        verbose_name = 'Registration Request'
        verbose_name_plural = 'Registration Requests'
        ordering = ['-requested_at']

    def __str__(self):
        return f"{self.email} - {self.status}"


class DBAUpdate(models.Model):
    """
    Store DBA updates/notifications for developers
    Updates persist until manually dismissed by users or manually cleaned by admin
    """
    client_name = models.CharField(max_length=100, verbose_name="Client Name")
    instance_name = models.CharField(max_length=100, verbose_name="Instance Name")
    update_type = models.CharField(
        max_length=20,
        choices=[
            ('info', 'Information'),
            ('maintenance', 'Maintenance'),
            ('outage', 'Outage'),
            ('resolved', 'Resolved'),
        ],
        default='info'
    )
    message = models.TextField(verbose_name="Update Message")
    sent_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_updates')
    sent_by_name = models.CharField(max_length=200, verbose_name="Sender Name")  # Cached for display
    
    # Tracking fields
    created_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        db_table = 'dba_updates'
        verbose_name = 'DBA Update'
        verbose_name_plural = 'DBA Updates'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['client_name', '-created_at']),
            models.Index(fields=['created_at']),
            models.Index(fields=['is_active']),
        ]
    
    def save(self, *args, **kwargs):
        # Ensure client_name is always uppercase for consistency
        if self.client_name:
            self.client_name = self.client_name.upper()
        # Cache sender name for display
        if self.sent_by and not self.sent_by_name:
            self.sent_by_name = f"{self.sent_by.first_name} {self.sent_by.last_name}".strip()
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.client_name} - {self.instance_name}: {self.message[:50]}..."
    
    @classmethod
    def cleanup_old_updates(cls, days=30):
        """
        Remove updates older than specified days (default 30 days)
        This should only be called manually or via admin action, not automatically
        Returns the number of deleted updates
        """
        cutoff_date = timezone.now() - timedelta(days=days)
        deleted_count, _ = cls.objects.filter(created_at__lt=cutoff_date).delete()
        return deleted_count
    
    @classmethod
    def get_active_updates(cls, client_name=None):
        """
        Get all active updates, optionally filtered by client
        """
        queryset = cls.objects.filter(is_active=True)
        if client_name:
            queryset = queryset.filter(client_name__iexact=client_name)
        return queryset.order_by('-created_at')


class DBAUpdateReadStatus(models.Model):
    """
    Track which updates have been read by which users
    """
    update = models.ForeignKey(DBAUpdate, on_delete=models.CASCADE, related_name='read_status')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='read_updates')
    read_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'dba_update_read_status'
        verbose_name = 'DBA Update Read Status'
        verbose_name_plural = 'DBA Update Read Status'
        unique_together = ['update', 'user']
        indexes = [
            models.Index(fields=['user', 'update']),
            models.Index(fields=['read_at']),
        ]
    
    def __str__(self):
        return f"{self.user.email} read {self.update.id}"


class DBAUpdateDismissedStatus(models.Model):
    """
    Track which updates have been dismissed/closed by which users
    """
    update = models.ForeignKey(DBAUpdate, on_delete=models.CASCADE, related_name='dismissed_status')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='dismissed_updates')
    dismissed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dba_update_dismissed_status'
        verbose_name = 'DBA Update Dismissed Status'
        verbose_name_plural = 'DBA Update Dismissed Status'
        unique_together = ['update', 'user']
        indexes = [
            models.Index(fields=['user', 'update']),
            models.Index(fields=['dismissed_at']),
        ]

    def __str__(self):
        return f"{self.user.email} dismissed {self.update.id}"


