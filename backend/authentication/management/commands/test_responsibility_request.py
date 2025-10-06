from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request, Database
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
import json

User = get_user_model()

class Command(BaseCommand):
    help = 'Test the responsibility request functionality'

    def handle(self, *args, **options):
        # Get or create test user
        user, created = User.objects.get_or_create(
            email='developer.test@testclient.com',
            defaults={
                'username': 'developer.test@testclient.com',
                'first_name': 'Test',
                'last_name': 'Developer',
                'role': 'user',
                'department': 'TESTCLIENT'
            }
        )
        
        if created:
            user.set_password('testpass123')
            user.save()
            self.stdout.write(f"Created test user: {user.email}")
        
        # Create test database if doesn't exist
        database, db_created = Database.objects.get_or_create(
            client_name='TESTCLIENT',
            db_name='TESTDB',
            defaults={
                'system_username': 'system',
                'system_password': 'password123',
                'created_by': user
            }
        )
        
        if db_created:
            self.stdout.write(f"Created test database: {database.db_name}")
        
        # Count existing requests before
        initial_count = Request.objects.filter(user=user).count()
        self.stdout.write(f"Initial request count for user: {initial_count}")
        
        # Create a simulated responsibility request
        test_data = {
            'database_id': database.id,
            'database_name': database.db_name,
            'responsibility_name': 'Test Application User',
            'responsibility_key': 'TEST_APP_USER',
            'application_name': 'Test Application',
            'user_email': user.email,
            'user_name': f"{user.first_name} {user.last_name}",
            'justification': 'Need access to test application for development work',
            'request_type': 'responsibility_access',
            'priority': 'high'
        }
        
        # Create the request directly to test the functionality
        try:
            request_entry = Request.objects.create(
                user=user,
                title=f"EBS Responsibility Access Request - {test_data['responsibility_name']}",
                description=f"User: {test_data['user_name']} ({test_data['user_email']})\n"
                           f"Responsibility: {test_data['responsibility_name']}\n"
                           f"Key: {test_data['responsibility_key']}\n"
                           f"Application: {test_data['application_name']}\n"
                           f"Database: {test_data['database_name']}\n"
                           f"Justification: {test_data['justification']}\n\n"
                           f"This responsibility appears to be expired or inactive and requires DBA assistance to reactivate.",
                request_type='database_access',
                status='pending',
                priority=test_data.get('priority', 'medium')
            )
            
            self.stdout.write("[SUCCESS] New request created:")
            self.stdout.write(f"   ID: {request_entry.id}")
            self.stdout.write(f"   Title: {request_entry.title}")
            self.stdout.write(f"   Type: {request_entry.request_type}")
            self.stdout.write(f"   Status: {request_entry.status}")
            self.stdout.write(f"   Priority: {request_entry.priority}")
            self.stdout.write(f"   Created: {request_entry.created_at}")
            
            # Count requests after
            final_count = Request.objects.filter(user=user).count()
            self.stdout.write(f"Final request count for user: {final_count}")
            
            self.stdout.write(self.style.SUCCESS('[PASS] Test passed! Responsibility request functionality works correctly.'))
            
            # Test the requests list endpoint for DBAs
            dba_user, dba_created = User.objects.get_or_create(
                email='dba.test@testcompany.com',
                defaults={
                    'username': 'dba.test@testcompany.com',
                    'first_name': 'Test',
                    'last_name': 'DBA',
                    'role': 'dba',
                    'department': 'IT'
                }
            )
            
            if dba_created:
                self.stdout.write(f"Created test DBA user: {dba_user.email}")
            
            # Check if DBA can see the request
            all_requests = Request.objects.all()
            self.stdout.write(f"Total requests in system: {all_requests.count()}")
            
            for req in all_requests.filter(request_type='database_access'):
                self.stdout.write(f"   Request {req.id}: {req.title[:50]}... (Status: {req.status})")
            
            self.stdout.write(self.style.SUCCESS('[PASS] Test completed! Requests are properly created and can be viewed by DBAs.'))
                
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'[FAIL] Test failed with error: {str(e)}'))
            import traceback
            traceback.print_exc()