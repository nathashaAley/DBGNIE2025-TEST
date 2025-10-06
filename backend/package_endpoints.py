"""
Package fetch and download endpoints for DBGENIE 2025
These endpoints should be added to authentication/views.py
"""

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

        # Get user's database connection
        user = request.user
        try:
            user_db_access = UserDatabaseAccess.objects.filter(user=user, is_active=True).first()
            if not user_db_access:
                return Response({
                    'status': 'error',
                    'message': 'No active database connection found. Please connect to a database first!'
                }, status=status.HTTP_400_BAD_REQUEST)

            database = user_db_access.database

            # Create database connection
            tester = DatabaseConnectionTester(
                hostname=database.hostname,
                port=database.port,
                service_name=database.service_name,
                username=database.username,
                password=database.password
            )

            connection = tester.get_connection()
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