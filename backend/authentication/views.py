from rest_framework import status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.cache import never_cache
# from django_ratelimit.decorators import ratelimit
from django.utils import timezone
from django.contrib.auth.signals import user_logged_in
from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Q
from datetime import timedelta
import logging
import subprocess
import os
import paramiko
import time
import traceback
import cohere
import socket

from .models import User, UserSession, UserLoginAuth, PasswordResetToken, Database, UserDatabaseAccess, Request, DBAUpdate, DBAUpdateReadStatus, DBAUpdateDismissedStatus, RegistrationRequest
from .serializers import (
    LoginSerializer, 
    RegisterSerializer, 
    UserSerializer, 
    PasswordChangeSerializer,
    UserProfileSerializer,
    ForgotPasswordSerializer,
    ResetPasswordSerializer,
    DBAUpdateSerializer,
    DBAUpdateCreateSerializer,
    DBAUpdateReadStatusSerializer,
    DBAUpdateDismissedStatusSerializer
)
from .utils import DatabaseConnectionTester, test_ssh_connection, get_ssh_credentials, build_ssh_command

logger = logging.getLogger(__name__)


class CustomTokenObtainPairView(TokenObtainPairView):
    """
    Custom JWT token obtain view with additional security features
    """
    
    # @method_decorator(ratelimit(key='ip', rate='5/m', method='POST', block=True))
    @method_decorator(never_cache)
    def dispatch(self, request, *args, **kwargs):
        return super().dispatch(request, *args, **kwargs)
    
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        
        if response.status_code == 200:
            # Log successful login
            user_agent = request.META.get('HTTP_USER_AGENT', '')
            ip_address = self.get_client_ip(request)
            
            # Create or update user session
            user = User.objects.get(email=request.data.get('email'))
            session, created = UserSession.objects.get_or_create(
                user=user,
                ip_address=ip_address,
                defaults={
                    'user_agent': user_agent,
                    'session_key': request.session.session_key or 'jwt_session',
                    'last_activity': timezone.now()
                }
            )
            
            if not created:
                session.last_activity = timezone.now()
                session.save()
            
            logger.info(f"User {user.email} logged in from {ip_address}")
        
        return response
    
    def get_client_ip(self, request):
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
# @ratelimit(key='ip', rate='5/m', method='POST', block=True)
@csrf_exempt
def login_view(request):
    """
    User login endpoint
    """
    serializer = LoginSerializer(data=request.data)
    
    if serializer.is_valid():
        user = serializer.validated_data['user']
        
        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)
        access_token = refresh.access_token
        
        # Update last login
        user.last_login = timezone.now()
        user.save()
        
        # Update last login in user_loginauth table
        try:
            auth_info = UserLoginAuth.objects.get(user=user)
            auth_info.last_login = timezone.now()
            auth_info.save()
        except UserLoginAuth.DoesNotExist:
            # Create if doesn't exist (for existing users)
            UserLoginAuth.objects.create(
                user=user,
                username=user.username,
                email=user.email,
                first_name=user.first_name,
                last_name=user.last_name,
                role=user.role,
                client=user.department,
                phone=user.phone,
                password_hash=user.password,
                is_active=user.is_active,
                last_login=timezone.now()
            )
        
        # Create session record and detect concurrent logins
        ip_address = get_client_ip(request)
        user_agent = request.META.get('HTTP_USER_AGENT', '')

        logger.info(f"🔐 Login attempt for {user.email} from IP: {ip_address}")
        logger.info(f"   User-Agent: {user_agent}")

        # Clean up old sessions (both inactive and stale active sessions)
        # 1. Clean up inactive sessions older than 24 hours
        old_inactive_deleted = UserSession.objects.filter(
            user=user,
            is_active=False,
            last_activity__lt=timezone.now() - timedelta(hours=24)
        ).delete()

        # 2. Clean up stale "active" sessions that haven't been active in 15 minutes
        # These are sessions that are marked active but haven't had activity (likely browser was closed without logout)
        stale_active_deleted = UserSession.objects.filter(
            user=user,
            is_active=True,
            last_activity__lt=timezone.now() - timedelta(minutes=15)
        ).update(is_active=False)

        if old_inactive_deleted[0] > 0 or stale_active_deleted > 0:
            logger.info(f"🧹 Cleaned up {old_inactive_deleted[0]} old inactive and {stale_active_deleted} stale active sessions for {user.email}")

        # Check for active sessions from different IPs OR different browsers (concurrent login detection)
        # Get all active sessions for this user in the last 30 minutes
        # EXCLUDE the current IP+UserAgent combination to avoid self-detection
        all_active_sessions = UserSession.objects.filter(
            user=user,
            is_active=True,
            last_activity__gte=timezone.now() - timedelta(minutes=30)
        ).exclude(
            ip_address=ip_address,
            user_agent=user_agent
        )

        logger.info(f"📊 Found {all_active_sessions.count()} active sessions for {user.email} (excluding current browser)")

        # Check if there's a session with different IP or different user agent
        concurrent_sessions = []
        for session in all_active_sessions:
            logger.info(f"🔍 Comparing: Existing session IP={session.ip_address}, UA={session.user_agent[:50]} vs New IP={ip_address}, UA={user_agent[:50]}")
            # This session is different from the current login
            logger.info(f"⚠️ Concurrent session detected!")
            concurrent_sessions.append(session)

        logger.info(f"📋 Total concurrent sessions found: {len(concurrent_sessions)}")

        # Just log concurrent sessions - the API will check in real-time
        if concurrent_sessions:
            logger.warning(f"⚠️ Concurrent login detected for {user.email}: {len(concurrent_sessions)} other active session(s)")

        # Check if session already exists for this specific IP + User Agent combination
        import hashlib
        # Create a unique session key based on user, IP, user agent, and timestamp
        unique_string = f"{user.id}_{ip_address}_{user_agent}_{timezone.now().timestamp()}"
        session_key = hashlib.md5(unique_string.encode()).hexdigest()[:40]

        logger.info(f"🔍 Looking for existing session with IP={ip_address} and matching User-Agent...")
        existing_session = UserSession.objects.filter(
            user=user,
            ip_address=ip_address,
            user_agent=user_agent,
            is_active=True
        ).first()

        if existing_session:
            logger.info(f"✅ Found existing session ID {existing_session.id} - will update it")
        else:
            logger.info(f"❌ No existing session found - will create new one")

        # Check total active sessions for this user BEFORE creating/updating
        total_active_before = UserSession.objects.filter(user=user, is_active=True).count()
        logger.info(f"📊 Total active sessions BEFORE update: {total_active_before}")

        # Log all active sessions to debug
        if total_active_before > 0:
            logger.info(f"   Existing active sessions:")
            for s in UserSession.objects.filter(user=user, is_active=True):
                logger.info(f"     Session ID {s.id}: IP={s.ip_address}, UA matches={s.user_agent == user_agent}")

        if existing_session:
            # Same browser/device - just update the last activity
            existing_session.last_activity = timezone.now()
            existing_session.save()
            logger.info(f"✅ Updated existing session {existing_session.id} for {user.email} from {ip_address}")
        else:
            # New browser/device - create new session
            try:
                new_session = UserSession.objects.create(
                    user=user,
                    ip_address=ip_address,
                    user_agent=user_agent,
                    session_key=session_key
                )
                logger.info(f"🆕 Created new session {new_session.id} for {user.email} from {ip_address} with user agent: {user_agent[:50]}")
            except Exception as e:
                logger.error(f"❌ Error creating session: {str(e)}")
                # If there's a duplicate key error, just update the existing one
                UserSession.objects.filter(session_key=session_key).update(
                    last_activity=timezone.now(),
                    is_active=True
                )

        # Check total active sessions for this user AFTER creating/updating
        total_active_after = UserSession.objects.filter(user=user, is_active=True).count()
        logger.info(f"📊 Total active sessions AFTER update: {total_active_after}")
        if total_active_after > 1:
            logger.warning(f"⚠️ User {user.email} now has {total_active_after} active sessions!")

        logger.info(f"User {user.email} logged in successfully from {ip_address}")
        
        return Response({
            'message': 'Login successful',
            'access_token': str(access_token),
            'refresh_token': str(refresh),
            'user': UserSerializer(user).data
        }, status=status.HTTP_200_OK)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
# @ratelimit(key='ip', rate='3/m', method='POST', block=True)
def register_view(request):
    """
    User registration endpoint
    """
    # Debug logging
    logger.info(f"User registration attempt with data: {request.data}")
    logger.info(f"Request data keys: {list(request.data.keys()) if hasattr(request.data, 'keys') else 'No keys'}")
    
    serializer = RegisterSerializer(data=request.data)
    
    if serializer.is_valid():
        user = serializer.save()
        
        # Create entry in user_loginauth table
        UserLoginAuth.objects.create(
            user=user,
            username=user.username,
            email=user.email,
            first_name=user.first_name,
            last_name=user.last_name,
            role=user.role,
            client=user.department,  # Using department field for client
            phone=user.phone,
            password_hash=user.password,  # Already hashed by Django
            is_active=user.is_active,
            last_login=None
        )
        
        # Handle database access assignments if provided
        database_access = request.data.get('database_access', [])
        if database_access and isinstance(database_access, list):
            for db_id in database_access:
                try:
                    database = Database.objects.get(id=int(db_id))
                    UserDatabaseAccess.objects.create(
                        user=user,
                        database=database,
                        granted_by=request.user if request.user.is_authenticated else None
                    )
                    logger.info(f"Granted database access to {user.email} for database {database.client_name}/{database.db_name}")
                except (Database.DoesNotExist, ValueError):
                    logger.warning(f"Invalid database ID {db_id} provided for user {user.email}")
                    continue
        
        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)
        access_token = refresh.access_token
        
        logger.info(f"New user registered: {user.email}")
        
        return Response({
            'message': 'Registration successful',
            'access_token': str(access_token),
            'refresh_token': str(refresh),
            'user': UserSerializer(user).data
        }, status=status.HTTP_201_CREATED)
    
    # Log validation errors
    logger.error(f"User registration validation failed: {serializer.errors}")
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def logout_view(request):
    """
    User logout endpoint
    """
    try:
        # Try to blacklist refresh token if provided (optional, may not be supported)
        refresh_token = request.data.get('refresh_token')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
                logger.info(f"✓ Blacklisted refresh token for {request.user.email}")
            except AttributeError:
                logger.warning(f"⚠️ Token blacklisting not available (refresh_token_rotate not installed)")
            except Exception as token_error:
                logger.warning(f"⚠️ Could not blacklist token: {str(token_error)}")

        # Deactivate user session for this specific browser/device (primary logout mechanism)
        ip_address = get_client_ip(request)
        user_agent = request.META.get('HTTP_USER_AGENT', '')

        logger.info(f"🚪 Logout requested for {request.user.email} from {ip_address}")
        logger.info(f"   User Agent: {user_agent[:100]}")

        # First, try exact match (IP + User-Agent)
        sessions_to_deactivate = UserSession.objects.filter(
            user=request.user,
            ip_address=ip_address,
            user_agent=user_agent,
            is_active=True
        )

        logger.info(f"   Found {sessions_to_deactivate.count()} session(s) with exact IP+UA match")

        # If no exact match found, try matching just by IP (User-Agent might have changed slightly)
        if sessions_to_deactivate.count() == 0:
            logger.warning(f"   ⚠️ No exact match found, trying IP-only match...")
            sessions_to_deactivate = UserSession.objects.filter(
                user=request.user,
                ip_address=ip_address,
                is_active=True
            )
            logger.info(f"   Found {sessions_to_deactivate.count()} session(s) with IP-only match")

            # Log the User-Agent differences to understand why exact match failed
            for s in sessions_to_deactivate:
                logger.info(f"   Stored UA: {s.user_agent[:100]}")
                logger.info(f"   Current UA: {user_agent[:100]}")
                logger.info(f"   UA Match: {s.user_agent == user_agent}")

        for s in sessions_to_deactivate:
            logger.info(f"   Deactivating session ID {s.id}: IP={s.ip_address}, Created={s.created_at}")

        deactivated = sessions_to_deactivate.update(is_active=False)

        logger.info(f"✅ User {request.user.email} logged out from {ip_address}, deactivated {deactivated} session(s)")
        
        return Response({
            'message': 'Logout successful'
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        logger.error(f"Logout error for user {request.user.email}: {str(e)}")
        return Response({
            'error': 'Logout failed'
        }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def profile_view(request):
    """
    Get user profile
    """
    serializer = UserSerializer(request.user)
    return Response(serializer.data)


@api_view(['PUT'])
@permission_classes([permissions.IsAuthenticated])
def profile_update_view(request):
    """
    Update user profile
    """
    serializer = UserProfileSerializer(request.user, data=request.data, partial=True)
    
    if serializer.is_valid():
        serializer.save()
        return Response({
            'message': 'Profile updated successfully',
            'user': UserSerializer(request.user).data
        })
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def password_change_view(request):
    """
    Change user password
    """
    serializer = PasswordChangeSerializer(data=request.data, context={'request': request})
    
    if serializer.is_valid():
        user = request.user
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        
        logger.info(f"Password changed for user {user.email}")
        
        return Response({
            'message': 'Password changed successfully'
        })
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def user_sessions_view(request):
    """
    Get user active sessions
    """
    sessions = UserSession.objects.filter(
        user=request.user,
        is_active=True
    ).order_by('-last_activity')
    
    session_data = []
    for session in sessions:
        session_data.append({
            'id': session.id,
            'ip_address': session.ip_address,
            'user_agent': session.user_agent,
            'created_at': session.created_at,
            'last_activity': session.last_activity
        })
    
    return Response(session_data)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def forgot_password_view(request):
    """
    Send password reset email
    """
    serializer = ForgotPasswordSerializer(data=request.data)
    
    if serializer.is_valid():
        email = serializer.validated_data['email']
        user = User.objects.get(email=email)
        
        # Create password reset token
        token = PasswordResetToken.objects.create(
            user=user,
            expires_at=timezone.now() + timedelta(hours=24)  # 24 hour expiry
        )
        
        # Send reset email
        try:
            reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token.token}"
            
            send_mail(
                subject='Password Reset - DB Monitoring Tool',
                message=f'''
Hello {user.first_name},

You have requested to reset your password for DB Monitoring Tool.

Please click the link below to reset your password:
{reset_url}

This link will expire in 24 hours.

If you did not request this password reset, please ignore this email.

Best regards,
DB Monitoring Tool Team
                ''',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                fail_silently=False,
            )
            
            logger.info(f"Password reset email sent to {email}")
            
            return Response({
                'message': 'Password reset email sent successfully. Please check your email.'
            })
            
        except Exception as e:
            logger.error(f"Error sending password reset email: {str(e)}")
            return Response({
                'error': 'Failed to send password reset email. Please try again later.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def reset_password_view(request):
    """
    Reset password using token
    """
    serializer = ResetPasswordSerializer(data=request.data)
    
    if serializer.is_valid():
        token = serializer.validated_data['token']
        new_password = serializer.validated_data['new_password']
        
        try:
            reset_token = PasswordResetToken.objects.get(token=token)
            
            if reset_token.is_used:
                return Response({
                    'error': 'This password reset link has already been used.'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if reset_token.is_expired():
                return Response({
                    'error': 'This password reset link has expired.'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Reset password
            user = reset_token.user
            user.set_password(new_password)
            user.save()
            
            # Mark token as used
            reset_token.is_used = True
            reset_token.save()
            
            # Update user_loginauth table
            try:
                auth_info = UserLoginAuth.objects.get(user=user)
                auth_info.password_hash = user.password
                auth_info.save()
            except UserLoginAuth.DoesNotExist:
                pass
            
            logger.info(f"Password reset successful for user {user.email}")
            
            return Response({
                'message': 'Password reset successful. You can now login with your new password.'
            })
            
        except PasswordResetToken.DoesNotExist:
            return Response({
                'error': 'Invalid password reset token.'
            }, status=status.HTTP_400_BAD_REQUEST)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
@csrf_exempt
def register_database_view(request):
    """
    Register a new database after testing connection
    """
    # Allow any authenticated user to register databases
    # since they have access to the superadmin dashboard
    
    # Debug logging
    logger.info(f"Database registration request from user: {request.user}")
    logger.info(f"Request headers: {request.headers}")
    logger.info(f"Is authenticated: {request.user.is_authenticated}")
    logger.info(f"Authorization header: {request.META.get('HTTP_AUTHORIZATION', 'Not provided')}")
    
    # Additional debug info for troubleshooting
    if not request.user.is_authenticated:
        logger.error(f"Unauthenticated request - User: {request.user}")
        return Response({
            'error': 'Authentication required',
            'details': 'You must be logged in to register a database',
            'debug': {
                'user': str(request.user),
                'is_authenticated': request.user.is_authenticated,
                'auth_header': request.META.get('HTTP_AUTHORIZATION', 'Missing')
            }
        }, status=status.HTTP_401_UNAUTHORIZED)
    
    try:
        # Extract database details from request
        data = request.data
        
        # Debug logging for data format
        logger.info(f"=== DATABASE REGISTRATION DEBUG ===")
        logger.info(f"Raw request data: {data}")
        logger.info(f"Request data type: {type(data)}")
        logger.info(f"Request data keys: {list(data.keys()) if hasattr(data, 'keys') else 'No keys'}")
        
        # Validate required fields
        required_fields = ['client_name', 'db_name', 'system_username', 'system_password']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            logger.error(f"Missing required fields: {missing_fields}")
            logger.error(f"Available fields: {list(data.keys()) if hasattr(data, 'keys') else 'None'}")
            logger.error(f"Full received data: {dict(data)}")
            return Response({
                'error': 'Missing required fields',
                'details': f'Please provide: {", ".join(missing_fields)}',
                'received_fields': list(data.keys()) if hasattr(data, 'keys') else [],
                'received_data': dict(data)
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get connection details with defaults - handle empty strings properly
        application_hostname = data.get('application_hostname')
        db_hostname = data.get('db_hostname')
        
        # For database connections, prioritize db_hostname over application_hostname
        if db_hostname and db_hostname.strip():
            host = db_hostname.strip()
        elif application_hostname and application_hostname.strip():
            host = application_hostname.strip()
        else:
            host = 'localhost'
            
        # Ensure port is an integer
        port_raw = data.get('port')
        if port_raw:
            try:
                port = int(port_raw)
                # If port is 0 or negative, use default
                if port <= 0:
                    port = 1521
            except (ValueError, TypeError):
                port = 1521
        else:
            port = 1521
            
        # Use service_name if provided, otherwise fall back to db_name
        service_name_raw = data.get('service_name')
        if service_name_raw and service_name_raw.strip():
            service_name = service_name_raw.strip()
        else:
            service_name = data.get('db_name')
        
        logger.info(f"=== CONNECTION PARAMETER DEBUG ===")
        logger.info(f"application_hostname: '{data.get('application_hostname')}' (length: {len(str(data.get('application_hostname', '')))})")
        logger.info(f"db_hostname: '{data.get('db_hostname')}' (length: {len(str(data.get('db_hostname', '')))})")
        logger.info(f"port (raw): {data.get('port')} (type: {type(data.get('port'))})")
        logger.info(f"service_name: '{data.get('service_name')}' (length: {len(str(data.get('service_name', '')))})")
        logger.info(f"db_name: '{data.get('db_name')}' (length: {len(str(data.get('db_name', '')))})")
        logger.info(f"HOSTNAME RESOLUTION DEBUG:")
        logger.info(f"  - db_hostname exists and not empty: {bool(db_hostname and db_hostname.strip())}")
        logger.info(f"  - application_hostname exists and not empty: {bool(application_hostname and application_hostname.strip())}")
        logger.info(f"Final connection params - host: '{host}', port: {port}, service: '{service_name}'")
        logger.info(f"Testing connection to {host}:{port} with service {service_name}")
        
        # Test database connection first
        connection_result = DatabaseConnectionTester.test_connection(
            database_type='oracle',  # Assuming Oracle for now, can be made dynamic
            host=host,
            port=port,
            database_name=data.get('db_name'),
            username=data.get('system_username'),
            password=data.get('system_password'),
            service_name=service_name
        )
        
        if not connection_result['success']:
            logger.error(f"Database connection failed: {connection_result['error']}")
            return Response({
                'error': 'Database connection failed',
                'details': connection_result['error'],
                'connection_params': {
                    'host': host,
                    'port': port,
                    'service_name': service_name,
                    'username': data.get('system_username')
                }
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Test SSH connection if credentials provided
        if data.get('application_hostname') and data.get('os_user_name'):
            ssh_result = test_ssh_connection(
                hostname=data.get('application_hostname'),
                port=data.get('ssh_port'),
                username=data.get('os_user_name'),
                password=data.get('os_user_password')
            )
            
            if not ssh_result['success']:
                logger.warning(f"SSH connection failed for {data.get('application_hostname')}: {ssh_result['error']}")
                # Continue with database registration even if SSH fails
        
        # Create database record
        database = Database.objects.create(
            client_name=data.get('client_name'),
            db_name=data.get('db_name'),
            system_username=data.get('system_username'),
            system_password=data.get('system_password'),
            system_cdb_password=data.get('system_cdb_password', ''),
            dsn=data.get('dsn', ''),
            dsn_for_cdb=data.get('dsn_for_cdb', ''),
            alert_log_path=data.get('alert_log_path', ''),
            path_of_ebsapps_env=data.get('path_of_ebsapps_env', ''),
            apps_username=data.get('apps_username', ''),
            apps_password=data.get('apps_password', ''),
            weblogic_password=data.get('weblogic_password', ''),
            ssh_port=data.get('ssh_port') or None,
            os_user_name=data.get('os_user_name', ''),
            os_user_password=data.get('os_user_password', ''),
            service_name=data.get('service_name', ''),
            port=data.get('port') or None,
            application_user=data.get('application_user', ''),
            application_user_password=data.get('application_user_password', ''),
            application_hostname=data.get('application_hostname', ''),
            db_user=data.get('db_user', ''),
            db_user_password=data.get('db_user_password', ''),
            db_hostname=data.get('db_hostname', ''),
            created_by=request.user
        )

        logger.info(f"Database {database.db_name} registered successfully by {request.user.email}")

        return Response({
            'message': 'Database registered successfully',
            'database_id': database.id,
            'connection_test': connection_result['message']
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        error_message = str(e)
        logger.error(f"Database registration failed: {error_message}")
        
        # Handle duplicate database error specifically
        if 'UNIQUE constraint failed' in error_message and 'databases' in error_message:
            return Response({
                'error': 'Database already exists',
                'details': f'A database with client "{data.get("client_name")}" and name "{data.get("db_name")}" is already registered. Please use different names or check existing databases.',
                'duplicate_fields': ['client_name', 'db_name']
            }, status=status.HTTP_400_BAD_REQUEST)
        
        return Response({
            'error': 'Database registration failed',
            'details': error_message
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def test_database_connection_view(request):
    """
    Test database connection without saving - similar to your Flask db_connect
    """
    try:
        data = request.data
        logger.info(f"Testing database connection with data: {data}")
        
        # Validate required fields for connection test
        required_fields = ['system_username', 'system_password']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            return Response({
                'success': False,
                'error': 'Missing required fields',
                'details': f'Please provide: {", ".join(missing_fields)}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get connection details with defaults (like your Flask code)
        host = data.get('application_hostname') or data.get('db_hostname') or 'localhost'
        port = int(data.get('port') or 1521)
        service_name = data.get('service_name') or data.get('db_name') or 'XE'
        database_name = data.get('db_name') or 'XE'
        
        logger.info(f"Testing connection to {host}:{port} with service {service_name}")
        
        # Test database connection
        connection_result = DatabaseConnectionTester.test_connection(
            database_type='oracle',
            host=host,
            port=port,
            database_name=database_name,
            username=data.get('system_username'),
            password=data.get('system_password'),
            service_name=service_name
        )
        
        if connection_result['success']:
            logger.info(f"Connection test successful for {host}:{port}/{service_name}")
        else:
            logger.error(f"Connection test failed: {connection_result.get('error')}")
            
        return Response(connection_result)
        
    except Exception as e:
        logger.error(f"Database connection test failed: {str(e)}")
        return Response({
            'success': False,
            'error': f'Connection test failed: {str(e)}',
            'details': 'Check your database credentials and network connectivity'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def test_db_tier_connection_view(request):
    """
    Test database tier connection (DB hostname, system user, system password, port)
    """
    try:
        data = request.data
        logger.info(f"Testing DB tier connection with data: {data}")
        
        # Required fields for DB tier
        required_fields = ['db_hostname', 'system_username', 'system_password']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            return Response({
                'success': False,
                'error': 'Missing required fields for DB tier connection',
                'details': f'Please provide: {", ".join(missing_fields)}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # DB tier connection details
        host = data.get('db_hostname')
        port = int(data.get('port') or 1521)
        service_name = data.get('service_name') or data.get('db_name') or 'XE'
        
        logger.info(f"Testing DB tier connection to {host}:{port} with service {service_name}")
        
        # Test database connection
        connection_result = DatabaseConnectionTester.test_connection(
            database_type='oracle',
            host=host,
            port=port,
            database_name=data.get('db_name'),
            username=data.get('system_username'),
            password=data.get('system_password'),
            service_name=service_name
        )
        
        connection_result['tier'] = 'database'
        connection_result['connection_string'] = f"{host}:{port}/{service_name}"
        
        return Response(connection_result)
        
    except Exception as e:
        logger.error(f"DB tier connection test failed: {str(e)}")
        return Response({
            'success': False,
            'error': f'DB tier connection test failed: {str(e)}',
            'tier': 'database'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def test_app_tier_connection_view(request):
    """
    Test application tier connection (Application hostname, apps user, apps password, port)
    """
    try:
        data = request.data
        logger.info(f"Testing Application tier connection with data: {data}")
        
        # Required fields for Application tier
        required_fields = ['application_hostname', 'apps_username', 'apps_password']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            return Response({
                'success': False,
                'error': 'Missing required fields for Application tier connection',
                'details': f'Please provide: {", ".join(missing_fields)}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Application tier connection details (same port as DB)
        host = data.get('application_hostname')
        port = int(data.get('port') or 1521)
        service_name = data.get('service_name') or data.get('db_name') or 'XE'
        
        logger.info(f"Testing Application tier connection to {host}:{port} with service {service_name}")
        
        # Test database connection with APPS user
        connection_result = DatabaseConnectionTester.test_connection(
            database_type='oracle',
            host=host,
            port=port,
            database_name=data.get('db_name'),
            username=data.get('apps_username'),
            password=data.get('apps_password'),
            service_name=service_name
        )
        
        connection_result['tier'] = 'application'
        connection_result['connection_string'] = f"{host}:{port}/{service_name}"
        
        return Response(connection_result)
        
    except Exception as e:
        logger.error(f"Application tier connection test failed: {str(e)}")
        return Response({
            'success': False,
            'error': f'Application tier connection test failed: {str(e)}',
            'tier': 'application'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def superadmin_stats_view(request):
    """
    Get statistics for SuperAdmin dashboard
    """
    # Allow any authenticated user to access statistics
    # since they have access to the superadmin dashboard
    
    # Debug logging
    logger.info(f"SuperAdmin stats request from user: {request.user}")
    logger.info(f"Authorization header: {request.META.get('HTTP_AUTHORIZATION', 'Not provided')}")
    
    if not request.user.is_authenticated:
        logger.error(f"Unauthenticated request to superadmin stats - User: {request.user}")
        return Response({
            'error': 'Authentication required',
            'details': 'You must be logged in to access statistics',
            'debug': {
                'user': str(request.user),
                'is_authenticated': request.user.is_authenticated,
                'auth_header': request.META.get('HTTP_AUTHORIZATION', 'Missing')
            }
        }, status=status.HTTP_401_UNAUTHORIZED)
    
    try:
        logger.info("📊 Starting to fetch SuperAdmin stats...")

        # Fetch each stat individually to identify which one fails
        try:
            total_databases = Database.objects.count()
            logger.info(f"✅ Total databases: {total_databases}")
        except Exception as e:
            logger.error(f"❌ Error counting databases: {str(e)}")
            total_databases = 0

        try:
            dba_users = User.objects.filter(role='dba').count()
            logger.info(f"✅ DBA users: {dba_users}")
        except Exception as e:
            logger.error(f"❌ Error counting DBA users: {str(e)}")
            dba_users = 0

        try:
            dev_users = User.objects.filter(role='user').count()
            logger.info(f"✅ Developer users: {dev_users}")
        except Exception as e:
            logger.error(f"❌ Error counting developer users: {str(e)}")
            dev_users = 0

        try:
            pending_requests = RegistrationRequest.objects.filter(status='pending').count()
            logger.info(f"✅ Pending requests: {pending_requests}")
        except Exception as e:
            logger.error(f"❌ Error counting pending requests: {str(e)}")
            pending_requests = 0

        stats = {
            'total_databases': total_databases,
            'dba_users': dba_users,
            'dev_users': dev_users,
            'pending_requests': pending_requests
        }

        logger.info(f"📈 SuperAdmin stats successfully compiled: {stats}")

        return Response(stats)

    except Exception as e:
        logger.error(f"❌ CRITICAL: Failed to get SuperAdmin stats: {str(e)}")
        logger.exception(e)  # This will log the full stack trace
        import traceback
        logger.error(f"Full traceback: {traceback.format_exc()}")
        return Response({
            'error': 'Failed to retrieve statistics',
            'details': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_clients_view(request):
    """
    Get list of unique clients
    """
    # Allow any authenticated user to access client list
    # since they have access to the superadmin dashboard
    
    try:
        clients = Database.objects.values_list('client_name', flat=True).distinct().order_by('client_name')
        return Response(list(clients))
        
    except Exception as e:
        logger.error(f"Failed to get clients: {str(e)}")
        return Response({
            'error': 'Failed to retrieve clients'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_databases_by_client_view(request):
    """
    Get databases for a specific client
    """
    # Allow any authenticated user to access database list
    # since they have access to the superadmin dashboard
    
    try:
        client_name = request.query_params.get('client')
        if not client_name:
            return Response({
                'error': 'Client name is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        databases = Database.objects.filter(
            client_name__iexact=client_name
        ).values('id', 'db_name', 'client_name').order_by('db_name')
        
        return Response(list(databases))
        
    except Exception as e:
        logger.error(f"Failed to get databases for client: {str(e)}")
        return Response({
            'error': 'Failed to retrieve databases'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def debug_auth_view(request):
    """
    Debug authentication - check if token is being sent
    """
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    
    return Response({
        'authenticated': request.user.is_authenticated,
        'user': str(request.user) if request.user.is_authenticated else 'AnonymousUser',
        'auth_header': auth_header,
        'headers': dict(request.headers),
        'meta_auth': request.META.get('HTTP_AUTHORIZATION', 'Not found')
    })


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_all_databases_view(request):
    """
    Get all registered databases with their details
    """
    try:
        databases = Database.objects.all().select_related('created_by').order_by('client_name', 'db_name')
        
        database_list = []
        for db in databases:
            database_list.append({
                'id': db.id,
                'client_name': db.client_name,
                'db_name': db.db_name,
                'system_username': db.system_username,
                'service_name': db.service_name,
                'port': db.port,
                'db_hostname': db.db_hostname,
                'application_hostname': db.application_hostname,
                'apps_username': db.apps_username,
                'os_user_name': db.os_user_name,
                'ssh_port': db.ssh_port,
                'alert_log_path': db.alert_log_path,
                'path_of_ebsapps_env': db.path_of_ebsapps_env,
                'dsn': db.dsn,
                'dsn_for_cdb': db.dsn_for_cdb,
                'application_user': db.application_user,
                'db_user': db.db_user,
                'created_by': db.created_by.username if db.created_by else 'Unknown',
                'created_at': db.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'is_active': db.is_active
            })
        
        return Response({
            'databases': database_list,
            'total_count': len(database_list)
        })
        
    except Exception as e:
        logger.error(f"Failed to get all databases: {str(e)}")
        return Response({
            'error': 'Failed to retrieve databases'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['PUT'])
@permission_classes([permissions.IsAuthenticated])
def edit_database_view(request, database_id):
    """
    Edit/update a database's credentials and information
    """
    try:
        # Get the database record
        database = Database.objects.get(id=database_id)
        
        # Log the edit attempt
        logger.info(f"User {request.user.username} attempting to edit database {database.client_name}/{database.db_name} (ID: {database_id})")
        
        # Get the update data
        data = request.data
        
        # Debug logging
        logger.info(f"Edit request data: {data}")
        
        # Store original info for logging
        original_info = f"{database.client_name}/{database.db_name}"
        
        # Update fields if provided (only update non-empty fields)
        if data.get('client_name'):
            database.client_name = data.get('client_name')
        if data.get('db_name'):
            database.db_name = data.get('db_name')
        if data.get('system_username'):
            database.system_username = data.get('system_username')
        if data.get('system_password'):
            database.system_password = data.get('system_password')
        
        # Optional fields - update even if empty (allow clearing)
        database.system_cdb_password = data.get('system_cdb_password', database.system_cdb_password)
        database.dsn = data.get('dsn', database.dsn)
        database.dsn_for_cdb = data.get('dsn_for_cdb', database.dsn_for_cdb)
        database.alert_log_path = data.get('alert_log_path', database.alert_log_path)
        database.path_of_ebsapps_env = data.get('path_of_ebsapps_env', database.path_of_ebsapps_env)
        database.apps_username = data.get('apps_username', database.apps_username)
        database.apps_password = data.get('apps_password', database.apps_password)
        database.weblogic_password = data.get('weblogic_password', database.weblogic_password)
        database.ssh_port = data.get('ssh_port') or database.ssh_port
        database.os_user_name = data.get('os_user_name', database.os_user_name)
        database.os_user_password = data.get('os_user_password', database.os_user_password)
        database.service_name = data.get('service_name', database.service_name)
        database.port = data.get('port') or database.port
        database.application_user = data.get('application_user', database.application_user)
        database.application_user_password = data.get('application_user_password', database.application_user_password)
        database.application_hostname = data.get('application_hostname', database.application_hostname)
        database.db_user = data.get('db_user', database.db_user)
        database.db_user_password = data.get('db_user_password', database.db_user_password)
        database.db_hostname = data.get('db_hostname', database.db_hostname)
        
        # Test connection if system credentials were updated
        if data.get('system_username') or data.get('system_password') or data.get('db_hostname') or data.get('port'):
            host = database.db_hostname or database.application_hostname or 'localhost'
            port = database.port or 1521
            service_name = database.service_name or database.db_name
            
            connection_result = DatabaseConnectionTester.test_connection(
                database_type='oracle',
                host=host,
                port=port,
                database_name=database.db_name,
                username=database.system_username,
                password=database.system_password,
                service_name=service_name
            )
            
            if not connection_result['success']:
                return Response({
                    'error': 'Database connection test failed with updated credentials',
                    'details': connection_result['error']
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Save the updated database
        database.save()
        
        new_info = f"{database.client_name}/{database.db_name}"
        logger.info(f"Database {original_info} successfully updated to {new_info} by user {request.user.username}")
        
        return Response({
            'message': f'Database "{new_info}" has been successfully updated',
            'updated_database': {
                'id': database_id,
                'client_name': database.client_name,
                'db_name': database.db_name,
                'system_username': database.system_username
            }
        })
        
    except Database.DoesNotExist:
        logger.warning(f"User {request.user.username} attempted to edit non-existent database ID: {database_id}")
        return Response({
            'error': 'Database not found'
        }, status=status.HTTP_404_NOT_FOUND)
        
    except Exception as e:
        logger.error(f"Error editing database ID {database_id}: {str(e)}")
        return Response({
            'error': 'Failed to update database',
            'details': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
@permission_classes([permissions.IsAuthenticated])
def delete_database_view(request, database_id):
    """
    Delete a database and all associated credentials/data
    """
    try:
        # Get the database record
        database = Database.objects.get(id=database_id)
        
        # Log the deletion attempt
        logger.info(f"User {request.user.username} attempting to delete database {database.client_name}/{database.db_name} (ID: {database_id})")
        
        # Check if user has permission to delete (for now, any authenticated user can delete)
        # You can add more restrictive permissions here if needed
        
        # Store database info for logging before deletion
        db_info = f"{database.client_name}/{database.db_name}"
        
        # Delete associated user database access records
        UserDatabaseAccess.objects.filter(database=database).delete()
        
        # Hard delete the database to allow recreation with same client_name/db_name
        database.delete()
        
        logger.info(f"Database {db_info} successfully deleted by user {request.user.username}")
        
        return Response({
            'message': f'Database "{db_info}" has been successfully deleted',
            'deleted_database': {
                'id': database_id,
                'client_name': database.client_name,
                'db_name': database.db_name
            }
        })
        
    except Database.DoesNotExist:
        logger.warning(f"User {request.user.username} attempted to delete non-existent database ID: {database_id}")
        return Response({
            'error': 'Database not found'
        }, status=status.HTTP_404_NOT_FOUND)
        
    except Exception as e:
        logger.error(f"Error deleting database ID {database_id}: {str(e)}")
        return Response({
            'error': 'Failed to delete database',
            'details': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_all_users_view(request):
    """
    Get all users with their details
    """
    try:
        role_filter = request.query_params.get('role', None)
        
        if role_filter:
            users = User.objects.filter(role=role_filter).order_by('first_name', 'last_name')
        else:
            users = User.objects.all().order_by('role', 'first_name', 'last_name')
        
        user_list = []
        for user in users:
            # Get database access for this user
            user_database_access = UserDatabaseAccess.objects.filter(user=user).select_related('database')
            accessible_databases = [
                {
                    'id': access.database.id,
                    'client_name': access.database.client_name,
                    'db_name': access.database.db_name
                }
                for access in user_database_access
            ]
            
            user_list.append({
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'full_name': user.full_name,
                'role': user.role,
                'department': user.department,
                'phone': user.phone,
                'is_active': user.is_active,
                'date_joined': user.date_joined.strftime('%Y-%m-%d %H:%M:%S'),
                'last_login': user.last_login.strftime('%Y-%m-%d %H:%M:%S') if user.last_login else 'Never',
                'accessible_databases': accessible_databases,
                'database_count': len(accessible_databases)
            })
        
        return Response({
            'users': user_list,
            'total_count': len(user_list)
        })
        
    except Exception as e:
        logger.error(f"Failed to get all users: {str(e)}")
        return Response({
            'error': 'Failed to retrieve users'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['PUT'])
@permission_classes([permissions.IsAuthenticated])
def edit_user_view(request, user_id):
    """
    Edit/update a user's details
    """
    try:
        # Get the user record
        user = User.objects.get(id=user_id)
        
        # Log the edit attempt
        logger.info(f"User {request.user.username} attempting to edit user {user.username} (ID: {user_id})")
        
        # Get the update data
        data = request.data
        
        # Store original info for logging
        original_info = f"{user.username} ({user.email})"
        
        # Update fields if provided
        if data.get('first_name'):
            user.first_name = data.get('first_name')
        if data.get('last_name'):
            user.last_name = data.get('last_name')
        if data.get('email') and data.get('email') != user.email:
            # Check if email already exists
            if User.objects.filter(email=data.get('email')).exclude(id=user_id).exists():
                return Response({
                    'error': 'Email address already exists'
                }, status=status.HTTP_400_BAD_REQUEST)
            user.email = data.get('email')
        if data.get('username') and data.get('username') != user.username:
            # Check if username already exists
            if User.objects.filter(username=data.get('username')).exclude(id=user_id).exists():
                return Response({
                    'error': 'Username already exists'
                }, status=status.HTTP_400_BAD_REQUEST)
            user.username = data.get('username')
        if data.get('role'):
            user.role = data.get('role')
        if data.get('department') is not None:
            user.department = data.get('department')
        if data.get('phone') is not None:
            user.phone = data.get('phone')
        
        # Handle password change if provided
        if data.get('password'):
            user.set_password(data.get('password'))
        
        # Save the updated user
        user.save()
        
        # Update user_loginauth table as well
        try:
            auth_info = UserLoginAuth.objects.get(user=user)
            auth_info.username = user.username
            auth_info.email = user.email
            auth_info.first_name = user.first_name
            auth_info.last_name = user.last_name
            auth_info.role = user.role
            auth_info.client = user.department
            auth_info.phone = user.phone
            if data.get('password'):
                auth_info.password_hash = user.password
            auth_info.save()
        except UserLoginAuth.DoesNotExist:
            # Create if doesn't exist
            UserLoginAuth.objects.create(
                user=user,
                username=user.username,
                email=user.email,
                first_name=user.first_name,
                last_name=user.last_name,
                role=user.role,
                client=user.department,
                phone=user.phone,
                password_hash=user.password,
                is_active=user.is_active
            )
        
        new_info = f"{user.username} ({user.email})"
        logger.info(f"User {original_info} successfully updated to {new_info} by {request.user.username}")
        
        return Response({
            'message': f'User "{user.full_name}" has been successfully updated',
            'updated_user': {
                'id': user_id,
                'username': user.username,
                'email': user.email,
                'full_name': user.full_name,
                'role': user.role
            }
        })
        
    except User.DoesNotExist:
        logger.warning(f"User {request.user.username} attempted to edit non-existent user ID: {user_id}")
        return Response({
            'error': 'User not found'
        }, status=status.HTTP_404_NOT_FOUND)
        
    except Exception as e:
        logger.error(f"Error editing user ID {user_id}: {str(e)}")
        return Response({
            'error': 'Failed to update user',
            'details': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
@permission_classes([permissions.IsAuthenticated])
def delete_user_view(request, user_id):
    """
    Delete a user and all associated data
    """
    try:
        # Get the user record
        user = User.objects.get(id=user_id)
        
        # Prevent deletion of current user
        if user.id == request.user.id:
            return Response({
                'error': 'Cannot delete your own account'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Log the deletion attempt
        logger.info(f"User {request.user.username} attempting to delete user {user.username} (ID: {user_id})")
        
        # Store user info for logging before deletion
        user_info = f"{user.full_name} ({user.username})"
        
        # Delete associated records
        UserDatabaseAccess.objects.filter(user=user).delete()
        UserSession.objects.filter(user=user).delete()
        UserLoginAuth.objects.filter(user=user).delete()
        
        # Hard delete the user to allow recreation with same email/username
        user.delete()
        
        logger.info(f"User {user_info} successfully deleted by user {request.user.username}")
        
        return Response({
            'message': f'User "{user_info}" has been successfully deleted',
            'deleted_user': {
                'id': user_id,
                'username': user.username,
                'full_name': user.full_name
            }
        })
        
    except User.DoesNotExist:
        logger.warning(f"User {request.user.username} attempted to delete non-existent user ID: {user_id}")
        return Response({
            'error': 'User not found'
        }, status=status.HTTP_404_NOT_FOUND)
        
    except Exception as e:
        logger.error(f"Error deleting user ID {user_id}: {str(e)}")
        return Response({
            'error': 'Failed to delete user',
            'details': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET', 'POST'])
@permission_classes([permissions.AllowAny])
def test_oracle_simple(request):
    """
    Simple Oracle connection test for debugging
    """
    try:
        # Try to import cx_Oracle
        import cx_Oracle
        oracle_available = True
        oracle_version = cx_Oracle.version
    except ImportError:
        return Response({
            'oracle_available': False,
            'error': 'cx_Oracle not installed',
            'solution': 'Run: pip install cx_Oracle'
        })
    
    if request.method == 'GET':
        return Response({
            'oracle_available': oracle_available,
            'oracle_version': oracle_version,
            'message': 'Send POST with connection details to test'
        })
    
    # POST - Test connection
    data = request.data
    required_fields = ['host', 'port', 'service_name', 'username', 'password']
    
    for field in required_fields:
        if not data.get(field):
            return Response({
                'error': f'Missing required field: {field}',
                'required_fields': required_fields
            }, status=400)
    
    try:
        host = data['host']
        port = int(data['port'])
        service_name = data['service_name']
        username = data['username']
        password = data['password']
        
        # Test Oracle connection
        logger.info(f"Testing Oracle connection to {host}:{port}/{service_name}")
        
        dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
        logger.info(f"Created DSN: {dsn}")
        
        connection = cx_Oracle.connect(username, password, dsn)
        
        # Test query
        cursor = connection.cursor()
        cursor.execute("SELECT 1 FROM DUAL")
        result = cursor.fetchone()
        cursor.close()
        connection.close()
        
        return Response({
            'success': True,
            'message': f'Successfully connected to Oracle {host}:{port}/{service_name}',
            'test_query_result': result[0] if result else None,
            'dsn': str(dsn)
        })
        
    except cx_Oracle.DatabaseError as e:
        error_obj, = e.args
        logger.error(f"Oracle DatabaseError: {error_obj.message}")
        return Response({
            'success': False,
            'error': f'Oracle Database Error: {error_obj.message}',
            'error_code': error_obj.code if hasattr(error_obj, 'code') else None,
            'dsn': str(dsn) if 'dsn' in locals() else None
        }, status=400)
        
    except Exception as e:
        logger.error(f"Oracle connection test failed: {str(e)}")
        return Response({
            'success': False,
            'error': f'Connection failed: {str(e)}',
            'error_type': type(e).__name__
        }, status=500)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_user_client_databases_view(request):
    """
    Get databases accessible to the current user

    NOTE: Client-based filtering removed - all users can see all databases
    since this tool is for a single client
    """
    try:
        user = request.user

        # Return all active databases for all users (client filtering removed)
        databases = Database.objects.filter(is_active=True).values(
            'id', 'db_name', 'client_name', 'system_username',
            'dsn', 'service_name', 'port', 'db_hostname'
        ).order_by('client_name', 'db_name')

        return Response({
            'databases': list(databases),
            'user_client': user.department,
            'user_role': user.role
        })

    except Exception as e:
        logger.error(f"Failed to get user client databases: {str(e)}")
        return Response({
            'error': 'Failed to retrieve databases'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def connect_to_database_view(request):
    """
    Connect to a specific database for DBA/User
    """
    try:
        database_id = request.data.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        user = request.user
        
        # Get the database
        try:
            database = Database.objects.get(id=database_id)
        except Database.DoesNotExist:
            return Response({
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check if user has access to this database based on their client
        if user.role in ['dba', 'user']:
            if not user.department or database.client_name.upper() != user.department.upper():
                return Response({
                    'error': 'Access denied. Database does not belong to your client.'
                }, status=status.HTTP_403_FORBIDDEN)
        
        # Test the database connection
        try:
            dsn = database.dsn
            if not dsn:
                # Build DSN if not provided
                if database.db_hostname and database.service_name:
                    port = database.port or 1521
                    dsn = f"{database.db_hostname}:{port}/{database.service_name}"
                else:
                    return Response({
                        'error': 'Database connection information incomplete'
                    }, status=status.HTTP_400_BAD_REQUEST)

            # Log connection details (mask password for security)
            logger.info(f"=== Database Connection Attempt ===")
            logger.info(f"User: {user.username}")
            logger.info(f"Client: {database.client_name}")
            logger.info(f"Instance: {database.db_name}")
            logger.info(f"Database ID: {database.id}")
            logger.info(f"Connection Details:")
            logger.info(f"  - Hostname: {database.db_hostname}")
            logger.info(f"  - Port: {database.port or 1521}")
            logger.info(f"  - Service Name: {database.service_name}")
            logger.info(f"  - DSN: {dsn}")
            logger.info(f"  - System Username: {database.system_username}")
            logger.info(f"  - Password Length: {len(database.system_password) if database.system_password else 0} chars")
            logger.info(f"  - Password Starts With: {database.system_password[:3] if database.system_password and len(database.system_password) >= 3 else 'N/A'}***")
            logger.info(f"=== End Connection Details ===")

            # Test connection
            import cx_Oracle
            connection = cx_Oracle.connect(
                user=database.system_username,
                password=database.system_password,
                dsn=dsn
            )
            
            # Get basic database info
            cursor = connection.cursor()
            cursor.execute("SELECT banner FROM v$version WHERE ROWNUM = 1")
            version_info = cursor.fetchone()
            
            cursor.execute("SELECT name FROM v$database")
            db_name_result = cursor.fetchone()
            
            cursor.close()
            connection.close()
            
            logger.info(f"User {user.username} successfully connected to database {database.client_name}/{database.db_name}")
            
            return Response({
                'success': True,
                'message': f'Successfully connected to {database.client_name}/{database.db_name}',
                'database_info': {
                    'id': database.id,
                    'client_name': database.client_name,
                    'db_name': database.db_name,
                    'version': version_info[0] if version_info else 'Unknown',
                    'actual_db_name': db_name_result[0] if db_name_result else 'Unknown',
                    'hostname': database.db_hostname,
                    'service_name': database.service_name,
                    'port': database.port
                }
            })
            
        except Exception as conn_error:
            logger.error(f"=== DATABASE CONNECTION FAILED ===")
            logger.error(f"User: {user.username}")
            logger.error(f"Client: {database.client_name}")
            logger.error(f"Instance: {database.db_name}")
            logger.error(f"Error Type: {type(conn_error).__name__}")
            logger.error(f"Error Message: {str(conn_error)}")
            logger.error(f"Connection String Used:")
            logger.error(f"  - DSN: {dsn}")
            logger.error(f"  - Username: {database.system_username}")
            logger.error(f"  - Hostname: {database.db_hostname}")
            logger.error(f"  - Port: {database.port or 1521}")
            logger.error(f"  - Service Name: {database.service_name}")

            # Check for specific Oracle errors
            error_str = str(conn_error)
            if 'ORA-12514' in error_str:
                logger.error(f"ORA-12514: Service name '{database.service_name}' is not known to the listener")
                logger.error(f"Possible issues:")
                logger.error(f"  1. Service name is incorrect (check tnsnames.ora or lsnrctl services)")
                logger.error(f"  2. Database instance is not registered with the listener")
                logger.error(f"  3. Service name case sensitivity issue")
            elif 'ORA-12541' in error_str:
                logger.error(f"ORA-12541: Listener not available at {database.db_hostname}:{database.port or 1521}")
            elif 'ORA-01017' in error_str:
                logger.error(f"ORA-01017: Invalid username/password for '{database.system_username}'")
            elif 'ORA-12545' in error_str:
                logger.error(f"ORA-12545: Host '{database.db_hostname}' is unreachable")

            logger.error(f"=== END CONNECTION FAILURE ===")

            return Response({
                'success': False,
                'error': f'Failed to connect to database: {str(conn_error)}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
    except Exception as e:
        logger.error(f"Database connection endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process database connection request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def get_client_ip(request):
    """
    Get client IP address from request
    """
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0]
    else:
        ip = request.META.get('REMOTE_ADDR')
    return ip


# DBA Updates API Views

@api_view(['GET', 'POST'])
@permission_classes([permissions.IsAuthenticated])
def dba_updates_list(request):
    """
    List all DBA updates (GET) or create a new update (POST)
    """
    if request.method == 'GET':
        # Get updates filtered by user's client if not DBA
        user = request.user
        if user.role == 'dba':
            # DBAs can see all updates they sent (excluding dismissed ones)
            updates = DBAUpdate.objects.filter(sent_by=user, is_active=True).exclude(
                dismissed_status__user=user
            ).order_by('-created_at')
        else:
            # Regular users see:
            # 1. Updates for their department (broadcast)
            # 2. Updates specifically for them (individual notifications)
            from django.db.models import Q
            client_name = user.department  # department stores client name
            user_email = user.email
            # Note: client_name is auto-converted to uppercase by model
            user_filter = f"USER:{user_email}".upper()

            updates = DBAUpdate.objects.filter(
                Q(client_name__iexact=client_name) |  # Department-wide updates
                Q(client_name=user_filter),  # Individual user notifications (uppercase)
                is_active=True
            ).exclude(
                dismissed_status__user=user
            ).order_by('-created_at')

            logger.info(f"📬 Fetching updates for {user_email}:")
            logger.info(f"   Department filter: {client_name}")
            logger.info(f"   Individual filter: {user_filter}")
            logger.info(f"   Total updates found: {updates.count()}")
        
        serializer = DBAUpdateSerializer(updates, many=True, context={'request': request})
        return Response({
            'success': True,
            'updates': serializer.data,
            'count': len(serializer.data)
        })
    
    elif request.method == 'POST':
        # Only DBAs can create updates
        if request.user.role != 'dba':
            return Response({
                'error': 'Only DBAs can create updates'
            }, status=status.HTTP_403_FORBIDDEN)
        
        serializer = DBAUpdateCreateSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            update = serializer.save()
            response_serializer = DBAUpdateSerializer(update, context={'request': request})
            logger.info(f"DBA {request.user.username} created update for {update.client_name}/{update.instance_name}")
            return Response({
                'success': True,
                'message': 'Update created successfully',
                'update': response_serializer.data
            }, status=status.HTTP_201_CREATED)
        
        return Response({
            'error': 'Invalid data',
            'details': serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([permissions.IsAuthenticated])
def dba_update_detail(request, update_id):
    """
    Get, update, or delete a specific DBA update
    """
    try:
        update = DBAUpdate.objects.get(id=update_id, is_active=True)
    except DBAUpdate.DoesNotExist:
        return Response({
            'error': 'Update not found'
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Permission check
    user = request.user
    # Allow access if:
    # 1. User is DBA
    # 2. Update is for user's department (department-wide)
    # 3. Update is for this specific user (individual notification)
    is_for_department = update.client_name.upper() == user.department.upper()
    is_for_user = update.client_name == f"USER:{user.email}".upper()  # client_name is uppercase

    if user.role != 'dba' and not is_for_department and not is_for_user:
        return Response({
            'error': 'Permission denied'
        }, status=status.HTTP_403_FORBIDDEN)
    
    if request.method == 'GET':
        serializer = DBAUpdateSerializer(update, context={'request': request})
        return Response({
            'success': True,
            'update': serializer.data
        })
    
    elif request.method == 'PUT':
        # Only the sender can update
        if update.sent_by != user:
            return Response({
                'error': 'Only the sender can update this'
            }, status=status.HTTP_403_FORBIDDEN)
        
        serializer = DBAUpdateCreateSerializer(update, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            update = serializer.save()
            response_serializer = DBAUpdateSerializer(update, context={'request': request})
            return Response({
                'success': True,
                'message': 'Update modified successfully',
                'update': response_serializer.data
            })
        
        return Response({
            'error': 'Invalid data',
            'details': serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)
    
    elif request.method == 'DELETE':
        # Only the sender can delete
        if update.sent_by != user:
            return Response({
                'error': 'Only the sender can delete this'
            }, status=status.HTTP_403_FORBIDDEN)
        
        update.is_active = False
        update.save()
        logger.info(f"DBA {user.username} deleted update {update_id}")
        return Response({
            'success': True,
            'message': 'Update deleted successfully'
        })


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def mark_update_as_read(request, update_id):
    """
    Mark a DBA update as read by the current user
    """
    try:
        update = DBAUpdate.objects.get(id=update_id, is_active=True)
    except DBAUpdate.DoesNotExist:
        return Response({
            'error': 'Update not found'
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Permission check - user must be from the same client
    user = request.user
    if user.role != 'dba' and update.client_name.upper() != user.department.upper():
        return Response({
            'error': 'Permission denied'
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Create or get read status
    read_status, created = DBAUpdateReadStatus.objects.get_or_create(
        update=update,
        user=user
    )
    
    if created:
        logger.info(f"User {user.username} marked update {update_id} as read")
        return Response({
            'success': True,
            'message': 'Update marked as read'
        })
    else:
        return Response({
            'success': True,
            'message': 'Update already marked as read'
        })


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def dismiss_update(request, update_id):
    """
    Dismiss/close a DBA update for the current user
    """
    try:
        update = DBAUpdate.objects.get(id=update_id, is_active=True)
    except DBAUpdate.DoesNotExist:
        return Response({
            'error': 'Update not found'
        }, status=status.HTTP_404_NOT_FOUND)

    # Permission check - user must be from the same client or notification is for them
    user = request.user
    is_for_department = update.client_name.upper() == user.department.upper()
    is_for_user = update.client_name == f"USER:{user.email}".upper()  # client_name is uppercase

    if user.role != 'dba' and not is_for_department and not is_for_user:
        return Response({
            'error': 'Permission denied'
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Create or get dismissed status
    dismissed_status, created = DBAUpdateDismissedStatus.objects.get_or_create(
        update=update,
        user=user
    )
    
    if created:
        logger.info(f"User {user.username} dismissed update {update_id}")
        return Response({
            'success': True,
            'message': 'Update dismissed successfully'
        })
    else:
        return Response({
            'success': True,
            'message': 'Update already dismissed'
        })


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def clear_all_user_updates(request):
    """
    Clear all DBA updates for the current user (developers/users)
    """
    user = request.user

    # Get all active updates visible to this user
    if user.role == 'dba':
        # DBAs see updates they sent
        updates = DBAUpdate.objects.filter(
            sent_by=user,
            is_active=True
        )
    else:
        # Developers/users see updates for their department or specifically for them
        updates = DBAUpdate.objects.filter(
            Q(client_name__iexact=user.department) | Q(client_name__iexact=f"USER:{user.email}"),
            is_active=True
        )

    # Dismiss all updates for this user
    cleared_count = 0
    for update in updates:
        dismissed_status, created = DBAUpdateDismissedStatus.objects.get_or_create(
            update=update,
            user=user
        )
        if created:
            cleared_count += 1

    logger.info(f"User {user.username} cleared {cleared_count} updates")
    return Response({
        'success': True,
        'message': f'Cleared {cleared_count} notification(s) successfully',
        'cleared_count': cleared_count
    })


@api_view(['DELETE'])
@permission_classes([permissions.IsAuthenticated])
def clear_all_updates(request):
    """
    Clear all DBA updates from DBA's view only (doesn't affect developers)
    """
    if request.user.role != 'dba':
        return Response({
            'error': 'Only DBAs can clear all updates'
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Get all updates sent by this DBA
    updates = DBAUpdate.objects.filter(
        sent_by=request.user,
        is_active=True
    )
    
    # Mark each update as dismissed for the DBA (so they don't see it in their view)
    cleared_count = 0
    for update in updates:
        dismissed_status, created = DBAUpdateDismissedStatus.objects.get_or_create(
            update=update,
            user=request.user  # DBA dismisses their own updates
        )
        if created:
            cleared_count += 1
    
    logger.info(f"DBA {request.user.username} cleared {cleared_count} updates from their view")
    return Response({
        'success': True,
        'message': f'Cleared {cleared_count} updates from your view successfully',
        'cleared_count': cleared_count
    })


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def dba_updates_stats(request):
    """
    Get statistics about DBA updates
    """
    user = request.user
    
    if user.role == 'dba':
        # Stats for DBAs - their sent updates
        total_sent = DBAUpdate.objects.filter(sent_by=user, is_active=True).count()
        recent_sent = DBAUpdate.objects.filter(
            sent_by=user,
            is_active=True,
            created_at__gte=timezone.now() - timedelta(days=7)
        ).count()
        
        return Response({
            'success': True,
            'stats': {
                'total_sent': total_sent,
                'recent_sent': recent_sent,
                'role': 'dba'
            }
        })
    else:
        # Stats for regular users - updates for their client
        client_name = user.department
        total_updates = DBAUpdate.get_active_updates(client_name=client_name).count()
        unread_count = DBAUpdate.get_active_updates(client_name=client_name).exclude(
            read_status__user=user
        ).count()
        
        return Response({
            'success': True,
            'stats': {
                'total_updates': total_updates,
                'unread_count': unread_count,
                'client': client_name,
                'role': 'user'
            }
        })


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def manual_cleanup_old_updates(request):
    """
    Manual cleanup of old updates (admin/superuser only)
    """
    if not request.user.is_superuser:
        return Response({
            'error': 'Only superusers can perform manual cleanup'
        }, status=status.HTTP_403_FORBIDDEN)
    
    days = request.data.get('days', 30)  # Default 30 days
    try:
        days = int(days)
        if days < 1:
            raise ValueError("Days must be positive")
    except (ValueError, TypeError):
        return Response({
            'error': 'Invalid days parameter'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    deleted_count = DBAUpdate.cleanup_old_updates(days=days)
    logger.info(f"Manual cleanup: {request.user.username} deleted {deleted_count} updates older than {days} days")
    
    return Response({
        'success': True,
        'message': f'Cleaned up {deleted_count} updates older than {days} days',
        'deleted_count': deleted_count,
        'days': days
    })


@api_view(['GET', 'POST'])
@permission_classes([permissions.IsAuthenticated])
def requests_list(request):
    """
    GET: Get list of all requests (for DBA dashboard)
    POST: Create a new request (bounce request, responsibility request, etc.)
    """
    user = request.user

    if request.method == 'POST':
        # Handle POST request (create new request)
        return create_new_request(request)

    # Handle GET request (list all requests)
    # Only DBA and admin can view all requests
    if user.role not in ['admin', 'dba']:
        return Response({
            'success': False,
            'error': 'Only admin and DBA can view all requests'
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Get all requests with user information
    requests = Request.objects.select_related('user', 'resolved_by').all()
    
    requests_data = []
    for req in requests:
        requests_data.append({
            'id': req.id,
            'title': req.title,
            'description': req.description,
            'request_type': req.request_type,
            'status': req.status,
            'priority': req.priority,
            'created_at': req.created_at.isoformat(),
            'updated_at': req.updated_at.isoformat(),
            'resolved_at': req.resolved_at.isoformat() if req.resolved_at else None,
            'user_email': req.user.email,
            'user_first_name': req.user.first_name,
            'user_last_name': req.user.last_name,
            'user_department': req.user.department,
            'resolved_by': req.resolved_by.full_name if req.resolved_by else None,
            'access_from_date': req.access_from_date.isoformat() if req.access_from_date else None,
            'access_to_date': req.access_to_date.isoformat() if req.access_to_date else None
        })
    
    return Response({
        'success': True,
        'requests': requests_data,
        'total_count': len(requests_data),
        'pending_count': len([r for r in requests_data if r['status'] == 'pending']),
        'in_progress_count': len([r for r in requests_data if r['status'] == 'in_progress']),
        'completed_count': len([r for r in requests_data if r['status'] == 'completed'])
    })


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def request_action(request, request_id):
    """
    Handle request actions (assign, reject, complete)
    """
    try:
        logger.info("="*80)
        logger.info(f"🔵 REQUEST ACTION ENDPOINT HIT")
        logger.info(f"Request ID: {request_id}")
        logger.info(f"Method: {request.method}")
        logger.info(f"User: {request.user.email if request.user else 'None'}")
        logger.info(f"Is Authenticated: {request.user.is_authenticated if request.user else False}")
        logger.info("="*80)

        user = request.user

        # Only DBA and admin can perform actions on requests
        if user.role not in ['admin', 'dba']:
            logger.warning(f"❌ User {user.email} with role {user.role} attempted to perform action")
            return Response({
                'success': False,
                'error': 'Only admin and DBA can perform actions on requests'
            }, status=status.HTTP_403_FORBIDDEN)

        try:
            request_entry = Request.objects.get(id=request_id)
        except Request.DoesNotExist:
            return Response({
                'success': False,
                'error': 'Request not found'
            }, status=status.HTTP_404_NOT_FOUND)

        action = request.data.get('action')
        notes = request.data.get('notes', '')

        # Add detailed logging
        logger.info("="*80)
        logger.info(f"📋 REQUEST ACTION HANDLER")
        logger.info("="*80)
        logger.info(f"Request ID: {request_id}")
        logger.info(f"Action: {action}")
        logger.info(f"Request Type: {request_entry.request_type}")
        logger.info(f"User: {user.email}")
        logger.info(f"Notes: {notes if notes else '(none)'}")
        logger.info("="*80)

        if not action:
            return Response({
                'success': False,
                'error': 'Action is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        from django.utils import timezone

        if action == 'accept' and request_entry.request_type == 'database_access':
            # Handle EBS responsibility assignment for database_access requests
            try:
                # Parse the request description to extract details
                description = request_entry.description

                # Extract user email/username
                user_email = None
                ebs_username = None
                if 'User:' in description:
                    user_line = description.split('User:')[1].split('\n')[0].strip()
                    # Format: "Name (email)"
                    if '(' in user_line and ')' in user_line:
                        user_email = user_line.split('(')[1].split(')')[0].strip()

                # Extract responsibility key
                resp_key = None
                if 'Key:' in description:
                    resp_key = description.split('Key:')[1].split('\n')[0].strip()

                # Extract application short name
                # Look for "App Short Name:" first (new format), fallback to "Application:" (old format)
                app_short_name = None
                app_full_name = None
                if 'App Short Name:' in description:
                    app_short_name = description.split('App Short Name:')[1].split('\n')[0].strip()
                elif 'Application:' in description:
                    # Old format - we have the full application name, need to query for short name
                    app_full_name = description.split('Application:')[1].split('\n')[0].strip()

                # Extract security group (default to STANDARD if not found)
                security_group = 'STANDARD'
                if 'Security Group:' in description:
                    security_group = description.split('Security Group:')[1].split('\n')[0].strip()

                # Extract database instance
                database_name = None
                if 'Database:' in description:
                    database_name = description.split('Database:')[1].split('\n')[0].split()[0].strip()

                # Get database connection to query for missing information
                try:
                    db = Database.objects.get(db_name=database_name)

                    # Create Oracle connection
                    import cx_Oracle
                    dsn = cx_Oracle.makedsn(
                        db.db_hostname,
                        db.port,
                        service_name=db.service_name
                    )
                    connection = cx_Oracle.connect(
                        user=db.apps_username,
                        password=db.apps_password,
                        dsn=dsn
                    )
                    cursor = connection.cursor()

                    try:
                        # 1. Query EBS username from email if not already found
                        if user_email and not ebs_username:
                            logger.info(f"🔍 Querying Oracle to find EBS username for email: {user_email}")
                            username_query = """
                                SELECT user_name
                                FROM apps.fnd_user
                                WHERE UPPER(email_address) = UPPER(:email)
                                AND ROWNUM = 1
                            """
                            cursor.execute(username_query, {'email': user_email})
                            result = cursor.fetchone()

                            if result:
                                ebs_username = result[0]
                                logger.info(f"✅ Found EBS username: {ebs_username}")
                            else:
                                logger.error(f"❌ Could not find EBS username for email: {user_email}")

                        # 2. Query application_short_name if we only have the full application name
                        if app_full_name and not app_short_name and resp_key:
                            logger.info(f"⚠️  Only have full application name: {app_full_name}")
                            logger.info(f"🔍 Querying Oracle to find application_short_name for responsibility: {resp_key}")

                            app_query = """
                                SELECT fa.application_short_name
                                FROM apps.fnd_responsibility_vl fr
                                JOIN apps.fnd_application fa ON fr.application_id = fa.application_id
                                WHERE fr.responsibility_key = :resp_key
                                AND fr.end_date IS NULL
                                AND ROWNUM = 1
                            """
                            cursor.execute(app_query, {'resp_key': resp_key})
                            result = cursor.fetchone()

                            if result:
                                app_short_name = result[0]
                                logger.info(f"✅ Found application_short_name: {app_short_name}")
                            else:
                                logger.error(f"❌ Could not find application_short_name for responsibility key: {resp_key}")
                    finally:
                        cursor.close()
                        connection.close()

                except Exception as e:
                    logger.error(f"❌ Error querying Oracle for missing information: {str(e)}")
                    logger.error(traceback.format_exc())

                # Extract access period
                start_date = request_entry.access_from_date if hasattr(request_entry, 'access_from_date') and request_entry.access_from_date else timezone.now().date()
                end_date = request_entry.access_to_date if hasattr(request_entry, 'access_to_date') and request_entry.access_to_date else None

                logger.info("")
                logger.info("="*80)
                logger.info("📋 EXTRACTED VALUES FROM REQUEST")
                logger.info("="*80)
                logger.info(f"Request ID: {request_entry.id}")
                logger.info(f"EBS Username: {ebs_username}")
                logger.info(f"Responsibility Key: {resp_key}")
                logger.info(f"Application Short Name (RESP_APP): {app_short_name}")
                logger.info(f"Security Group: {security_group}")
                logger.info(f"Database Name: {database_name}")
                logger.info(f"Start Date: {start_date}")
                logger.info(f"End Date: {end_date}")
                logger.info("="*80)

                if not all([ebs_username, resp_key, app_short_name, database_name]):
                    return Response({
                        'success': False,
                        'error': f'Missing required information. Username: {ebs_username}, Resp Key: {resp_key}, App: {app_short_name}, DB: {database_name}'
                    }, status=status.HTTP_400_BAD_REQUEST)

                # Get the database connection
                try:
                    db = Database.objects.get(db_name=database_name)
                    logger.info("")
                    logger.info("="*80)
                    logger.info("🗄️ DATABASE CONFIGURATION")
                    logger.info("="*80)
                    logger.info(f"Database Name: {db.db_name}")
                    logger.info(f"DB Hostname: {db.db_hostname}")
                    logger.info(f"Application Hostname: {db.application_hostname}")
                    logger.info(f"Port: {db.port}")
                    logger.info(f"Service Name: {db.service_name}")
                    logger.info(f"SSH Port: {db.ssh_port or 22}")
                    logger.info(f"OS Username: {db.os_user_name}")
                    logger.info(f"OS Password: {'***SET***' if db.os_user_password else 'NOT SET'}")
                    logger.info(f"Apps Username: {db.apps_username}")
                    logger.info(f"Apps Password: {'***SET***' if db.apps_password else 'NOT SET'}")
                    logger.info(f"Path of EBSapps.env: {db.path_of_ebsapps_env or 'NOT SET'}")
                    logger.info("="*80)
                except Database.DoesNotExist:
                    return Response({
                        'success': False,
                        'error': f'Database {database_name} not found'
                    }, status=status.HTTP_404_NOT_FOUND)

                # Execute the responsibility assignment via application tier
                try:
                    logger.info("="*80)
                    logger.info("🚀 STARTING RESPONSIBILITY ASSIGNMENT")
                    logger.info("="*80)

                    # Get SSH credentials for application operations
                    logger.info("STEP 1: Getting SSH credentials")
                    try:
                        ssh_creds = get_ssh_credentials(db, operation_type='application')
                    except Exception as e:
                        logger.error(f"❌ Error getting SSH credentials: {str(e)}")
                        return Response({
                            'success': False,
                            'error': f'SSH configuration error: {str(e)}'
                        }, status=status.HTTP_400_BAD_REQUEST)

                    # Validate hostname
                    hostname = ssh_creds['hostname']
                    if not hostname:
                        logger.error("❌ No application hostname configured!")
                        return Response({
                            'success': False,
                            'error': 'Application hostname not configured for this database'
                        }, status=status.HTTP_400_BAD_REQUEST)

                    # Validate credentials
                    if not ssh_creds['ssh_username'] or not ssh_creds['ssh_password']:
                        logger.error("❌ SSH credentials not configured!")
                        return Response({
                            'success': False,
                            'error': 'SSH credentials not configured. Please provide either OS user credentials or Application user credentials for direct login.'
                        }, status=status.HTTP_400_BAD_REQUEST)

                    logger.info(f"  📍 Hostname: {hostname}")
                    logger.info(f"  👤 SSH Username: {ssh_creds['ssh_username']}")
                    logger.info(f"  🔐 SSH Password: {'*' * len(ssh_creds['ssh_password'])}")
                    logger.info(f"  🔌 SSH Port: {ssh_creds['ssh_port']}")
                    logger.info(f"  🔄 Mode: {'TKD (sudo su)' if ssh_creds['needs_sudo_su'] else 'TEST (direct login)'}")
                    if ssh_creds['needs_sudo_su']:
                        logger.info(f"  🎯 Target User: {ssh_creds['target_user']}")

                    logger.info("")
                    logger.info("STEP 2: Establishing SSH connection...")
                    logger.info(f"  Connecting to {hostname}:{ssh_creds['ssh_port']} as {ssh_creds['ssh_username']}")

                    # SSH connection to application tier
                    ssh = paramiko.SSHClient()
                    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

                    ssh.connect(
                        hostname=hostname,
                        port=ssh_creds['ssh_port'],
                        username=ssh_creds['ssh_username'],
                        password=ssh_creds['ssh_password'],
                        timeout=15
                    )

                    logger.info("✅ SSH connection established successfully!")
                    logger.info("")

                    # Prepare the SQL*Plus script
                    end_date_sql = f"TO_DATE('{end_date.strftime('%Y-%m-%d')}', 'YYYY-MM-DD')" if end_date else 'NULL'
                    start_date_sql = f"TO_DATE('{start_date.strftime('%Y-%m-%d')}', 'YYYY-MM-DD')"

                    sql_script = f"""
SET SERVEROUTPUT ON SIZE 1000000
SET ECHO OFF
SET FEEDBACK OFF
WHENEVER SQLERROR EXIT SQL.SQLCODE
WHENEVER OSERROR EXIT FAILURE

BEGIN
   fnd_user_pkg.addresp(
      username       => '{ebs_username}',
      resp_app       => '{app_short_name}',
      resp_key       => '{resp_key}',
      security_group => '{security_group}',
      description    => 'Added via DB GENIE - Request #{request_entry.id}',
      start_date     => {start_date_sql},
      end_date       => {end_date_sql}
   );
   COMMIT;
   DBMS_OUTPUT.put_line('SUCCESS: Responsibility added to user {ebs_username}');
EXCEPTION
   WHEN OTHERS THEN
      DBMS_OUTPUT.put_line('ERROR: ' || SQLERRM);
      ROLLBACK;
      RAISE;
END;
/
EXIT;
"""

                    logger.info("="*80)
                    logger.info("📄 SQL SCRIPT TO BE EXECUTED")
                    logger.info("="*80)
                    logger.info(sql_script)
                    logger.info("="*80)

                    # Execute via SQL*Plus
                    # Use apps credentials for EBS operations
                    logger.info("STEP 3: Preparing SQL*Plus execution")
                    apps_user = db.apps_username or 'apps'
                    apps_pass = db.apps_password
                    db_host = db.db_hostname or hostname
                    db_port = db.port or 1521
                    db_service = db.service_name or db.db_name

                    logger.info(f"  👤 Apps Username: {apps_user}")
                    logger.info(f"  🔐 Apps Password: {'*' * len(apps_pass) if apps_pass else 'NOT SET'}")
                    logger.info(f"  📍 DB Host: {db_host}")
                    logger.info(f"  🔌 DB Port: {db_port}")
                    logger.info(f"  🗄️ Service Name: {db_service}")

                    if not apps_pass:
                        logger.error("❌ Apps password not configured!")
                        return Response({
                            'success': False,
                            'error': 'Apps password not configured for this database'
                        }, status=status.HTTP_400_BAD_REQUEST)

                    logger.info("")
                    logger.info("STEP 4: Validating application user configuration")
                    # Validate application user
                    app_user = ssh_creds['target_user'] if ssh_creds['needs_sudo_su'] else ssh_creds['ssh_username']
                    if not app_user:
                        logger.error("❌ Application user not configured!")
                        return Response({
                            'success': False,
                            'error': 'Application user (e.g., apebprj2, aoebpr1) not configured for this database. Please update the database settings.'
                        }, status=status.HTTP_400_BAD_REQUEST)

                    logger.info(f"  👤 Application User: {app_user}")
                    logger.info(f"  📁 EBS Environment Path: {db.path_of_ebsapps_env or 'Not configured'}")
                    if ssh_creds['needs_sudo_su']:
                        logger.info(f"  🔄 TKD Mode: Will use sudo su to switch from {ssh_creds['ssh_username']} to {app_user}")
                    else:
                        logger.info(f"  ✅ TEST Mode: Already logged in as {app_user} (direct login)")

                    # Create a temporary SQL file on the remote server using heredoc
                    import uuid
                    temp_sql_filename = f"/tmp/dbgenie_resp_{uuid.uuid4().hex[:8]}.sql"

                    logger.info("")
                    logger.info(f"STEP 5: Creating temporary SQL file on remote server")
                    logger.info(f"  📄 Filename: {temp_sql_filename}")

                    # Use heredoc to create the SQL file - this is more reliable than echo with complex scripts
                    create_file_cmd = f"""cat > {temp_sql_filename} << 'EOFDBGENIE'
{sql_script}
EOFDBGENIE"""

                    # Execute the heredoc command to create the file
                    logger.info("  📤 Uploading SQL script...")
                    try:
                        stdin, stdout, stderr = ssh.exec_command(create_file_cmd, timeout=10)
                        exit_status = stdout.channel.recv_exit_status()  # Wait for completion
                        logger.info(f"  Exit status: {exit_status}")

                        create_error = stderr.read().decode('utf-8')
                        if create_error:
                            logger.error(f"  ❌ Error creating SQL file: {create_error}")
                            ssh.close()
                            return Response({
                                'success': False,
                                'error': f'Failed to create SQL file on server: {create_error}'
                            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                        logger.info("  ✅ SQL file created successfully")
                    except Exception as file_error:
                        logger.error(f"  ❌ Exception creating SQL file: {str(file_error)}")
                        ssh.close()
                        return Response({
                            'success': False,
                            'error': f'Failed to create SQL file: {str(file_error)}'
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                    # SQL*Plus will be available after sourcing the EBS environment file
                    logger.info("")
                    logger.info("STEP 5.5: Preparing to execute SQL*Plus as application user")

                    # Get the EBS environment file path
                    ebs_env_path = db.path_of_ebsapps_env or ''

                    # Create shell script that sources EBS environment and then runs sqlplus
                    # The 'r' was being interpreted as a command, not stdin input for interactive prompt
                    # Instead, we need to explicitly source the EBS environment file with 'run' argument
                    if ebs_env_path:
                        # Source the specific EBS environment file
                        shell_script = f"""
# Source the EBS environment file
if [ -f "{ebs_env_path}" ]; then
    . "{ebs_env_path}" run
else
    echo "ERROR: EBS environment file not found at {ebs_env_path}"
    exit 1
fi

# Verify sqlplus is available
if ! command -v sqlplus > /dev/null 2>&1; then
    echo "ERROR: sqlplus command not found after sourcing EBS environment"
    exit 1
fi

# Execute SQL*Plus
sqlplus -S {apps_user}/{apps_pass}@{db_host}:{db_port}/{db_service} @{temp_sql_filename}
exit
"""
                    else:
                        # Try common EBS environment file locations
                        shell_script = f"""
# Try to source EBS environment from common locations
EBS_ENV_FOUND=false
for ENV_PATH in "$HOME/EBSapps.env" "/u01/install/APPS/EBSapps.env" "$HOME/apps.env"; do
    if [ -f "$ENV_PATH" ]; then
        echo "Sourcing EBS environment from: $ENV_PATH"
        . "$ENV_PATH" run 2>/dev/null || . "$ENV_PATH" 2>/dev/null
        EBS_ENV_FOUND=true
        break
    fi
done

if [ "$EBS_ENV_FOUND" = "false" ]; then
    echo "ERROR: Could not find EBS environment file. Please configure path_of_ebsapps_env in database settings."
    exit 1
fi

# Verify sqlplus is available
if ! command -v sqlplus > /dev/null 2>&1; then
    echo "ERROR: sqlplus command not found after sourcing EBS environment"
    exit 1
fi

# Execute SQL*Plus
sqlplus -S {apps_user}/{apps_pass}@{db_host}:{db_port}/{db_service} @{temp_sql_filename}
exit
"""

                    logger.info("")
                    logger.info("STEP 6: Executing SQL*Plus command")

                    # Execute command based on mode
                    try:
                        if ssh_creds['needs_sudo_su']:
                            # TKD Mode: sudo su to switch to app user, then run script
                            # Use sudo su -c to run the shell script directly, avoiding interactive prompts
                            logger.info(f"  🔄 TKD Mode: Using sudo su")
                            logger.info(f"  📝 Shell script to execute:")
                            logger.info(shell_script)

                            # Create a wrapper script that handles the sudo su and runs our script
                            # Using sudo su with -c option to run command directly, or using heredoc
                            # First, create the script file on the server
                            import uuid
                            temp_script_filename = f"/tmp/dbgenie_script_{uuid.uuid4().hex[:8]}.sh"

                            create_script_cmd = f"""cat > {temp_script_filename} << 'EOFSCRIPT'
{shell_script}
EOFSCRIPT
chmod +x {temp_script_filename}"""

                            logger.info(f"  📄 Creating temporary script: {temp_script_filename}")
                            stdin, stdout, stderr = ssh.exec_command(create_script_cmd, timeout=10)
                            stdout.channel.recv_exit_status()

                            # Now execute the script as the app user using sudo
                            # Using sudo -u instead of sudo su - to avoid interactive login shell issues
                            full_cmd = f"sudo -u {app_user} bash {temp_script_filename}"
                            logger.info(f"  📝 Command: {full_cmd}")
                            logger.info(f"  ℹ️  Using sudo -u to run script directly as {app_user}")

                            logger.info("  🔄 Executing command...")
                            stdin, stdout, stderr = ssh.exec_command(full_cmd, timeout=90, get_pty=True)

                            # Send sudo password if prompted
                            import time
                            time.sleep(0.5)  # Brief wait to see if password is needed
                            stdin.write(f"{ssh_creds['ssh_password']}\n")
                            stdin.flush()
                            stdin.channel.shutdown_write()

                            # Read output
                            output = stdout.read().decode('utf-8', errors='ignore')
                            error_output = stderr.read().decode('utf-8', errors='ignore')
                            exit_status = stdout.channel.recv_exit_status()

                            # Clean up the temporary script
                            ssh.exec_command(f"rm -f {temp_script_filename}")
                            logger.info(f"  🗑️ Removed temporary script: {temp_script_filename}")

                        else:
                            # TEST Mode: Direct execution (already logged in as app user)
                            logger.info(f"  ✅ TEST Mode: Direct execution as {app_user}")
                            logger.info(f"  📝 Shell script to execute:")
                            logger.info(shell_script)

                            logger.info("  🔄 Executing command...")
                            stdin, stdout, stderr = ssh.exec_command(shell_script, timeout=90)
                            stdin.channel.shutdown_write()

                            # Read output
                            output = stdout.read().decode('utf-8', errors='ignore')
                            error_output = stderr.read().decode('utf-8', errors='ignore')
                            exit_status = stdout.channel.recv_exit_status()

                        # Log output information
                        logger.info("  📖 Output received")
                        logger.info(f"  ✅ Command completed with exit status: {exit_status}")
                        logger.info(f"  📊 Output length: {len(output)} characters")
                        logger.info(f"  📊 Error output length: {len(error_output)} characters")

                    except Exception as exec_error:
                        logger.error(f"  ❌ Exception during SQL*Plus execution: {str(exec_error)}")
                        logger.error(f"  📋 Full traceback:")
                        logger.error(traceback.format_exc())
                        # Clean up before returning error
                        try:
                            cleanup_cmd = f"rm -f {temp_sql_filename}"
                            ssh.exec_command(cleanup_cmd)
                        except:
                            pass
                        ssh.close()
                        return Response({
                            'success': False,
                            'error': f'Failed to execute SQL*Plus: {str(exec_error)}'
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                    logger.info("")
                    logger.info("STEP 7: Cleaning up")
                    # Clean up the temporary SQL file
                    cleanup_cmd = f"rm -f {temp_sql_filename}"
                    ssh.exec_command(cleanup_cmd)
                    logger.info(f"  🗑️ Removed temporary file: {temp_sql_filename}")

                    ssh.close()
                    logger.info("  🔌 SSH connection closed")

                    logger.info("")
                    logger.info("STEP 8: Analyzing results")
                    logger.info("="*80)
                    logger.info(f"Exit Status: {exit_status}")
                    logger.info("="*80)
                    logger.info("SQL*Plus STDOUT:")
                    logger.info("-"*80)
                    if output:
                        for i, line in enumerate(output.split('\n'), 1):
                            logger.info(f"  {i:3d}: {line}")
                    else:
                        logger.info("  (empty)")
                    logger.info("-"*80)
                    if error_output:
                        logger.info("SQL*Plus STDERR:")
                        logger.info("-"*80)
                        for i, line in enumerate(error_output.split('\n'), 1):
                            logger.error(f"  {i:3d}: {line}")
                        logger.info("-"*80)

                    # Check for common errors
                    logger.info("")
                    logger.info("🔍 Checking for specific error patterns...")
                    if 'sqlplus: command not found' in output or 'sqlplus: command not found' in error_output:
                        logger.error("❌ SQL*Plus command not found!")
                        return Response({
                            'success': False,
                            'error': 'SQL*Plus not found. Please ensure the EBS environment path is configured correctly in the database settings.'
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                    if 'ORA-01017' in output or 'invalid username/password' in output.lower():
                        return Response({
                            'success': False,
                            'error': 'Invalid Apps username or password. Please verify the Apps credentials in database settings.'
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                    if 'ORA-12154' in output or 'could not resolve' in output.lower():
                        return Response({
                            'success': False,
                            'error': f'Cannot connect to database. Please verify the database hostname ({db_host}), port ({db_port}), and service name ({db_service}).'
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                    # Check if successful
                    if 'SUCCESS' in output and 'ERROR' not in output:
                        request_entry.status = 'completed'
                        request_entry.resolved_by = user
                        request_entry.resolved_at = timezone.now()
                        message = f'Responsibility assigned successfully to {ebs_username} by {user.full_name}'
                        logger.info(f"✅ Responsibility assignment successful for {ebs_username}")

                        # Send notification to the developer who made the request
                        try:
                            notification_message = f"Your request '{request_entry.title}' has been APPROVED by {user.full_name}. The responsibility has been successfully assigned."
                            if notes:
                                notification_message += f"\n\nDBA Notes: {notes}"

                            # Use email as client_name for individual user notification
                            user_email = request_entry.user.email
                            logger.info(f"📧 Creating approval notification for responsibility assignment:")
                            logger.info(f"   Target User Email: {user_email}")
                            logger.info(f"   Message: {notification_message[:100]}...")

                            DBAUpdate.objects.create(
                                client_name=f"USER:{user_email}",  # Individual user notification
                                instance_name=request_entry.title[:100],  # Truncate if too long
                                update_type='resolved',
                                message=notification_message,
                                sent_by=user
                            )
                            logger.info(f"✅ Approval notification created successfully for {user_email}")
                        except Exception as notif_error:
                            logger.error(f"❌ Failed to send approval notification: {str(notif_error)}")
                            logger.error(traceback.format_exc())

                        # Save and return success response
                        request_entry.save()
                        return Response({
                            'success': True,
                            'message': message,
                            'request': {
                                'id': request_entry.id,
                                'status': request_entry.status,
                                'resolved_by': user.full_name,
                                'resolved_at': request_entry.resolved_at.isoformat() if request_entry.resolved_at else None
                            }
                        })
                    else:
                        # Build comprehensive error message
                        error_parts = []
                        if 'ERROR' in output:
                            error_parts.append(f"Output: {output}")
                        if error_output:
                            error_parts.append(f"Stderr: {error_output}")
                        if not error_parts:
                            if output:
                                error_parts.append(f"Command output (no SUCCESS marker): {output}")
                            else:
                                error_parts.append(f"No output received. Exit status: {exit_status}. This may indicate: 1) SQL*Plus failed to start, 2) Environment not sourced correctly, 3) Connection string is invalid")

                        error_msg = " | ".join(error_parts)
                        logger.error(f"❌ Responsibility assignment failed: {error_msg}")
                        return Response({
                            'success': False,
                            'error': f'Failed to assign responsibility: {error_msg}'
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                except paramiko.AuthenticationException as auth_error:
                    logger.error("="*80)
                    logger.error(f"❌ SSH AUTHENTICATION FAILED: {str(auth_error)}")
                    logger.error("="*80)
                    logger.error("Possible causes:")
                    logger.error("  1. Incorrect OS username or password")
                    logger.error("  2. SSH key authentication required but not configured")
                    logger.error("  3. User account locked or disabled")
                    logger.error(f"Attempted connection: {db.os_user_name}@{hostname}")
                    return Response({
                        'success': False,
                        'error': f'SSH authentication failed. Please verify OS username ({db.os_user_name}) and password in database settings. Error: {str(auth_error)}'
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                except paramiko.SSHException as ssh_error:
                    logger.error("="*80)
                    logger.error(f"❌ SSH CONNECTION ERROR: {str(ssh_error)}")
                    logger.error("="*80)
                    logger.error("Possible causes:")
                    logger.error("  1. SSH service not running on remote host")
                    logger.error("  2. Firewall blocking SSH port 22")
                    logger.error("  3. Remote host forcibly closed connection")
                    logger.error("  4. Network connectivity issues")
                    logger.error(f"Attempted connection: {hostname}:22")
                    return Response({
                        'success': False,
                        'error': f'SSH connection failed to {hostname}:22. Please verify the hostname is correct and SSH service is running. Error: {str(ssh_error)}'
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

                except Exception as ssh_error:
                    logger.error("="*80)
                    logger.error(f"❌ UNEXPECTED ERROR: {str(ssh_error)}")
                    logger.error("="*80)
                    logger.error(traceback.format_exc())
                    return Response({
                        'success': False,
                        'error': f'Failed to execute responsibility assignment: {str(ssh_error)}'
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            except Exception as e:
                logger.error(f"Error in responsibility assignment: {str(e)}")
                return Response({
                    'success': False,
                    'error': f'Failed to process responsibility assignment: {str(e)}'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        elif action == 'accept' and request_entry.request_type != 'database_access':
            # Handle bounce requests for various services
            # Simple approval - just updates status, no command execution
            logger.info(f"🔄 Approving bounce request for service: {request_entry.request_type}")
            logger.info(f"📋 Request title: {request_entry.title}")

            try:
                # Mark request as completed
                request_entry.status = 'completed'
                request_entry.resolved_by = user
                request_entry.resolved_at = timezone.now()
                request_entry.save()

                message = f'Bounce request approved by {user.full_name}'
                notification_message = f"Your request '{request_entry.title}' has been APPROVED by {user.full_name}."

                if notes:
                    notification_message += f"\n\nDBA Notes: {notes}"

                # Send notification to requester
                try:
                    DBAUpdate.objects.create(
                        client_name=f"USER:{request_entry.user.email}",
                        instance_name=request_entry.title[:100],
                        update_type='resolved',
                        message=notification_message,
                        sent_by=user
                    )
                    logger.info(f"✅ Notification sent to {request_entry.user.email}")
                except Exception as notif_error:
                    logger.error(f"Failed to send notification: {str(notif_error)}")

                return Response({
                    'success': True,
                    'message': message,
                    'request': {
                        'id': request_entry.id,
                        'status': request_entry.status,
                        'resolved_by': user.full_name,
                        'resolved_at': request_entry.resolved_at.isoformat() if request_entry.resolved_at else None
                    }
                })

            except Exception as e:
                logger.error(f"❌ Error processing bounce request: {str(e)}")
                logger.error(traceback.format_exc())
                return Response({
                    'success': False,
                    'error': f'Failed to process bounce request: {str(e)}'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        elif action == 'dismiss':
            # Handle dismissing completed or rejected requests
            logger.info(f"🗑️ Dismissing request: {request_entry.id}")

            if request_entry.status not in ['completed', 'rejected']:
                return Response({
                    'success': False,
                    'error': 'Only completed or rejected requests can be dismissed'
                }, status=status.HTTP_400_BAD_REQUEST)

            # Soft delete by marking as dismissed (you can add a dismissed field) or hard delete
            request_entry.delete()
            logger.info(f"✅ Request {request_entry.id} dismissed successfully")

            return Response({
                'success': True,
                'message': f'Request dismissed successfully'
            })

        elif action == 'reject':
            # Handle rejecting requests
            logger.info(f"❌ Rejecting request: {request_entry.id}")

            request_entry.status = 'rejected'
            request_entry.resolved_by = user
            request_entry.resolved_at = timezone.now()
            request_entry.save()

            # Send notification to requester
            try:
                notification_message = f"Your request '{request_entry.title}' has been REJECTED by {user.full_name}."
                if notes:
                    notification_message += f"\n\nReason: {notes}"

                DBAUpdate.objects.create(
                    client_name=f"USER:{request_entry.user.email}",
                    instance_name=request_entry.title[:100],
                    update_type='rejected',
                    message=notification_message,
                    sent_by=user
                )
                logger.info(f"✅ Rejection notification sent to {request_entry.user.email}")
            except Exception as notif_error:
                logger.error(f"Failed to send rejection notification: {str(notif_error)}")

            return Response({
                'success': True,
                'message': f'Request rejected successfully',
                'request': {
                    'id': request_entry.id,
                    'status': request_entry.status,
                    'resolved_by': user.full_name,
                    'resolved_at': request_entry.resolved_at.isoformat() if request_entry.resolved_at else None
                }
            })

        else:
            return Response({
                'success': False,
                'error': f'Unknown action: {action}'
            }, status=status.HTTP_400_BAD_REQUEST)

    except Exception as e:
        logger.error(f"Unexpected error in request_action: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'success': False,
            'error': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def fetch_alert_logs_view(request):
    """
    Fetch alert logs from a connected database using SSH and tail command
    """
    try:
        logger.info("=== FETCH ALERT LOGS START ===")
        logger.info(f"Request user: {request.user}")
        logger.info(f"Request data: {request.data}")
        
        data = request.data
        database_id = data.get('database_id')
        lines = data.get('lines', 100)
        
        logger.info(f"Database ID: {database_id}, Lines: {lines}")
        
        if not database_id:
            logger.warning("No database ID provided")
            return Response({
                'success': False,
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            lines = int(lines)
            if lines <= 0 or lines > 10000:
                raise ValueError()
            logger.info(f"Lines validation passed: {lines}")
        except (ValueError, TypeError):
            logger.warning(f"Invalid lines value: {lines}")
            return Response({
                'success': False,
                'error': 'Lines must be a positive integer between 1 and 10000'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get database instance
        try:
            logger.info(f"Looking for database with ID: {database_id}")
            database = Database.objects.get(id=database_id)
            logger.info(f"Found database: {database.db_name}")
        except Database.DoesNotExist:
            logger.error(f"Database with ID {database_id} not found")
            return Response({
                'success': False,
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            logger.error(f"Error getting database: {str(e)}")
            return Response({
                'success': False,
                'error': f'Database lookup error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # Skip permission check for now - user should have access to connected databases
        logger.info(f"User {request.user} accessing database {database.db_name} for alert logs")

        # Check if alert log path is configured
        if not database.alert_log_path or not database.alert_log_path.strip():
            logger.warning(f"Alert log path not configured for database {database.db_name}")
            return Response({
                'success': False,
                'error': 'Alert log path is not configured for this database'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get SSH credentials using helper function (database operation type)
        try:
            ssh_creds = get_ssh_credentials(database, operation_type='database')
        except Exception as e:
            logger.error(f"Error getting SSH credentials: {str(e)}")
            return Response({
                'success': False,
                'error': f'SSH configuration error: {str(e)}'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Validate credentials
        if not ssh_creds['hostname']:
            logger.warning(f"DB hostname not configured for database {database.db_name}")
            return Response({
                'success': False,
                'error': 'DB hostname is not configured for this database'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not ssh_creds['ssh_username'] or not ssh_creds['ssh_password']:
            logger.warning(f"SSH credentials missing for database {database.db_name}")
            return Response({
                'success': False,
                'error': 'SSH credentials are not configured. Please provide either OS user credentials or DB user credentials for direct login.'
            }, status=status.HTTP_400_BAD_REQUEST)

        logger.info(f"Starting SSH connection to fetch alert logs...")
        logger.info(f"Database: {database.db_name}")
        logger.info(f"Alert log path: {database.alert_log_path}")
        logger.info(f"SSH Host: {ssh_creds['hostname']}")
        logger.info(f"SSH User: {ssh_creds['ssh_username']}")
        logger.info(f"SSH Mode: {'TKD (sudo su)' if ssh_creds['needs_sudo_su'] else 'TEST (direct login)'}")
        logger.info(f"Lines to fetch: {lines}")

        try:
            # Establish SSH connection
            logger.info("Creating SSH client...")
            ssh_client = paramiko.SSHClient()
            ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

            # Connect with SSH credentials
            logger.info(f"Connecting to {ssh_creds['hostname']}:{ssh_creds['ssh_port']} as {ssh_creds['ssh_username']}")

            ssh_client.connect(
                hostname=ssh_creds['hostname'],
                port=ssh_creds['ssh_port'],
                username=ssh_creds['ssh_username'],
                password=ssh_creds['ssh_password'],
                allow_agent=False,
                look_for_keys=False,
                timeout=30
            )

            logger.info(f"SSH connection established successfully")

            # Build tail command
            tail_cmd = f"tail -n {lines} {database.alert_log_path}"

            # Build full command with or without sudo su based on mode
            if ssh_creds['needs_sudo_su']:
                # TKD Mode: sudo su to db_user
                db_user = ssh_creds['target_user']
                logger.info(f"TKD Mode: Using sudo su to switch to {db_user}")
                combined_command = f"sudo su - {db_user} -c '{tail_cmd}'"
                logger.info(f"Executing command: {combined_command}")

                stdin, stdout, stderr = ssh_client.exec_command(combined_command, get_pty=True)

                # Send the sudo password
                stdin.write(f"{ssh_creds['ssh_password']}\n")
                stdin.flush()
            else:
                # TEST Mode: Direct execution (already logged in as db_user)
                logger.info(f"TEST Mode: Direct execution as {ssh_creds['ssh_username']}")
                combined_command = tail_cmd
                logger.info(f"Executing command: {combined_command}")

                stdin, stdout, stderr = ssh_client.exec_command(combined_command)
            
            # Wait for command to complete
            logger.info("Waiting for command execution...")
            time.sleep(2)
            
            # Read output
            raw_output = stdout.read().decode('utf-8').strip()
            error_output = stderr.read().decode('utf-8').strip()
            
            ssh_client.close()
            logger.info("SSH connection closed")
            
            logger.info(f"Raw output length: {len(raw_output)} characters")
            logger.info(f"Error output: {error_output}")
            
            if error_output and not raw_output:
                logger.error(f"Command failed with error: {error_output}")
                return Response({
                    'success': False,
                    'error': f'Error fetching alert logs: {error_output}'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
            # Clean up the output (remove any sudo prompts or password echoes)
            if raw_output:
                alert_log_lines = []
                for line in raw_output.split('\n'):
                    # Skip sudo password prompts
                    if line.strip().startswith("[sudo] password for"):
                        continue
                    # Skip lines containing the password (only if password is set and non-empty)
                    if database.os_user_password and database.os_user_password in line:
                        continue
                    alert_log_lines.append(line)
                alert_log_content = '\n'.join(alert_log_lines).strip()
                logger.info(f"Cleaned content length: {len(alert_log_content)} characters")
            else:
                alert_log_content = "No content found in alert log file."
                logger.warning("No raw output received from command")
            
            if not alert_log_content or alert_log_content == "":
                logger.warning("Alert log content is empty")
                return Response({
                    'success': False,
                    'error': 'No alert log content found'
                }, status=status.HTTP_404_NOT_FOUND)
            
            logger.info(f"Successfully fetched alert logs - {len(alert_log_content)} characters")
            
            return Response({
                'success': True,
                'content': alert_log_content,
                'lines_requested': lines,
                'database_name': database.db_name
            })
            
        except paramiko.AuthenticationException as e:
            logger.error(f"SSH authentication failed: {str(e)}")
            return Response({
                'success': False,
                'error': 'SSH authentication failed. Please check the SSH credentials.'
            }, status=status.HTTP_401_UNAUTHORIZED)
            
        except paramiko.SSHException as e:
            logger.error(f"SSH connection failed: {str(e)}")
            return Response({
                'success': False,
                'error': f'SSH connection failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
        except Exception as e:
            logger.error(f"Error during SSH command execution: {str(e)}")
            import traceback
            logger.error(f"SSH error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Error occurred during command execution: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
    except Exception as e:
        import traceback
        logger.error(f"Error in fetch_alert_logs_view: {str(e)}")
        logger.error(f"Full traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': f'Internal server error: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def analyze_alert_logs_view(request):
    """
    Analyze alert logs using AI to provide insights and recommendations
    """
    try:
        logger.info("=== ANALYZE ALERT LOGS START ===")
        logger.info(f"Request user: {request.user}")
        
        data = request.data
        content = data.get('content', '')
        lines = data.get('lines', 0)
        
        logger.info(f"Content length: {len(content)}, Lines: {lines}")
        
        if not content:
            logger.warning("No content provided for analysis")
            return Response({
                'success': False,
                'error': 'No log content provided for analysis'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Simple AI-like analysis (you can replace this with actual AI service)
        analysis = analyze_log_content(content, lines)
        
        logger.info(f"Analysis completed successfully, length: {len(analysis)}")
        
        return Response({
            'success': True,
            'analysis': analysis,
            'lines_analyzed': lines
        })
        
    except Exception as e:
        logger.error(f"Error in analyze_alert_logs_view: {str(e)}")
        logger.error(f"Full traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': f'Internal server error: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def analyze_log_content(content, lines):
    """
    Analyze log content using Cohere AI and provide insights
    """
    try:
        # Initialize Cohere client
        cohere_api_key = 'ydSmelA99kTedla7mfthZNT5A0Bhc4iFcYDeiswN'
        client = cohere.Client(cohere_api_key)
        
        # Create detailed prompt for Oracle alert log analysis
        prompt = f"""You are an expert Oracle Database Administrator (DBA) analyzing alert log files. 
        
Please analyze the following Oracle alert log content ({lines} lines) and provide a comprehensive analysis:

{content}

Provide your analysis in the following structured format:

🔍 ALERT LOG ANALYSIS REPORT
📊 Analyzed {lines} lines of Oracle alert log data

🚨 CRITICAL ISSUES FOUND:
[List any critical errors, ORA- errors, failures, exceptions with explanations]

⚡ PERFORMANCE CONCERNS:
[Identify slow queries, resource issues, memory problems, CPU concerns]

🗄️ DATABASE ISSUES:
[Oracle-specific issues: deadlocks, tablespace problems, archive log issues, etc.]

🖥️ SYSTEM ISSUES:
[System-level problems: disk space, network, hardware issues]

💡 RECOMMENDATIONS:
[Specific actionable recommendations for each issue found]

📋 SUMMARY:
[Overall assessment and priority of issues]

🔧 NEXT STEPS:
[Immediate actions DBA should take]

Focus on Oracle database-specific issues, provide specific ORA- error explanations, and give practical solutions that a DBA can implement."""
        
        logger.info("Sending request to Cohere AI for Oracle alert log analysis...")
        
        # Use Cohere chat API
        chat_response = client.chat(
            model="command-nightly",
            message=prompt,
            temperature=0.3  # Lower temperature for more consistent analysis
        )
        
        if chat_response and hasattr(chat_response, 'text'):
            analysis_result = chat_response.text
            logger.info(f"Cohere AI analysis completed successfully, length: {len(analysis_result)}")
            return analysis_result
        else:
            logger.error("No text generation found in Cohere AI response")
            return get_fallback_analysis(content, lines)
            
    except Exception as e:
        logger.error(f"Cohere AI analysis failed: {str(e)}")
        logger.error(f"Falling back to rule-based analysis")
        return get_fallback_analysis(content, lines)


def get_fallback_analysis(content, lines):
    """
    Fallback rule-based analysis when AI is not available
    """
    analysis_parts = []
    
    # Add header
    analysis_parts.append(f"🔍 ALERT LOG ANALYSIS REPORT")
    analysis_parts.append(f"📊 Analyzed {lines} lines of alert log data\n")
    
    content_lower = content.lower()
    
    # Check for Oracle-specific errors
    ora_errors = []
    if 'ora-' in content_lower:
        ora_errors.append("• Oracle database errors detected (ORA- codes found)")
    if 'error' in content_lower:
        ora_errors.append("• General error conditions detected")
    if 'failed' in content_lower:
        ora_errors.append("• Failed operations identified")
    if 'exception' in content_lower:
        ora_errors.append("• Exception conditions found")
    
    if ora_errors:
        analysis_parts.append("🚨 CRITICAL ISSUES FOUND:")
        analysis_parts.extend(ora_errors)
        analysis_parts.append("")
    
    # Database-specific analysis
    db_issues = []
    if 'deadlock' in content_lower:
        db_issues.append("• Database deadlock situations detected")
    if 'tablespace' in content_lower and 'full' in content_lower:
        db_issues.append("• Tablespace storage issues found")
    if 'archive' in content_lower and ('full' in content_lower or 'stuck' in content_lower):
        db_issues.append("• Archive log problems identified")
    
    if db_issues:
        analysis_parts.append("🗄️ DATABASE ISSUES:")
        analysis_parts.extend(db_issues)
        analysis_parts.append("")
    
    # Recommendations
    recommendations = [
        "• Review Oracle error codes in detail using Oracle documentation",
        "• Check database performance metrics and system resources",
        "• Monitor tablespace usage and archive log generation",
        "• Consider implementing proactive monitoring alerts"
    ]
    
    analysis_parts.append("💡 RECOMMENDATIONS:")
    analysis_parts.extend(recommendations)
    analysis_parts.append("")
    
    # Summary
    if ora_errors or db_issues:
        analysis_parts.append("📋 SUMMARY: Issues detected in alert logs that require attention.")
    else:
        analysis_parts.append("✅ SUMMARY: No obvious critical issues detected in the analyzed logs.")
    
    analysis_parts.append("\n🔧 Note: This is a basic analysis. For detailed diagnostics, use AI analysis or consult Oracle support.")
    
    return "\n".join(analysis_parts)


@api_view(['POST', 'GET'])  # Add GET for testing
@permission_classes([permissions.AllowAny])  # Temporarily disable auth for debugging
def fetch_log_file_view(request):
    """
    Fetch log file from a connected database using Request ID
    """
    import os

    # Log ALL requests for debugging
    print(f"🔍 FETCH LOG FILE REQUEST:")
    print(f"   Method: {request.method}")
    print(f"   Path: {request.path}")
    print(f"   Headers: {dict(request.headers)}")
    print(f"   Data: {request.data if hasattr(request, 'data') else 'No data'}")
    print(f"   POST: {request.POST}")

    # Quick test response for debugging
    if request.method == 'GET':
        return Response({
            'success': True,
            'message': 'Endpoint is working!',
            'method': request.method
        })

    try:
        logger.info("=== FETCH LOG FILE START ===")
        logger.info(f"Request method: {request.method}")
        logger.info(f"Request user: {request.user}")
        logger.info(f"Request headers: {dict(request.headers)}")
        logger.info(f"Request data: {request.data}")
        logger.info(f"Request POST: {request.POST}")
        # logger.info(f"Request body (raw): {request.body}")  # Commented out - causes error after request data is parsed
        logger.info(f"Content type: {request.content_type}")
        logger.info(f"Full request path: {request.get_full_path()}")
        logger.info(f"Request META: {request.META.get('CONTENT_TYPE', 'Not found')}")
        
        # Handle both POST data and JSON data
        if request.content_type == 'application/json':
            data = request.data
        else:
            data = request.POST
            
        database_id = data.get('database_id')
        request_id = data.get('request_id')
        
        logger.info(f"Extracted - Database ID: {database_id}, Request ID: {request_id}")
        
        if not database_id:
            logger.warning("No database ID provided")
            return Response({
                'success': False,
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if not request_id:
            logger.warning("No request ID provided")
            return Response({
                'success': False,
                'error': 'Request ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get database instance
        try:
            logger.info(f"Looking for database with ID: {database_id}")
            database = Database.objects.get(id=database_id)
            logger.info(f"Found database: {database.db_name}")
            logger.info(f"SSH Host: {database.application_hostname or database.db_hostname}, DB User: {database.db_user}")
        except Database.DoesNotExist:
            logger.error(f"Database with ID {database_id} not found")
            return Response({
                'success': False,
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as db_error:
            logger.error(f"Error accessing database: {str(db_error)}")
            logger.error(f"Database error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Database access error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # Download/fetch the log file to local storage (using request ID directly)
        try:
            logger.info(f"=== STARTING LOG FILE DOWNLOAD ===")
            logger.info(f"Downloading log file for request ID: '{request_id}'")

            # Pass the request ID directly to download function (not logfile_name)
            local_file_path = download_log_file_content(request_id, database, progress_callback=None)

            logger.info(f"=== LOG FILE DOWNLOAD COMPLETED ===")
            logger.info(f"Download result: {'Success' if local_file_path else 'Failed'}")
            logger.info(f"Local file path: {local_file_path}")

            if not local_file_path or not os.path.exists(local_file_path):
                logger.error(f"No local file found for request_id: {request_id}")
                return Response({
                    'success': False,
                    'error': 'Failed to fetch log file - file may not exist or is not accessible'
                }, status=status.HTTP_404_NOT_FOUND)
        except Exception as download_error:
            logger.error(f"=== ERROR IN LOG FILE DOWNLOAD ===")
            logger.error(f"Error downloading log file: {str(download_error)}")
            logger.error(f"Download error type: {type(download_error)}")
            logger.error(f"Download error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Error downloading log file: {str(download_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Read file content and return as JSON (as expected by frontend)
        try:
            logger.info(f"=== PREPARING FILE CONTENT RESPONSE ===")
            logger.info(f"Reading file: {local_file_path}")

            # Get filename for download
            download_filename = os.path.basename(local_file_path)

            # Read file content
            with open(local_file_path, 'r', encoding='utf-8') as f:
                file_content = f.read()

            logger.info(f"Successfully read file: {download_filename}, content length: {len(file_content)}")

            # Return JSON response as expected by frontend
            return Response({
                'success': True,
                'content': file_content,
                'filename': download_filename,
                'request_id': request_id
            })

        except Exception as file_response_error:
            logger.error(f"=== ERROR READING FILE CONTENT ===")
            logger.error(f"Error reading file content: {str(file_response_error)}")
            logger.error(f"File response error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Error reading file content: {str(file_response_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Unexpected error in fetch_log_file_view: {str(e)}")
        logger.error(f"Full traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': f'Internal server error: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def get_logfile_name(request_id, database):
    """
    Get log file name from database using Request ID
    Based on your Flask implementation logic
    """
    try:
        logger.info(f"=== GET LOGFILE NAME START ===")
        logger.info(f"Request ID: {request_id}")
        logger.info(f"Database: {database.db_name}")
        
        # Validate required database fields
        required_fields = ['apps_username', 'apps_password', 'db_hostname', 'port', 'service_name']
        for field in required_fields:
            value = getattr(database, field, None)
            if not value:
                logger.error(f"Database field '{field}' is missing or empty")
                raise ValueError(f"Database configuration incomplete: {field} is required")
            logger.info(f"Database {field}: {'***' if 'password' in field else value}")
        
        # Connect to Oracle database using APPS credentials
        try:
            import cx_Oracle
            logger.info("cx_Oracle module imported successfully")
        except ImportError as import_error:
            logger.error(f"cx_Oracle import failed: {import_error}")
            raise ImportError("cx_Oracle module not available")
        
        # Use apps_username and apps_password for this query
        username = database.apps_username
        password = database.apps_password
        hostname = database.db_hostname
        port = database.port
        service_name = database.service_name
        
        logger.info(f"Attempting Oracle connection...")
        logger.info(f"Host: {hostname}:{port}, Service: {service_name}, User: {username}")
        
        try:
            dsn = cx_Oracle.makedsn(hostname, port, service_name=service_name)
            logger.info(f"DSN created: {dsn}")
            
            connection = cx_Oracle.connect(username, password, dsn)
            logger.info("Oracle connection established successfully")
            
            cursor = connection.cursor()
            
            # Query fnd_concurrent_requests table for logfile_name
            query = "SELECT logfile_name FROM fnd_concurrent_requests WHERE request_id = :1"
            
            logger.info(f"Executing query: {query}")
            logger.info(f"Parameters: request_id = {request_id}")
            
            cursor.execute(query, [request_id])
            result = cursor.fetchone()
            
            logger.info(f"Query result: {result}")
            
            cursor.close()
            connection.close()
            logger.info("Oracle connection closed")
            
            if result and result[0]:
                logfile_name = result[0]
                logger.info(f"Found log file from DB: {logfile_name}")
                return logfile_name
            else:
                # If database doesn't return the filename, construct it based on EBS naming convention
                constructed_filename = f"l{request_id}.req"
                logger.info(f"No log file found in DB for Request ID: {request_id}, using constructed filename: {constructed_filename}")
                return constructed_filename
                
        except cx_Oracle.DatabaseError as db_error:
            logger.error(f"Oracle database error: {db_error}")
            logger.error(f"Oracle error traceback: {traceback.format_exc()}")
            # Fallback to constructed filename
            constructed_filename = f"l{request_id}.req"
            logger.info(f"Database error fallback to constructed filename: {constructed_filename}")
            return constructed_filename
            
    except Exception as e:
        logger.error(f"Error getting log file name: {str(e)}")
        logger.error(f"Full traceback: {traceback.format_exc()}")
        # Fallback to constructed filename even if DB query fails
        constructed_filename = f"l{request_id}.req"
        logger.info(f"Exception fallback to constructed filename: {constructed_filename}")
        return constructed_filename


def download_log_file_content(request_id, database, progress_callback=None):
    """
    Download log file using exact Flask approach with detailed logging
    """
    def update_progress(message):
        print(f"🔄 PROGRESS: {message}")
        logger.info(f"PROGRESS: {message}")
        if progress_callback:
            progress_callback(message)

    try:
        print(f"🚀 === DOWNLOAD LOG FILE START ===")
        print(f"📁 Input request_id: '{request_id}'")
        print(f"🔢 Database ID: {database.id}")
        print(f"🏢 Database name: {database.db_name}")

        update_progress("Starting log file fetch...")

        # Step 1: Get the FULL file path from Oracle database (like Flask code)
        print(f"📊 === STEP 1: GETTING FULL FILE PATH FROM ORACLE ===")

        # Get the full file path from Oracle using request ID
        full_remote_path = get_logfile_full_path_from_oracle(request_id, database)
        if not full_remote_path:
            print(f"❌ Failed to get full path from Oracle for request_id: {request_id}")
            return None

        print(f"✅ Got full path from Oracle: {full_remote_path}")

        # Step 2: Connect - use OS user (TKD mode) or application user directly (TEST mode)
        print(f"🔐 === STEP 2: SSH CONNECTION SETUP ===")

        ssh_host = database.application_hostname
        ssh_port = database.ssh_port if database.ssh_port else 22  # Use SSH port, not DB port

        # Check if OS user credentials exist (TKD mode) or use application user directly (TEST mode)
        if database.os_user_name and database.os_user_password:
            # TKD Mode: SSH as OS user, then sudo to application user
            ssh_user = database.os_user_name
            ssh_pass = database.os_user_password
            needs_sudo = True
            print(f"🔧 Mode: TKD (will sudo to {database.application_user})")
        else:
            # TEST Mode: SSH directly as application user
            ssh_user = database.application_user
            ssh_pass = database.application_user_password
            needs_sudo = False
            print(f"🔧 Mode: TEST (direct login as {ssh_user})")

        print(f"🌐 SSH Host: {ssh_host}")
        print(f"🔢 SSH Port: {ssh_port} (SSH port)")
        print(f"👤 SSH User: {ssh_user}")

        # Step 3: Establish SSH connection
        print(f"🔌 === STEP 3: CONNECTING TO SERVER ===")
        update_progress("Connecting to instance...")

        ssh_client = paramiko.SSHClient()
        ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        print(f"🔄 Connecting as {ssh_user}...")
        ssh_client.connect(
            hostname=ssh_host,
            port=ssh_port,
            username=ssh_user,
            password=ssh_pass,
            timeout=30
        )
        print(f"✅ SSH connection established")
        update_progress("Connected! Copying file...")

        # Step 4: Copy file
        print(f"📥 === STEP 4: COPYING FILE ===")

        # Create local downloads folder
        import os
        from django.conf import settings
        downloads_base_dir = os.path.join(settings.BASE_DIR, 'downloads')
        database_folder = os.path.join(downloads_base_dir, f"db_{database.id}_{database.db_name}")
        os.makedirs(database_folder, exist_ok=True)

        extracted_filename = os.path.basename(full_remote_path)
        local_file_path = os.path.join(database_folder, extracted_filename)

        # Build command based on mode
        app_user = database.application_user
        if needs_sudo:
            # TKD Mode: Use sudo to switch to application user
            copy_command = f"echo '{ssh_pass}' | sudo -S -u {app_user} cat {full_remote_path}"
        else:
            # TEST Mode: Direct cat (already logged in as application user)
            copy_command = f"cat {full_remote_path}"

        print(f"📂 Remote file: {full_remote_path}")
        print(f"📂 Local file: {local_file_path}")
        print(f"🔧 Copy command: {copy_command}")

        print(f"🔄 Executing command...")
        stdin, stdout, stderr = ssh_client.exec_command(copy_command, timeout=60)

        # Set timeout for reading output
        import time
        timeout = 60  # 60 seconds timeout
        start_time = time.time()

        print(f"📖 Reading file content with {timeout}s timeout...")

        # Wait for command to complete with timeout
        while not stdout.channel.recv_ready() and (time.time() - start_time) < timeout:
            time.sleep(0.1)

        if (time.time() - start_time) >= timeout:
            print(f"❌ Command timed out after {timeout} seconds")
            ssh_client.close()
            return None

        file_content = stdout.read()
        error_output = stderr.read().decode()

        print(f"📊 File content length: {len(file_content)} bytes")
        print(f"📊 Error output: {error_output[:200]}..." if error_output else "📊 No error output")

        # Check for actual errors (not just sudo password prompt)
        if error_output and any(err in error_output.lower() for err in ["permission denied", "no such file", "cannot access", "failed"]):
            print(f"❌ Actual error: {error_output}")
            ssh_client.close()
            return None

        if file_content and len(file_content) > 0:
            with open(local_file_path, 'wb') as f:
                f.write(file_content)
            print(f"✅ File copied successfully - {len(file_content)} bytes")
        else:
            print(f"❌ No file content received")
            ssh_client.close()
            return None

        ssh_client.close()
        print(f"🔌 SSH connection closed")

        update_progress("File downloaded to local storage!")

        # Step 5: Verify file was downloaded successfully
        print(f"📖 === STEP 5: VERIFYING LOCAL FILE ===")

        if os.path.exists(local_file_path):
            file_size = os.path.getsize(local_file_path)
            print(f"✅ File verified in local storage: {local_file_path}")
            print(f"📊 File size: {file_size} bytes")

            print(f"🎉 === DOWNLOAD COMPLETED SUCCESSFULLY ===")
            return local_file_path
        else:
            print(f"❌ File not found in local storage after download")
            return None

    except Exception as e:
        print(f"❌ === ERROR IN DOWNLOAD PROCESS ===")
        print(f"❌ Error type: {type(e)}")
        print(f"❌ Error message: {str(e)}")
        print(f"❌ Full traceback: {traceback.format_exc()}")
        logger.error(f"Error downloading log file: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return None


def get_logfile_full_path_from_oracle(request_id, database):
    """
    Get the full file path from Oracle database (exact same as Flask get_logfile_name function)
    """
    try:
        print(f"🔍 === ORACLE DATABASE LOOKUP START ===")
        print(f"🔢 Request ID: {request_id}")
        print(f"🏢 Database: {database.db_name}")

        # Set up Oracle connection using database credentials (same as Flask)
        import cx_Oracle

        print(f"🔗 Setting up Oracle connection...")
        print(f"🌐 Hostname: {database.db_hostname}")
        print(f"🔢 Port: {database.port}")
        print(f"🏷️ Service: {database.service_name}")
        print(f"👤 Apps Username: {database.apps_username}")

        # Create DSN (same as Flask)
        dsn = cx_Oracle.makedsn(
            database.db_hostname,
            database.port,
            service_name=database.service_name
        )
        print(f"✅ DSN created: {dsn}")

        # Connect to Oracle (same as Flask)
        print(f"🔌 Connecting to Oracle database...")
        connection = cx_Oracle.connect(
            user=database.apps_username,
            password=database.apps_password,
            dsn=dsn
        )
        print(f"✅ Oracle connection established")

        cursor = connection.cursor()

        # Execute the query with row limit as requested
        file_type = 'logfile_name'
        query = f"SELECT {file_type} FROM fnd_concurrent_requests WHERE request_id = :1 AND ROWNUM <= 5"
        print(f"📊 Executing query: {query}")
        print(f"🔢 With request_id: {request_id}")

        cursor.execute(query, [request_id])
        result = cursor.fetchone()

        print(f"📋 Query result: {result}")

        # Close connection
        cursor.close()
        connection.close()
        print(f"🔌 Oracle connection closed")

        if result and result[0]:
            file_path = result[0]
            print(f"✅ File path retrieved from Oracle: {file_path}")
            return file_path
        else:
            print(f"❌ No file path found in Oracle for request_id: {request_id}")
            return None

    except Exception as e:
        print(f"❌ Error in Oracle lookup: {str(e)}")
        print(f"❌ Traceback: {traceback.format_exc()}")
        return None


# FNDLOAD Types Configuration (same as your old tool)
FNDLOAD_TYPES = [
    {"type": "Request Group",
     "command": "FNDLOAD apps/{apps_password} O Y DOWNLOAD FND_TOP/patch/115/import/afcpreqg.lct {ldt_file}.ldt REQUEST_GROUP REQUEST_GROUP_NAME=\"{REQUEST_GROUP_NAME}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
    {"type": "Concurrent Program",
     "command": "FNDLOAD apps/{apps_password} O Y DOWNLOAD $FND_TOP/patch/115/import/afcpprog.lct {ldt_file}.ldt PROGRAM CONCURRENT_PROGRAM_NAME=\"{CONCURRENT_PROGRAM_NAME}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
    {"type": "Value Set",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afffload.lct {ldt_file}.ldt VALUE_SET FLEX_VALUE_SET_NAME=\"{FLEX_VALUE_SET_NAME}\""},
    {"type": "Descriptive Flexfields",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afffload.lct {ldt_file}.ldt DESC_FLEX DESCRIPTIVE_FLEXFIELD_NAME=\"{DESCRIPTIVE_FLEXFIELD_NAME}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
    {"type": "Lookup",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/aflvmlu.lct {ldt_file}.ldt FND_LOOKUP_TYPE APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\" LOOKUP_TYPE=\"{LOOKUP_TYPE}\""},
    {"type": "Menu",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afsload.lct {ldt_file}.ldt MENU MENU_NAME=\"{MENU_NAME}\""},
    {"type": "Request Sets",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afcprset.lct {ldt_file}.ldt REQ_SET REQUEST_SET_NAME=\"{REQUEST_SET_NAME}\""},
    {"type": "Responsibility",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afscursp.lct {ldt_file}.ldt FND_RESPONSIBILITY RESPONSIBILITY_KEY=\"{RESPONSIBILITY_KEY}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
    {"type": "Form Personalization",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/affrmcus.lct {ldt_file}.ldt FND_FORM_CUSTOM_RULES FUNCTION_NAME=\"{FUNCTION_NAME}\""},
    {"type": "Form Definition",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afsload.lct {ldt_file}.ldt FORM FORM_NAME=\"{FORM_NAME}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
    {"type": "Form Functions",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afsload.lct {ldt_file}.ldt FUNCTION FUNCTION_NAME=\"{FUNCTION_NAME}\" FUNCTION_APP_SHORT_NAME=\"{FUNCTION_APP_SHORT_NAME}\""},
    {"type": "Message",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $FND_TOP/patch/115/import/afmdmsg.lct {ldt_file}.ldt FND_NEW_MESSAGES MESSAGE_NAME=\"{MESSAGE_NAME}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
    {"type": "Alerts",
     "command": "FNDLOAD apps/{apps_password} 0 Y DOWNLOAD $ALR_TOP/patch/115/import/alr.lct {ldt_file}.ldt ALR_ALERTS ALERT_NAME=\"{ALERT_NAME}\" APPLICATION_SHORT_NAME=\"{APPLICATION_SHORT_NAME}\""},
]


def read_until(channel, expected_string, timeout=30):
    """Helper function to read SSH channel output until expected string appears"""
    import time
    output = ""
    start_time = time.time()

    while time.time() - start_time < timeout:
        if channel.recv_ready():
            data = channel.recv(1024).decode('utf-8', errors='ignore')
            output += data
            if expected_string in output:
                break
        time.sleep(0.1)

    return output


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def get_fndload_types_view(request):
    """
    Get FNDLOAD types for the frontend
    """
    try:
        logger.info("=== FETCH FNDLOAD TYPES ===")
        return Response({
            'success': True,
            'fndload_types': FNDLOAD_TYPES
        })
    except Exception as e:
        logger.error(f"Error fetching FNDLOAD types: {str(e)}")
        return Response({
            'success': False,
            'error': f'Error fetching FNDLOAD types: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def execute_fndload_command_view(request):
    """
    Execute FNDLOAD command and download LDT file (same logic as your old tool)
    """
    import os
    import time
    import shlex

    ssh = None
    channel = None

    try:
        logger.info("=== EXECUTE FNDLOAD COMMAND START ===")
        logger.info(f"Request data: {request.data}")

        data = request.data
        fndload_type = data.get('fndload_type')
        inputs = data.get('inputs')
        database_id = data.get('database_id')

        if not fndload_type or not inputs or not database_id:
            return Response({
                'success': False,
                'error': 'FNDLOAD type, inputs, and database ID are required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database instance
        try:
            database = Database.objects.get(id=database_id)
            logger.info(f"Found database: {database.db_name}")
        except Database.DoesNotExist:
            return Response({
                'success': False,
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)

        # Get the correct application user for the connected instance
        ssh_user_application = database.application_user  # apebpr1

        # Generate the FNDLOAD command
        command_template = next((item['command'] for item in FNDLOAD_TYPES if item['type'] == fndload_type), None)
        if not command_template:
            return Response({
                'success': False,
                'error': 'Command template not found for FNDLOAD type'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            inputs['apps_password'] = database.apps_password

            # Ensure the value set name doesn't have .ldt appended
            if 'FLEX_VALUE_SET_NAME' in inputs:
                if inputs['FLEX_VALUE_SET_NAME'].endswith('.ldt'):
                    inputs['FLEX_VALUE_SET_NAME'] = inputs['FLEX_VALUE_SET_NAME'].replace('.ldt', '')

            # Validate that the object exists before running FNDLOAD
            # Build validation query based on fndload_type
            validation_query = None
            object_name = None
            app_short_name = inputs.get('APPLICATION_SHORT_NAME', '')
            fndload_type_lower = fndload_type.lower().replace(' ', '_')

            print(f"🔍 FNDLOAD type: '{fndload_type}' -> normalized: '{fndload_type_lower}'")

            if fndload_type_lower == 'concurrent_program' and 'CONCURRENT_PROGRAM_NAME' in inputs:
                object_name = inputs['CONCURRENT_PROGRAM_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_concurrent_programs_vl fcp
                    JOIN fnd_application fa ON fcp.application_id = fa.application_id
                    WHERE fcp.concurrent_program_name = UPPER('{object_name}')
                    AND fa.application_short_name = UPPER('{app_short_name}')
                """
            elif fndload_type_lower == 'value_set' and 'FLEX_VALUE_SET_NAME' in inputs:
                object_name = inputs['FLEX_VALUE_SET_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_flex_value_sets
                    WHERE flex_value_set_name = '{object_name}'
                """
            elif fndload_type_lower == 'lookup' and 'LOOKUP_TYPE' in inputs:
                object_name = inputs['LOOKUP_TYPE']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_lookup_types_vl
                    WHERE lookup_type = UPPER('{object_name}')
                """
            elif fndload_type_lower == 'request_group' and 'REQUEST_GROUP_NAME' in inputs:
                object_name = inputs['REQUEST_GROUP_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_request_groups
                    WHERE request_group_name = '{object_name}'
                    AND application_id = (SELECT application_id FROM fnd_application WHERE application_short_name = UPPER('{app_short_name}'))
                """
            elif fndload_type_lower == 'descriptive_flexfields' and 'DESCRIPTIVE_FLEXFIELD_NAME' in inputs:
                object_name = inputs['DESCRIPTIVE_FLEXFIELD_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_descriptive_flexs
                    WHERE descriptive_flexfield_name = '{object_name}'
                    AND application_id = (SELECT application_id FROM fnd_application WHERE application_short_name = UPPER('{app_short_name}'))
                """
            elif fndload_type_lower == 'menu' and 'MENU_NAME' in inputs:
                object_name = inputs['MENU_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_menus
                    WHERE menu_name = UPPER('{object_name}')
                """
            elif fndload_type_lower == 'request_sets' and 'REQUEST_SET_NAME' in inputs:
                object_name = inputs['REQUEST_SET_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_request_sets_vl
                    WHERE request_set_name = '{object_name}'
                """
            elif fndload_type_lower == 'responsibility' and 'RESPONSIBILITY_KEY' in inputs:
                object_name = inputs['RESPONSIBILITY_KEY']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_responsibility
                    WHERE responsibility_key = UPPER('{object_name}')
                    AND application_id = (SELECT application_id FROM fnd_application WHERE application_short_name = UPPER('{app_short_name}'))
                """
            elif fndload_type_lower == 'form_personalization' and 'FUNCTION_NAME' in inputs:
                object_name = inputs['FUNCTION_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_form_custom_rules
                    WHERE function_name = UPPER('{object_name}')
                """
            elif fndload_type_lower == 'form_definition' and 'FORM_NAME' in inputs:
                object_name = inputs['FORM_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_form_vl
                    WHERE form_name = UPPER('{object_name}')
                    AND application_id = (SELECT application_id FROM fnd_application WHERE application_short_name = UPPER('{app_short_name}'))
                """
            elif fndload_type_lower == 'form_functions' and 'FUNCTION_NAME' in inputs:
                object_name = inputs['FUNCTION_NAME']
                func_app_short_name = inputs.get('FUNCTION_APP_SHORT_NAME', app_short_name)
                validation_query = f"""
                    SELECT 'Y' FROM fnd_form_functions_vl
                    WHERE function_name = UPPER('{object_name}')
                """
            elif fndload_type_lower == 'message' and 'MESSAGE_NAME' in inputs:
                object_name = inputs['MESSAGE_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM fnd_new_messages
                    WHERE message_name = UPPER('{object_name}')
                    AND application_id = (SELECT application_id FROM fnd_application WHERE application_short_name = UPPER('{app_short_name}'))
                """
            elif fndload_type_lower == 'alerts' and 'ALERT_NAME' in inputs:
                object_name = inputs['ALERT_NAME']
                validation_query = f"""
                    SELECT 'Y' FROM alr_alerts
                    WHERE alert_name = UPPER('{object_name}')
                    AND application_id = (SELECT application_id FROM fnd_application WHERE application_short_name = UPPER('{app_short_name}'))
                """

            # If we have a validation query, check if object exists
            if validation_query and object_name:
                print(f"🔍 Validating {fndload_type}: {object_name}")
                try:
                    # Try oracledb first, fall back to cx_Oracle
                    try:
                        import oracledb as oracle_driver
                    except ImportError:
                        import cx_Oracle as oracle_driver

                    # Build DSN
                    host = database.db_hostname or database.application_hostname
                    port = database.port or 1521
                    service = database.service_name or database.db_name
                    dsn = oracle_driver.makedsn(host, port, service_name=service)

                    conn = oracle_driver.connect(
                        user=database.apps_username or 'apps',
                        password=database.apps_password,
                        dsn=dsn
                    )
                    cursor = conn.cursor()
                    cursor.execute(validation_query)
                    result = cursor.fetchone()
                    cursor.close()
                    conn.close()

                    if not result or result[0] != 'Y':
                        print(f"❌ {fndload_type} '{object_name}' does not exist in database")
                        return Response({
                            'success': False,
                            'error': f"{fndload_type.replace('_', ' ').title()} '{object_name}' does not exist for application '{app_short_name}'. Please verify the name and try again."
                        }, status=status.HTTP_400_BAD_REQUEST)

                    print(f"✅ {fndload_type} '{object_name}' exists, proceeding with FNDLOAD")
                except Exception as val_error:
                    print(f"⚠️ Validation check failed: {val_error}, proceeding anyway")
                    logger.warning(f"Validation check failed: {val_error}")

            fndload_command = command_template.format(**inputs)
            logger.info(f"Generated FNDLOAD command: {fndload_command}")
        except KeyError as e:
            return Response({
                'success': False,
                'error': f'Missing input for placeholder: {e}'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Connect via SSH and execute the command (same as your old tool)
        logger.info(f"Connecting to SSH server...")
        ssh = paramiko.SSHClient()
        ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        ssh_host = database.application_hostname
        ssh_port = database.ssh_port if database.ssh_port else 22

        # Check if OS user credentials exist (TKD mode) or use application user directly (TEST mode)
        if database.os_user_name and database.os_user_password:
            # TKD Mode: SSH as OS user, then sudo to application user
            ssh_user = database.os_user_name
            ssh_pass = database.os_user_password
            needs_sudo = True
            logger.info(f"🔧 Mode: TKD (will sudo to {ssh_user_application})")
        else:
            # TEST Mode: SSH directly as application user
            ssh_user = database.application_user
            ssh_pass = database.application_user_password
            needs_sudo = False
            logger.info(f"🔧 Mode: TEST (direct login as {ssh_user})")

        sudo_pass = ssh_pass

        ssh.connect(hostname=ssh_host, port=ssh_port, username=ssh_user, password=ssh_pass)
        logger.info("SSH connection established.")

        if needs_sudo:
            # TKD Mode: Use interactive shell with sudo
            channel = ssh.invoke_shell()
            time.sleep(1)

            # Clear initial output
            if channel.recv_ready():
                initial_output = channel.recv(4096).decode()
                logger.info(f"📝 Initial shell output: {initial_output}")

            # TKD Mode: Switch to the application user via sudo
            logger.info(f"🔄 Switching to {ssh_user_application} user...")
            channel.send(f"sudo -i -u {ssh_user_application}\n")

            # Wait for password prompt
            sudo_output = read_until(channel, "password", timeout=10)
            logger.info(f"📝 Sudo prompt output: {sudo_output}")

            if "password" in sudo_output.lower():
                logger.info("🔑 Sending sudo password...")
                channel.send(f"{sudo_pass}\n")
                time.sleep(2)
            else:
                return Response({
                    'success': False,
                    'error': 'Password prompt not detected'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            # Wait for environment prompt
            env_output = read_until(channel, "Please choose the environment file you wish to source [R/P]:", timeout=15)
            logger.info(f"📝 Environment prompt output: {env_output}")

            if "Please choose the environment file you wish to source [R/P]:" not in env_output:
                return Response({
                    'success': False,
                    'error': f'Failed to switch to {ssh_user_application} user'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            logger.info(f"✅ Successfully switched to {ssh_user_application} user")

            # Step 2 (TKD Mode only): Source the environment - choose R for Run File System
            logger.info("🔄 Selecting Run File System (R)...")
            channel.send("R\n")
            time.sleep(2)

            # Wait for prompt after environment selection
            prompt_output = read_until(channel, "$", timeout=10)
            logger.info(f"📝 After environment selection: {prompt_output}")

            # Execute FNDLOAD command
            print(f"🚀 Executing FNDLOAD command: {fndload_command}")
            channel.send(f"{fndload_command}\n")

            fndload_output = read_until(channel, "$", timeout=30)
            print(f"📝 FNDLOAD command output: {fndload_output}")

            # Get current directory
            print("📂 Getting current directory...")
            channel.send("pwd\n")
            pwd_output = read_until(channel, "$", timeout=5)
            print(f"📝 PWD output: {pwd_output}")

        else:
            # TEST Mode: Use exec_command with source && command (like old Flask tool)
            print(f"🔄 TEST Mode: Using exec_command approach...")
            ebs_env_path = database.path_of_ebsapps_env
            if ebs_env_path:
                ebs_env_path = ebs_env_path.strip().strip('"').strip("'")
            else:
                return Response({
                    'success': False,
                    'error': 'EBS environment path not configured'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            # Get current working directory first
            stdin, stdout, stderr = ssh.exec_command("pwd")
            remote_pwd = stdout.read().decode('utf-8').strip()
            print(f"📂 Remote working directory: {remote_pwd}")

            # Execute FNDLOAD with source environment
            full_command = f"source {ebs_env_path} run && {fndload_command}"
            print(f"🚀 Executing: {full_command}")
            stdin, stdout, stderr = ssh.exec_command(full_command)
            fndload_output = stdout.read().decode('utf-8').strip()
            fndload_error = stderr.read().decode('utf-8').strip()
            print(f"📝 FNDLOAD output: {fndload_output}")
            print(f"📝 FNDLOAD stderr: {fndload_error}")

            pwd_output = remote_pwd
            channel = None  # No interactive channel in TEST mode

        # Extract the current directory path
        current_dir = None
        for line in pwd_output.splitlines():
            if '/' in line and not line.startswith('[') and not line.startswith('$'):
                current_dir = line.strip()
                break

        if not current_dir:
            current_dir = f"/home/{ssh_user_application}"  # Fallback

        print(f"📂 Current directory resolved to: {current_dir}")

        # Extract LDT filename correctly
        ldt_filename = None
        for word in shlex.split(fndload_command):
            if word.endswith('.ldt'):
                ldt_filename = os.path.basename(word)
                break

        print(f"📄 LDT filename: {ldt_filename}")

        if not ldt_filename:
            return Response({
                'success': False,
                'error': 'Could not determine the LDT filename'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # If file exists in current directory
        ldt_full_path = f"{current_dir}/{ldt_filename}"
        print(f"📁 LDT full path: {ldt_full_path}")

        # Check if file exists
        check_command = f"ls -la {ldt_full_path}"
        print(f"🔍 Checking file with: {check_command}")
        if channel:
            channel.send(f"{check_command}\n")
            ls_output = read_until(channel, "$", timeout=5)
        else:
            # TEST mode - use exec_command
            stdin, stdout, stderr = ssh.exec_command(check_command)
            ls_output = stdout.read().decode('utf-8').strip()
        print(f"📝 File listing output: {ls_output}")

        if needs_sudo:
            # TKD Mode: Move file to OS user's home, then exit sudo session
            target_path = f"/home/{database.os_user_name}/"
            move_command = f"mv {ldt_full_path} {target_path}{ldt_filename}"
            logger.info(f"📦 Moving file: {move_command}")

            channel.send(f"{move_command}\n")
            time.sleep(2)

            move_output = read_until(channel, "$", timeout=10)
            logger.info(f"📝 File move output: {move_output}")

            # Exit application user session back to OS user
            channel.send("exit\n")
            time.sleep(1)

            remote_path = f"{target_path}{ldt_filename}"
        else:
            # TEST Mode: File is already accessible, no need to move
            # Just use the current directory path
            remote_path = ldt_full_path
            print(f"📁 TEST Mode: Using file directly at {remote_path}")

        # Step 7: Download the file via SFTP
        print(f"⬇️ About to download from: {remote_path}")
        from django.conf import settings
        local_ldt_dir = os.path.join(settings.BASE_DIR, 'downloaded_ldts')
        os.makedirs(local_ldt_dir, exist_ok=True)

        local_ldt_path = os.path.join(local_ldt_dir, ldt_filename)

        sftp = ssh.open_sftp()
        try:
            logger.info(f"⬇️ Downloading file from {remote_path} to {local_ldt_path}")
            sftp.get(remote_path, local_ldt_path)
            logger.info("✅ File downloaded successfully")
        except Exception as e:
            logger.error(f"SFTP download error: {e}")
            return Response({
                'success': False,
                'error': f'Failed to download file: {e}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        finally:
            sftp.close()

        return Response({
            'success': True,
            'message': 'Command executed successfully',
            'output': fndload_output,
            'remote_path': remote_path,
            'file_downloaded_to': local_ldt_path,
            'ldt_filename': ldt_filename,
            'download_url': f'/api/auth/download-ldt/{ldt_filename}'
        })

    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    finally:
        if channel:
            channel.close()
        if ssh:
            ssh.close()


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def download_ldt_file_view(request, filename):
    """
    Serve the LDT file for download (same as your old tool)
    """
    import os
    from django.http import FileResponse
    from django.conf import settings

    try:
        logger.info(f"Request received to download LDT file: {filename}")

        # Define the directory where LDT files are stored
        directory = os.path.join(settings.BASE_DIR, 'downloaded_ldts')

        # Get the safe filename (prevent directory traversal)
        safe_filename = os.path.basename(filename)
        file_path = os.path.join(directory, safe_filename)

        logger.info(f"Looking for file at: {file_path}")

        # Ensure the file exists in the directory
        if not os.path.exists(file_path):
            logger.error(f"File not found at path: {file_path}")
            return Response({
                'success': False,
                'error': 'File not found'
            }, status=status.HTTP_404_NOT_FOUND)

        # Open file and create response
        file_handle = open(file_path, 'rb')
        response = FileResponse(
            file_handle,
            as_attachment=True,
            filename=safe_filename,
            content_type='application/octet-stream'
        )

        # Add headers to prevent caching issues
        response["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response["Pragma"] = "no-cache"
        response["Expires"] = "0"

        logger.info(f"Successfully serving LDT file: {safe_filename}")
        return response

    except Exception as e:
        logger.error(f"Error serving LDT file: {e}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': f'Error serving file: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST', 'GET'])  # Add GET for testing
@permission_classes([permissions.AllowAny])  # Temporarily disable auth for debugging
def fetch_output_file_view(request):
    """
    Fetch output file from a connected database using Request ID
    """
    import os

    # Log ALL requests for debugging
    print(f"🔍 FETCH OUTPUT FILE REQUEST:")
    print(f"   Method: {request.method}")
    print(f"   Path: {request.path}")
    print(f"   Headers: {dict(request.headers)}")
    print(f"   Data: {request.data if hasattr(request, 'data') else 'No data'}")
    print(f"   POST: {request.POST}")

    # Quick test response for debugging
    if request.method == 'GET':
        return Response({
            'success': True,
            'message': 'Output file endpoint is working!',
            'method': request.method
        })

    try:
        logger.info("=== FETCH OUTPUT FILE START ===")
        logger.info(f"Request method: {request.method}")
        logger.info(f"Request user: {request.user}")
        logger.info(f"Request data: {request.data}")

        # Handle both POST data and JSON data
        if request.content_type == 'application/json':
            data = request.data
        else:
            data = request.POST

        database_id = data.get('database_id')
        request_id = data.get('request_id')

        logger.info(f"Extracted - Database ID: {database_id}, Request ID: {request_id}")

        if not database_id:
            logger.warning("No database ID provided")
            return Response({
                'success': False,
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not request_id:
            logger.warning("No request ID provided")
            return Response({
                'success': False,
                'error': 'Request ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database instance
        try:
            logger.info(f"Looking for database with ID: {database_id}")
            database = Database.objects.get(id=database_id)
            logger.info(f"Found database: {database.db_name}")
        except Database.DoesNotExist:
            logger.error(f"Database with ID {database_id} not found")
            return Response({
                'success': False,
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as db_error:
            logger.error(f"Error accessing database: {str(db_error)}")
            logger.error(f"Database error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Database access error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Download/fetch the output file to local storage (using request ID directly)
        try:
            logger.info(f"=== STARTING OUTPUT FILE DOWNLOAD ===")
            logger.info(f"Downloading output file for request ID: '{request_id}'")

            # Pass the request ID directly to download function
            local_file_path = download_output_file_content(request_id, database, progress_callback=None)

            logger.info(f"=== OUTPUT FILE DOWNLOAD COMPLETED ===")
            logger.info(f"Download result: {'Success' if local_file_path else 'Failed'}")
            logger.info(f"Local file path: {local_file_path}")

            if not local_file_path or not os.path.exists(local_file_path):
                logger.error(f"No local file found for request_id: {request_id}")
                return Response({
                    'success': False,
                    'error': 'Failed to fetch output file - file may not exist or is not accessible'
                }, status=status.HTTP_404_NOT_FOUND)
        except Exception as download_error:
            logger.error(f"=== ERROR IN OUTPUT FILE DOWNLOAD ===")
            logger.error(f"Error downloading output file: {str(download_error)}")
            logger.error(f"Download error type: {type(download_error)}")
            logger.error(f"Download error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Error downloading output file: {str(download_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Read file content and return as JSON (as expected by frontend)
        try:
            logger.info(f"=== PREPARING OUTPUT FILE CONTENT RESPONSE ===")
            logger.info(f"Reading file: {local_file_path}")

            # Get filename for download
            download_filename = os.path.basename(local_file_path)

            # Read file content
            with open(local_file_path, 'r', encoding='utf-8') as f:
                file_content = f.read()

            logger.info(f"Successfully read file: {download_filename}, content length: {len(file_content)}")

            # Return JSON response as expected by frontend
            return Response({
                'success': True,
                'content': file_content,
                'filename': download_filename,
                'request_id': request_id
            })

        except Exception as file_response_error:
            logger.error(f"=== ERROR READING OUTPUT FILE CONTENT ===")
            logger.error(f"Error reading file content: {str(file_response_error)}")
            logger.error(f"File response error traceback: {traceback.format_exc()}")
            return Response({
                'success': False,
                'error': f'Error reading file content: {str(file_response_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Unexpected error in fetch_output_file_view: {str(e)}")
        logger.error(f"Full traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': f'Internal server error: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def download_output_file_content(request_id, database, progress_callback=None):
    """
    Download output file using same approach as log files but with outfile_name query
    """
    def update_progress(message):
        print(f"🔄 PROGRESS: {message}")
        logger.info(f"PROGRESS: {message}")
        if progress_callback:
            progress_callback(message)

    try:
        print(f"🚀 === DOWNLOAD OUTPUT FILE START ===")
        print(f"📁 Input request_id: '{request_id}'")
        print(f"🔢 Database ID: {database.id}")
        print(f"🏢 Database name: {database.db_name}")

        update_progress("Starting output file fetch...")

        # Step 1: Get the FULL file path from Oracle database using outfile_name
        print(f"📊 === STEP 1: GETTING FULL FILE PATH FROM ORACLE ===")

        # Get the full file path from Oracle using request ID (different query for output files)
        full_remote_path = get_output_file_full_path_from_oracle(request_id, database)
        if not full_remote_path:
            print(f"❌ Failed to get full path from Oracle for request_id: {request_id}")
            return None

        print(f"✅ Got full path from Oracle: {full_remote_path}")

        # Step 2: Connect - use OS user (TKD mode) or application user directly (TEST mode)
        print(f"🔐 === STEP 2: SSH CONNECTION SETUP ===")

        ssh_host = database.application_hostname
        ssh_port = database.ssh_port if database.ssh_port else 22  # Use SSH port, not DB port

        # Check if OS user credentials exist (TKD mode) or use application user directly (TEST mode)
        if database.os_user_name and database.os_user_password:
            # TKD Mode: SSH as OS user, then sudo to application user
            ssh_user = database.os_user_name
            ssh_pass = database.os_user_password
            needs_sudo = True
            print(f"🔧 Mode: TKD (will sudo to {database.application_user})")
        else:
            # TEST Mode: SSH directly as application user
            ssh_user = database.application_user
            ssh_pass = database.application_user_password
            needs_sudo = False
            print(f"🔧 Mode: TEST (direct login as {ssh_user})")

        print(f"🌐 SSH Host: {ssh_host}")
        print(f"🔢 SSH Port: {ssh_port} (SSH port)")
        print(f"👤 SSH User: {ssh_user}")

        # Step 3: Establish SSH connection
        print(f"🔌 === STEP 3: CONNECTING TO SERVER ===")
        update_progress("Connecting to instance...")

        ssh_client = paramiko.SSHClient()
        ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        print(f"🔄 Connecting as {ssh_user}...")
        ssh_client.connect(
            hostname=ssh_host,
            port=ssh_port,
            username=ssh_user,
            password=ssh_pass,
            timeout=30
        )
        print(f"✅ SSH connection established")
        update_progress("Connected! Copying file...")

        # Step 4: Copy file
        print(f"📥 === STEP 4: COPYING FILE ===")

        # Create local downloads folder
        import os
        from django.conf import settings
        downloads_base_dir = os.path.join(settings.BASE_DIR, 'downloads')
        database_folder = os.path.join(downloads_base_dir, f"db_{database.id}_{database.db_name}")
        os.makedirs(database_folder, exist_ok=True)

        extracted_filename = os.path.basename(full_remote_path)
        local_file_path = os.path.join(database_folder, extracted_filename)

        # Build command based on mode
        app_user = database.application_user
        if needs_sudo:
            # TKD Mode: Use sudo to switch to application user
            copy_command = f"echo '{ssh_pass}' | sudo -S -u {app_user} cat {full_remote_path}"
        else:
            # TEST Mode: Direct cat (already logged in as application user)
            copy_command = f"cat {full_remote_path}"

        print(f"📂 Remote file: {full_remote_path}")
        print(f"📂 Local file: {local_file_path}")
        print(f"🔧 Copy command: {copy_command}")

        print(f"🔄 Executing command...")
        stdin, stdout, stderr = ssh_client.exec_command(copy_command, timeout=60)

        # Set timeout for reading output
        import time
        timeout = 60  # 60 seconds timeout
        start_time = time.time()

        print(f"📖 Reading file content with {timeout}s timeout...")

        # Wait for command to complete with timeout
        while not stdout.channel.recv_ready() and (time.time() - start_time) < timeout:
            time.sleep(0.1)

        if (time.time() - start_time) >= timeout:
            print(f"❌ Command timed out after {timeout} seconds")
            ssh_client.close()
            return None

        file_content = stdout.read()
        error_output = stderr.read().decode()

        print(f"📊 File content length: {len(file_content)} bytes")
        print(f"📊 Error output: {error_output[:200]}..." if error_output else "📊 No error output")

        # Check for actual errors (not just sudo password prompt)
        if error_output and any(err in error_output.lower() for err in ["permission denied", "no such file", "cannot access", "failed"]):
            print(f"❌ Actual error: {error_output}")
            ssh_client.close()
            return None

        if file_content and len(file_content) > 0:
            with open(local_file_path, 'wb') as f:
                f.write(file_content)
            print(f"✅ File copied successfully - {len(file_content)} bytes")
        else:
            print(f"❌ No file content received")
            ssh_client.close()
            return None

        ssh_client.close()
        print(f"🔌 SSH connection closed")

        update_progress("File downloaded to local storage!")

        # Step 5: Verify file was downloaded successfully
        print(f"📖 === STEP 5: VERIFYING LOCAL FILE ===")

        if os.path.exists(local_file_path):
            file_size = os.path.getsize(local_file_path)
            print(f"✅ File verified in local storage: {local_file_path}")
            print(f"📊 File size: {file_size} bytes")

            print(f"🎉 === DOWNLOAD COMPLETED SUCCESSFULLY ===")
            return local_file_path
        else:
            print(f"❌ File not found in local storage after download")
            return None

    except Exception as e:
        print(f"❌ === ERROR IN DOWNLOAD PROCESS ===")
        print(f"❌ Error type: {type(e)}")
        print(f"❌ Error message: {str(e)}")
        print(f"❌ Full traceback: {traceback.format_exc()}")
        logger.error(f"Error downloading output file: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return None


def get_output_file_full_path_from_oracle(request_id, database):
    """
    Get the full output file path from Oracle database using outfile_name column
    """
    try:
        print(f"🔍 === ORACLE DATABASE LOOKUP START (OUTPUT FILE) ===")
        print(f"🔢 Request ID: {request_id}")
        print(f"🏢 Database: {database.db_name}")

        # Set up Oracle connection using database credentials (same as log files)
        import cx_Oracle

        print(f"🔗 Setting up Oracle connection...")
        print(f"🌐 Hostname: {database.db_hostname}")
        print(f"🔢 Port: {database.port}")
        print(f"🏷️ Service: {database.service_name}")
        print(f"👤 Apps Username: {database.apps_username}")

        # Create DSN (same as log files)
        dsn = cx_Oracle.makedsn(
            database.db_hostname,
            database.port,
            service_name=database.service_name
        )
        print(f"✅ DSN created: {dsn}")

        # Connect to Oracle (same as log files)
        print(f"🔌 Connecting to Oracle database...")
        connection = cx_Oracle.connect(
            user=database.apps_username,
            password=database.apps_password,
            dsn=dsn
        )
        print(f"✅ Oracle connection established")

        cursor = connection.cursor()

        # Execute the query with row limit as requested (using outfile_name instead of logfile_name)
        file_type = 'outfile_name'
        query = f"SELECT {file_type} FROM fnd_concurrent_requests WHERE request_id = :1 AND ROWNUM <= 5"
        print(f"📊 Executing query: {query}")
        print(f"🔢 With request_id: {request_id}")

        cursor.execute(query, [request_id])
        result = cursor.fetchone()

        print(f"📋 Query result: {result}")

        # Close connection
        cursor.close()
        connection.close()
        print(f"🔌 Oracle connection closed")

        if result and result[0]:
            file_path = result[0]
            print(f"✅ File path retrieved from Oracle: {file_path}")
            return file_path
        else:
            print(f"❌ No file path found in Oracle for request_id: {request_id}")
            return None

    except Exception as e:
        print(f"❌ Error in Oracle lookup: {str(e)}")
        print(f"❌ Traceback: {traceback.format_exc()}")
        return None

def create_new_request(request):
    """Create a new request (bounce request, responsibility request, etc.)"""
    try:
        user = request.user
        data = request.data

        logger.info(f"=== BOUNCE REQUEST RECEIVED ===")
        logger.info(f"User: {user.username}")
        logger.info(f"Request data: {data}")

        request_type = data.get("request_type")
        service_type = data.get("service_type", "")
        service_name = data.get("service_name", "")
        description = data.get("description", "")
        database_id = data.get("database_id")

        logger.info(f"Parsed parameters:")
        logger.info(f"  Request Type: {request_type}")
        logger.info(f"  Service Type: {service_type}")
        logger.info(f"  Service Name: {service_name}")
        logger.info(f"  Description: {description}")
        logger.info(f"  Database ID: {database_id}")

        if not request_type:
            return Response({
                "status": "error",
                "message": "Request type is required"
            }, status=status.HTTP_400_BAD_REQUEST)

        if not database_id:
            return Response({
                "status": "error",
                "message": "Database ID is required"
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get the database using the provided database_id
        logger.info(f"Looking for database with ID: {database_id}")

        try:
            database = Database.objects.get(id=database_id)
            logger.info(f"Found database: {database.db_name} (ID: {database.id})")

        except Database.DoesNotExist:
            logger.error(f"Database with ID {database_id} not found")
            return Response({
                "status": "error",
                "message": "Database not found"
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as db_error:
            logger.error(f"Error finding database: {str(db_error)}")
            return Response({
                "status": "error",
                "message": "Could not determine connected database"
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Create request record in database
        try:
            # Create a more readable title
            service_display_names = {
                'forms': 'Forms Server Listener',
                'ebs': 'EBS Application',
                'database': 'Oracle Database',
                'concurrent_manager': 'Concurrent Manager',
                'gsm': 'GSM Services',
                'http_server': 'HTTP Server',
                'http_server_process_manager': 'HTTP Server Process Manager'
            }

            display_name = service_display_names.get(request_type, service_name or request_type)

            request_record = Request.objects.create(
                user=user,
                database=database,  # Store database foreign key
                title=f"Service Restart Request: {display_name}",
                description=f"{description} - Database: {database.db_name}",
                request_type=request_type,
                status="pending",
                priority="medium"
            )

            logger.info(f"=== REQUEST CREATED SUCCESSFULLY ===")
            logger.info(f"Request ID: {request_record.id}")
            logger.info(f"User: {user.username}")
            logger.info(f"Request Type: {request_type}")
            logger.info(f"Service Name: {service_name}")
            logger.info(f"Database: {database.db_name}")

            return Response({
                "status": "success",
                "message": f"Request submitted successfully for {service_name or request_type}",
                "data": {
                    "id": request_record.id,
                    "user": user.username,
                    "request_type": request_type,
                    "service_name": service_name,
                    "database": database.db_name,
                    "status": request_record.status,
                    "created_at": request_record.created_at.isoformat(),
                }
            })

        except Exception as save_error:
            logger.error(f"Error saving request to database: {str(save_error)}")
            logger.error(f"Error type: {type(save_error).__name__}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return Response({
                "status": "error",
                "message": f"Request was processed but could not be saved to database: {str(save_error)}"
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error creating request: {str(e)}")
        return Response({
            "status": "error",
            "message": f"Failed to create request: {str(e)}"
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_concurrent_programs(request):
    """
    Fetch running concurrent programs from Oracle database
    """
    try:
        database_id = request.query_params.get('database_id')

        if not database_id:
            return Response({
                'status': 'error',
                'message': 'database_id parameter is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database credentials - use the connected instance credentials
        try:
            db = Database.objects.get(id=database_id)
        except Database.DoesNotExist:
            return Response({
                'status': 'error',
                'message': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)

        # Query to get running concurrent programs
        query = """
        SELECT
            r.REQUEST_ID,
            r.REQUEST_DATE,
            u.USER_NAME AS USERNAME,
            r.PHASE_CODE,
            r.STATUS_CODE,
            cp.USER_CONCURRENT_PROGRAM_NAME AS CONCURRENT_PROGRAM_NAME
        FROM
            apps.fnd_concurrent_requests r
            JOIN apps.fnd_user u
                ON r.REQUESTED_BY = u.USER_ID
            JOIN apps.fnd_concurrent_programs_tl cp
                ON r.CONCURRENT_PROGRAM_ID = cp.CONCURRENT_PROGRAM_ID
                AND r.PROGRAM_APPLICATION_ID = cp.APPLICATION_ID
                AND cp.LANGUAGE = 'US'
        WHERE
            r.PHASE_CODE IN ('R', 'P')
        ORDER BY
            r.REQUEST_DATE DESC
        """

        try:
            import cx_Oracle

            # Create DSN (same as log files and output files)
            dsn = cx_Oracle.makedsn(
                db.db_hostname,
                db.port,
                service_name=db.service_name
            )

            # Connect to database
            connection = cx_Oracle.connect(
                user=db.apps_username,
                password=db.apps_password,
                dsn=dsn
            )

            cursor = connection.cursor()
            cursor.execute(query)

            # Fetch results
            columns = [
                'REQUEST_ID', 'REQUEST_DATE', 'USERNAME',
                'PHASE_CODE', 'STATUS_CODE', 'CONCURRENT_PROGRAM_NAME'
            ]

            result = cursor.fetchall()
            data = []

            for row in result:
                row_dict = dict(zip(columns, row))
                # Convert datetime to string
                if row_dict.get('REQUEST_DATE'):
                    row_dict['REQUEST_DATE'] = row_dict['REQUEST_DATE'].strftime('%Y-%m-%d %H:%M:%S')
                data.append(row_dict)

            cursor.close()
            connection.close()

            return Response({
                'status': 'success',
                'data': data,
                'count': len(data)
            }, status=status.HTTP_200_OK)

        except cx_Oracle.DatabaseError as e:
            error_obj, = e.args
            logger.error(f"Oracle error fetching concurrent programs: {error_obj.message}")
            return Response({
                'status': 'error',
                'message': f'Database error: {error_obj.message}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error fetching concurrent programs: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'status': 'error',
            'message': f'Failed to fetch concurrent programs: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def kill_concurrent_program(request):
    """
    Kill a running concurrent program
    """
    try:
        database_id = request.data.get('database_id')
        request_id = request.data.get('request_id')

        if not database_id or not request_id:
            return Response({
                'status': 'error',
                'message': 'database_id and request_id are required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database credentials - use the connected instance credentials
        try:
            db = Database.objects.get(id=database_id)
        except Database.DoesNotExist:
            return Response({
                'status': 'error',
                'message': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)

        # Query to kill concurrent program
        query = """
            UPDATE fnd_concurrent_requests
            SET phase_code = 'C',
                status_code = 'X'
            WHERE request_id = :request_id
        """

        try:
            import cx_Oracle

            # Create DSN (same as log files and output files)
            dsn = cx_Oracle.makedsn(
                db.db_hostname,
                db.port,
                service_name=db.service_name
            )

            # Connect to database
            connection = cx_Oracle.connect(
                user=db.apps_username,
                password=db.apps_password,
                dsn=dsn
            )

            cursor = connection.cursor()
            cursor.execute(query, {'request_id': request_id})
            connection.commit()

            cursor.close()
            connection.close()

            logger.info(f"Concurrent program {request_id} killed successfully by user {request.user.username}")

            return Response({
                'status': 'success',
                'message': f'Concurrent program {request_id} killed successfully'
            }, status=status.HTTP_200_OK)

        except cx_Oracle.DatabaseError as e:
            error_obj, = e.args
            logger.error(f"Oracle error killing concurrent program: {error_obj.message}")
            return Response({
                'status': 'error',
                'message': f'Database error: {error_obj.message}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error killing concurrent program: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'status': 'error',
            'message': f'Failed to kill concurrent program: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==================== REGISTRATION REQUEST VIEWS ====================

@api_view(['POST'])
@permission_classes([AllowAny])
def registration_request_view(request):
    """
    Submit a registration request for superadmin approval
    """
    from django.contrib.auth.hashers import make_password
    from .models import RegistrationRequest

    try:
        logger.info("=" * 60)
        logger.info("📝 REGISTRATION REQUEST RECEIVED")
        logger.info("=" * 60)

        data = request.data
        email = data.get('email')
        username = data.get('username', '')
        password = data.get('password')
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        phone = data.get('phone', '')
        department = data.get('department', '')
        requested_role = data.get('role', data.get('requested_role', 'user'))

        logger.info(f"Request data: {email} ({username}) - {first_name} {last_name}")

        # Validate required fields
        if not all([email, password, first_name, last_name]):
            logger.warning("❌ Missing required fields")
            return Response({
                'success': False,
                'message': 'Email, password, first name, and last name are required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check if user already exists
        if User.objects.filter(email=email).exists():
            logger.warning(f"❌ User already exists: {email}")
            return Response({
                'success': False,
                'message': 'An account with this email already exists'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check if pending request already exists
        if RegistrationRequest.objects.filter(email=email, status='pending').exists():
            logger.warning(f"❌ Pending request already exists: {email}")
            return Response({
                'success': False,
                'message': 'A registration request with this email is already pending approval'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create registration request
        registration_req = RegistrationRequest.objects.create(
            email=email,
            username=username,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            department=department,
            requested_role=requested_role,
            password_hash=make_password(password)
        )

        logger.info(f"✅ NEW REGISTRATION REQUEST CREATED!")
        logger.info(f"   Email: {email}")
        logger.info(f"   Username: {username or 'N/A'}")
        logger.info(f"   Name: {first_name} {last_name}")
        logger.info(f"   Phone: {phone or 'N/A'}")
        logger.info(f"   Department: {department or 'N/A'}")
        logger.info(f"   Role: {requested_role}")
        logger.info(f"   Status: PENDING - Awaiting superadmin approval")
        logger.info("=" * 60)

        return Response({
            'success': True,
            'message': 'Registration request submitted successfully'
        }, status=status.HTTP_201_CREATED)

    except Exception as e:
        logger.error(f"❌ ERROR in registration_request_view: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'success': False,
            'message': f'An error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_registration_requests_view(request):
    """
    Get all pending registration requests (superadmin only)
    """
    from .models import RegistrationRequest

    try:
        logger.info("=" * 60)
        logger.info("📋 FETCHING PENDING REGISTRATION REQUESTS")
        logger.info("=" * 60)

        user = request.user
        logger.info(f"Request by: {user.email} (ID: {user.id})")
        logger.info(f"User role: {user.role}")

        # Check if user is superadmin
        if user.role not in ['admin', 'superadmin']:
            logger.warning(f"❌ UNAUTHORIZED: User {user.email} is not superadmin")
            return Response({
                'success': False,
                'message': 'Unauthorized. Superadmin access required.'
            }, status=status.HTTP_403_FORBIDDEN)

        pending_requests = RegistrationRequest.objects.filter(
            status='pending'
        ).order_by('-requested_at')

        logger.info(f"✅ Found {pending_requests.count()} pending request(s)")
        for req in pending_requests:
            logger.info(f"   - {req.email} ({req.first_name} {req.last_name}) - Role: {req.requested_role}")
        logger.info("=" * 60)

        requests_data = [{
            'id': req.id,
            'email': req.email,
            'username': req.username,
            'first_name': req.first_name,
            'last_name': req.last_name,
            'phone': req.phone,
            'department': req.department,
            'requested_role': req.requested_role,
            'role': req.requested_role,  # Also include as 'role' for frontend compatibility
            'status': req.status,
            'requested_at': req.requested_at.isoformat() if req.requested_at else None,
            'created_at': req.requested_at.isoformat() if req.requested_at else None,  # Also include as 'created_at' for frontend compatibility
            'processed_at': req.processed_at.isoformat() if req.processed_at else None,
            'processed_by': req.processed_by.id if req.processed_by else None,
            'rejection_reason': req.rejection_reason
        } for req in pending_requests]

        return Response({
            'success': True,
            'requests': requests_data
        }, status=status.HTTP_200_OK)

    except Exception as e:
        logger.error(f"❌ ERROR in get_registration_requests_view: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'success': False,
            'message': f'An error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def approve_registration_request_view(request, request_id):
    """
    Approve a registration request and create user account (superadmin only)
    """
    from .models import RegistrationRequest

    try:
        user = request.user

        # Check if user is superadmin
        if user.role not in ['admin', 'superadmin']:
            return Response({
                'success': False,
                'message': 'Unauthorized. Superadmin access required.'
            }, status=status.HTTP_403_FORBIDDEN)

        # Get registration request
        try:
            registration_req = RegistrationRequest.objects.get(id=request_id)
        except RegistrationRequest.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Registration request not found'
            }, status=status.HTTP_404_NOT_FOUND)

        if registration_req.status != 'pending':
            return Response({
                'success': False,
                'message': f'Request has already been {registration_req.status}'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create new user
        new_user = User.objects.create(
            username=registration_req.email,  # Use email as username
            email=registration_req.email,
            first_name=registration_req.first_name,
            last_name=registration_req.last_name,
            department=registration_req.department,
            role=registration_req.requested_role,
            password=registration_req.password_hash,  # Already hashed
            is_active=True
        )

        # Update registration request
        registration_req.status = 'approved'
        registration_req.processed_at = timezone.now()
        registration_req.processed_by = user
        registration_req.save()

        logger.info(f"Superadmin {user.email} approved registration request for {registration_req.email}")

        return Response({
            'success': True,
            'message': 'Registration request approved and user account created'
        }, status=status.HTTP_200_OK)

    except Exception as e:
        logger.error(f"❌ ERROR in approve_registration_request_view: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'success': False,
            'message': f'An error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reject_registration_request_view(request, request_id):
    """
    Reject a registration request (superadmin only)
    """
    from .models import RegistrationRequest

    try:
        user = request.user

        # Check if user is superadmin
        if user.role not in ['admin', 'superadmin']:
            return Response({
                'success': False,
                'message': 'Unauthorized. Superadmin access required.'
            }, status=status.HTTP_403_FORBIDDEN)

        # Get registration request
        try:
            registration_req = RegistrationRequest.objects.get(id=request_id)
        except RegistrationRequest.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Registration request not found'
            }, status=status.HTTP_404_NOT_FOUND)

        if registration_req.status != 'pending':
            return Response({
                'success': False,
                'message': f'Request has already been {registration_req.status}'
            }, status=status.HTTP_400_BAD_REQUEST)

        rejection_reason = request.data.get('reason', 'No reason provided')

        # Update registration request
        registration_req.status = 'rejected'
        registration_req.processed_at = timezone.now()
        registration_req.processed_by = user
        registration_req.rejection_reason = rejection_reason
        registration_req.save()

        logger.info(f"Superadmin {user.email} rejected registration request for {registration_req.email}")

        return Response({
            'success': True,
            'message': 'Registration request rejected'
        }, status=status.HTTP_200_OK)

    except Exception as e:
        logger.error(f"❌ ERROR in reject_registration_request_view: {str(e)}")
        logger.error(traceback.format_exc())
        return Response({
            'success': False,
            'message': f'An error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# Concurrent Login Check API

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def check_concurrent_sessions(request):
    """
    Check if the current user has other active sessions (concurrent logins)
    Returns real-time status - no dismissal needed, disappears when other sessions logout
    """
    user = request.user
    ip_address = get_client_ip(request)
    user_agent = request.META.get('HTTP_USER_AGENT', '')

    logger.info(f"🔔 Checking concurrent sessions for {user.email} from {ip_address}")
    logger.info(f"   Current User-Agent: {user_agent}")

    # First, let's log ALL sessions for this user to debug
    all_user_sessions = UserSession.objects.filter(user=user)
    logger.info(f"📊 Total sessions for {user.email}: {all_user_sessions.count()}")
    for s in all_user_sessions:
        logger.info(f"  Session ID {s.id}:")
        logger.info(f"    IP={s.ip_address}, Active={s.is_active}")
        logger.info(f"    LastActivity={s.last_activity}")
        logger.info(f"    Stored UA: {s.user_agent}")
        logger.info(f"    UA Match: {s.user_agent == user_agent}")
        logger.info(f"    IP Match: {s.ip_address == ip_address}")

    # Get all OTHER active sessions for this user (excluding current browser)
    other_sessions = UserSession.objects.filter(
        user=user,
        is_active=True,
        last_activity__gte=timezone.now() - timedelta(minutes=30)
    ).exclude(
        ip_address=ip_address,
        user_agent=user_agent
    )

    session_count = other_sessions.count()
    logger.info(f"📊 Found {session_count} other active session(s) for {user.email}")
    if session_count > 0:
        logger.warning(f"⚠️ Concurrent sessions detected:")
        for s in other_sessions:
            logger.warning(f"  - IP: {s.ip_address}, UA: {s.user_agent[:50]}, Active: {s.is_active}, LastActivity: {s.last_activity}")

    sessions_data = []
    for session in other_sessions:
        sessions_data.append({
            'ip_address': session.ip_address,
            'user_agent': session.user_agent[:100],  # Truncate for display
            'last_activity': session.last_activity,
            'created_at': session.created_at
        })

    return Response({
        'success': True,
        'has_concurrent_sessions': session_count > 0,
        'concurrent_session_count': session_count,
        'sessions': sessions_data
    })
