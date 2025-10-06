from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request

User = get_user_model()

class Command(BaseCommand):
    help = 'Create test requests for testing the request card functionality'

    def handle(self, *args, **options):
        # Get or create test users
        user1, created1 = User.objects.get_or_create(
            email='john.doe@testclient.com',
            defaults={
                'username': 'john.doe@testclient.com',
                'first_name': 'John',
                'last_name': 'Doe',
                'role': 'user',
                'department': 'TESTCLIENT'
            }
        )
        
        user2, created2 = User.objects.get_or_create(
            email='jane.smith@testclient2.com',
            defaults={
                'username': 'jane.smith@testclient2.com',
                'first_name': 'Jane',
                'last_name': 'Smith',
                'role': 'user',
                'department': 'TESTCLIENT2'
            }
        )

        # Create test requests
        requests_data = [
            {
                'user': user1,
                'title': 'Database Access Request for PROD Database',
                'description': 'I need read-only access to the production database for generating monthly reports. The reports are required for the finance team by end of this week.',
                'request_type': 'database_access',
                'status': 'pending',
                'priority': 'high'
            },
            {
                'user': user2,
                'title': 'Performance Issue with Query Timeout',
                'description': 'We are experiencing timeout issues with our main application queries. The queries are taking more than 30 seconds to execute, affecting user experience.',
                'request_type': 'support',
                'status': 'in_progress',
                'priority': 'critical'
            },
            {
                'user': user1,
                'title': 'Feature Request: Add Index on Customer Table',
                'description': 'We need a composite index on customer_id and created_date columns to improve query performance for our dashboard reports.',
                'request_type': 'feature_request',
                'status': 'pending',
                'priority': 'medium'
            },
            {
                'user': user2,
                'title': 'Bug Report: Connection Pool Exhaustion',
                'description': 'The application is running out of database connections during peak hours (2-4 PM). We are getting "No available connections" errors.',
                'request_type': 'bug_report',
                'status': 'pending',
                'priority': 'high'
            },
            {
                'user': user1,
                'title': 'Access to Development Environment',
                'description': 'Need access to the development database for testing new features. Current access expired last week.',
                'request_type': 'database_access',
                'status': 'completed',
                'priority': 'low'
            }
        ]

        created_count = 0
        for req_data in requests_data:
            # Check if request with same title already exists
            if not Request.objects.filter(title=req_data['title']).exists():
                Request.objects.create(**req_data)
                created_count += 1
                self.stdout.write(f"Created request: {req_data['title']}")

        if created_count > 0:
            self.stdout.write(
                self.style.SUCCESS(f'Successfully created {created_count} test requests')
            )
        else:
            self.stdout.write(
                self.style.WARNING('All test requests already exist')
            )