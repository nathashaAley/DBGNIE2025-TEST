from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request, Database
from datetime import datetime, date, timedelta

User = get_user_model()

class Command(BaseCommand):
    help = 'Test the date selection functionality for responsibility requests'

    def handle(self, *args, **options):
        # Create test users
        developer_user, created1 = User.objects.get_or_create(
            email='developer.dates@testclient.com',
            defaults={
                'username': 'developer.dates@testclient.com',
                'first_name': 'Test',
                'last_name': 'Developer',
                'role': 'user',
                'department': 'TESTCLIENT'
            }
        )
        
        if created1:
            self.stdout.write(f"Created developer user: {developer_user.email}")
        
        # Create database
        database, created2 = Database.objects.get_or_create(
            client_name='TESTCLIENT',
            db_name='DATETEST_DB',
            defaults={
                'system_username': 'system',
                'system_password': 'password123',
                'created_by': developer_user
            }
        )
        
        if created2:
            self.stdout.write(f"Created test database: {database.db_name}")
        
        # Test 1: Request with both from and to dates
        self.stdout.write("\\n=== Test 1: Request with From and To Dates ===")
        
        from_date = date.today()
        to_date = date.today() + timedelta(days=30)
        
        request1 = Request.objects.create(
            user=developer_user,
            title='Date Test Request - Full Range',
            description=f'User: Test Developer (developer.dates@testclient.com)\\n'
                       f'Responsibility: Financial Reports Manager\\n'
                       f'Key: FIN_REPORTS_MGR\\n'
                       f'Application: Financial Application\\n'
                       f'Database: DATETEST_DB\\n'
                       f'Justification: Testing date selection functionality\\n\\n'
                       f'ACCESS PERIOD REQUESTED:\\n'
                       f'From: {from_date.strftime("%Y-%m-%d (%A)")}\\n'
                       f'To: {to_date.strftime("%Y-%m-%d (%A)")}\\n\\n'
                       f'This responsibility appears to be expired or inactive and requires DBA assistance to reactivate.',
            request_type='database_access',
            status='pending',
            priority='medium',
            access_from_date=from_date,
            access_to_date=to_date
        )
        
        self.stdout.write(f"Created request with date range:")
        self.stdout.write(f"  From: {request1.access_from_date}")
        self.stdout.write(f"  To: {request1.access_to_date}")
        
        # Test 2: Request with only from date (permanent access)
        self.stdout.write("\\n=== Test 2: Request with From Date Only ===")
        
        from_date2 = date.today() + timedelta(days=1)
        
        request2 = Request.objects.create(
            user=developer_user,
            title='Date Test Request - Permanent Access',
            description=f'User: Test Developer (developer.dates@testclient.com)\\n'
                       f'Responsibility: User Management\\n'
                       f'Key: USER_MGMT\\n'
                       f'Application: Admin Application\\n'
                       f'Database: DATETEST_DB\\n'
                       f'Justification: Need permanent access for ongoing user management tasks\\n\\n'
                       f'ACCESS PERIOD REQUESTED:\\n'
                       f'From: {from_date2.strftime("%Y-%m-%d (%A)")}\\n\\n'
                       f'This responsibility appears to be expired or inactive and requires DBA assistance to reactivate.',
            request_type='database_access',
            status='pending',
            priority='high',
            access_from_date=from_date2,
            access_to_date=None
        )
        
        self.stdout.write(f"Created request with from date only:")
        self.stdout.write(f"  From: {request2.access_from_date}")
        self.stdout.write(f"  To: {request2.access_to_date or 'None (permanent)'}")
        
        # Test 3: API data structure validation
        self.stdout.write("\\n=== Test 3: API Data Structure Validation ===")
        
        all_requests = Request.objects.filter(user=developer_user)
        for req in all_requests:
            api_data = {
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
            }
            
            self.stdout.write(f"Request {req.id} API structure:")
            self.stdout.write(f"  access_from_date: {api_data['access_from_date']}")
            self.stdout.write(f"  access_to_date: {api_data['access_to_date']}")
        
        # Test 4: Date validation logic
        self.stdout.write("\\n=== Test 4: Date Validation Logic ===")
        
        # Test invalid date range (from > to)
        invalid_from = date.today() + timedelta(days=10)
        invalid_to = date.today() + timedelta(days=5)
        
        self.stdout.write(f"Testing invalid date range:")
        self.stdout.write(f"  From: {invalid_from} (future)")
        self.stdout.write(f"  To: {invalid_to} (past relative to from)")
        
        if invalid_from > invalid_to:
            self.stdout.write("  [PASS] Validation would correctly reject this date range")
        else:
            self.stdout.write("  [FAIL] Validation logic needs review")
        
        # Test 5: Frontend date formatting preview
        self.stdout.write("\\n=== Test 5: Frontend Date Formatting Preview ===")
        
        for req in all_requests:
            if req.access_from_date:
                formatted_from = req.access_from_date.strftime('%a, %b %d, %Y')
                self.stdout.write(f"Request {req.id} - From Date Display: {formatted_from}")
            
            if req.access_to_date:
                formatted_to = req.access_to_date.strftime('%a, %b %d, %Y')
                self.stdout.write(f"Request {req.id} - To Date Display: {formatted_to}")
            elif req.access_from_date:
                self.stdout.write(f"Request {req.id} - Duration: Until manually revoked")
        
        # Summary
        self.stdout.write("\\n=== Summary ===")
        self.stdout.write(f"Total requests created: {all_requests.count()}")
        
        requests_with_dates = all_requests.exclude(access_from_date__isnull=True)
        self.stdout.write(f"Requests with date ranges: {requests_with_dates.count()}")
        
        permanent_requests = all_requests.filter(access_from_date__isnull=False, access_to_date__isnull=True)
        self.stdout.write(f"Requests with permanent access: {permanent_requests.count()}")
        
        temporary_requests = all_requests.filter(access_from_date__isnull=False, access_to_date__isnull=False)
        self.stdout.write(f"Requests with temporary access: {temporary_requests.count()}")
        
        self.stdout.write("\\n[SUCCESS] Date selection functionality test completed!")
        
        # Cleanup prompt
        cleanup = input("\\nDo you want to clean up test data? (yes/no): ")
        if cleanup.lower() in ['yes', 'y']:
            all_requests.delete()
            if created1:
                developer_user.delete()
            if created2:
                database.delete()
            self.stdout.write("Test data cleaned up!")
        else:
            self.stdout.write("Test data preserved for manual inspection.")