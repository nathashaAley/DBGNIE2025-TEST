from django.core.management.base import BaseCommand
from authentication.models import Database

class Command(BaseCommand):
    help = 'Interactively update database information'

    def add_arguments(self, parser):
        parser.add_argument('db_id', type=int, help='Database ID to update')
        parser.add_argument('--db-user', type=str, help='DB User name')
        parser.add_argument('--app-user', type=str, help='Application User name')
        parser.add_argument('--alert-path', type=str, help='Alert log path')

    def handle(self, *args, **options):
        db_id = options['db_id']

        try:
            database = Database.objects.get(id=db_id)
            self.stdout.write(f"Updating database: {database.db_name} (Client: {database.client_name})")

            updated_fields = []

            if options.get('db_user'):
                old_value = database.db_user
                database.db_user = options['db_user']
                updated_fields.append(f"db_user: '{old_value}' -> '{database.db_user}'")

            if options.get('app_user'):
                old_value = database.application_user
                database.application_user = options['app_user']
                updated_fields.append(f"application_user: '{old_value}' -> '{database.application_user}'")

            if options.get('alert_path'):
                old_value = database.alert_log_path
                database.alert_log_path = options['alert_path']
                updated_fields.append(f"alert_log_path: '{old_value}' -> '{database.alert_log_path}'")

            if updated_fields:
                database.save()
                self.stdout.write(self.style.SUCCESS(f"✅ Updated {database.db_name}:"))
                for field in updated_fields:
                    self.stdout.write(f"  - {field}")
            else:
                self.stdout.write(self.style.WARNING("No updates specified"))

        except Database.DoesNotExist:
            self.stdout.write(self.style.ERROR(f"❌ Database with ID {db_id} not found"))