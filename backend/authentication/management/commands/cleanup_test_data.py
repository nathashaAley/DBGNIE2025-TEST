from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request, Database

User = get_user_model()

class Command(BaseCommand):
    help = 'Clean up test/dummy data from the requests'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Show what would be deleted without actually deleting',
        )
        parser.add_argument(
            '--force',
            action='store_true',
            help='Force deletion without confirmation',
        )

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        force = options['force']
        
        # Define test user emails and test data patterns
        test_user_emails = [
            'john.doe@testclient.com',
            'jane.smith@testclient2.com', 
            'developer.test@testclient.com',
            'dba.test@testcompany.com'
        ]
        
        test_title_patterns = [
            'Database Access Request for PROD Database',
            'Performance Issue with Query Timeout',
            'Feature Request: Add Index on Customer Table',
            'Bug Report: Connection Pool Exhaustion',
            'Access to Development Environment',
            'EBS Responsibility Access Request - Test Application User'
        ]
        
        # Find test users
        test_users = User.objects.filter(email__in=test_user_emails)
        self.stdout.write(f"Found {test_users.count()} test users:")
        for user in test_users:
            self.stdout.write(f"  - {user.email} ({user.first_name} {user.last_name})")
        
        # Find requests from test users
        requests_from_test_users = Request.objects.filter(user__in=test_users)
        self.stdout.write(f"\\nFound {requests_from_test_users.count()} requests from test users:")
        for req in requests_from_test_users:
            self.stdout.write(f"  - ID {req.id}: {req.title[:60]}...")
        
        # Find requests with test title patterns
        test_title_requests = Request.objects.filter(title__in=test_title_patterns)
        self.stdout.write(f"\\nFound {test_title_requests.count()} requests with test title patterns:")
        for req in test_title_requests:
            self.stdout.write(f"  - ID {req.id}: {req.title}")
        
        # Combine and deduplicate
        all_test_requests = (requests_from_test_users | test_title_requests).distinct()
        self.stdout.write(f"\\nTotal unique test requests to clean up: {all_test_requests.count()}")
        
        if all_test_requests.count() == 0:
            self.stdout.write(self.style.SUCCESS("No test data found to clean up."))
            return
        
        # Show what will be deleted
        self.stdout.write("\\nRequests that will be deleted:")
        for req in all_test_requests:
            self.stdout.write(f"  - ID {req.id}: {req.title} (User: {req.user.email})")
        
        if dry_run:
            self.stdout.write(self.style.WARNING("\\n[DRY RUN] No data was actually deleted."))
            return
        
        # Ask for confirmation unless force flag is used
        if not force:
            confirm = input(f"\\nAre you sure you want to delete {all_test_requests.count()} test requests? (yes/no): ")
            if confirm.lower() not in ['yes', 'y']:
                self.stdout.write("Operation cancelled.")
                return
        
        # Delete the test requests
        deleted_count = 0
        for req in all_test_requests:
            req.delete()
            deleted_count += 1
            self.stdout.write(f"Deleted request ID {req.id}: {req.title}")
        
        self.stdout.write(self.style.SUCCESS(f"\\n[SUCCESS] Deleted {deleted_count} test requests."))
        
        # Optionally clean up test users if they have no other data
        self.stdout.write("\\nChecking if test users can be cleaned up...")
        for user in test_users:
            # Check if user has any remaining requests or other important data
            remaining_requests = Request.objects.filter(user=user).count()
            databases_created = Database.objects.filter(created_by=user).count()
            
            if remaining_requests == 0 and databases_created == 0:
                if not force:
                    confirm_user = input(f"Delete test user {user.email}? (yes/no): ")
                    if confirm_user.lower() in ['yes', 'y']:
                        user.delete()
                        self.stdout.write(f"Deleted test user: {user.email}")
                else:
                    user.delete()
                    self.stdout.write(f"Deleted test user: {user.email}")
            else:
                self.stdout.write(f"Keeping user {user.email} (has {remaining_requests} requests, {databases_created} databases)")
        
        # Show remaining requests
        remaining_requests = Request.objects.all()
        self.stdout.write(f"\\nRemaining requests in system: {remaining_requests.count()}")
        if remaining_requests.count() > 0:
            self.stdout.write("Remaining requests:")
            for req in remaining_requests:
                self.stdout.write(f"  - ID {req.id}: {req.title} (User: {req.user.email})")
        
        self.stdout.write(self.style.SUCCESS("\\nCleanup completed!"))