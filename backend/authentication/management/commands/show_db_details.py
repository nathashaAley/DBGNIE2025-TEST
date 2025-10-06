from django.core.management.base import BaseCommand
from authentication.models import Database

class Command(BaseCommand):
    help = 'Show detailed database information including users and paths'

    def handle(self, *args, **options):
        databases = Database.objects.all()

        self.stdout.write(f"Found {databases.count()} databases:")
        self.stdout.write("=" * 100)

        for db in databases:
            self.stdout.write(f"ID: {db.id}")
            self.stdout.write(f"Client: {db.client_name}")
            self.stdout.write(f"DB Name: {db.db_name}")
            self.stdout.write(f"System Username: {db.system_username}")
            self.stdout.write(f"DB User: '{db.db_user}'")
            self.stdout.write(f"Application User: '{db.application_user}'")
            self.stdout.write(f"OS User: '{db.os_user_name}'")
            self.stdout.write(f"DB Hostname: '{db.db_hostname}'")
            self.stdout.write(f"Alert Log Path: '{db.alert_log_path}'")
            self.stdout.write(f"Service Name: '{db.service_name}'")
            self.stdout.write("-" * 60)