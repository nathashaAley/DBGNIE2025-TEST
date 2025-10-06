from django.core.management.base import BaseCommand
from authentication.models import Database

class Command(BaseCommand):
    help = 'Check alert log paths in all databases'

    def handle(self, *args, **options):
        databases = Database.objects.all()

        self.stdout.write(f"Found {databases.count()} databases:")
        self.stdout.write("-" * 80)

        for db in databases:
            self.stdout.write(f"ID: {db.id}")
            self.stdout.write(f"Client: {db.client_name}")
            self.stdout.write(f"DB Name: {db.db_name}")
            self.stdout.write(f"Alert Log Path: '{db.alert_log_path}'")
            self.stdout.write(f"Alert Log Path Length: {len(db.alert_log_path) if db.alert_log_path else 0}")
            self.stdout.write(f"Alert Log Path Stripped: '{db.alert_log_path.strip() if db.alert_log_path else ''}'")
            self.stdout.write(f"Has Alert Log Path: {bool(db.alert_log_path and db.alert_log_path.strip())}")
            self.stdout.write("-" * 40)