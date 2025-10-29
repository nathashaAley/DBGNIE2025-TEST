import os
import sys
import django

# Add the backend directory to the path
backend_path = os.path.join(os.path.dirname(__file__), 'backend')
sys.path.insert(0, backend_path)

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from authentication.models import Database, User, RegistrationRequest

print("=" * 60)
print("DATABASE STATISTICS")
print("=" * 60)

total_databases = Database.objects.count()
dba_users = User.objects.filter(role='dba').count()
dev_users = User.objects.filter(role='user').count()
pending_requests = RegistrationRequest.objects.filter(status='pending').count()

print(f"Total Databases: {total_databases}")
print(f"DBA Users: {dba_users}")
print(f"Developer Users: {dev_users}")
print(f"Pending Registration Requests: {pending_requests}")

print("\n" + "=" * 60)
print("DETAILED BREAKDOWN")
print("=" * 60)

print(f"\n📊 All Databases ({total_databases}):")
for db in Database.objects.all()[:10]:  # Show first 10
    print(f"  - {db.client_name}/{db.db_name}")
if total_databases > 10:
    print(f"  ... and {total_databases - 10} more")

print(f"\n👥 All DBA Users ({dba_users}):")
for user in User.objects.filter(role='dba')[:10]:
    print(f"  - {user.username} ({user.first_name} {user.last_name})")
if dba_users > 10:
    print(f"  ... and {dba_users - 10} more")

print(f"\n💻 All Developer Users ({dev_users}):")
for user in User.objects.filter(role='user')[:10]:
    print(f"  - {user.username} ({user.first_name} {user.last_name})")
if dev_users > 10:
    print(f"  ... and {dev_users - 10} more")

print(f"\n⏳ Pending Registration Requests ({pending_requests}):")
for req in RegistrationRequest.objects.filter(status='pending'):
    print(f"  - {req.email} ({req.first_name} {req.last_name}) - {req.requested_role}")

print("\n" + "=" * 60)
