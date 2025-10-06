from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from authentication.models import Request

User = get_user_model()

class Command(BaseCommand):
    help = 'Verify the current state of requests in the database'

    def handle(self, *args, **options):
        requests = Request.objects.all()
        self.stdout.write(f'Total requests: {requests.count()}')
        
        if requests.count() == 0:
            self.stdout.write(self.style.SUCCESS("No requests found - database is clean!"))
        else:
            self.stdout.write("Current requests:")
            for req in requests:
                self.stdout.write(f'  ID {req.id}: {req.title} (User: {req.user.email}, Status: {req.status})')
        
        self.stdout.write()
        users = User.objects.all()
        self.stdout.write(f'Total users: {users.count()}')
        for user in users:
            req_count = Request.objects.filter(user=user).count()
            self.stdout.write(f'  {user.email} ({user.role}) - {req_count} requests')