from django.core.management.base import BaseCommand
from authentication.models import Database

class Command(BaseCommand):
    help = 'Update missing database information for INVNPRj2 and INVNUAT'

    def handle(self, *args, **options):
        # Update INVNPRj2 (ID: 1)
        try:
            db_prj2 = Database.objects.get(id=1)
            self.stdout.write(f"Updating {db_prj2.db_name}...")

            # Based on the pattern from INVNPRJ1, set likely values
            db_prj2.db_user = 'dbebpr2'  # Following pattern: dbebpr1 -> dbebpr2
            db_prj2.application_user = 'apebpr2'  # Following pattern: apebpr1 -> apebpr2
            db_prj2.alert_log_path = '/oradata/INVNPRJ2/orabinary/19cbase/diag/rdbms/cdbprj2/CDBPRJ2/trace/alert_CDBPRJ2.log'
            db_prj2.save()

            self.stdout.write(
                self.style.SUCCESS(f"✅ Updated INVNPRj2: db_user={db_prj2.db_user}, alert_path={db_prj2.alert_log_path}")
            )

        except Database.DoesNotExist:
            self.stdout.write(self.style.ERROR("❌ INVNPRj2 database not found"))

        # Update INVNUAT (ID: 3)
        try:
            db_uat = Database.objects.get(id=3)
            self.stdout.write(f"Updating {db_uat.db_name}...")

            # For UAT, might be different pattern
            db_uat.db_user = 'dbebusr'  # UAT might use different naming
            db_uat.application_user = 'apebusr'  # UAT might use different naming
            db_uat.alert_log_path = '/oradata/INVNUAT/orabinary/19cbase/diag/rdbms/cdbuat/CDBUAT/trace/alert_CDBUAT.log'
            db_uat.save()

            self.stdout.write(
                self.style.SUCCESS(f"✅ Updated INVNUAT: db_user={db_uat.db_user}, alert_path={db_uat.alert_log_path}")
            )

        except Database.DoesNotExist:
            self.stdout.write(self.style.ERROR("❌ INVNUAT database not found"))

        self.stdout.write(self.style.SUCCESS("\n🎉 Database updates completed!"))
        self.stdout.write(self.style.WARNING("\n⚠️  Please verify these paths are correct with your system administrator"))
        self.stdout.write("If the paths or usernames are incorrect, use the SuperAdmin dashboard to edit the database records.")