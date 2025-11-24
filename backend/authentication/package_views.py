"""
Package fetch and download views for DBGENIE 2025
"""

from rest_framework import status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.http import HttpResponse
from django.conf import settings
import os
import logging
import cx_Oracle
import traceback
import subprocess
import paramiko

from .models import UserDatabaseAccess, Database
from .utils import DatabaseConnectionTester

logger = logging.getLogger(__name__)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def fetch_package(request):
    """Fetch PL/SQL package specification and/or body from the connected database."""
    try:
        data = request.data
        package_name = data.get('packageName', '').strip().upper()
        components = data.get('components', [])

        if not package_name:
            return Response({
                'status': 'error',
                'message': 'Package name is required!'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not components:
            return Response({
                'status': 'error',
                'message': 'Please select at least one component to fetch!'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database connection like monitoring views
        user = request.user
        database_id = data.get('database_id')

        # If no database_id provided, try to get user's accessible databases
        if not database_id:
            user_db_access = UserDatabaseAccess.objects.filter(user=user).first()
            if not user_db_access:
                return Response({
                    'status': 'error',
                    'message': 'No database access found. Please specify database_id or ensure you have database access!'
                }, status=status.HTTP_400_BAD_REQUEST)
            database_id = user_db_access.database.id

        try:
            database = Database.objects.get(id=database_id)

            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # Build connection string like monitoring views
            host = database.db_hostname or database.application_hostname or 'localhost'
            port = database.port or 1521
            service_name = database.service_name or database.db_name

            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
            connection = cx_Oracle.connect(
                user=database.system_username,
                password=database.system_password,
                dsn=dsn,
                threaded=True
            )
            cursor = connection.cursor()

            result = {}
            found_components = []
            missing_components = []

            # Check what components actually exist for this package
            component_check_query = """
                SELECT object_type, status FROM all_objects
                WHERE object_name = :package_name
                AND object_type IN ('PACKAGE', 'PACKAGE BODY')
                AND status = 'VALID'
            """
            cursor.execute(component_check_query, {'package_name': package_name})
            existing_components = cursor.fetchall()

            if not existing_components:
                cursor.close()
                connection.close()
                return Response({
                    'status': 'error',
                    'message': f'Package "{package_name}" does not exist or is invalid in the connected database ({database.db_name})!'
                }, status=status.HTTP_404_NOT_FOUND)

            # Create a map of what exists
            available_components = {}
            for comp_type, comp_status in existing_components:
                if comp_type == 'PACKAGE':
                    available_components['spec'] = True
                elif comp_type == 'PACKAGE BODY':
                    available_components['body'] = True

            # Fetch package specification if requested and available
            if 'spec' in components:
                if available_components.get('spec'):
                    spec_query = """
                        SELECT text FROM all_source
                        WHERE name = :package_name
                        AND type = 'PACKAGE'
                        AND line IS NOT NULL
                        ORDER BY line
                    """
                    cursor.execute(spec_query, {'package_name': package_name})
                    spec_lines = cursor.fetchall()

                    if spec_lines:
                        spec_content = ''.join([line[0] for line in spec_lines if line[0] is not None])
                        if spec_content.strip():
                            result['specification'] = {
                                'content': spec_content,
                                'lines': len(spec_lines)
                            }
                            found_components.append('specification')
                        else:
                            missing_components.append('specification')
                    else:
                        missing_components.append('specification')
                else:
                    missing_components.append('specification')

            # Fetch package body if requested and available
            if 'body' in components:
                if available_components.get('body'):
                    body_query = """
                        SELECT text FROM all_source
                        WHERE name = :package_name
                        AND type = 'PACKAGE BODY'
                        AND line IS NOT NULL
                        ORDER BY line
                    """
                    cursor.execute(body_query, {'package_name': package_name})
                    body_lines = cursor.fetchall()

                    if body_lines:
                        body_content = ''.join([line[0] for line in body_lines if line[0] is not None])
                        if body_content.strip():
                            result['body'] = {
                                'content': body_content,
                                'lines': len(body_lines)
                            }
                            found_components.append('body')
                        else:
                            missing_components.append('body')
                    else:
                        missing_components.append('body')
                else:
                    missing_components.append('body')

            cursor.close()
            connection.close()

            # Check if we found any requested components
            if not result:
                missing_list = ', '.join(missing_components)
                return Response({
                    'status': 'error',
                    'message': f'None of the requested components ({missing_list}) exist for package "{package_name}" in the connected database ({database.db_name})!'
                }, status=status.HTTP_404_NOT_FOUND)

            # Create success message
            success_message = f'Package "{package_name}" components fetched successfully from {database.db_name}!'
            if missing_components:
                missing_list = ', '.join(missing_components)
                success_message += f' Note: {missing_list} component(s) were not found.'

            logger.info(f"User {user.username} fetched package {package_name} components {found_components} from {database.db_name}")

            return Response({
                'status': 'success',
                'message': success_message,
                'data': result,
                'instance': database.db_name,
                'packageName': package_name,
                'foundComponents': found_components,
                'missingComponents': missing_components
            })

        except Exception as db_error:
            logger.error(f"Database error while fetching package {package_name}: {str(db_error)}")
            return Response({
                'status': 'error',
                'message': f'Database error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error in fetch_package: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def download_package_file(request):
    """Download package content as a file."""
    try:
        data = request.data
        package_name = data.get('packageName', '').strip().upper()
        component_type = data.get('componentType', '')  # 'spec' or 'body'
        content = data.get('content', '')

        if not package_name or not component_type or not content:
            return Response({
                'status': 'error',
                'message': 'Missing required data for download!'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Validate that content is not just placeholder text
        if content.strip().startswith('-- Package') and ('not found' in content or 'does not exist' in content):
            return Response({
                'status': 'error',
                'message': 'Cannot download placeholder content. Please fetch valid package data first!'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create filename
        if component_type == 'spec':
            filename = f"{package_name}_SPEC.sql"
        else:
            filename = f"{package_name}_BODY.sql"

        # Ensure download directory exists
        download_dir = os.path.join(settings.BASE_DIR, 'downloads', 'packages')
        os.makedirs(download_dir, exist_ok=True)

        # Save file
        file_path = os.path.join(download_dir, filename)
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(content)

        logger.info(f"User {request.user.username} downloaded package file: {filename}")

        return Response({
            'status': 'success',
            'message': f'Package {component_type} saved as {filename}',
            'filename': filename
        })

    except Exception as e:
        logger.error(f"Error in download_package_file: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'Download failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def test_package_endpoint(request):
    """Simple test endpoint to verify package functionality is working."""
    return Response({
        'status': 'success',
        'message': 'Package endpoints are working!',
        'user': request.user.username,
        'endpoint': 'test_package_endpoint'
    })


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def fetch_view(request):
    """Fetch database view definition and metadata from the connected database."""
    try:
        data = request.data
        view_name = data.get('viewName', '').strip().upper()

        if not view_name:
            return Response({
                'status': 'error',
                'message': 'View name is required!'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database connection like monitoring views
        user = request.user
        database_id = data.get('database_id')

        # If no database_id provided, try to get user's accessible databases
        if not database_id:
            user_db_access = UserDatabaseAccess.objects.filter(user=user).first()
            if not user_db_access:
                return Response({
                    'status': 'error',
                    'message': 'No database access found. Please specify database_id or ensure you have database access!'
                }, status=status.HTTP_400_BAD_REQUEST)
            database_id = user_db_access.database.id

        try:
            database = Database.objects.get(id=database_id)

            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # Build connection string like monitoring views
            host = database.db_hostname or database.application_hostname or 'localhost'
            port = database.port or 1521
            service_name = database.service_name or database.db_name

            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
            connection = cx_Oracle.connect(
                user=database.system_username,
                password=database.system_password,
                dsn=dsn,
                threaded=True
            )
            cursor = connection.cursor()

            # Check if view exists
            view_exists_query = """
                SELECT object_name, status, created, last_ddl_time
                FROM all_objects
                WHERE object_name = :view_name
                AND object_type = 'VIEW'
            """
            cursor.execute(view_exists_query, {'view_name': view_name})
            view_info = cursor.fetchone()

            if not view_info:
                cursor.close()
                connection.close()
                return Response({
                    'status': 'error',
                    'message': f'View "{view_name}" does not exist in the connected database ({database.db_name})!'
                }, status=status.HTTP_404_NOT_FOUND)

            # Get view definition (DDL)
            view_ddl_query = """
                SELECT text FROM all_views
                WHERE view_name = :view_name
            """
            cursor.execute(view_ddl_query, {'view_name': view_name})
            view_ddl_result = cursor.fetchone()

            if not view_ddl_result:
                cursor.close()
                connection.close()
                return Response({
                    'status': 'error',
                    'message': f'Could not retrieve definition for view "{view_name}"!'
                }, status=status.HTTP_404_NOT_FOUND)

            view_ddl = view_ddl_result[0]

            # Get view columns information
            columns_query = """
                SELECT
                    column_name,
                    data_type,
                    data_length,
                    data_precision,
                    data_scale,
                    nullable,
                    column_id
                FROM all_tab_columns
                WHERE table_name = :view_name
                ORDER BY column_id
            """
            cursor.execute(columns_query, {'view_name': view_name})
            columns_info = cursor.fetchall()

            # Get view comments
            comments_query = """
                SELECT comments
                FROM all_tab_comments
                WHERE table_name = :view_name
                AND table_type = 'VIEW'
            """
            cursor.execute(comments_query, {'view_name': view_name})
            comments_result = cursor.fetchone()
            view_comments = comments_result[0] if comments_result and comments_result[0] else None

            # Get column comments
            column_comments_query = """
                SELECT column_name, comments
                FROM all_col_comments
                WHERE table_name = :view_name
                AND comments IS NOT NULL
            """
            cursor.execute(column_comments_query, {'view_name': view_name})
            column_comments = dict(cursor.fetchall())

            # Get dependencies (tables/views this view depends on)
            dependencies_query = """
                SELECT referenced_name, referenced_type
                FROM all_dependencies
                WHERE name = :view_name
                AND type = 'VIEW'
                AND referenced_type IN ('TABLE', 'VIEW')
                ORDER BY referenced_name
            """
            cursor.execute(dependencies_query, {'view_name': view_name})
            dependencies = cursor.fetchall()

            cursor.close()
            connection.close()

            # Format columns information
            formatted_columns = []
            for col in columns_info:
                col_name, data_type, data_length, data_precision, data_scale, nullable, column_id = col

                # Format data type with length/precision
                if data_type in ['VARCHAR2', 'CHAR', 'NVARCHAR2', 'NCHAR']:
                    type_display = f"{data_type}({data_length})"
                elif data_type == 'NUMBER':
                    if data_precision and data_scale:
                        type_display = f"NUMBER({data_precision},{data_scale})"
                    elif data_precision:
                        type_display = f"NUMBER({data_precision})"
                    else:
                        type_display = "NUMBER"
                else:
                    type_display = data_type

                formatted_columns.append({
                    'name': col_name,
                    'type': type_display,
                    'nullable': 'YES' if nullable == 'Y' else 'NO',
                    'position': column_id,
                    'comments': column_comments.get(col_name, '')
                })

            # Create formatted view DDL (similar to TOAD format)
            formatted_ddl = f"CREATE OR REPLACE VIEW {view_name} AS\n{view_ddl}"
            if not formatted_ddl.rstrip().endswith(';'):
                formatted_ddl += ";"

            logger.info(f"User {user.username} fetched view {view_name} from {database.db_name}")

            return Response({
                'status': 'success',
                'message': f'View "{view_name}" fetched successfully from {database.db_name}!',
                'data': {
                    'viewName': view_name,
                    'status': view_info[1],
                    'created': view_info[2].strftime('%Y-%m-%d %H:%M:%S') if view_info[2] else None,
                    'lastModified': view_info[3].strftime('%Y-%m-%d %H:%M:%S') if view_info[3] else None,
                    'ddl': formatted_ddl,
                    'columns': formatted_columns,
                    'comments': view_comments,
                    'dependencies': [{'name': dep[0], 'type': dep[1]} for dep in dependencies],
                    'columnCount': len(formatted_columns)
                },
                'instance': database.db_name
            })

        except Exception as db_error:
            logger.error(f"Database error while fetching view {view_name}: {str(db_error)}")
            return Response({
                'status': 'error',
                'message': f'Database error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error in fetch_view: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def download_view_file(request):
    """Download view DDL as a SQL file."""
    try:
        data = request.data
        view_name = data.get('viewName', '').strip().upper()
        ddl_content = data.get('ddlContent', '')

        if not view_name or not ddl_content:
            return Response({
                'status': 'error',
                'message': 'Missing required data for download!'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create filename
        filename = f"{view_name}_VIEW.sql"

        # Ensure download directory exists
        download_dir = os.path.join(settings.BASE_DIR, 'downloads', 'views')
        os.makedirs(download_dir, exist_ok=True)

        # Save file with proper formatting
        file_path = os.path.join(download_dir, filename)
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(f"-- View: {view_name}\n")
            f.write(f"-- Generated on: {__import__('datetime').datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n")
            f.write(ddl_content)

        logger.info(f"User {request.user.username} downloaded view file: {filename}")

        return Response({
            'status': 'success',
            'message': f'View DDL saved as {filename}',
            'filename': filename
        })

    except Exception as e:
        logger.error(f"Error in download_view_file: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'Download failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def fetch_modules(request):
    """Fetch available Oracle EBS modules from the connected database."""
    try:
        data = request.data
        user = request.user
        database_id = data.get('database_id')

        # If no database_id provided, try to get user's accessible databases
        if not database_id:
            user_db_access = UserDatabaseAccess.objects.filter(user=user).first()
            if not user_db_access:
                return Response({
                    'status': 'error',
                    'message': 'No database access found. Please specify database_id or ensure you have database access!'
                }, status=status.HTTP_400_BAD_REQUEST)
            database_id = user_db_access.database.id

        try:
            database = Database.objects.get(id=database_id)

            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # Build connection string for EBS APPS user
            host = database.db_hostname or database.application_hostname or 'localhost'
            port = database.port or 1521
            service_name = database.service_name or database.db_name

            # Check if APPS credentials are available
            if not database.apps_username or not database.apps_password:
                return Response({
                    'status': 'error',
                    'message': 'APPS user credentials not configured for this database. Please contact your administrator.'
                }, status=status.HTTP_400_BAD_REQUEST)

            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
            connection = cx_Oracle.connect(
                user=database.apps_username,
                password=database.apps_password,
                dsn=dsn,
                threaded=True
            )
            cursor = connection.cursor()

            # Execute the modules query
            modules_query = """
                SELECT fa.application_short_name AS "Module",
                       fat.application_name      AS "Module Name",
                       fpi.status                AS "Status"
                FROM   fnd_product_installations fpi,
                       fnd_application fa,
                       fnd_application_tl fat
                WHERE  fpi.application_id = fa.application_id
                AND    fa.application_id = fat.application_id
                AND    fat.language = 'US'
                ORDER  BY fa.application_short_name
            """

            cursor.execute(modules_query)
            modules_result = cursor.fetchall()

            cursor.close()
            connection.close()

            if not modules_result:
                return Response({
                    'status': 'error',
                    'message': 'No modules found in the connected database!'
                }, status=status.HTTP_404_NOT_FOUND)

            # Format modules data
            modules = []
            for module_row in modules_result:
                module_code, module_name, module_status = module_row
                modules.append({
                    'Module': module_code,
                    'Module Name': module_name,
                    'Status': module_status
                })

            logger.info(f"User {user.username} fetched {len(modules)} modules from {database.db_name}")

            return Response({
                'status': 'success',
                'message': f'Successfully fetched {len(modules)} modules from {database.db_name}',
                'data': {
                    'modules': modules,
                    'total_count': len(modules)
                },
                'instance': database.db_name
            })

        except Exception as db_error:
            logger.error(f"Database error while fetching modules: {str(db_error)}")
            return Response({
                'status': 'error',
                'message': f'Database error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error in fetch_modules: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def fetch_module_file(request):
    """Fetch a specific file from Oracle EBS module directory using find command."""
    try:
        logger.info("=== FETCH MODULE FILE START ===")
        logger.info(f"Request method: {request.method}")
        logger.info(f"Request user: {request.user}")
        logger.info(f"Request data: {request.data}")

        data = request.data
        module = data.get('module', '').strip().upper()
        module_name = data.get('moduleName', '').strip()
        file_name = data.get('fileName', '').strip()

        logger.info(f"Extracted parameters - Module: {module}, Module Name: {module_name}, File Name: {file_name}")

        if not all([module, file_name]):
            logger.error(f"Missing required parameters - Module: {module}, File Name: {file_name}")
            return Response({
                'status': 'error',
                'message': 'Module and file name are required!'
            }, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        database_id = data.get('database_id')

        logger.info(f"User: {user.username}, Database ID: {database_id}")

        # If no database_id provided, try to get user's accessible databases
        if not database_id:
            logger.info("No database_id provided, looking for user's accessible databases")
            user_db_access = UserDatabaseAccess.objects.filter(user=user).first()
            if not user_db_access:
                logger.error(f"No database access found for user {user.username}")
                return Response({
                    'status': 'error',
                    'message': 'No database access found. Please specify database_id or ensure you have database access!'
                }, status=status.HTTP_400_BAD_REQUEST)
            database_id = user_db_access.database.id
            logger.info(f"Using database_id from user access: {database_id}")

        try:
            logger.info(f"Looking for database with ID: {database_id}")
            database = Database.objects.get(id=database_id)
            logger.info(f"Found database: {database.db_name}")

            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                logger.info(f"Checking client access - User department: {user.department}, Database client: {database.client_name}")
                if not user.department or database.client_name.upper() != user.department.upper():
                    logger.error(f"Access denied - User department: {user.department}, Database client: {database.client_name}")
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # Get SSH connection details (same as log file fetching)
            ssh_host = database.application_hostname
            ssh_port = database.ssh_port if database.ssh_port else 22
            app_user = database.application_user

            # Check if OS user credentials exist (TKD mode) or use application user directly (TEST mode)
            if database.os_user_name and database.os_user_password:
                # TKD Mode: SSH as OS user, then sudo to application user
                ssh_user = database.os_user_name
                ssh_pass = database.os_user_password
                needs_sudo = True
                logger.info(f"🔧 Mode: TKD (will sudo to {app_user})")
            else:
                # TEST Mode: SSH directly as application user
                ssh_user = database.application_user
                ssh_pass = database.application_user_password
                needs_sudo = False
                logger.info(f"🔧 Mode: TEST (direct login as {ssh_user})")

            logger.info(f"SSH connection details:")
            logger.info(f"  SSH Host: {ssh_host}")
            logger.info(f"  SSH Port: {ssh_port}")
            logger.info(f"  SSH User: {ssh_user}")
            logger.info(f"  SSH Pass: {'*' * len(ssh_pass) if ssh_pass else 'None'}")
            logger.info(f"  App User: {app_user}")

            if not all([ssh_host, ssh_user, ssh_pass]):
                logger.error(f"Missing SSH connection details - Host: {ssh_host}, User: {ssh_user}, Pass: {'Yes' if ssh_pass else 'No'}")
                return Response({
                    'status': 'error',
                    'message': 'SSH connection details not configured for this database.'
                }, status=status.HTTP_400_BAD_REQUEST)

            # Determine the specific TOP directory based on the selected module
            module_top_mapping = {
                'AD': '$AD_TOP',
                'AK': '$AK_TOP',
                'ALR': '$ALR_TOP',
                'AMS': '$AMS_TOP',
                'AP': '$AP_TOP',
                'AR': '$AR_TOP',
                'AS': '$AS_TOP',
                'AX': '$AX_TOP',
                'BEN': '$BEN_TOP',
                'BIS': '$BIS_TOP',
                'BIV': '$BIV_TOP',
                'BIX': '$BIX_TOP',
                'BOM': '$BOM_TOP',
                'BSC': '$BSC_TOP',
                'CLN': '$CLN_TOP',
                'CN': '$CN_TOP',
                'CS': '$CS_TOP',
                'CSD': '$CSD_TOP',
                'CSE': '$CSE_TOP',
                'CSF': '$CSF_TOP',
                'CSI': '$CSI_TOP',
                'CSL': '$CSL_TOP',
                'CSP': '$CSP_TOP',
                'CSR': '$CSR_TOP',
                'CSS': '$CSS_TOP',
                'CST': '$CST_TOP',
                'CUG': '$CUG_TOP',
                'CUI': '$CUI_TOP',
                'CUP': '$CUP_TOP',
                'CUS': '$CUS_TOP',
                'CZ': '$CZ_TOP',
                'DBI': '$DBI_TOP',
                'EAM': '$EAM_TOP',
                'EC': '$EC_TOP',
                'ENG': '$ENG_TOP',
                'FA': '$FA_TOP',
                'FEM': '$FEM_TOP',
                'FND': '$FND_TOP',
                'FPA': '$FPA_TOP',
                'FRM': '$FRM_TOP',
                'FTE': '$FTE_TOP',
                'FV': '$FV_TOP',
                'GL': '$GL_TOP',
                'GMA': '$GMA_TOP',
                'GMD': '$GMD_TOP',
                'GME': '$GME_TOP',
                'GMF': '$GMF_TOP',
                'GMI': '$GMI_TOP',
                'GML': '$GML_TOP',
                'GMP': '$GMP_TOP',
                'GMS': '$GMS_TOP',
                'GR': '$GR_TOP',
                'HRI': '$HRI_TOP',
                'HXT': '$HXT_TOP',
                'HZ': '$HZ_TOP',
                'IBA': '$IBA_TOP',
                'IBU': '$IBU_TOP',
                'IBY': '$IBY_TOP',
                'ICX': '$ICX_TOP',
                'IEB': '$IEB_TOP',
                'IEC': '$IEC_TOP',
                'IEM': '$IEM_TOP',
                'IEO': '$IEO_TOP',
                'IES': '$IES_TOP',
                'IEU': '$IEU_TOP',
                'IEX': '$IEX_TOP',
                'IGC': '$IGC_TOP',
                'IGF': '$IGF_TOP',
                'IGI': '$IGI_TOP',
                'IGR': '$IGR_TOP',
                'IGS': '$IGS_TOP',
                'IGW': '$IGW_TOP',
                'INV': '$INV_TOP',
                'ISC': '$ISC_TOP',
                'JE': '$JE_TOP',
                'JG': '$JG_TOP',
                'JL': '$JL_TOP',
                'JTF': '$JTF_TOP',
                'MRP': '$MRP_TOP',
                'MSC': '$MSC_TOP',
                'OE': '$OE_TOP',
                'OKE': '$OKE_TOP',
                'OKL': '$OKL_TOP',
                'OKS': '$OKS_TOP',
                'ONT': '$ONT_TOP',
                'OPI': '$OPI_TOP',
                'OZF': '$OZF_TOP',
                'PA': '$PA_TOP',
                'PER': '$PER_TOP',
                'PN': '$PN_TOP',
                'PO': '$PO_TOP',
                'PON': '$PON_TOP',
                'POS': '$POS_TOP',
                'PQH': '$PQH_TOP',
                'PSA': '$PSA_TOP',
                'PSP': '$PSP_TOP',
                'QA': '$QA_TOP',
                'RG': '$RG_TOP',
                'SO': '$SO_TOP',
                'WIP': '$WIP_TOP',
                'WSH': '$WSH_TOP',
                'XDP': '$XDP_TOP',
                'XLA': '$XLA_TOP',
                'XLE': '$XLE_TOP',
                'XTR': '$XTR_TOP'
            }

            # Get the specific TOP directory for the selected module
            search_dir = module_top_mapping.get(module.upper())

            if not search_dir:
                logger.error(f"No TOP directory mapping found for module: {module}")
                return Response({
                    'status': 'error',
                    'message': f'Module "{module}" is not supported or does not have a TOP directory mapping. Please select a valid module.'
                }, status=status.HTTP_400_BAD_REQUEST)

            logger.info(f"Starting file search for: {file_name}")
            logger.info(f"Module: {module} -> Search directory: {search_dir}")

            find_results = []

            # Use SSH connection with paramiko (same as log file fetching)
            import paramiko

            ssh_client = paramiko.SSHClient()
            ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

            try:
                logger.info(f"=== ESTABLISHING SSH CONNECTION ===")
                logger.info(f"Connecting to {ssh_host}:{ssh_port} as {ssh_user}")

                # Connect to SSH server
                ssh_client.connect(
                    hostname=ssh_host,
                    port=ssh_port,
                    username=ssh_user,
                    password=ssh_pass,
                    timeout=30
                )
                logger.info("SSH connection established successfully")

                # First, test basic connectivity and environment
                logger.info(f"=== BASIC ENVIRONMENT TEST ===")

                # Determine environment file path - use database field if available, otherwise search
                env_file_path = ""
                if database.path_of_ebsapps_env and database.path_of_ebsapps_env.strip():
                    env_file_path = database.path_of_ebsapps_env.strip()
                    logger.info(f"Using configured environment file path: {env_file_path}")
                else:
                    logger.warning(f"No valid path_of_ebsapps_env configured (value: '{database.path_of_ebsapps_env}'), will search common locations")

                # Simple interactive approach: sudo su - {app_user}, send 'r', run find
                logger.info(f"=== SEARCHING FOR FILE ===")
                logger.info(f"Application user: {app_user}")
                logger.info(f"Module directory: {search_dir}")
                logger.info(f"File to find: {file_name}")

                try:
                    import time

                    if needs_sudo:
                        # TKD Mode: Use invoke_shell for interactive session with sudo
                        channel = ssh_client.invoke_shell()
                        time.sleep(1)

                        # Send sudo su command
                        channel.send(f"sudo su - {app_user}\n")
                        time.sleep(1)

                        # Send sudo password
                        channel.send(f"{ssh_pass}\n")
                        time.sleep(2)

                        # Send 'r' to select Run filesystem environment
                        channel.send("r\n")
                        time.sleep(3)

                        # Send find command
                        channel.send(f"cd {search_dir} && find . -name \"{file_name}\"\n")
                        time.sleep(2)

                        # Send exit
                        channel.send("exit\n")
                        time.sleep(1)

                        # Read output
                        output = ""
                        while channel.recv_ready():
                            output += channel.recv(4096).decode('utf-8')

                        channel.close()
                    else:
                        # TEST Mode: Use exec_command with source environment
                        env_path = database.path_of_ebsapps_env.strip().strip('"').strip("'") if database.path_of_ebsapps_env else ""
                        if env_path:
                            find_cmd = f"source {env_path} run && cd {search_dir} && find . -name \"{file_name}\""
                        else:
                            find_cmd = f"cd {search_dir} && find . -name \"{file_name}\""

                        logger.info(f"TEST Mode: Executing: {find_cmd}")
                        stdin, stdout, stderr = ssh_client.exec_command(find_cmd)
                        output = stdout.read().decode('utf-8')
                        error_output = stderr.read().decode('utf-8')
                        if error_output:
                            logger.warning(f"Find stderr: {error_output}")

                    logger.info(f"Shell output length: {len(output)} chars")

                    # Extract file paths (lines starting with ./)
                    output_lines = output.split('\n')
                    cleaned_output = []
                    for line in output_lines:
                        line_clean = line.strip()
                        if line_clean.startswith('./'):
                            cleaned_output.append(line_clean)
                            logger.info(f"Found: {line_clean}")

                    # Parse output for file paths
                    if cleaned_output:
                        for path in cleaned_output:
                            find_results.append(path)
                            logger.info(f"✓ Found file: {path}")

                except Exception as e:
                    logger.error(f"Find command failed for directory {search_dir}: {str(e)}")
                    import traceback
                    logger.error(f"Find command traceback: {traceback.format_exc()}")
                    logger.error(f"Exception type: {type(e).__name__}")
                    logger.error(f"Exception args: {e.args}")

                logger.info(f"=== SEARCH COMPLETED ===")
                logger.info(f"Total files found: {len(find_results)}")
                logger.info(f"Found files: {find_results}")

            except Exception as ssh_error:
                logger.error(f"SSH connection failed: {str(ssh_error)}")
                logger.error(f"SSH error traceback: {traceback.format_exc()}")
                ssh_client.close()
                return Response({
                    'status': 'error',
                    'message': f'SSH connection failed: {str(ssh_error)}'
                })

            finally:
                if 'ssh_client' in locals():
                    ssh_client.close()
                    logger.info("SSH connection closed")

            if not find_results:
                logger.error(f"No files found for: {file_name} in {search_dir}")
                return Response({
                    'status': 'error',
                    'message': f'File "{file_name}" not found in {search_dir} directory for module {module}'
                })

            # Use first found file path
            file_path = find_results[0]
            logger.info(f"=== READING FILE CONTENT ===")
            logger.info(f"Reading file from: {file_path}")

            # Determine if path is relative or absolute
            is_relative = file_path.startswith('./')
            logger.info(f"File path is {'relative' if is_relative else 'absolute'}")

            # Get file content using interactive shell (same as log/outfile fetching)
            try:
                logger.info("Establishing SSH connection for file reading")
                ssh_client2 = paramiko.SSHClient()
                ssh_client2.set_missing_host_key_policy(paramiko.AutoAddPolicy())

                ssh_client2.connect(
                    hostname=ssh_host,
                    port=ssh_port,
                    username=ssh_user,
                    password=ssh_pass,
                    timeout=30
                )
                logger.info("SSH connection established for file reading")

                import time

                if needs_sudo:
                    # TKD Mode: Use interactive shell
                    channel2 = ssh_client2.invoke_shell()
                    time.sleep(1)

                    # Switch to app user
                    channel2.send(f"sudo su - {app_user}\n")
                    time.sleep(1)
                    channel2.send(f"{ssh_pass}\n")
                    time.sleep(2)

                    # Select environment
                    channel2.send("r\n")
                    time.sleep(3)

                    # Read file - if relative path, cd to search_dir first
                    if is_relative:
                        channel2.send(f"cd {search_dir} && cat {file_path}\n")
                    else:
                        channel2.send(f"cat {file_path}\n")

                    # Wait and read output (give time for file to be fully output)
                    time.sleep(3)

                    # Read all available output
                    full_output = ""
                    max_reads = 50  # Prevent infinite loop
                    read_count = 0
                    while read_count < max_reads:
                        if channel2.recv_ready():
                            chunk = channel2.recv(4096).decode('utf-8')
                            full_output += chunk
                            time.sleep(0.1)  # Small delay between reads
                            read_count += 1
                        else:
                            # No data ready, wait a bit and check again
                            time.sleep(0.2)
                            if not channel2.recv_ready():
                                break  # No more data coming
                            read_count += 1

                    # Send exit
                    channel2.send("exit\n")
                    time.sleep(1)

                    # Read any remaining output
                    while channel2.recv_ready():
                        full_output += channel2.recv(4096).decode('utf-8')

                    channel2.close()
                else:
                    # TEST Mode: Use exec_command with source environment
                    env_path = database.path_of_ebsapps_env.strip().strip('"').strip("'") if database.path_of_ebsapps_env else ""
                    if is_relative:
                        cat_cmd = f"cd {search_dir} && cat {file_path}"
                    else:
                        cat_cmd = f"cat {file_path}"

                    if env_path:
                        cat_cmd = f"source {env_path} run && {cat_cmd}"

                    logger.info(f"TEST Mode: Executing: {cat_cmd}")
                    stdin, stdout, stderr = ssh_client2.exec_command(cat_cmd)
                    full_output = stdout.read().decode('utf-8')
                    error_output = stderr.read().decode('utf-8')
                    if error_output:
                        logger.warning(f"Cat stderr: {error_output}")

                ssh_client2.close()

                logger.info(f"Raw output length: {len(full_output)} chars")
                logger.info(f"First 500 chars of output: {full_output[:500]}")
                logger.info(f"Last 500 chars of output: {full_output[-500:]}")

                # For TEST mode, the output is already the file content (no shell prompts to parse)
                if not needs_sudo:
                    file_content = full_output.strip()
                    logger.info(f"TEST Mode: Direct file content, {len(file_content)} characters")

                    # Check for error in content
                    if file_content:
                        error_patterns = ['cat:', 'No such file or directory', 'Permission denied']
                        is_error = any(p.lower() in file_content.lower() for p in error_patterns)
                        if is_error:
                            logger.error(f"Error reading file: {file_content[:200]}")
                            return Response({
                                'status': 'error',
                                'message': f'Failed to read file: {file_content[:200]}'
                            })

                        # Success - return file content
                        response = HttpResponse(file_content, content_type='application/octet-stream')
                        response['Content-Disposition'] = f'attachment; filename="{file_name}"'
                        response['Content-Length'] = len(file_content.encode('utf-8'))
                        logger.info(f"User {user.username} successfully fetched file {file_name}")
                        return response
                    else:
                        return Response({
                            'status': 'error',
                            'message': 'Failed to read file: File may be empty or inaccessible'
                        })

                # Extract file content - everything after the cat command line until the next prompt
                output_lines = full_output.split('\n')
                file_content_lines = []
                capture = False

                import re

                for line in output_lines:
                    # Start capturing after seeing the cat command
                    # Look for 'cat' followed by the filename (not full path, just the filename)
                    if not capture and 'cat' in line and file_name in line:
                        capture = True
                        continue

                    # Stop at shell prompt pattern [user@host dir]$ or [user@host dir]# or when we see 'exit'
                    if capture:
                        # Check for shell prompt pattern
                        if re.match(r'^\[[\w]+@[\w\.\-]+\s+.*\][\$#]', line.strip()) or line.strip() == 'exit':
                            break
                        file_content_lines.append(line)

                file_content = '\n'.join(file_content_lines).strip()

                logger.info(f"Captured {len(file_content_lines)} lines from file")
                logger.info(f"File content length: {len(file_content)} characters")

                # Check for error messages in the content
                if file_content:
                    # Check if content starts with cat error messages
                    error_patterns = [
                        'cat:',
                        'Is a directory',
                        'No such file or directory',
                        'Permission denied',
                        'cannot open',
                        'cannot read',
                        'not found'
                    ]

                    is_error = False
                    error_message = None

                    # Check if content contains error patterns
                    content_lower = file_content.lower()
                    for pattern in error_patterns:
                        if pattern.lower() in content_lower:
                            is_error = True
                            # Extract the actual error message
                            for line in file_content_lines:
                                if 'cat:' in line.lower():
                                    error_message = line.strip()
                                    break
                            if not error_message:
                                error_message = file_content.split('\n')[0]  # First line
                            break

                    if is_error:
                        logger.error(f"Error reading file: {error_message}")
                        return Response({
                            'status': 'error',
                            'message': f'Failed to read file: {error_message}'
                        })

                    logger.info(f"=== FILE READ SUCCESS ===")
                    logger.info(f"Successfully read {len(file_content)} characters from {file_path}")

                    # Create response with file content for download
                    response = HttpResponse(file_content, content_type='application/octet-stream')
                    response['Content-Disposition'] = f'attachment; filename="{file_name}"'
                    response['Content-Length'] = len(file_content.encode('utf-8'))

                    logger.info(f"User {user.username} successfully fetched file {file_name} from {file_path}")
                    return response
                else:
                    logger.error(f"File content is empty or unreadable")
                    return Response({
                        'status': 'error',
                        'message': 'Failed to read file: File may be empty or inaccessible'
                    })

            except Exception as e:
                logger.error(f"Error reading file: {str(e)}")
                logger.error(f"File read error traceback: {traceback.format_exc()}")
                if 'ssh_client2' in locals():
                    try:
                        ssh_client2.close()
                    except:
                        pass
                return Response({
                    'status': 'error',
                    'message': f'Error reading file: {str(e)}'
                })

        except Database.DoesNotExist:
            logger.error(f"Database with ID {database_id} not found")
            return Response({
                'status': 'error',
                'message': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)

        except Exception as db_error:
            logger.error(f"Database error while fetching file {file_name}: {str(db_error)}")
            logger.error(f"Database error traceback: {traceback.format_exc()}")
            return Response({
                'status': 'error',
                'message': f'Database error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"=== UNEXPECTED ERROR IN FETCH_MODULE_FILE ===")
        logger.error(f"Error in fetch_module_file: {str(e)}")
        logger.error(f"Error type: {type(e)}")
        logger.error(f"Error traceback: {traceback.format_exc()}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def export_module_file(request):
    """Export files from a specific Oracle EBS module."""
    try:
        data = request.data
        module = data.get('module', '').strip().upper()
        module_name = data.get('moduleName', '').strip()

        if not module:
            return Response({
                'status': 'error',
                'message': 'Module is required!'
            }, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        database_id = data.get('database_id')

        # If no database_id provided, try to get user's accessible databases
        if not database_id:
            user_db_access = UserDatabaseAccess.objects.filter(user=user).first()
            if not user_db_access:
                return Response({
                    'status': 'error',
                    'message': 'No database access found. Please specify database_id or ensure you have database access!'
                }, status=status.HTTP_400_BAD_REQUEST)
            database_id = user_db_access.database.id

        try:
            database = Database.objects.get(id=database_id)

            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # For now, we'll return a success message indicating the file export request was received
            # In a real implementation, you would run specific queries based on the module
            # and generate the appropriate files (CSV, JSON, XML)

            logger.info(f"User {user.username} requested file export for module {module} ({module_name}) from {database.db_name}")

            # Create filename based on module and current timestamp
            timestamp = __import__('datetime').datetime.now().strftime('%Y%m%d_%H%M%S')
            filename = f"{module}_{timestamp}_export.csv"

            # Ensure download directory exists
            download_dir = os.path.join(settings.BASE_DIR, 'downloads', 'modules')
            os.makedirs(download_dir, exist_ok=True)

            # For demonstration, create a simple CSV file
            file_path = os.path.join(download_dir, filename)
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(f"# Module Export Report\n")
                f.write(f"# Module: {module}\n")
                f.write(f"# Module Name: {module_name}\n")
                f.write(f"# Database: {database.db_name}\n")
                f.write(f"# Generated: {__import__('datetime').datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
                f.write(f"# User: {user.username}\n\n")
                f.write("# This is a placeholder export file.\n")
                f.write("# Implement specific module queries based on your requirements.\n")

            return Response({
                'status': 'success',
                'message': f'File export completed for module {module} ({module_name}). File saved as {filename}.',
                'data': {
                    'module': module,
                    'module_name': module_name,
                    'filename': filename,
                    'database': database.db_name
                }
            })

        except Exception as db_error:
            logger.error(f"Database error while exporting module file {module}: {str(db_error)}")
            return Response({
                'status': 'error',
                'message': f'Database error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error in export_module_file: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def fetch_inactive_sessions(request):
    """Fetch inactive database sessions with optional filtering by schema and status."""
    try:
        data = request.data
        schema_filter = data.get('schema', '').strip().upper() if data.get('schema') else None
        status_filter = data.get('status', '').strip().upper() if data.get('status') else None

        user = request.user
        database_id = data.get('database_id')

        # If no database_id provided, try to get user's accessible databases
        if not database_id:
            user_db_access = UserDatabaseAccess.objects.filter(user=user).first()
            if not user_db_access:
                return Response({
                    'status': 'error',
                    'message': 'No database access found. Please connect to a database first!'
                }, status=status.HTTP_400_BAD_REQUEST)
            database_id = user_db_access.database.id

        try:
            database = Database.objects.get(id=database_id)

            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # Build connection string
            host = database.db_hostname or database.application_hostname or 'localhost'
            port = database.port or 1521
            service_name = database.service_name or database.db_name

            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
            connection = cx_Oracle.connect(
                user=database.system_username,
                password=database.system_password,
                dsn=dsn,
                threaded=True
            )
            cursor = connection.cursor()

            # Build query based on filters
            base_query = """
                SELECT
                    s.SID,
                    s.SERIAL#,
                    s.USERNAME,
                    s.SCHEMANAME,
                    s.STATUS,
                    s.MACHINE,
                    s.PROGRAM,
                    TO_CHAR(s.LOGON_TIME, 'YYYY-MM-DD HH24:MI:SS') as LOGON_TIME,
                    s.LAST_CALL_ET
                FROM v$session s
                WHERE s.TYPE = 'USER'
                AND s.USERNAME IS NOT NULL
            """

            # Add status filter if provided, otherwise show all sessions
            if status_filter:
                base_query += f" AND s.STATUS = '{status_filter}'"

            # Add schema filter if provided
            if schema_filter:
                base_query += f" AND s.SCHEMANAME = '{schema_filter}'"

            base_query += " ORDER BY s.SCHEMANAME, s.SID"

            logger.info(f"Executing inactive sessions query: {base_query}")
            cursor.execute(base_query)
            sessions_result = cursor.fetchall()

            # Get all unique schemas for filtering options (based on current status filter)
            schemas_query = """
                SELECT DISTINCT s.SCHEMANAME
                FROM v$session s
                WHERE s.TYPE = 'USER'
                AND s.USERNAME IS NOT NULL
                AND s.SCHEMANAME IS NOT NULL
            """
            if status_filter:
                schemas_query += f" AND s.STATUS = '{status_filter}'"
            schemas_query += " ORDER BY s.SCHEMANAME"

            cursor.execute(schemas_query)
            schemas_result = cursor.fetchall()
            available_schemas = [row[0] for row in schemas_result if row[0]]

            # Get total session count based on status filter
            count_query = """
                SELECT COUNT(*)
                FROM v$session s
                WHERE s.TYPE = 'USER'
                AND s.USERNAME IS NOT NULL
            """
            if status_filter:
                count_query += f" AND s.STATUS = '{status_filter}'"

            cursor.execute(count_query)
            total_sessions = cursor.fetchone()[0]

            cursor.close()
            connection.close()

            # Format sessions data
            sessions = []
            for session_row in sessions_result:
                sid, serial, username, schemaname, session_status, machine, program, logon_time, last_call_et = session_row
                sessions.append({
                    'sid': sid,
                    'serial': serial,
                    'username': username,
                    'schemaname': schemaname,
                    'status': session_status,
                    'machine': machine,
                    'program': program,
                    'logon_time': logon_time,
                    'last_call_et': last_call_et
                })

            # Calculate unique schemas count
            unique_schemas = len(set([s['schemaname'] for s in sessions if s['schemaname']]))

            # Build success message
            if status_filter:
                success_message = f'Found {len(sessions)} {status_filter.lower()} sessions'
            else:
                success_message = f'Found {len(sessions)} sessions'

            if schema_filter:
                success_message += f' for schema {schema_filter}'

            logger.info(f"User {user.username} fetched {len(sessions)} sessions from {database.db_name}")

            return Response({
                'status': 'success',
                'message': success_message,
                'sessions': sessions,
                'total_inactive': total_sessions,
                'unique_schemas': unique_schemas,
                'available_schemas': available_schemas,
                'instance': database.db_name
            })

        except Exception as db_error:
            logger.error(f"Database error while fetching inactive sessions: {str(db_error)}")
            return Response({
                'status': 'error',
                'message': f'Database error: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error in fetch_inactive_sessions: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def kill_session(request):
    """Kill an Oracle database session by SID and Serial#."""
    try:
        data = request.data
        user = request.user
        database_id = data.get('database_id')
        sid = data.get('sid')
        serial = data.get('serial')

        if not all([database_id, sid, serial]):
            return Response({
                'status': 'error',
                'message': 'Missing required parameters: database_id, sid, and serial are required'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            database = Database.objects.get(id=database_id)

            # Check if user has access to this database
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return Response({
                        'status': 'error',
                        'message': 'Access denied. Database does not belong to your client.'
                    }, status=status.HTTP_403_FORBIDDEN)

            # Build connection string
            host = database.db_hostname or database.application_hostname or 'localhost'
            port = database.port or 1521
            service_name = database.service_name or database.db_name

            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
            connection = cx_Oracle.connect(
                user=database.system_username,
                password=database.system_password,
                dsn=dsn,
                threaded=True
            )
            cursor = connection.cursor()

            # Execute ALTER SYSTEM KILL SESSION command
            kill_query = f"ALTER SYSTEM KILL SESSION '{sid},{serial}' IMMEDIATE"

            logger.info(f"User {user.username} attempting to kill session {sid},{serial} on {database.db_name}")
            logger.info(f"Executing: {kill_query}")

            cursor.execute(kill_query)
            connection.commit()

            cursor.close()
            connection.close()

            logger.info(f"✅ Session {sid},{serial} killed successfully by {user.username}")

            return Response({
                'status': 'success',
                'message': f'Session {sid},{serial} has been killed successfully'
            })

        except cx_Oracle.DatabaseError as db_error:
            error_obj, = db_error.args
            logger.error(f"Database error while killing session: {error_obj.message}")

            # Handle common errors
            if 'ORA-00030' in str(error_obj.message):
                return Response({
                    'status': 'error',
                    'message': 'Session not found or already killed'
                }, status=status.HTTP_404_NOT_FOUND)
            elif 'ORA-00031' in str(error_obj.message):
                return Response({
                    'status': 'error',
                    'message': 'Session marked for kill - process terminating'
                })
            else:
                return Response({
                    'status': 'error',
                    'message': f'Database error: {error_obj.message}'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        except Exception as db_error:
            logger.error(f"Error killing session: {str(db_error)}")
            return Response({
                'status': 'error',
                'message': f'Failed to kill session: {str(db_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Error in kill_session: {str(e)}")
        return Response({
            'status': 'error',
            'message': f'An unexpected error occurred: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)