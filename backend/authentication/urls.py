from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views
from . import monitoring_views
from . import package_views

urlpatterns = [
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),
    path('profile/', views.profile_view, name='profile'),
    path('profile/update/', views.profile_update_view, name='profile_update'),
    path('password/change/', views.password_change_view, name='password_change'),
    path('password/forgot/', views.forgot_password_view, name='forgot_password'),
    path('password/reset/', views.reset_password_view, name='reset_password'),
    path('sessions/', views.user_sessions_view, name='user_sessions'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # SuperAdmin endpoints
    path('database/register/', views.register_database_view, name='register_database'),
    path('database/test-connection/', views.test_database_connection_view, name='test_database_connection'),
    path('database/test-db-tier/', views.test_db_tier_connection_view, name='test_db_tier_connection'),
    path('database/test-app-tier/', views.test_app_tier_connection_view, name='test_app_tier_connection'),
    path('superadmin/stats/', views.superadmin_stats_view, name='superadmin_stats'),
    path('clients/', views.get_clients_view, name='get_clients'),
    path('databases/by-client/', views.get_databases_by_client_view, name='get_databases_by_client'),
    path('databases/all/', views.get_all_databases_view, name='get_all_databases'),
    path('databases/edit/<int:database_id>/', views.edit_database_view, name='edit_database'),
    path('databases/delete/<int:database_id>/', views.delete_database_view, name='delete_database'),
    path('users/all/', views.get_all_users_view, name='get_all_users'),
    path('users/edit/<int:user_id>/', views.edit_user_view, name='edit_user'),
    path('users/delete/<int:user_id>/', views.delete_user_view, name='delete_user'),
    path('debug-auth/', views.debug_auth_view, name='debug_auth'),
    path('test-oracle/', views.test_oracle_simple, name='test_oracle_simple'),
    
    # DBA/User endpoints
    path('user/databases/', views.get_user_client_databases_view, name='get_user_client_databases'),
    path('database/connect/', views.connect_to_database_view, name='connect_to_database'),
    
    # Database Monitoring endpoints
    path('monitoring/tablespaces/', monitoring_views.get_tablespace_monitoring, name='get_tablespace_monitoring'),
    path('monitoring/storage/', monitoring_views.get_storage_statistics, name='get_storage_statistics'),
    path('monitoring/mount-space/', monitoring_views.get_mount_space_monitoring, name='get_mount_space_monitoring'),
    path('monitoring/blocking-sessions/', monitoring_views.get_blocking_sessions, name='get_blocking_sessions'),
    path('monitoring/long-running-sessions/', monitoring_views.get_long_running_sessions, name='get_long_running_sessions'),
    path('monitoring/performance/', monitoring_views.get_performance_metrics, name='get_performance_metrics'),
    path('monitoring/comprehensive/', monitoring_views.get_comprehensive_monitoring, name='get_comprehensive_monitoring'),

    # Datafile and Query execution endpoints
    path('monitoring/execute-query/', monitoring_views.execute_oracle_query, name='execute_oracle_query'),
    path('monitoring/tablespace-datafiles/<str:tablespace_name>/', monitoring_views.get_tablespace_datafiles, name='get_tablespace_datafiles'),
    path('monitoring/tablespace-fragmentation/<str:tablespace_name>/', monitoring_views.get_tablespace_fragmentation, name='get_tablespace_fragmentation'),

    # CPU Monitoring endpoints
    path('monitoring/cpu/<int:database_id>/', monitoring_views.cpu_utilization_view, name='cpu_utilization'),
    path('monitoring/cpu-details/<int:database_id>/', monitoring_views.cpu_details_view, name='cpu_details'),
    
    # Blocking Sessions endpoint
    path('monitoring/blocking-sessions/<int:database_id>/', monitoring_views.blocking_sessions_view, name='blocking_sessions'),
    
    # EBS Responsibilities endpoints
    path('ebs/responsibilities/<int:database_id>/', monitoring_views.ebs_responsibilities_view, name='ebs_responsibilities'),
    path('ebs/all-responsibilities/<int:database_id>/', monitoring_views.ebs_all_responsibilities_view, name='ebs_all_responsibilities'),
    path('ebs/responsibilities/request/', monitoring_views.ebs_responsibilities_request_view, name='ebs_responsibilities_request'),
    
    # Active Sessions endpoints
    path('active-sessions/<int:database_id>/', monitoring_views.active_sessions_view, name='active_sessions'),
    
    # Log File endpoints
    path('fetch-alert-logs/', views.fetch_alert_logs_view, name='fetch_alert_logs'),
    path('analyze-alert-logs/', views.analyze_alert_logs_view, name='analyze_alert_logs'),
    path('fetch-log-file/', views.fetch_log_file_view, name='fetch_log_file'),
    path('fetch-output-file/', views.fetch_output_file_view, name='fetch_output_file'),

    # LDT File endpoints
    path('get-fndload-types/', views.get_fndload_types_view, name='get_fndload_types'),
    path('execute-fndload-command/', views.execute_fndload_command_view, name='execute_fndload_command'),
    path('download-ldt/<str:filename>/', views.download_ldt_file_view, name='download_ldt_file'),
    
    # DBA Updates endpoints
    path('dba/updates/', views.dba_updates_list, name='dba_updates_list'),
    path('dba/updates/<int:update_id>/', views.dba_update_detail, name='dba_update_detail'),
    path('dba/updates/<int:update_id>/read/', views.mark_update_as_read, name='mark_update_as_read'),
    path('dba/updates/<int:update_id>/dismiss/', views.dismiss_update, name='dismiss_update'),
    path('dba/updates/clear-all/', views.clear_all_user_updates, name='clear_all_user_updates'),
    path('dba/updates/clear/', views.clear_all_updates, name='clear_all_updates'),
    path('dba/updates/stats/', views.dba_updates_stats, name='dba_updates_stats'),
    path('dba/updates/cleanup/', views.manual_cleanup_old_updates, name='manual_cleanup_old_updates'),
    
    # Requests endpoints
    path('requests/', views.requests_list, name='requests_list'),
    path('requests/<int:request_id>/action/', views.request_action, name='request_action'),

    # Package endpoints
    path('packages/test/', package_views.test_package_endpoint, name='test_package_endpoint'),
    path('packages/fetch/', package_views.fetch_package, name='fetch_package'),
    path('packages/download/', package_views.download_package_file, name='download_package_file'),

    # Views endpoints
    path('views/fetch/', package_views.fetch_view, name='fetch_view'),
    path('views/download/', package_views.download_view_file, name='download_view_file'),

    # Module endpoints
    path('modules/fetch/', package_views.fetch_modules, name='fetch_modules'),
    path('modules/fetch-file/', package_views.fetch_module_file, name='fetch_module_file'),
    path('modules/export/', package_views.export_module_file, name='export_module_file'),

    # Inactive Sessions endpoints
    path('sessions/inactive/', package_views.fetch_inactive_sessions, name='fetch_inactive_sessions'),
    path('sessions/kill/', package_views.kill_session, name='kill_session'),

    # Concurrent Programs endpoints
    path('concurrent-programs/', views.get_concurrent_programs, name='get_concurrent_programs'),
    path('concurrent-programs/kill/', views.kill_concurrent_program, name='kill_concurrent_program'),

    # Registration Request endpoints (Signup Approval Workflow)
    path('registration-request/', views.registration_request_view, name='registration_request'),
    path('registration-requests/', views.get_registration_requests_view, name='get_registration_requests'),
    path('approve-request/<int:request_id>/', views.approve_registration_request_view, name='approve_registration_request'),
    path('reject-request/<int:request_id>/', views.reject_registration_request_view, name='reject_registration_request'),

    # Concurrent Session Check endpoint
    path('check-concurrent-sessions/', views.check_concurrent_sessions, name='check_concurrent_sessions'),
]