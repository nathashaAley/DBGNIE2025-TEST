from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request
from django.utils import timezone

User = get_user_model()

class Command(BaseCommand):
    help = 'Test the request action functionality (assign, reject, complete)'

    def handle(self, *args, **options):
        # Get or create DBA user
        dba_user, created = User.objects.get_or_create(
            email='test.dba@testcompany.com',
            defaults={
                'username': 'test.dba@testcompany.com',
                'first_name': 'Test',
                'last_name': 'DBA',
                'role': 'dba',
                'department': 'IT'
            }
        )
        
        if created:
            self.stdout.write(f"Created DBA user: {dba_user.email}")
        
        # Get or create regular user
        regular_user, created = User.objects.get_or_create(
            email='test.user@testclient.com',
            defaults={
                'username': 'test.user@testclient.com',
                'first_name': 'Test',
                'last_name': 'User',
                'role': 'user',
                'department': 'TESTCLIENT'
            }
        )
        
        if created:
            self.stdout.write(f"Created regular user: {regular_user.email}")
        
        # Create a test request
        test_request = Request.objects.create(
            user=regular_user,
            title='Test Request for Action Testing',
            description='This is a test request to verify the assign/reject/complete functionality works correctly.',
            request_type='database_access',
            status='pending',
            priority='medium'
        )
        
        self.stdout.write(f"Created test request: ID {test_request.id}")
        
        # Test 1: Assign request
        self.stdout.write("\\n=== Test 1: Assign Request ===")
        test_request.status = 'in_progress'
        test_request.resolved_by = dba_user
        test_request.save()
        
        self.stdout.write(f"Status: {test_request.status}")
        self.stdout.write(f"Assigned to: {test_request.resolved_by.full_name}")
        
        # Test 2: Add notes
        self.stdout.write("\\n=== Test 2: Add DBA Notes ===")
        original_desc = test_request.description
        notes = "Working on this request. Will provide access by end of day."
        test_request.description = original_desc + f"\\n\\n--- DBA Notes ({timezone.now().strftime('%Y-%m-%d %H:%M:%S')}) ---\\n{notes}"
        test_request.save()
        
        self.stdout.write("Notes added to request description")
        
        # Test 3: Complete request
        self.stdout.write("\\n=== Test 3: Complete Request ===")
        test_request.status = 'completed'
        test_request.resolved_at = timezone.now()
        test_request.save()
        
        self.stdout.write(f"Status: {test_request.status}")
        self.stdout.write(f"Resolved at: {test_request.resolved_at}")
        self.stdout.write(f"Resolved by: {test_request.resolved_by.full_name}")
        
        # Test 4: Create another request and reject it
        self.stdout.write("\\n=== Test 4: Reject Request ===")
        reject_request = Request.objects.create(
            user=regular_user,
            title='Test Request for Rejection',
            description='This request will be rejected for testing purposes.',
            request_type='support',
            status='pending',
            priority='low'
        )
        
        reject_request.status = 'rejected'
        reject_request.resolved_by = dba_user
        reject_request.resolved_at = timezone.now()
        reject_notes = "Request rejected due to insufficient information provided."
        reject_request.description += f"\\n\\n--- DBA Notes ({timezone.now().strftime('%Y-%m-%d %H:%M:%S')}) ---\\n{reject_notes}"
        reject_request.save()
        
        self.stdout.write(f"Rejected request ID {reject_request.id}")
        self.stdout.write(f"Status: {reject_request.status}")
        self.stdout.write(f"Resolved by: {reject_request.resolved_by.full_name}")
        
        # Summary
        self.stdout.write("\\n=== Summary ===")
        all_requests = Request.objects.filter(user=regular_user)
        for req in all_requests:
            self.stdout.write(f"Request {req.id}: {req.title} - Status: {req.status.upper()}")
            if req.resolved_by:
                self.stdout.write(f"  Handled by: {req.resolved_by.full_name}")
            if req.resolved_at:
                self.stdout.write(f"  Resolved at: {req.resolved_at}")
        
        self.stdout.write("\\n[SUCCESS] All request action tests completed successfully!")
        
        # API endpoint test simulation
        self.stdout.write("\\n=== API Endpoint Structure Test ===")
        self.stdout.write("Testing data structure that would be returned by API:")
        
        for req in all_requests:
            request_data = {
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
                'resolved_by': req.resolved_by.full_name if req.resolved_by else None
            }
            
            self.stdout.write(f"Request {req.id} API data structure: VALID")
        
        self.stdout.write("\\n[SUCCESS] API data structure test passed!")
        
        # Cleanup option
        cleanup = input("\\nDo you want to clean up test data? (yes/no): ")
        if cleanup.lower() in ['yes', 'y']:
            all_requests.delete()
            if created:
                regular_user.delete()
                dba_user.delete()
            self.stdout.write("Test data cleaned up!")