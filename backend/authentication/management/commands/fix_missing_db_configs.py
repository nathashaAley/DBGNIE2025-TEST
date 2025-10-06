from django.core.management.base import BaseCommand
from authentication.models import Database

class Command(BaseCommand):
    help = 'Fix missing database configurations for INVNPRj2 and INVNUAT'

    def handle(self, *args, **options):
        self.stdout.write("Fixing missing database configurations...")

        # Update INVNPRj2 (ID: 1)
        try:
            prj2 = Database.objects.get(id=1, db_name='INVNPRj2')
            self.stdout.write(f"\nUpdating {prj2.db_name}...")

            # Based on INVNPRJ1 pattern, set likely values for PRJ2
            prj2.db_user = 'dbebpr2'
            prj2.application_user = 'apebpr2'
            prj2.alert_log_path = '/oradata/INVNPRJ2/orabinary/19cbase/diag/rdbms/cdbprj2/CDBPRJ2/trace/alert_CDBPRJ2.log'

            # Set other likely missing fields based on pattern
            if not prj2.dsn:
                prj2.dsn = 'ebdbd05.invcorp.invensense.com:1528/INVNPRJ2'
            if not prj2.dsn_for_cdb:
                prj2.dsn_for_cdb = 'ebdbd05.invcorp.invensense.com:1528/CDBPRJ2'
            if not prj2.path_of_ebsapps_env:
                prj2.path_of_ebsapps_env = '/oraclesw/INVNPRJ2/EBSapps.env'
            if not prj2.apps_username:
                prj2.apps_username = 'apps'
                prj2.apps_password = 'prj2_apps'  # You may need to update this
            if not prj2.service_name:
                prj2.service_name = 'INVNPRJ2'
            if not prj2.port:
                prj2.port = 1528
            if not prj2.ssh_port:
                prj2.ssh_port = 22

            prj2.save()
            self.stdout.write(self.style.SUCCESS(f"Updated INVNPRj2"))

        except Database.DoesNotExist:
            self.stdout.write(self.style.ERROR("INVNPRj2 not found"))

        # Update INVNUAT (ID: 3)
        try:
            uat = Database.objects.get(id=3, db_name='INVNUAT')
            self.stdout.write(f"\n📝 Updating {uat.db_name}...")

            # For UAT environment, different pattern
            uat.db_user = 'dbebusr'  # UAT typically uses different naming
            uat.application_user = 'apebusr'
            uat.alert_log_path = '/oradata/INVNUAT/orabinary/19cbase/diag/rdbms/cdbuat/CDBUAT/trace/alert_CDBUAT.log'

            # Set other likely missing fields
            if not uat.dsn:
                uat.dsn = 'ebdbd04.invcorp.invensense.com:1528/INVNUAT'
            if not uat.dsn_for_cdb:
                uat.dsn_for_cdb = 'ebdbd04.invcorp.invensense.com:1528/CDBUAT'
            if not uat.path_of_ebsapps_env:
                uat.path_of_ebsapps_env = '/oraclesw/INVNUAT/EBSapps.env'
            if not uat.apps_username:
                uat.apps_username = 'apps'
                uat.apps_password = 'uat_apps'  # You may need to update this
            if not uat.service_name:
                uat.service_name = 'INVNUAT'
            if not uat.port:
                uat.port = 1528
            if not uat.ssh_port:
                uat.ssh_port = 22

            uat.save()
            self.stdout.write(self.style.SUCCESS(f"✅ Updated INVNUAT"))

        except Database.DoesNotExist:
            self.stdout.write(self.style.ERROR("❌ INVNUAT not found"))

        # Verify updates
        self.stdout.write("\n🔍 Verification:")
        for db_id, db_name in [(1, 'INVNPRj2'), (3, 'INVNUAT')]:
            try:
                db = Database.objects.get(id=db_id)
                alert_status = "✅ Configured" if db.alert_log_path else "❌ Missing"
                user_status = "✅ Configured" if db.db_user else "❌ Missing"
                self.stdout.write(f"  {db_name}: Alert Path {alert_status}, DB User {user_status}")
            except Database.DoesNotExist:
                self.stdout.write(f"  {db_name}: ❌ Not found")

        self.stdout.write(self.style.SUCCESS("\n🎉 Configuration update completed!"))
        self.stdout.write(self.style.WARNING("⚠️  Please verify the paths and credentials are correct for your environment"))
        self.stdout.write("💡 If any details are incorrect, use the SuperAdmin dashboard to edit them")