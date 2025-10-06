from django.core.management.base import BaseCommand
from authentication.models import Database

class Command(BaseCommand):
    help = 'Update alert log path for a specific database'

    def add_arguments(self, parser):
        parser.add_argument('db_id', type=int, help='Database ID')
        parser.add_argument('alert_path', type=str, help='Alert log path')

    def handle(self, *args, **options):
        db_id = options['db_id']
        alert_path = options['alert_path']

        try:
            database = Database.objects.get(id=db_id)
            old_path = database.alert_log_path
            database.alert_log_path = alert_path
            database.save()

            self.stdout.write(
                self.style.SUCCESS(
                    f"Updated database {database.db_name} (ID: {db_id})\n"
                    f"Old path: '{old_path}'\n"
                    f"New path: '{alert_path}'"
                )
            )
        except Database.DoesNotExist:
            self.stdout.write(
                self.style.ERROR(f"Database with ID {db_id} not found")
            )