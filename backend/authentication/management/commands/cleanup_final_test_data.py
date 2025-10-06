from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request

User = get_user_model()

class Command(BaseCommand):
    help = 'Clean up final test data'

    def handle(self, *args, **options):
        # Remove specific test requests
        deleted_requests = Request.objects.filter(
            title__in=['Test Request for Action Testing', 'Test Request for Rejection']
        ).delete()
        
        self.stdout.write(f"Deleted {deleted_requests[0]} test requests")
        
        # Remove specific test users
        deleted_users = User.objects.filter(
            email__in=['test.dba@testcompany.com', 'test.user@testclient.com']
        ).delete()
        
        self.stdout.write(f"Deleted {deleted_users[0]} test users")
        
        # Show remaining requests
        remaining_requests = Request.objects.all()
        self.stdout.write(f"Remaining requests: {remaining_requests.count()}")
        
        for req in remaining_requests:
            self.stdout.write(f"  - ID {req.id}: {req.title} (User: {req.user.email}, Status: {req.status})")
        
        self.stdout.write("Cleanup completed!")