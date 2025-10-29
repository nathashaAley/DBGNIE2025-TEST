from django.urls import path
from . import monitoring_views

urlpatterns = [
    # Direct monitoring endpoints (for /api/monitoring/ access)
    path('execute-query/', monitoring_views.execute_oracle_query, name='execute_oracle_query'),
    path('tablespace-datafiles/<str:tablespace_name>/', monitoring_views.get_tablespace_datafiles, name='get_tablespace_datafiles'),
    path('tablespace-fragmentation/<str:tablespace_name>/', monitoring_views.get_tablespace_fragmentation, name='get_tablespace_fragmentation'),

    # Advanced Query Lookup endpoints
    path('get-sid-from-request-id/', monitoring_views.get_sid_from_request_id, name='get_sid_from_request_id'),
    path('get-sid-from-pid/', monitoring_views.get_sid_from_pid, name='get_sid_from_pid'),
    path('get-request-details-by-sid/', monitoring_views.get_request_details_by_sid, name='get_request_details_by_sid'),

    # Create User endpoints
    path('tablespaces/', monitoring_views.get_tablespaces, name='get_tablespaces'),
    path('temporary-tablespaces/', monitoring_views.get_temporary_tablespaces, name='get_temporary_tablespaces'),
    path('profiles/', monitoring_views.get_profiles, name='get_profiles'),
    path('create-user/', monitoring_views.create_user, name='create_user'),

    # Filesystem/ADOP Status endpoint
    path('filesystem-status/<int:database_id>/', monitoring_views.get_filesystem_status, name='get_filesystem_status'),
]