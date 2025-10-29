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
            ssh_user = database.os_user_name
            ssh_pass = database.os_user_password
            app_user = database.application_user

            logger.info(f"SSH connection details:")
            logger.info(f"  SSH Host: {ssh_host}")
            logger.info(f"  SSH Port: {ssh_port}")
            logger.info(f"  SSH User: {ssh_user}")
            logger.info(f"  SSH Pass: {'*' * len(ssh_pass) if ssh_pass else 'None'}")
            logger.info(f"  App User: {app_user}")

            if not all([ssh_host, ssh_user, ssh_pass, app_user]):
                logger.error(f"Missing SSH connection details - Host: {ssh_host}, User: {ssh_user}, Pass: {'Yes' if ssh_pass else 'No'}, App User: {app_user}")
                return Response({
                    'status': 'error',
                    'message': 'SSH connection details not configured for this database.'
                }, status=status.HTTP_400_BAD_REQUEST)

            # Determine the specific TOP directory based on the selected module
            module_top_mapping = {
                'AD': '$AD_TOP',
                'AP': '$AP_TOP',
                'AR': '$AR_TOP',
                'GL': '$GL_TOP',
                'FND': '$FND_TOP',
                'PA': '$PA_TOP',
                'PO': '$PO_TOP',
                'INV': '$INV_TOP',
                'BOM': '$BOM_TOP',
                'WIP': '$WIP_TOP',
                'CST': '$CST_TOP',
                'FA': '$FA_TOP',
                'OE': '$OE_TOP',
                'SO': '$SO_TOP',
                'HR': '$PER_TOP',
                'PER': '$PER_TOP',
                'QA': '$QA_TOP',
                'MRP': '$MRP_TOP',
                'MSC': '$MSC_TOP',
                'ENG': '$ENG_TOP',
                'GMD': '$GMD_TOP',
                'OPI': '$OPI_TOP',
                'CSD': '$CSD_TOP',
                'ONT': '$ONT_TOP'
            }

            # Get the specific TOP directory for the selected module
            search_dir = module_top_mapping.get(module.upper())

            if not search_dir:
                logger.warning(f"No TOP directory mapping found for module: {module}, using AD_TOP as fallback")
                search_dir = '$AD_TOP'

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

                # Test environment sourcing
                env_source_command = f"""sudo -S -u {app_user} bash -c '
                cd ~
                echo "Sourcing EBS environment..."
                echo "Looking for environment file pattern: /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env"
                ls -la /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env 2>&1
                ENV_FILE=$(ls /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env 2>/dev/null | head -1)
                if [ -f "$ENV_FILE" ]; then
                    echo "Found environment file: $ENV_FILE"
                    source "$ENV_FILE"
                    echo "Environment sourced successfully"
                    echo "AD_TOP = $AD_TOP"
                    echo "APPL_TOP = $APPL_TOP"
                else
                    echo "Environment file not found, trying alternative paths..."
                    ls -la /oraclesw/INVNPRJ1/fs2/EBSapps/appl/*.env 2>&1 | head -10
                fi
                echo "Current user: $(whoami)"
                '"""

                logger.info(f"Environment sourcing test:")
                try:
                    stdin, stdout, stderr = ssh_client.exec_command(env_source_command, timeout=30)
                    stdin.write(f"{ssh_pass}\n")
                    stdin.flush()

                    env_output = stdout.read().decode('utf-8').strip()
                    env_error = stderr.read().decode('utf-8').strip()

                    logger.info(f"Environment test output: '{env_output}'")
                    if env_error:
                        logger.warning(f"Environment test stderr: '{env_error}'")

                except Exception as e:
                    logger.error(f"Environment test failed: {str(e)}")

                # Search with proper environment sourcing
                find_command_with_env = f"""sudo -S -u {app_user} bash -c '
                cd ~
                ENV_FILE=$(ls /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env 2>/dev/null | head -1)
                if [ -f "$ENV_FILE" ]; then
                    source "$ENV_FILE"
                    echo "Searching for {file_name} in $AD_TOP"
                    find $AD_TOP -name "{file_name}" 2>&1
                else
                    echo "Environment file not found, cannot search"
                    exit 1
                fi
                '"""

                logger.info(f"=== SEARCHING WITH ENVIRONMENT ===")
                logger.info(f"Search command with environment sourcing")

                try:
                    stdin, stdout, stderr = ssh_client.exec_command(find_command_with_env, timeout=60)
                    stdin.write(f"{ssh_pass}\n")
                    stdin.flush()

                    output = stdout.read().decode('utf-8').strip()
                    error_output = stderr.read().decode('utf-8').strip()

                    logger.info(f"Find output: '{output}'")
                    if error_output:
                        logger.warning(f"Find stderr: '{error_output}'")

                    # Try case-insensitive search with environment
                    case_insensitive_command = f"""sudo -S -u {app_user} bash -c '
                    cd ~
                    ENV_FILE=$(ls /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env 2>/dev/null | head -1)
                    if [ -f "$ENV_FILE" ]; then
                        source "$ENV_FILE"
                        echo "Case-insensitive search for {file_name} in $AD_TOP"
                        find $AD_TOP -iname "{file_name}" 2>&1
                    else
                        echo "Environment file not found for case-insensitive search"
                    fi
                    '"""

                    logger.info(f"=== CASE-INSENSITIVE SEARCH WITH ENVIRONMENT ===")

                    stdin3, stdout3, stderr3 = ssh_client.exec_command(case_insensitive_command, timeout=30)
                    stdin3.write(f"{ssh_pass}\n")
                    stdin3.flush()

                    case_output = stdout3.read().decode('utf-8').strip()
                    logger.info(f"Case-insensitive output: '{case_output}'")

                    # Broader search with environment
                    broader_command = f"""sudo -S -u {app_user} bash -c '
                    cd ~
                    ENV_FILE=$(ls /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env 2>/dev/null | head -1)
                    if [ -f "$ENV_FILE" ]; then
                        source "$ENV_FILE"
                        echo "Broader search for *{file_name.split('.')[0]}* in $AD_TOP"
                        find $AD_TOP -name "*{file_name.split('.')[0]}*" 2>&1 | head -10
                    else
                        echo "Environment file not found for broader search"
                    fi
                    '"""

                    logger.info(f"=== BROADER SEARCH WITH ENVIRONMENT ===")

                    stdin2, stdout2, stderr2 = ssh_client.exec_command(broader_command, timeout=30)
                    stdin2.write(f"{ssh_pass}\n")
                    stdin2.flush()

                    broader_output = stdout2.read().decode('utf-8').strip()
                    logger.info(f"Broader search output: '{broader_output}'")

                    # Collect all found files
                    all_outputs = [output, case_output, broader_output]
                    for search_output in all_outputs:
                        if search_output:
                            file_paths = search_output.split('\n')
                            for path in file_paths:
                                if (path.strip() and
                                    not path.strip().startswith('find:') and
                                    not 'password for' in path.lower() and
                                    not 'sudo:' in path.lower() and
                                    not 'echo' in path.lower() and
                                    not 'searching' in path.lower() and
                                    path.strip().startswith('/')):
                                    find_results.append(path.strip())
                                    logger.info(f"Found file: {path.strip()}")

                except Exception as e:
                    logger.error(f"Find command failed for directory {search_dir}: {str(e)}")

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

            # Get file content using cat command with SSH
            try:
                logger.info("Establishing new SSH connection for file reading")
                ssh_client = paramiko.SSHClient()
                ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

                # Connect to SSH server
                ssh_client.connect(
                    hostname=ssh_host,
                    port=ssh_port,
                    username=ssh_user,
                    password=ssh_pass,
                    timeout=30
                )
                logger.info("SSH connection for file reading established")

                cat_command_with_env = f"""sudo -S -u {app_user} bash -c '
                cd ~
                ENV_FILE=$(ls /oraclesw/INVNPRJ1/fs2/EBSapps/appl/APPS{database.db_name}_*.env 2>/dev/null | head -1)
                if [ -f "$ENV_FILE" ]; then
                    source "$ENV_FILE"
                    echo "Reading file: {file_path}"
                    cat "{file_path}" 2>&1
                else
                    echo "Environment file not found, reading file directly"
                    cat "{file_path}" 2>&1
                fi
                '"""

                logger.info(f"Cat command with environment sourcing")

                stdin, stdout, stderr = ssh_client.exec_command(cat_command_with_env, timeout=60)
                stdin.write(f"{ssh_pass}\n")
                stdin.flush()

                full_output = stdout.read().decode('utf-8')
                error_output = stderr.read().decode('utf-8')

                # Split the output to separate the echo message from file content
                output_lines = full_output.split('\n')
                file_content_lines = []
                skip_echo = True

                for line in output_lines:
                    if skip_echo and line.startswith('Reading file:'):
                        skip_echo = False
                        continue
                    if not skip_echo:
                        file_content_lines.append(line)

                file_content = '\n'.join(file_content_lines)

                logger.info(f"File content length: {len(file_content)} characters")
                if error_output:
                    logger.warning(f"Cat command stderr: {error_output}")

                ssh_client.close()
                logger.info("SSH connection for file reading closed")

                if file_content:
                    logger.info(f"=== FILE READ SUCCESS ===")
                    logger.info(f"Successfully read {len(file_content)} characters from {file_path}")

                    # Create response with file content for download
                    response = HttpResponse(file_content, content_type='application/octet-stream')
                    response['Content-Disposition'] = f'attachment; filename="{file_name}"'
                    response['Content-Length'] = len(file_content.encode('utf-8'))

                    logger.info(f"User {user.username} successfully fetched file {file_name} from {file_path}")
                    return response
                else:
                    logger.error(f"File content is empty or unreadable: {error_output}")
                    return Response({
                        'status': 'error',
                        'message': f'Failed to read file: {error_output or "File may be empty or inaccessible"}'
                    })

            except Exception as e:
                logger.error(f"Error reading file: {str(e)}")
                logger.error(f"File read error traceback: {traceback.format_exc()}")
                if 'ssh_client' in locals():
                    ssh_client.close()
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