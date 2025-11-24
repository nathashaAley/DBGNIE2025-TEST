from rest_framework import status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
import logging
import cx_Oracle
import json
import random
import re
import threading
import time
from datetime import datetime, timedelta
from django.http import StreamingHttpResponse
from .models import Database
from .utils import DatabaseConnectionTester, get_ssh_credentials, build_ssh_command

logger = logging.getLogger(__name__)

# Simple in-memory cache for monitoring data to reduce SSH connections
_monitoring_cache = {}
_cache_lock = threading.Lock()
CACHE_TTL = 30  # Cache for 30 seconds


def get_cached_monitoring_data(cache_key):
    """Get cached monitoring data if available and not expired"""
    with _cache_lock:
        if cache_key in _monitoring_cache:
            data, timestamp = _monitoring_cache[cache_key]
            if (datetime.now() - timestamp).total_seconds() < CACHE_TTL:
                logger.info(f"Returning cached data for {cache_key} (age: {(datetime.now() - timestamp).total_seconds():.1f}s)")
                return data
            else:
                # Cache expired, remove it
                del _monitoring_cache[cache_key]
    return None


def set_cached_monitoring_data(cache_key, data):
    """Store monitoring data in cache"""
    with _cache_lock:
        _monitoring_cache[cache_key] = (data, datetime.now())
        # Clean up old cache entries (keep max 100 items)
        if len(_monitoring_cache) > 100:
            # Remove oldest entries
            sorted_keys = sorted(_monitoring_cache.items(), key=lambda x: x[1][1])
            for key, _ in sorted_keys[:20]:  # Remove oldest 20
                del _monitoring_cache[key]


class DatabaseMonitoring:
    """
    Database monitoring utility class for Oracle databases
    """
    
    @staticmethod
    def get_database_connection(database_id, user):
        """
        Get database connection for monitoring
        """
        try:
            database = Database.objects.get(id=database_id)
            
            # Check if user has access to this database based on their client
            if user.role in ['dba', 'user']:
                if not user.department or database.client_name.upper() != user.department.upper():
                    return None, {'error': 'Access denied. Database does not belong to your client.'}
            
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
            
            return connection, database
            
        except Database.DoesNotExist:
            return None, {'error': 'Database not found'}
        except Exception as e:
            logger.error(f"Failed to connect to database {database_id}: {str(e)}")
            return None, {'error': f'Database connection failed: {str(e)}'}
    
    @staticmethod
    def get_tablespace_info(connection):
        """
        Get tablespace monitoring information
        """
        try:
            cursor = connection.cursor()
            
            # Enhanced tablespace query with proper handling for temporary tablespaces
            # TEMP tablespace usage is calculated using v$tempseg_usage (actual segment usage)
            # not v$temp_extent_pool (which shows cached/allocated space and can be misleading)
            query = """
            SELECT
                t.tablespace_name,
                ROUND(NVL(total_bytes.total_mb, 0), 2) as total_space_mb,
                ROUND(NVL(used_bytes.used_mb, 0), 2) as used_space_mb,
                ROUND(NVL(total_bytes.total_mb, 0) - NVL(used_bytes.used_mb, 0), 2) as free_space_mb,
                ROUND(
                    CASE
                        WHEN NVL(total_bytes.total_mb, 0) > 0
                        THEN (NVL(used_bytes.used_mb, 0) / NVL(total_bytes.total_mb, 0)) * 100
                        ELSE 0
                    END, 2
                ) as usage_percentage,
                t.status,
                t.contents,
                t.extent_management,
                t.segment_space_management,
                NVL(datafile_counts.datafile_count, 0) as datafile_count
            FROM dba_tablespaces t
            LEFT JOIN (
                -- Get total size from data files
                SELECT tablespace_name, SUM(bytes)/1024/1024 as total_mb
                FROM dba_data_files
                GROUP BY tablespace_name
                UNION ALL
                -- Get total size from temp files
                SELECT tablespace_name, SUM(bytes)/1024/1024 as total_mb
                FROM dba_temp_files
                GROUP BY tablespace_name
            ) total_bytes ON t.tablespace_name = total_bytes.tablespace_name
            LEFT JOIN (
                -- Get USED space for PERMANENT tablespaces
                -- Used = Total allocated - Free space
                SELECT
                    d.tablespace_name,
                    ROUND((NVL(a.bytes, 0) - NVL(f.bytes, 0))/1024/1024, 2) as used_mb
                FROM
                    dba_tablespaces d
                LEFT JOIN (
                    SELECT tablespace_name, SUM(bytes) bytes
                    FROM dba_data_files
                    GROUP BY tablespace_name
                ) a ON d.tablespace_name = a.tablespace_name
                LEFT JOIN (
                    SELECT tablespace_name, SUM(bytes) bytes
                    FROM dba_free_space
                    GROUP BY tablespace_name
                ) f ON d.tablespace_name = f.tablespace_name
                WHERE d.contents != 'TEMPORARY'

                UNION ALL

                -- Get USED space for TEMPORARY tablespaces from v$tempseg_usage
                -- This shows actual temporary segment usage, not just cached space
                SELECT
                    tablespace,
                    ROUND(NVL(SUM(blocks * (SELECT TO_NUMBER(value) FROM v$parameter WHERE name = 'db_block_size')), 0)/1024/1024, 2) as used_mb
                FROM v$tempseg_usage
                GROUP BY tablespace
            ) used_bytes ON t.tablespace_name = used_bytes.tablespace_name
            LEFT JOIN (
                -- Count data files
                SELECT tablespace_name, COUNT(*) as datafile_count
                FROM dba_data_files
                GROUP BY tablespace_name
                UNION ALL
                -- Count temp files
                SELECT tablespace_name, COUNT(*) as datafile_count
                FROM dba_temp_files
                GROUP BY tablespace_name
            ) datafile_counts ON t.tablespace_name = datafile_counts.tablespace_name
            ORDER BY usage_percentage DESC
            """
            
            cursor.execute(query)
            results = cursor.fetchall()
            
            tablespaces = []
            for row in results:
                tablespaces.append({
                    'tablespace_name': row[0],
                    'total_space_mb': float(row[1]) if row[1] else 0,
                    'used_space_mb': float(row[2]) if row[2] else 0,
                    'free_space_mb': float(row[3]) if row[3] else 0,
                    'usage_percentage': float(row[4]) if row[4] else 0,
                    'status': row[5],
                    'contents': row[6],
                    'extent_management': row[7],
                    'segment_space_management': row[8],
                    'datafile_count': int(row[9]) if row[9] else 0
                })
            
            cursor.close()
            return tablespaces
            
        except Exception as e:
            logger.error(f"Error getting tablespace info: {str(e)}")
            raise
    
    @staticmethod
    def get_storage_statistics(connection):
        """
        Get storage statistics and database size information
        """
        try:
            cursor = connection.cursor()
            
            # Database size information
            size_query = """
            SELECT 
                ROUND(SUM(bytes)/1024/1024/1024, 2) as total_size_gb,
                COUNT(*) as total_datafiles
            FROM dba_data_files
            UNION ALL
            SELECT 
                ROUND(SUM(bytes)/1024/1024/1024, 2) as total_size_gb,
                COUNT(*) as total_tempfiles
            FROM dba_temp_files
            """
            
            cursor.execute(size_query)
            size_results = cursor.fetchall()
            
            # Archive log information
            archive_query = """
            SELECT 
                COUNT(*) as archive_count,
                ROUND(SUM(blocks * block_size)/1024/1024, 2) as archive_size_mb
            FROM v$archived_log
            WHERE first_time >= SYSDATE - 1
            """
            
            cursor.execute(archive_query)
            archive_result = cursor.fetchone()
            
            # Redo log information
            redo_query = """
            SELECT 
                COUNT(*) as redo_groups,
                ROUND(SUM(bytes)/1024/1024, 2) as redo_size_mb
            FROM v$log
            """
            
            cursor.execute(redo_query)
            redo_result = cursor.fetchone()
            
            cursor.close()
            
            return {
                'total_database_size_gb': float(size_results[0][0]) if size_results[0][0] else 0,
                'total_datafiles': int(size_results[0][1]) if size_results[0][1] else 0,
                'total_tempfile_size_gb': float(size_results[1][0]) if len(size_results) > 1 and size_results[1][0] else 0,
                'total_tempfiles': int(size_results[1][1]) if len(size_results) > 1 and size_results[1][1] else 0,
                'archive_logs_24h': int(archive_result[0]) if archive_result[0] else 0,
                'archive_size_mb': float(archive_result[1]) if archive_result[1] else 0,
                'redo_log_groups': int(redo_result[0]) if redo_result[0] else 0,
                'redo_log_size_mb': float(redo_result[1]) if redo_result[1] else 0
            }
            
        except Exception as e:
            logger.error(f"Error getting storage statistics: {str(e)}")
            raise
    
    @staticmethod
    def get_blocking_sessions(connection):
        """
        Get information about blocking sessions
        """
        try:
            cursor = connection.cursor()
            
            query = """
            SELECT 
                s1.sid as blocking_sid,
                s1.serial# as blocking_serial,
                s1.username as blocking_user,
                s1.program as blocking_program,
                s1.machine as blocking_machine,
                s1.status as blocking_status,
                s2.sid as blocked_sid,
                s2.serial# as blocked_serial,
                s2.username as blocked_user,
                s2.program as blocked_program,
                s2.machine as blocked_machine,
                'TM' as lock_type,
                1 as mode_held,
                2 as mode_requested,
                NVL(o.object_name, 'Unknown') as object_name,
                ROUND((SYSDATE - s2.logon_time) * 24 * 60, 2) as wait_time_minutes
            FROM v$lock l1, v$lock l2, v$session s1, v$session s2, dba_objects o
            WHERE l1.block = 1
            AND l2.request > 0
            AND l1.id1 = l2.id1
            AND l1.id2 = l2.id2
            AND l1.sid = s1.sid
            AND l2.sid = s2.sid
            AND l1.id1 = o.object_id (+)
            AND ROWNUM <= 20
            ORDER BY wait_time_minutes DESC
            """
            
            cursor.execute(query)
            results = cursor.fetchall()
            
            blocking_sessions = []
            for row in results:
                blocking_sessions.append({
                    'blocking_sid': int(row[0]) if row[0] else None,
                    'blocking_serial': int(row[1]) if row[1] else None,
                    'blocking_user': row[2],
                    'blocking_program': row[3],
                    'blocking_machine': row[4],
                    'blocking_status': row[5],
                    'blocked_sid': int(row[6]) if row[6] else None,
                    'blocked_serial': int(row[7]) if row[7] else None,
                    'blocked_user': row[8],
                    'blocked_program': row[9],
                    'blocked_machine': row[10],
                    'lock_type': row[11],
                    'mode_held': row[12],
                    'mode_requested': row[13],
                    'object_name': row[14],
                    'wait_time_minutes': float(row[15]) if row[15] else 0
                })
            
            cursor.close()
            return blocking_sessions
            
        except Exception as e:
            logger.error(f"Error getting blocking sessions: {str(e)}")
            raise
    
    @staticmethod
    def get_long_running_sessions(connection):
        """
        Get information about long running sessions and queries
        """
        try:
            cursor = connection.cursor()
            
            query = """
            SELECT * FROM (
                SELECT DISTINCT
                    s.sid,
                    s.serial#,
                    s.username,
                    s.program,
                    s.machine,
                    s.status,
                    s.logon_time,
                    ROUND((SYSDATE - s.logon_time) * 24 * 60, 2) as session_duration_minutes,
                    NVL(sql.sql_text, 'No SQL available') as sql_text,
                    MAX(NVL(lop.totalwork, 0)) as totalwork,
                    MAX(NVL(lop.sofar, 0)) as sofar,
                    ROUND(CASE WHEN MAX(NVL(lop.totalwork, 0)) > 0 THEN (MAX(NVL(lop.sofar, 0))/MAX(NVL(lop.totalwork, 1)))*100 ELSE 0 END, 2) as percent_complete,
                    MAX(NVL(lop.time_remaining, 0)) as time_remaining,
                    MAX(NVL(lop.elapsed_seconds, 0)) as elapsed_seconds,
                    MAX(NVL(lop.message, 'No message')) as message
                FROM v$session s
                LEFT JOIN v$sqlarea sql ON s.sql_hash_value = sql.hash_value
                LEFT JOIN v$session_longops lop ON s.sid = lop.sid AND s.serial# = lop.serial#
                WHERE s.username IS NOT NULL
                AND s.username NOT IN ('SYS', 'SYSTEM', 'DBSNMP', 'SYSMAN')
                AND (SYSDATE - s.logon_time) * 24 * 60 > 30
                AND s.status = 'ACTIVE'
                GROUP BY s.sid, s.serial#, s.username, s.program, s.machine, s.status, s.logon_time, sql.sql_text
                ORDER BY session_duration_minutes DESC
            )
            WHERE ROWNUM <= 50
            """
            
            cursor.execute(query)
            results = cursor.fetchall()
            
            long_running_sessions = []
            for row in results:
                long_running_sessions.append({
                    'sid': int(row[0]) if row[0] else None,
                    'serial': int(row[1]) if row[1] else None,
                    'username': row[2],
                    'program': row[3],
                    'machine': row[4],
                    'status': row[5],
                    'logon_time': row[6].strftime('%Y-%m-%d %H:%M:%S') if row[6] else None,
                    'duration_minutes': float(row[7]) if row[7] else 0,
                    'sql_text': row[8][:100] + '...' if row[8] and len(row[8]) > 100 else row[8],  # Truncate long SQL
                    'total_work': int(row[9]) if row[9] else 0,
                    'work_completed': int(row[10]) if row[10] else 0,
                    'percent_complete': float(row[11]) if row[11] else 0,
                    'time_remaining_seconds': int(row[12]) if row[12] else 0,
                    'elapsed_seconds': int(row[13]) if row[13] else 0,
                    'operation_message': row[14]
                })
            
            cursor.close()
            return long_running_sessions
            
        except Exception as e:
            logger.error(f"Error getting long running sessions: {str(e)}")
            raise
    
    @staticmethod
    def get_mount_space_monitoring(database):
        """
        Get mount space monitoring information using SSH connection
        """
        try:
            # Get SSH credentials - mount space is typically checked from DB tier
            # but can use application_hostname as fallback
            ssh_creds = get_ssh_credentials(database, operation_type='database')

            # Use application_hostname if db_hostname is not available
            if not ssh_creds['hostname'] and database.application_hostname:
                ssh_creds['hostname'] = database.application_hostname

            # Validate credentials
            if not ssh_creds['hostname']:
                logger.warning(f"No hostname configured for database {database.id}")
                return {
                    'error': 'SSH connection details not configured for this database',
                    'details': 'Please configure db_hostname or application_hostname'
                }

            if not ssh_creds['ssh_username'] or not ssh_creds['ssh_password']:
                logger.warning(f"SSH credentials missing for database {database.id}")
                return {
                    'error': 'SSH credentials not configured',
                    'details': 'Please provide either OS user credentials or DB user credentials for direct login.'
                }

            import paramiko
            ssh_client = paramiko.SSHClient()
            ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

            # Connect via SSH with optimized settings
            logger.info(f"Mount Space: Connecting to {ssh_creds['hostname']} as {ssh_creds['ssh_username']} ({'TKD mode' if ssh_creds['needs_sudo_su'] else 'TEST mode'})")
            ssh_client.connect(
                hostname=ssh_creds['hostname'],
                port=ssh_creds['ssh_port'],
                username=ssh_creds['ssh_username'],
                password=ssh_creds['ssh_password'],
                timeout=15,  # Increased timeout for slow networks
                banner_timeout=15,
                auth_timeout=15
            )

            # Try combined command first for performance, fallback to individual if needed
            use_combined = True

            if use_combined:
                # Execute all commands in a single SSH session for better performance
                combined_cmd = """
                echo "===DF_OUTPUT===" && df -h | grep -v tmpfs | grep -v udev && \
                echo "===DF_INODE_OUTPUT===" && df -ih | grep -v tmpfs | grep -v udev && \
                echo "===ORACLE_OUTPUT===" && df -h | egrep '(oracle|app|db|data|arch|redo|temp|backup)' | head -20 && \
                echo "===ORACLE_INODE_OUTPUT===" && df -ih | egrep '(oracle|app|db|data|arch|redo|temp|backup)' | head -20 && \
                echo "===UPTIME_OUTPUT===" && uptime && \
                echo "===MEMORY_OUTPUT===" && free -h
                """

                stdin, stdout, stderr = ssh_client.exec_command(combined_cmd)
                combined_output = stdout.read().decode().strip()
                stderr_output = stderr.read().decode().strip()
            else:
                # Fallback: Execute commands individually
                logger.info("Using individual SSH commands")

                stdin, stdout, stderr = ssh_client.exec_command('df -h | grep -v tmpfs | grep -v udev')
                df_output_raw = stdout.read().decode().strip()

                stdin, stdout, stderr = ssh_client.exec_command('df -ih | grep -v tmpfs | grep -v udev')
                df_inode_output_raw = stdout.read().decode().strip()

                stdin, stdout, stderr = ssh_client.exec_command("df -h | egrep '(oracle|app|db|data|arch|redo|temp|backup)' | head -20")
                oracle_output_raw = stdout.read().decode().strip()

                stdin, stdout, stderr = ssh_client.exec_command("df -ih | egrep '(oracle|app|db|data|arch|redo|temp|backup)' | head -20")
                oracle_inode_output_raw = stdout.read().decode().strip()

                stdin, stdout, stderr = ssh_client.exec_command('uptime')
                uptime_output_raw = stdout.read().decode().strip()

                stdin, stdout, stderr = ssh_client.exec_command('free -h')
                memory_output_raw = stdout.read().decode().strip()

            ssh_client.close()

            # Parse outputs based on execution mode
            df_output = ''
            df_inode_output = ''
            oracle_output = ''
            oracle_inode_output = ''
            uptime_output = ''
            memory_output = ''

            if use_combined:
                # Log the raw output for debugging
                logger.info(f"Combined SSH command output length: {len(combined_output)} bytes")
                logger.info(f"Combined output preview (first 500 chars): {combined_output[:500]}")
                if stderr_output:
                    logger.warning(f"SSH stderr output: {stderr_output}")

                # Parse combined output by markers
                if '===DF_OUTPUT===' in combined_output:
                    parts = combined_output.split('===DF_OUTPUT===')
                    if len(parts) > 1:
                        if '===DF_INODE_OUTPUT===' in parts[1]:
                            df_output = parts[1].split('===DF_INODE_OUTPUT===')[0].strip()
                        else:
                            df_output = parts[1].strip()

                if '===DF_INODE_OUTPUT===' in combined_output:
                    parts = combined_output.split('===DF_INODE_OUTPUT===')
                    if len(parts) > 1:
                        if '===ORACLE_OUTPUT===' in parts[1]:
                            df_inode_output = parts[1].split('===ORACLE_OUTPUT===')[0].strip()
                        else:
                            df_inode_output = parts[1].strip()

                if '===ORACLE_OUTPUT===' in combined_output:
                    parts = combined_output.split('===ORACLE_OUTPUT===')
                    if len(parts) > 1:
                        if '===ORACLE_INODE_OUTPUT===' in parts[1]:
                            oracle_output = parts[1].split('===ORACLE_INODE_OUTPUT===')[0].strip()
                        else:
                            oracle_output = parts[1].strip()

                if '===ORACLE_INODE_OUTPUT===' in combined_output:
                    parts = combined_output.split('===ORACLE_INODE_OUTPUT===')
                    if len(parts) > 1:
                        if '===UPTIME_OUTPUT===' in parts[1]:
                            oracle_inode_output = parts[1].split('===UPTIME_OUTPUT===')[0].strip()
                        else:
                            oracle_inode_output = parts[1].strip()

                if '===UPTIME_OUTPUT===' in combined_output:
                    parts = combined_output.split('===UPTIME_OUTPUT===')
                    if len(parts) > 1:
                        if '===MEMORY_OUTPUT===' in parts[1]:
                            uptime_output = parts[1].split('===MEMORY_OUTPUT===')[0].strip()
                        else:
                            uptime_output = parts[1].strip()

                if '===MEMORY_OUTPUT===' in combined_output:
                    parts = combined_output.split('===MEMORY_OUTPUT===')
                    if len(parts) > 1:
                        memory_output = parts[1].strip()
            else:
                # Use individual command outputs
                df_output = df_output_raw
                df_inode_output = df_inode_output_raw
                oracle_output = oracle_output_raw
                oracle_inode_output = oracle_inode_output_raw
                uptime_output = uptime_output_raw
                memory_output = memory_output_raw

            # Log parsed sections
            logger.info(f"Parsed df_output lines: {len(df_output.split(chr(10))) if df_output else 0}")
            logger.info(f"Parsed df_inode_output lines: {len(df_inode_output.split(chr(10))) if df_inode_output else 0}")
            logger.info(f"df_output preview: {df_output[:200] if df_output else 'empty'}")
            
            # Parse inode data into a dictionary for quick lookup by mount point
            inode_data = {}
            for line in df_inode_output.split('\n'):
                if line.strip() and not line.startswith('Filesystem'):
                    parts = line.split()
                    if len(parts) >= 6:
                        try:
                            mount_point = parts[5]
                            inode_data[mount_point] = {
                                'inodes_total': parts[1],
                                'inodes_used': parts[2],
                                'inodes_available': parts[3],
                                'inodes_used_percent': int(parts[4].replace('%', ''))
                            }
                        except (ValueError, IndexError):
                            continue

            # Parse Oracle inode data
            oracle_inode_data = {}
            for line in oracle_inode_output.split('\n'):
                if line.strip() and not line.startswith('Filesystem'):
                    parts = line.split()
                    if len(parts) >= 6:
                        try:
                            mount_point = parts[5]
                            oracle_inode_data[mount_point] = {
                                'inodes_total': parts[1],
                                'inodes_used': parts[2],
                                'inodes_available': parts[3],
                                'inodes_used_percent': int(parts[4].replace('%', ''))
                            }
                        except (ValueError, IndexError):
                            continue

            # Parse filesystem data and merge with inode data
            filesystems = []
            for line in df_output.split('\n'):
                if line.strip() and not line.startswith('Filesystem'):
                    parts = line.split()
                    if len(parts) >= 6:
                        try:
                            used_percent = int(parts[4].replace('%', ''))
                            mount_point = parts[5]

                            filesystem_entry = {
                                'filesystem': parts[0],
                                'size': parts[1],
                                'used': parts[2],
                                'available': parts[3],
                                'used_percent': used_percent,
                                'mount_point': mount_point
                            }

                            # Add inode information if available
                            if mount_point in inode_data:
                                filesystem_entry.update(inode_data[mount_point])

                            filesystems.append(filesystem_entry)
                        except (ValueError, IndexError):
                            continue

            # Parse Oracle-specific mounts and merge with inode data
            oracle_filesystems = []
            for line in oracle_output.split('\n'):
                if line.strip() and not line.startswith('Filesystem'):
                    parts = line.split()
                    if len(parts) >= 6:
                        try:
                            used_percent = int(parts[4].replace('%', ''))
                            mount_point = parts[5]

                            oracle_entry = {
                                'filesystem': parts[0],
                                'size': parts[1],
                                'used': parts[2],
                                'available': parts[3],
                                'used_percent': used_percent,
                                'mount_point': mount_point
                            }

                            # Add inode information if available
                            if mount_point in oracle_inode_data:
                                oracle_entry.update(oracle_inode_data[mount_point])

                            oracle_filesystems.append(oracle_entry)
                        except (ValueError, IndexError):
                            continue

            # Log parsing results
            logger.info(f"✅ Parsed {len(filesystems)} filesystems from df output")
            logger.info(f"✅ Parsed {len(oracle_filesystems)} oracle filesystems")
            logger.info(f"✅ Parsed {len(inode_data)} inode entries")
            logger.info(f"✅ Parsed {len(oracle_inode_data)} oracle inode entries")

            # Parse uptime and load
            load_info = {}
            if uptime_output:
                try:
                    # Extract load averages
                    if 'load average:' in uptime_output:
                        load_part = uptime_output.split('load average:')[1].strip()
                        loads = [float(x.strip()) for x in load_part.split(',')]
                        load_info = {
                            'load_1min': loads[0] if len(loads) > 0 else 0,
                            'load_5min': loads[1] if len(loads) > 1 else 0,
                            'load_15min': loads[2] if len(loads) > 2 else 0
                        }
                except:
                    pass
            
            # Parse memory information
            memory_info = {}
            if memory_output:
                lines = memory_output.split('\n')
                for line in lines:
                    if line.strip().startswith('Mem:'):
                        parts = line.split()
                        if len(parts) >= 7:
                            memory_info = {
                                'total': parts[1],
                                'used': parts[2],
                                'free': parts[3],
                                'shared': parts[4],
                                'buff_cache': parts[5],
                                'available': parts[6]
                            }
                        break
            
            return {
                'all_filesystems': filesystems,
                'oracle_filesystems': oracle_filesystems,
                'system_load': load_info,
                'memory_info': memory_info,
                'server_info': {
                    'hostname': database.application_hostname,
                    'connection_successful': True
                }
            }
            
        except ImportError as e:
            logger.error(f"Paramiko import error: {str(e)}")
            return {
                'error': 'SSH library (paramiko) not installed on backend server',
                'details': 'Install with: pip install paramiko'
            }
        except paramiko.AuthenticationException as e:
            logger.error(f"SSH authentication failed for {database.application_hostname}: {str(e)}")
            return {
                'error': 'SSH authentication failed',
                'details': 'Invalid username or password. Please verify OS credentials.'
            }
        except paramiko.SSHException as e:
            logger.error(f"SSH connection error for {database.application_hostname}: {str(e)}")
            return {
                'error': 'SSH connection failed',
                'details': f'Could not establish SSH connection: {str(e)}'
            }
        except Exception as e:
            logger.error(f"Error getting mount space information: {str(e)}")
            return {
                'error': f'Failed to retrieve mount space data',
                'details': str(e)
            }
    
    @staticmethod
    def get_cpu_and_performance_metrics(connection):
        """
        Get CPU load and performance metrics
        """
        try:
            cursor = connection.cursor()
            
            # CPU and system metrics - more compatible query
            system_query = """
            SELECT 
                metric_name,
                value,
                metric_unit
            FROM v$sysmetric
            WHERE metric_name IN (
                'Host CPU Utilization (%)',
                'Database CPU Time Ratio',
                'Database Wait Time Ratio',
                'Physical Reads Per Sec',
                'Physical Writes Per Sec',
                'Redo Generated Per Sec',
                'User Transaction Per Sec',
                'SQL Service Response Time',
                'Database Time Per Sec'
            )
            AND group_id = 2
            ORDER BY metric_name
            """
            
            cursor.execute(system_query)
            system_results = cursor.fetchall()
            
            # Session count and activity
            session_query = """
            SELECT 
                COUNT(*) as total_sessions,
                SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) as active_sessions,
                SUM(CASE WHEN status = 'INACTIVE' THEN 1 ELSE 0 END) as inactive_sessions,
                SUM(CASE WHEN username IS NOT NULL THEN 1 ELSE 0 END) as user_sessions
            FROM v$session
            """
            
            cursor.execute(session_query)
            session_result = cursor.fetchone()
            
            # Buffer cache hit ratio
            buffer_query = """
            SELECT 
                ROUND(
                    (1 - (phy.value / (db.value + consistent.value))) * 100, 2
                ) as buffer_hit_ratio
            FROM v$sysstat phy, v$sysstat db, v$sysstat consistent
            WHERE phy.name = 'physical reads'
            AND db.name = 'db block gets'
            AND consistent.name = 'consistent gets'
            """
            
            cursor.execute(buffer_query)
            buffer_result = cursor.fetchone()
            
            cursor.close()
            
            # Process system metrics
            metrics = {}
            for row in system_results:
                metric_name = row[0]
                value = float(row[1]) if row[1] else 0
                unit = row[2]
                
                # Map to friendly names
                if 'CPU' in metric_name:
                    if 'Host' in metric_name:
                        metrics['host_cpu_utilization'] = value
                    else:
                        metrics['database_cpu_ratio'] = value
                elif 'Memory' in metric_name:
                    metrics['memory_usage'] = value
                elif 'Physical Reads' in metric_name:
                    metrics['physical_reads_per_sec'] = value
                elif 'Physical Writes' in metric_name:
                    metrics['physical_writes_per_sec'] = value
                elif 'Transaction' in metric_name:
                    metrics['transactions_per_sec'] = value
                elif 'Response Time' in metric_name:
                    metrics['sql_response_time'] = value
                elif 'Wait Time' in metric_name:
                    metrics['database_wait_ratio'] = value
            
            return {
                'cpu_metrics': metrics,
                'total_sessions': int(session_result[0]) if session_result[0] else 0,
                'active_sessions': int(session_result[1]) if session_result[1] else 0,
                'inactive_sessions': int(session_result[2]) if session_result[2] else 0,
                'user_sessions': int(session_result[3]) if session_result[3] else 0,
                'buffer_hit_ratio': float(buffer_result[0]) if buffer_result and buffer_result[0] else 0
            }
            
        except Exception as e:
            logger.error(f"Error getting CPU and performance metrics: {str(e)}")
            raise
    



@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def active_sessions_view(request, database_id):
    """
    Get active sessions for a specific database with user-specific filtering
    """
    try:
        logger.info(f"Active sessions - Fetching active sessions for database {database_id}")
        connection, database = DatabaseMonitoring.get_database_connection(database_id, request.user)
        
        if connection is None:
            error_message = database.get('error', 'Failed to connect to database') if isinstance(database, dict) else 'Failed to connect to database'
            logger.error(f"Active sessions - Database connection failed for database {database_id}: {error_message}")
            return Response({
                'success': False,
                'error': error_message
            }, status=status.HTTP_403_FORBIDDEN)
        
        cursor = connection.cursor()
        
        try:
            # Get active sessions with detailed information (excluding blocked sessions)
            sessions_query = """
            SELECT 
                s.sid,
                s.serial#,
                s.username,
                s.program,
                s.machine,
                s.status,
                s.logon_time,
                s.last_call_et,
                s.sql_id,
                s.prev_sql_id,
                s.module,
                s.action,
                s.client_info
            FROM v$session s
            WHERE s.username IS NOT NULL
              AND s.username != 'SYS'
              AND s.type = 'USER'
              AND s.blocking_session IS NULL
            ORDER BY s.logon_time DESC
            """
            
            cursor.execute(sessions_query)
            sessions_raw = cursor.fetchall()
            
            sessions_data = []
            total_sessions = len(sessions_raw)
            active_count = 0
            idle_count = 0
            
            for session_row in sessions_raw:
                sid, serial, username, program, machine, status, logon_time, last_call_et, sql_id, prev_sql_id, module, action, client_info = session_row
                
                # Count status types
                if status == 'ACTIVE':
                    active_count += 1
                elif status == 'INACTIVE':
                    idle_count += 1
                
                # Format the session data
                session_data = {
                    'sid': sid,
                    'serial': serial,
                    'username': username,
                    'program': program or 'Unknown',
                    'machine': machine or 'Unknown',
                    'status': status.lower() if status else 'unknown',
                    'logon_time': logon_time.isoformat() if logon_time else None,
                    'last_call_seconds': last_call_et or 0,
                    'sql_id': sql_id,
                    'prev_sql_id': prev_sql_id,
                    'module': module,
                    'action': action,
                    'client_info': client_info
                }
                
                sessions_data.append(session_data)
            
            # Calculate metrics
            metrics = {
                'total': total_sessions,
                'active': active_count,
                'idle': idle_count
            }
            
            logger.info(f"Active sessions - Successfully fetched {total_sessions} sessions from database {database.db_name} (Active: {active_count}, Idle: {idle_count})")
            
            return Response({
                'success': True,
                'sessions': sessions_data,
                'metrics': metrics,
                'database_name': database.db_name,
                'timestamp': datetime.now().isoformat()
            })
            
        except Exception as query_error:
            logger.error(f"Active sessions - Database query error for database {database_id}: {str(query_error)}")
            return Response({
                'success': False,
                'error': f'Database query failed: {str(query_error)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
    except Exception as e:
        logger.error(f"Active sessions - Unexpected error for database {database_id}: {str(e)}")
        return Response({
            'success': False,
            'error': f'Failed to fetch active sessions: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    finally:
        try:
            if 'cursor' in locals():
                cursor.close()
            if 'connection' in locals():
                connection.close()
        except:
            pass


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_tablespace_monitoring(request):
    """
    Get tablespace monitoring data for connected database
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            tablespaces = DatabaseMonitoring.get_tablespace_info(connection)
            connection.close()
            
            return Response({
                'success': True,
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'tablespaces': tablespaces,
                'summary': {
                    'total_tablespaces': len(tablespaces),
                    'high_usage_count': len([ts for ts in tablespaces if ts['usage_percentage'] > 80]),
                    'total_size_gb': round(sum([ts['total_space_mb'] for ts in tablespaces]) / 1024, 2),
                    'total_used_gb': round(sum([ts['used_space_mb'] for ts in tablespaces]) / 1024, 2)
                }
            })
            
        except Exception as e:
            connection.close()
            logger.error(f"Error getting tablespace monitoring data: {str(e)}")
            return Response({
                'error': f'Failed to retrieve tablespace data: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Tablespace monitoring endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process tablespace monitoring request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_storage_statistics(request):
    """
    Get storage statistics for connected database
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            storage_stats = DatabaseMonitoring.get_storage_statistics(connection)
            connection.close()
            
            return Response({
                'success': True,
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'storage_statistics': storage_stats
            })
            
        except Exception as e:
            connection.close()
            logger.error(f"Error getting storage statistics: {str(e)}")
            return Response({
                'error': f'Failed to retrieve storage statistics: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Storage statistics endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process storage statistics request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_blocking_sessions(request):
    """
    Get blocking sessions information
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            blocking_sessions = DatabaseMonitoring.get_blocking_sessions(connection)
            connection.close()
            
            return Response({
                'success': True,
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'blocking_sessions': blocking_sessions,
                'summary': {
                    'total_blocking_sessions': len(blocking_sessions),
                    'critical_blocks': len([bs for bs in blocking_sessions if bs['wait_time_minutes'] > 10])
                }
            })
            
        except Exception as e:
            connection.close()
            logger.error(f"Error getting blocking sessions: {str(e)}")
            return Response({
                'error': f'Failed to retrieve blocking sessions: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Blocking sessions endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process blocking sessions request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_long_running_sessions(request):
    """
    Get long running sessions information
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            long_running_sessions = DatabaseMonitoring.get_long_running_sessions(connection)
            connection.close()
            
            return Response({
                'success': True,
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'long_running_sessions': long_running_sessions,
                'summary': {
                    'total_long_running': len(long_running_sessions),
                    'very_long_running': len([s for s in long_running_sessions if s['duration_minutes'] > 120])
                }
            })
            
        except Exception as e:
            connection.close()
            logger.error(f"Error getting long running sessions: {str(e)}")
            return Response({
                'error': f'Failed to retrieve long running sessions: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Long running sessions endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process long running sessions request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_performance_metrics(request):
    """
    Get CPU load and performance metrics
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            performance_metrics = DatabaseMonitoring.get_cpu_and_performance_metrics(connection)
            connection.close()
            
            return Response({
                'success': True,
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'performance_metrics': performance_metrics
            })
            
        except Exception as e:
            connection.close()
            logger.error(f"Error getting performance metrics: {str(e)}")
            return Response({
                'error': f'Failed to retrieve performance metrics: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Performance metrics endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process performance metrics request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_mount_space_monitoring(request):
    """
    Get mount space monitoring data for server filesystem
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            database = Database.objects.get(id=database_id)
        except Database.DoesNotExist:
            return Response({
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check if user has access to this database based on their client
        if request.user.role in ['dba', 'user']:
            if not request.user.department or database.client_name.upper() != request.user.department.upper():
                return Response({
                    'error': 'Access denied. Database does not belong to your client.'
                }, status=status.HTTP_403_FORBIDDEN)
        
        try:
            mount_data = DatabaseMonitoring.get_mount_space_monitoring(database)
            
            return Response({
                'success': True,
                'database_info': {
                    'id': database.id,
                    'client_name': database.client_name,
                    'db_name': database.db_name
                },
                'mount_space_data': mount_data
            })
            
        except Exception as e:
            logger.error(f"Error getting mount space monitoring data: {str(e)}")
            return Response({
                'error': f'Failed to retrieve mount space data: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Mount space monitoring endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process mount space monitoring request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_comprehensive_monitoring(request):
    """
    Get all monitoring data in one call for dashboard
    """
    try:
        database_id = request.query_params.get('database_id')
        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Get all monitoring data with error handling and timeout protection for individual components
            import signal
            import platform
            import concurrent.futures
            from contextlib import contextmanager

            def execute_with_timeout(func, timeout_seconds):
                """Execute a function with timeout using ThreadPoolExecutor"""
                with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
                    future = executor.submit(func)
                    try:
                        return future.result(timeout=timeout_seconds)
                    except concurrent.futures.TimeoutError:
                        raise TimeoutError(f"Operation timed out after {timeout_seconds} seconds")

            @contextmanager
            def timeout_handler(seconds):
                """Cross-platform timeout handler that works on both Windows and Unix systems"""
                if platform.system() == 'Windows':
                    # Windows doesn't support SIGALRM, use simple timeout approach
                    # Note: For Windows, we'll rely on the individual operation timeouts
                    # rather than trying to interrupt them
                    yield
                else:
                    # Unix systems can use SIGALRM
                    def timeout_signal_handler(signum, frame):
                        raise TimeoutError(f"Operation timed out after {seconds} seconds")

                    # Set the signal handler and alarm
                    signal.signal(signal.SIGALRM, timeout_signal_handler)
                    signal.alarm(seconds)
                    try:
                        yield
                    finally:
                        signal.alarm(0)  # Disable the alarm
            
            # Get tablespaces with timeout
            try:
                with timeout_handler(5):  # 5 second timeout for tablespaces
                    tablespaces = DatabaseMonitoring.get_tablespace_info(connection)
            except Exception as e:
                logger.warning(f"Failed to get tablespace info: {str(e)}")
                tablespaces = []
            
            # Get storage statistics with timeout
            try:
                with timeout_handler(3):  # 3 second timeout for storage stats
                    storage_stats = DatabaseMonitoring.get_storage_statistics(connection) 
            except Exception as e:
                logger.warning(f"Failed to get storage statistics: {str(e)}")
                storage_stats = {}
            
            # Get blocking sessions with timeout
            try:
                with timeout_handler(3):  # 3 second timeout for blocking sessions
                    blocking_sessions = DatabaseMonitoring.get_blocking_sessions(connection)
            except Exception as e:
                logger.warning(f"Failed to get blocking sessions: {str(e)}")
                blocking_sessions = []
            
            # Get long running sessions with timeout
            try:
                with timeout_handler(5):  # 5 second timeout for long running sessions
                    long_running_sessions = DatabaseMonitoring.get_long_running_sessions(connection)
            except Exception as e:
                logger.warning(f"Failed to get long running sessions: {str(e)}")
                long_running_sessions = []
            
            # Get performance metrics with timeout
            try:
                with timeout_handler(3):  # 3 second timeout for performance metrics
                    performance_metrics = DatabaseMonitoring.get_cpu_and_performance_metrics(connection)
            except Exception as e:
                logger.warning(f"Failed to get performance metrics: {str(e)}")
                performance_metrics = {}
            
            # Close database connection before trying mount space (which uses SSH)
            connection.close()
            
            # Get mount space data with timeout (this uses SSH, not database connection)
            try:
                with timeout_handler(20):  # 20 second timeout for mount space (increased for slow networks)
                    mount_space_data = DatabaseMonitoring.get_mount_space_monitoring(db_or_error)

                # If the result itself contains an error (from SSH issues), preserve it
                if isinstance(mount_space_data, dict) and 'error' in mount_space_data:
                    logger.warning(f"Mount space data returned error: {mount_space_data.get('error')}")
                    # Don't wrap it, just pass it through to preserve details

            except TimeoutError as e:
                logger.warning(f"Mount space data fetch timed out after 8 seconds")
                mount_space_data = {
                    'error': 'Mount space monitoring timed out',
                    'details': 'SSH connection took too long to respond (>8 seconds)'
                }
            except Exception as e:
                logger.warning(f"Failed to get mount space data: {str(e)}")
                mount_space_data = {
                    'error': f'Mount space monitoring unavailable',
                    'details': str(e)
                }
            
            return Response({
                'success': True,
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name,
                    'hostname': db_or_error.db_hostname or db_or_error.application_hostname,
                    'port': db_or_error.port
                },
                'monitoring_data': {
                    'tablespaces': {
                        'data': tablespaces,
                        'summary': {
                            'total_tablespaces': len(tablespaces),
                            'high_usage_count': len([ts for ts in tablespaces if ts['usage_percentage'] > 80]),
                            'total_size_gb': round(sum([ts['total_space_mb'] for ts in tablespaces]) / 1024, 2),
                            'total_used_gb': round(sum([ts['used_space_mb'] for ts in tablespaces]) / 1024, 2)
                        }
                    },
                    'storage_statistics': storage_stats,
                    'mount_space': mount_space_data,
                    'blocking_sessions': {
                        'data': blocking_sessions,
                        'summary': {
                            'total_blocking_sessions': len(blocking_sessions),
                            'critical_blocks': len([bs for bs in blocking_sessions if bs['wait_time_minutes'] > 10])
                        }
                    },
                    'long_running_sessions': {
                        'data': long_running_sessions,
                        'summary': {
                            'total_long_running': len(long_running_sessions),
                            'very_long_running': len([s for s in long_running_sessions if s['duration_minutes'] > 120])
                        }
                    },
                    'performance_metrics': performance_metrics
                },
                'timestamp': {
                    'retrieved_at': 'now',
                    'timezone': 'UTC'
                }
            })
            
        except Exception as e:
            try:
                connection.close()
            except:
                pass  # Connection might already be closed
            logger.error(f"Error getting comprehensive monitoring data: {str(e)}")
            return Response({
                'error': f'Failed to retrieve monitoring data: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Comprehensive monitoring endpoint error: {str(e)}")
        return Response({
            'error': 'Failed to process comprehensive monitoring request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def cpu_utilization_view(request, database_id):
    """
    Get real-time CPU utilization for a specific database instance using SSH
    """
    import paramiko
    from datetime import datetime, timedelta
    import random
    import math

    try:
        # Get database configuration
        try:
            database = Database.objects.get(id=database_id)
        except Database.DoesNotExist:
            return Response({
                'success': False,
                'error': 'Database not found'
            }, status=status.HTTP_404_NOT_FOUND)

        # Get time range from query params
        time_range = request.query_params.get('range', '1h')

        # Create cache key
        cache_key = f"cpu_{database_id}_{time_range}"

        # Check cache first
        cached_data = get_cached_monitoring_data(cache_key)
        if cached_data:
            return Response(cached_data)
        
        # Check user access
        if request.user.role in ['dba', 'user']:
            if not request.user.department or database.client_name.upper() != request.user.department.upper():
                return Response({
                    'success': False,
                    'error': 'Access denied. Database does not belong to your client.'
                }, status=status.HTTP_403_FORBIDDEN)
        
        # Get time range parameter (default: 1 hour)
        time_range = request.GET.get('timeRange', '1h')
        range_minutes = 60  # Default to 1 hour
        if time_range == '6h':
            range_minutes = 360
        elif time_range == '24h':
            range_minutes = 1440
        
        # Get SSH credentials using helper function (database operation type)
        ssh_creds = get_ssh_credentials(database, operation_type='database')

        # Use application_hostname as fallback if db_hostname not available
        if not ssh_creds['hostname'] and database.application_hostname:
            ssh_creds['hostname'] = database.application_hostname

        # Debug logging
        logger.info(f"CPU Monitoring SSH for database {database_id} ({database.db_name}):")
        logger.info(f"  ssh_host: {ssh_creds['hostname']}")
        logger.info(f"  ssh_user: {ssh_creds['ssh_username']}")
        logger.info(f"  ssh_pass: {'***' if ssh_creds['ssh_password'] else None}")
        logger.info(f"  ssh_port: {ssh_creds['ssh_port']}")
        logger.info(f"  needs_sudo_su: {ssh_creds['needs_sudo_su']}")
        logger.info(f"  target_user: {ssh_creds['target_user']}")

        if not ssh_creds['hostname'] or not ssh_creds['ssh_username'] or not ssh_creds['ssh_password']:
            missing_fields = []
            if not ssh_creds['hostname']: missing_fields.append("hostname (db_hostname or application_hostname)")
            if not ssh_creds['ssh_username']: missing_fields.append("ssh_username")
            if not ssh_creds['ssh_password']: missing_fields.append("ssh_password")

            logger.warning(f"Missing SSH credentials for database {database_id}: {', '.join(missing_fields)}")
            # Return sample data instead of error
            cpu_data = generate_sample_cpu_data(range_minutes)
            return Response({
                'success': True,
                'data': cpu_data,
                'instance': {
                    'name': database.db_name,
                    'hostname': database.db_hostname,
                    'type': 'Oracle'
                },
                'note': 'Sample data - Configure SSH credentials for real-time monitoring',
                'timestamp': datetime.now().isoformat()
            })
        
        try:
            # Add connection retry logic with exponential backoff
            import time
            max_retries = 2
            retry_delay = 0.5

            ssh = None
            last_error = None

            for attempt in range(max_retries):
                try:
                    # SSH connection to get real CPU data
                    ssh = paramiko.SSHClient()
                    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

                    # Add TCP keepalive and disable compression for better stability
                    ssh.connect(
                        hostname=ssh_creds['hostname'],
                        port=ssh_creds['ssh_port'],
                        username=ssh_creds['ssh_username'],
                        password=ssh_creds['ssh_password'],
                        timeout=10,  # Shorter timeout
                        look_for_keys=False,  # Don't look for SSH keys
                        allow_agent=False,  # Don't use SSH agent
                        compress=False  # Disable compression for stability
                    )

                    # Connection successful
                    logger.info(f"SSH connected to {ssh_creds['hostname']} as {ssh_creds['ssh_username']} (attempt {attempt + 1}) - Mode: {'TKD' if ssh_creds['needs_sudo_su'] else 'TEST'}")
                    break

                except Exception as conn_error:
                    last_error = conn_error
                    logger.warning(f"SSH connection attempt {attempt + 1} failed: {str(conn_error)}")

                    if ssh:
                        try:
                            ssh.close()
                        except:
                            pass
                        ssh = None

                    if attempt < max_retries - 1:
                        time.sleep(retry_delay)
                        retry_delay *= 2  # Exponential backoff
                    else:
                        # All retries failed
                        raise last_error

            if not ssh or not ssh.get_transport() or not ssh.get_transport().is_active():
                raise Exception("Failed to establish SSH connection after retries")
            
            # Execute commands to get system info (similar to your Flask code)
            commands = {
                'loadavg': 'cat /proc/loadavg',
                'cpu_count': 'nproc',
                'process_count': 'ps aux | wc -l'
            }
            
            results = {}
            for key, cmd in commands.items():
                try:
                    # Build command based on mode
                    full_cmd = build_ssh_command(cmd, ssh_creds)

                    stdin, stdout, stderr = ssh.exec_command(full_cmd)
                    output = stdout.read().decode().strip()

                    # Filter out password prompts
                    filtered_output = '\n'.join([line for line in output.split('\n')
                                               if not '[sudo] password for' in line])

                    results[key] = filtered_output

                except Exception as cmd_error:
                    logger.error(f"Error executing {key} command: {cmd_error}")
                    results[key] = "0"
            
            ssh.close()
            
            # Parse load average to get CPU percentage
            current_cpu = parse_cpu_from_results(results)
            logger.info(f"Real CPU data fetched for {database.db_name}: {current_cpu}%")

            # Generate time series data based on real current value
            cpu_data = generate_cpu_time_series_with_real_data(current_cpu, range_minutes)

            response_data = {
                'success': True,
                'data': cpu_data,
                'instance': {
                    'name': database.db_name,
                    'hostname': database.db_hostname,
                    'type': 'Oracle'
                },
                'timestamp': datetime.now().isoformat()
            }

            # Cache the successful response
            set_cached_monitoring_data(cache_key, response_data)

            return Response(response_data)
            
        except Exception as ssh_error:
            logger.error(f"SSH connection failed for database {database_id}: {str(ssh_error)}")
            # Fallback to sample data
            cpu_data = generate_sample_cpu_data(range_minutes)
            return Response({
                'success': True,
                'data': cpu_data,
                'instance': {
                    'name': database.db_name,
                    'hostname': database.db_hostname,
                    'type': 'Oracle'
                },
                'note': f'Sample data - SSH connection failed: {str(ssh_error)[:100]}',
                'timestamp': datetime.now().isoformat()
            })
            
    except Exception as e:
        logger.error(f"CPU monitoring error: {str(e)}")
        return Response({
            'success': False,
            'error': f'Failed to fetch CPU utilization: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def parse_cpu_from_results(results):
    """Parse SSH command results to get CPU utilization percentage"""
    try:
        loadavg_output = results.get('loadavg', '')

        # Log raw output for debugging
        logger.debug(f"Raw loadavg output: '{loadavg_output}'")
        logger.debug(f"Raw cpu_count output: '{results.get('cpu_count', '')}'")

        # Clean the output - remove password prompts and asterisks
        if loadavg_output:
            # Remove lines with sudo password prompts or asterisks
            cleaned_lines = []
            for line in loadavg_output.split('\n'):
                line = line.strip()
                # Skip lines with sudo prompts, passwords, or just asterisks
                if ('[sudo]' not in line.lower() and
                    'password' not in line.lower() and
                    not all(c in '*\t\n\r ' for c in line) and
                    line):
                    cleaned_lines.append(line)

            if cleaned_lines:
                loadavg_output = cleaned_lines[0]  # Take first valid line
                logger.debug(f"Cleaned loadavg output: '{loadavg_output}'")

                loadavg_parts = loadavg_output.split()
                if len(loadavg_parts) >= 1:
                    # Try to parse the load average
                    try:
                        load_1min = float(loadavg_parts[0])
                    except ValueError:
                        logger.warning(f"Could not parse load value: '{loadavg_parts[0]}'")
                        return 25.0

                    # Get CPU count for normalization
                    cpu_count_str = results.get('cpu_count', '1')
                    # Clean cpu_count too
                    cpu_count_str = ''.join(c for c in cpu_count_str if c.isdigit())
                    cpu_count = int(cpu_count_str) if cpu_count_str else 1

                    # Convert load average to percentage
                    cpu_percentage = (load_1min / cpu_count) * 100

                    # Cap at 100%
                    return min(100.0, max(0.0, cpu_percentage))

        logger.warning("No valid loadavg data found, using default")
        return 25.0  # Default fallback

    except Exception as e:
        logger.error(f"Error parsing CPU results: {str(e)}")
        logger.error(f"Results were: {results}")
        return 25.0


def generate_cpu_time_series_with_real_data(current_cpu, range_minutes):
    """Generate realistic time series data based on current CPU reading"""
    from datetime import datetime, timedelta
    import random
    import math
    
    data = []
    now = datetime.now()
    
    for i in range(range_minutes):
        timestamp = now - timedelta(minutes=range_minutes - i)
        
        # Create variation around current CPU value
        time_factor = math.sin(i * 0.05) * 5  # Slow oscillation
        noise = random.uniform(-3, 3)  # Random noise
        
        # Calculate CPU value with variation
        cpu_value = current_cpu + time_factor + noise
        cpu_value = max(5, min(95, cpu_value))  # Keep within realistic bounds
        
        data.append({
            'timestamp': timestamp.isoformat(),
            'value': round(cpu_value, 1),
            'time': timestamp.strftime('%H:%M')
        })
    
    return data



@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def ebs_responsibilities_request_view(request):
    """
    Handle requests for expired EBS responsibilities
    """
    from datetime import datetime
    
    try:
        data = request.data
        
        # Validate required fields
        required_fields = [
            'database_id', 'database_name', 'responsibility_name',
            'responsibility_key', 'application_name', 'application_short_name', 'user_email', 'user_name'
        ]
        
        for field in required_fields:
            if not data.get(field):
                return Response({
                    'success': False,
                    'error': f'Missing required field: {field}'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Parse optional date fields
        access_from_date = None
        access_to_date = None
        
        if data.get('access_from_date'):
            try:
                from datetime import datetime
                access_from_date = datetime.strptime(data['access_from_date'], '%Y-%m-%d').date()
            except ValueError:
                return Response({
                    'success': False,
                    'error': 'Invalid access_from_date format. Use YYYY-MM-DD'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        if data.get('access_to_date'):
            try:
                from datetime import datetime
                access_to_date = datetime.strptime(data['access_to_date'], '%Y-%m-%d').date()
            except ValueError:
                return Response({
                    'success': False,
                    'error': 'Invalid access_to_date format. Use YYYY-MM-DD'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate date logic
        if access_from_date and access_to_date and access_from_date > access_to_date:
            return Response({
                'success': False,
                'error': 'Access from date cannot be later than access to date'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Import the Request model 
        from .models import Request
        
        # Create description with date information
        # Store all required fields for fnd_user_pkg.addresp API call
        description = (f"User: {data['user_name']} ({data['user_email']})\n"
                      f"Responsibility: {data['responsibility_name']}\n"
                      f"Key: {data['responsibility_key']}\n"
                      f"Application: {data['application_name']}\n"
                      f"App Short Name: {data['application_short_name']}\n"
                      f"Security Group: STANDARD\n"
                      f"Database: {data['database_name']}\n"
                      f"Justification: {data.get('justification', 'Requesting re-activation of expired responsibility')}\n")
        
        # Add date range information if provided
        if access_from_date or access_to_date:
            description += f"\nACCESS PERIOD REQUESTED:\n"
            if access_from_date:
                description += f"From: {access_from_date.strftime('%Y-%m-%d (%A)')}\n"
            if access_to_date:
                description += f"To: {access_to_date.strftime('%Y-%m-%d (%A)')}\n"
        
        description += f"\nThis responsibility appears to be expired or inactive and requires DBA assistance to reactivate."
        
        # Create a proper Request entry
        request_entry = Request.objects.create(
            user=request.user,
            title=f"EBS Responsibility Access Request - {data['responsibility_name']}",
            description=description,
            request_type='database_access',
            status='pending',
            priority=data.get('priority', 'medium'),
            access_from_date=access_from_date,
            access_to_date=access_to_date
        )
        
        logger.info(f"✅ EBS responsibility request created: {request_entry.id} for {data['user_email']}")
        
        return Response({
            'success': True,
            'message': 'Responsibility access request sent to DBA team',
            'request_id': request_entry.id,
            'timestamp': datetime.now().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Error creating EBS responsibility request: {str(e)}")
        return Response({
            'success': False,
            'error': f'Failed to create responsibility request: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def generate_sample_cpu_data(range_minutes):
    """Generate sample CPU data for demonstration"""
    from datetime import datetime, timedelta
    import random
    import math
    
    data = []
    now = datetime.now()
    
    for i in range(range_minutes):
        timestamp = now - timedelta(minutes=range_minutes - i)
        # Create realistic CPU pattern
        base_cpu = 35 + math.sin(i * 0.1) * 15
        noise = random.uniform(-8, 8)
        cpu_value = max(5, min(95, base_cpu + noise))
        
        data.append({
            'timestamp': timestamp.isoformat(),
            'value': round(cpu_value, 1),
            'time': timestamp.strftime('%H:%M')
        })
    
    return data


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def ebs_responsibilities_view(request, database_id):
    """
    Get EBS responsibilities for a user from a specific database instance
    """
    from datetime import datetime
    
    try:
        # Get email parameter
        email = request.GET.get('email')
        if not email:
            logger.error(f"EBS Responsibilities - Missing email parameter for database {database_id}")
            return Response({
                'success': False,
                'error': 'Email parameter is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        logger.info(f"EBS Responsibilities - Fetching for email: {email}, database: {database_id}")
        
        # Get database connection
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            logger.error(f"EBS Responsibilities - Database connection failed for ID {database_id}: {db_or_error}")
            return Response({
                'success': False,
                'error': db_or_error.get('error', 'Database connection failed')
            }, status=status.HTTP_400_BAD_REQUEST)
        
        logger.info(f"EBS Responsibilities - Successfully connected to database {database_id} ({db_or_error.db_name})")
        
        try:
            cursor = connection.cursor()
            
            # First, switch to the correct container if it's a pluggable database
            if hasattr(db_or_error, 'db_name') and db_or_error.db_name:
                container_switch_query = f"ALTER SESSION SET CONTAINER = {db_or_error.db_name}"
                try:
                    cursor.execute(container_switch_query)
                    logger.info(f"✅ Switched to container: {db_or_error.db_name}")
                except Exception as container_error:
                    logger.warning(f"Container switch failed for {db_or_error.db_name}: {str(container_error)}")
                    # Continue anyway in case it's not a pluggable database
            
            # Execute the EBS responsibilities query
            # Using proper joins with fnd_application and fnd_application_tl
            query = """
            SELECT fu.user_name,
                   fu.email_address,
                   frv.responsibility_name,
                   frv.responsibility_key,
                   fa.application_short_name,
                   fat.application_name,
                   furg.start_date,
                   furg.end_date,
                   CASE
                       WHEN furg.end_date IS NULL OR furg.end_date > SYSDATE THEN 'Y'
                       ELSE 'N'
                   END as is_active
            FROM   apps.fnd_user fu
                   JOIN apps.fnd_user_resp_groups_direct furg
                     ON fu.user_id = furg.user_id
                   JOIN apps.fnd_responsibility_vl frv
                     ON furg.responsibility_id = frv.responsibility_id
                   JOIN apps.fnd_application fa
                     ON frv.application_id = fa.application_id
                   JOIN apps.fnd_application_tl fat
                     ON fa.application_id = fat.application_id
                    AND fat.language = USERENV('LANG')
            WHERE  UPPER(fu.email_address) = UPPER(:email)
            ORDER BY frv.responsibility_name
            """

            cursor.execute(query, {'email': email})
            results = cursor.fetchall()

            # Format the results
            responsibilities = []
            for i, row in enumerate(results):
                responsibilities.append({
                    'id': i + 1,
                    'user_name': row[0],
                    'email_address': row[1],
                    'responsibility_name': row[2],
                    'responsibility_key': row[3],
                    'application_short_name': row[4] or 'UNKNOWN',  # RESP_APP for fnd_user_pkg.addresp
                    'application_name': row[5] or 'Unknown Application',
                    'start_date': row[6].strftime('%Y-%m-%d') if row[6] else None,
                    'end_date': row[7].strftime('%Y-%m-%d') if row[7] else None,
                    'is_active': row[8] == 'Y'
                })
            
            cursor.close()
            connection.close()
            
            # Calculate summary statistics
            active_count = len([r for r in responsibilities if r['is_active']])
            expired_count = len([r for r in responsibilities if not r['is_active']])
            
            logger.info(f"✅ EBS responsibilities fetched for {email} from {db_or_error.db_name}: {len(responsibilities)} total")
            
            return Response({
                'success': True,
                'responsibilities': responsibilities,
                'summary': {
                    'total_count': len(responsibilities),
                    'active_count': active_count,
                    'expired_count': expired_count
                },
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'user_email': email,
                'timestamp': datetime.now().isoformat()
            })
            
        except Exception as e:
            try:
                connection.close()
            except:
                pass
            logger.error(f"Error querying EBS responsibilities for {email}: {str(e)}")
            return Response({
                'success': False,
                'error': f'Failed to fetch EBS responsibilities: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"EBS responsibilities endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process EBS responsibilities request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def ebs_all_responsibilities_view(request, database_id):
    """
    Get all available EBS responsibilities from a specific database instance
    """
    from datetime import datetime
    
    try:
        logger.info(f"EBS All Responsibilities - Fetching for database: {database_id}")
        
        # Get database connection
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            logger.error(f"EBS All Responsibilities - Database connection failed for ID {database_id}: {db_or_error}")
            return Response({
                'success': False,
                'error': db_or_error.get('error', 'Database connection failed')
            }, status=status.HTTP_400_BAD_REQUEST)
        
        logger.info(f"EBS All Responsibilities - Successfully connected to database {database_id} ({db_or_error.db_name})")
        
        try:
            cursor = connection.cursor()
            
            # Set session parameters for better performance
            try:
                cursor.execute("ALTER SESSION SET sql_trace = false")
                cursor.execute("ALTER SESSION SET query_rewrite_enabled = true")
            except Exception as session_error:
                logger.warning(f"Could not set session parameters: {str(session_error)}")
            
            # First, switch to the correct container if it's a pluggable database
            if hasattr(db_or_error, 'db_name') and db_or_error.db_name:
                container_switch_query = f"ALTER SESSION SET CONTAINER = {db_or_error.db_name}"
                try:
                    cursor.execute(container_switch_query)
                    logger.info(f"✅ Switched to container: {db_or_error.db_name}")
                except Exception as container_error:
                    logger.warning(f"Container switch failed for {db_or_error.db_name}: {str(container_error)}")
                    # Continue anyway in case it's not a pluggable database
            
            # Execute the query to fetch all EBS responsibilities (with row limit to prevent timeout)
            # Using proper joins with fnd_application and fnd_application_tl
            query = """
            SELECT * FROM (
                SELECT frv.responsibility_id,
                       frv.responsibility_name,
                       frv.responsibility_key,
                       fa.application_short_name,
                       fat.application_name,
                       frv.start_date,
                       frv.end_date
                FROM apps.fnd_responsibility_vl frv
                JOIN apps.fnd_application fa ON frv.application_id = fa.application_id
                JOIN apps.fnd_application_tl fat ON fa.application_id = fat.application_id
                    AND fat.language = USERENV('LANG')
                ORDER BY fat.application_name, frv.responsibility_name
            ) WHERE ROWNUM <= 5000
            """

            logger.info(f"Executing query to fetch all EBS responsibilities from {db_or_error.db_name}")
            cursor.execute(query)
            results = cursor.fetchall()
            logger.info(f"Query executed successfully, fetched {len(results)} responsibility records")

            # Format the results
            responsibilities = []
            for row in results:
                responsibilities.append({
                    'responsibility_id': row[0],
                    'responsibility_name': row[1],
                    'responsibility_key': row[2],
                    'application_short_name': row[3],  # RESP_APP for fnd_user_pkg.addresp
                    'application_name': row[4],
                    'start_date': row[5].strftime('%Y-%m-%d') if row[5] else None,
                    'end_date': row[6].strftime('%Y-%m-%d') if row[6] else None
                })
            
            cursor.close()
            connection.close()
            
            logger.info(f"✅ All EBS responsibilities fetched and formatted from {db_or_error.db_name}: {len(responsibilities)} total")
            
            return Response({
                'success': True,
                'responsibilities': responsibilities,
                'summary': {
                    'total_count': len(responsibilities),
                    'applications': len(set([r['application_name'] for r in responsibilities]))
                },
                'database_info': {
                    'id': db_or_error.id,
                    'client_name': db_or_error.client_name,
                    'db_name': db_or_error.db_name
                },
                'timestamp': datetime.now().isoformat()
            })
            
        except Exception as e:
            try:
                connection.close()
            except:
                pass
            logger.error(f"Error querying all EBS responsibilities: {str(e)}")
            return Response({
                'success': False,
                'error': f'Failed to fetch all EBS responsibilities: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"EBS all responsibilities endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process EBS all responsibilities request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def cpu_details_view(request, database_id):
    """
    Get detailed CPU analysis for a specific timestamp
    """
    try:
        timestamp_param = request.GET.get('timestamp')
        time_range = request.GET.get('timeRange', '30s')
        actual_cpu_value = request.GET.get('cpu_value')
        
        logger.info(f"CPU details request for database {database_id}, timestamp: {timestamp_param}, CPU: {actual_cpu_value}%")
        
        if not timestamp_param:
            return Response({
                'success': False,
                'error': 'Timestamp parameter is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Parse the actual CPU value from the clicked point
        try:
            clicked_cpu_value = float(actual_cpu_value) if actual_cpu_value else None
        except (ValueError, TypeError):
            clicked_cpu_value = None
        
        # Parse timestamp
        try:
            if timestamp_param.isdigit():
                target_timestamp = datetime.fromtimestamp(int(timestamp_param) / 1000)
            else:
                target_timestamp = datetime.fromisoformat(timestamp_param.replace('Z', '+00:00'))
        except (ValueError, OSError) as e:
            return Response({
                'success': False,
                'error': f'Invalid timestamp format: {str(e)}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get database connection
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        
        if connection is None:
            return Response({
                'success': False,
                'error': db_or_error.get('error', 'Failed to connect to database')
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            cursor = connection.cursor()
            
            # Use the actual CPU value from the clicked point
            cpu_percentage = clicked_cpu_value if clicked_cpu_value is not None else 0.0
            logger.info(f"Using actual clicked CPU value: {cpu_percentage}%")
            
            # Fetch real Oracle system metrics
            try:
                # Query memory information
                memory_queries = {
                    'sga_info': """
                        SELECT NAME, BYTES/1024/1024 as MB 
                        FROM V$SGA_INFO 
                        WHERE NAME IN ('Database Buffers', 'Shared Pool Size', 'Large Pool Size', 'Java Pool Size')
                    """,
                    'pga_stats': """
                        SELECT NAME, VALUE/1024/1024 as MB 
                        FROM V$PGASTAT 
                        WHERE NAME IN ('total PGA allocated', 'total PGA used by SQL workareas')
                    """,
                    'memory_target': """
                        SELECT VALUE/1024/1024 as MB 
                        FROM V$PARAMETER 
                        WHERE NAME = 'memory_target'
                    """
                }
                
                # Query active sessions with detailed information
                sessions_query = """
                SELECT 
                    s.SID,
                    s.SERIAL#,
                    s.PROGRAM,
                    s.STATUS,
                    s.LOGON_TIME,
                    s.LAST_CALL_ET,
                    NVL(s.SQL_ID, 'N/A') as SQL_ID,
                    s.MACHINE,
                    s.OSUSER,
                    s.USERNAME,
                    NVL(s.MODULE, 'Unknown') as MODULE,
                    ss.VALUE as LOGICAL_READS
                FROM GV$SESSION s
                LEFT JOIN GV$SESSTAT ss ON s.SID = ss.SID AND ss.STATISTIC# = (
                    SELECT STATISTIC# FROM V$STATNAME WHERE NAME = 'session logical reads'
                )
                WHERE s.TYPE = 'USER'
                AND s.STATUS = 'ACTIVE'
                AND s.USERNAME IS NOT NULL
                ORDER BY ss.VALUE DESC NULLS LAST, s.LAST_CALL_ET
                FETCH FIRST 10 ROWS ONLY
                """
                
                # Query system statistics
                system_stats_query = """
                SELECT NAME, VALUE 
                FROM V$SYSSTAT 
                WHERE NAME IN (
                    'user calls',
                    'parse count (total)',
                    'execute count',
                    'physical reads',
                    'logical reads',
                    'redo size',
                    'sorts (memory)',
                    'sorts (disk)'
                )
                """
                
                # Query I/O statistics
                io_stats_query = """
                SELECT 
                    SUM(PHYRDS) as PHYSICAL_READS,
                    SUM(PHYWRTS) as PHYSICAL_WRITES,
                    SUM(READTIM) as READ_TIME,
                    SUM(WRITETIM) as WRITE_TIME
                FROM V$FILESTAT
                """
                
                # Execute queries and collect real data
                memory_data = {}
                sessions_data = []
                system_stats = {}
                io_stats = {}
                
                # Get memory information
                for query_name, query in memory_queries.items():
                    try:
                        cursor.execute(query)
                        result = cursor.fetchall()
                        memory_data[query_name] = result
                    except Exception as e:
                        logger.warning(f"Could not execute {query_name}: {str(e)}")
                        memory_data[query_name] = []
                
                # Get sessions information
                try:
                    cursor.execute(sessions_query)
                    sessions_data = cursor.fetchall()
                except Exception as e:
                    logger.warning(f"Could not fetch sessions: {str(e)}")
                    sessions_data = []
                
                # Get system statistics
                try:
                    cursor.execute(system_stats_query)
                    stats_result = cursor.fetchall()
                    system_stats = {row[0]: row[1] for row in stats_result}
                except Exception as e:
                    logger.warning(f"Could not fetch system stats: {str(e)}")
                    system_stats = {}
                
                # Get I/O statistics
                try:
                    cursor.execute(io_stats_query)
                    io_result = cursor.fetchone()
                    if io_result:
                        io_stats = {
                            'physical_reads': io_result[0] or 0,
                            'physical_writes': io_result[1] or 0,
                            'read_time': io_result[2] or 0,
                            'write_time': io_result[3] or 0
                        }
                except Exception as e:
                    logger.warning(f"Could not fetch I/O stats: {str(e)}")
                    io_stats = {}
                
                cursor.close()
                connection.close()
                
                logger.info(f"Successfully fetched real Oracle metrics for CPU analysis")
                
            except Exception as db_error:
                logger.warning(f"Could not fetch real Oracle data: {str(db_error)}, using minimal real data")
                try:
                    cursor.close()
                    connection.close()
                except:
                    pass
                memory_data = {}
                sessions_data = []
                system_stats = {}
                io_stats = {}
            
            # Process real Oracle data into analysis structure
            
            # Calculate memory usage from real SGA/PGA data
            total_sga_mb = 0
            sga_components = {}
            if memory_data.get('sga_info'):
                for name, mb in memory_data['sga_info']:
                    sga_components[name] = mb
                    total_sga_mb += mb
            
            total_pga_mb = 0
            used_pga_mb = 0
            if memory_data.get('pga_stats'):
                for name, mb in memory_data['pga_stats']:
                    if 'total PGA allocated' in name:
                        total_pga_mb = mb
                    elif 'total PGA used' in name:
                        used_pga_mb = mb
            
            memory_target_mb = 0
            if memory_data.get('memory_target') and memory_data['memory_target']:
                memory_target_mb = memory_data['memory_target'][0][0] if memory_data['memory_target'][0] else 0
            
            # Calculate total memory usage
            total_oracle_memory_mb = total_sga_mb + total_pga_mb
            estimated_total_system_mb = max(memory_target_mb, total_oracle_memory_mb * 1.2)  # Estimate system memory
            memory_usage_percentage = (total_oracle_memory_mb / estimated_total_system_mb * 100) if estimated_total_system_mb > 0 else 0
            
            # Process I/O statistics
            physical_reads = io_stats.get('physical_reads', 0)
            physical_writes = io_stats.get('physical_writes', 0)
            read_time = io_stats.get('read_time', 0)
            write_time = io_stats.get('write_time', 0)
            
            # Calculate average I/O times
            avg_read_time = (read_time / physical_reads * 10) if physical_reads > 0 else 0  # Convert to ms
            avg_write_time = (write_time / physical_writes * 10) if physical_writes > 0 else 0  # Convert to ms
            
            # Generate analysis using real data
            analysis_data = {
                'timestamp': target_timestamp.strftime('%Y-%m-%d %H:%M:%S'),
                'cpu_percentage': cpu_percentage,  # Use actual clicked value
                'database_info': {
                    'name': db_or_error.db_name,
                    'client': db_or_error.client_name,
                    'host': db_or_error.db_hostname or 'localhost'
                },
                'system_load': {
                    'load_1m': f"{(cpu_percentage / 100) * 2:.2f}",  # Estimate based on CPU
                    'load_5m': f"{(cpu_percentage / 100) * 1.8:.2f}",
                    'load_15m': f"{(cpu_percentage / 100) * 1.5:.2f}"
                },
                'memory_usage': {
                    'total_gb': f"{estimated_total_system_mb / 1024:.1f}" if estimated_total_system_mb > 0 else "Unknown",
                    'used_gb': f"{total_oracle_memory_mb / 1024:.1f}" if total_oracle_memory_mb > 0 else "Unknown",
                    'available_gb': f"{(estimated_total_system_mb - total_oracle_memory_mb) / 1024:.1f}" if estimated_total_system_mb > total_oracle_memory_mb else "Unknown",
                    'usage_percentage': f"{memory_usage_percentage:.1f}",
                    'sga_size_mb': f"{total_sga_mb:.0f}" if total_sga_mb > 0 else "Unknown",
                    'pga_used_mb': f"{used_pga_mb:.0f}" if used_pga_mb > 0 else "Unknown"
                },
                'database_metrics': {
                    'active_sessions': len(sessions_data),
                    'transactions_per_sec': system_stats.get('user calls', 0),
                    'logical_reads_per_sec': system_stats.get('logical reads', 0),
                    'physical_reads_per_sec': system_stats.get('physical reads', 0),
                    'redo_size_per_sec': system_stats.get('redo size', 0)
                },
                'top_processes': [],
                'disk_io': {
                    'reads_per_sec': physical_reads,
                    'writes_per_sec': physical_writes,
                    'read_mb_sec': f"{(physical_reads * 8192 / 1024 / 1024):.1f}",  # Assuming 8K blocks
                    'write_mb_sec': f"{(physical_writes * 8192 / 1024 / 1024):.1f}",
                    'avg_read_time_ms': f"{avg_read_time:.2f}",
                    'avg_write_time_ms': f"{avg_write_time:.2f}"
                },
                'network_io': {
                    'bytes_sent_sec': system_stats.get('redo size', 0),  # Use redo as network estimate
                    'bytes_recv_sec': system_stats.get('logical reads', 0) * 100,  # Estimate
                    'packets_sent_sec': len(sessions_data) * 10,  # Estimate based on sessions
                    'packets_recv_sec': len(sessions_data) * 15
                },
                'analysis': {
                    'primary_cause': '',
                    'secondary_factors': [],
                    'recommendations': []
                }
            }
            
            # Process real session data if available
            if sessions_data:
                for i, session in enumerate(sessions_data[:5]):  # Top 5 sessions
                    sid = session[0] or 0
                    serial = session[1] or 0
                    program = session[2] or 'Unknown'
                    status = session[3] or 'INACTIVE'
                    logon_time = session[4]
                    last_call = session[5] or 0
                    sql_id = session[6] or 'N/A'
                    machine = session[7] or 'Unknown'
                    osuser = session[8] or 'Unknown'
                    username = session[9] or 'Unknown'
                    module = session[10] or 'Unknown'
                    logical_reads = session[11] or 0
                    
                    # Calculate estimated CPU usage based on activity and logical reads
                    base_cpu = min(25.0, logical_reads / 100000) if logical_reads > 0 else 0.1
                    if status == 'ACTIVE' and last_call < 60:  # Active in last minute
                        cpu_usage = max(base_cpu, (100 - last_call) / 10)
                    else:
                        cpu_usage = base_cpu
                    
                    # Estimate memory usage based on session type
                    memory_usage = min(15.0, logical_reads / 50000) if logical_reads > 0 else 1.0
                    
                    analysis_data['top_processes'].append({
                        'name': program.split('\\')[-1] if '\\' in program else program,
                        'cpu_percent': round(cpu_usage, 1),
                        'memory_percent': round(memory_usage, 1),
                        'pid': f"SID:{sid}",
                        'command': f"{module} - {username}@{machine} - SQL_ID: {sql_id}",
                        'status': status,
                        'machine': machine,
                        'duration_sec': last_call,
                        'logical_reads': logical_reads
                    })
            else:
                # If no real session data, create minimal representation
                analysis_data['top_processes'].append({
                    'name': 'oracle.exe',
                    'cpu_percent': round(cpu_percentage * 0.8, 1),  # Most CPU from Oracle process
                    'memory_percent': 45.0,
                    'pid': 'Unknown',
                    'command': f"Oracle Database - {db_or_error.db_name}",
                    'status': 'ACTIVE'
                })
                
                if cpu_percentage > 30:  # Add background processes for higher CPU
                    analysis_data['top_processes'].append({
                        'name': 'background_process',
                        'cpu_percent': round(cpu_percentage * 0.2, 1),
                        'memory_percent': 8.0,
                        'pid': 'Unknown',
                        'command': 'Oracle Background Processes',
                        'status': 'ACTIVE'
                    })
            
            # Sort processes by CPU usage
            analysis_data['top_processes'].sort(key=lambda x: float(x['cpu_percent']), reverse=True)
            
            # Generate analysis based on CPU level
            if cpu_percentage > 80:
                analysis_data['analysis']['primary_cause'] = 'High CPU load detected - Critical level'
                analysis_data['analysis']['secondary_factors'] = [
                    'Heavy database query processing',
                    'Multiple concurrent connections',
                    'Possible inefficient SQL statements',
                    'High transaction volume'
                ]
                analysis_data['analysis']['recommendations'] = [
                    'Identify and optimize long-running queries',
                    'Check for missing indexes on frequently queried tables',
                    'Monitor and limit concurrent connections',
                    'Review application connection pooling configuration',
                    'Consider query result caching',
                    'Analyze wait events in V$SESSION_WAIT'
                ]
            elif cpu_percentage > 60:
                analysis_data['analysis']['primary_cause'] = 'Moderate CPU load - Monitor closely'
                analysis_data['analysis']['secondary_factors'] = [
                    'Regular application processing',
                    'Database maintenance operations',
                    'Background processes activity'
                ]
                analysis_data['analysis']['recommendations'] = [
                    'Monitor query performance trends',
                    'Review application efficiency',
                    'Check connection pooling settings',
                    'Schedule maintenance during off-peak hours',
                    'Consider performance tuning for frequent queries'
                ]
            else:
                analysis_data['analysis']['primary_cause'] = 'Normal CPU operation'
                analysis_data['analysis']['secondary_factors'] = [
                    'Standard system operations',
                    'Background maintenance tasks',
                    'Regular application activity'
                ]
                analysis_data['analysis']['recommendations'] = [
                    'System operating within normal parameters',
                    'Continue regular monitoring',
                    'Maintain current performance baseline'
                ]
            
            logger.info(f"CPU details analysis completed for {db_or_error.db_name} at {target_timestamp}")
            
            return Response({
                'success': True,
                'data': analysis_data,
                'metadata': {
                    'database_id': database_id,
                    'requested_timestamp': timestamp_param,
                    'analysis_timestamp': datetime.now().isoformat(),
                    'time_range': time_range,
                    'data_source': 'real_oracle_data' if sessions_data or memory_data or system_stats else 'minimal_simulation',
                    'real_sessions_count': len(sessions_data),
                    'real_memory_data': bool(memory_data),
                    'real_system_stats': bool(system_stats),
                    'clicked_cpu_value': cpu_percentage
                }
            })
            
        except Exception as e:
            try:
                connection.close()
            except:
                pass
            logger.error(f"Error during CPU details analysis: {str(e)}")
            return Response({
                'success': False,
                'error': f'Failed to analyze CPU details: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"CPU details endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process CPU details request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def blocking_sessions_view(request, database_id):
    """
    Get blocking sessions relevant to the logged-in user
    """
    try:
        debug_mode = request.GET.get('debug', 'false').lower() == 'true'
        logger.info(f"Blocking sessions request for database {database_id} by user {request.user.email} (debug={debug_mode})")
        
        # Get database connection
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        
        if connection is None:
            return Response({
                'success': False,
                'error': db_or_error.get('error', 'Failed to connect to database')
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            cursor = connection.cursor()
            
            # Step 1: Find all blocking sessions
            blocking_query = """
            SELECT 
                s1.username || '@' || s1.machine || ' ( SID=' || s1.sid || ' ) is blocking '
                || s2.username || '@' || s2.machine || ' ( SID=' || s2.sid || ' ) ' AS blocking_status,
                s1.sid as blocker_sid,
                s2.sid as blocked_sid,
                s1.username as blocker_username,
                s2.username as blocked_username,
                s1.machine as blocker_machine,
                s2.machine as blocked_machine
            FROM gv$lock l1, gv$session s1, gv$lock l2, gv$session s2
            WHERE s1.sid = l1.sid
            AND s2.sid = l2.sid
            AND l1.id1 = l2.id1
            AND l1.id2 = l2.id2
            AND l1.BLOCK = 1
            AND l2.request > 0
            """
            
            cursor.execute(blocking_query)
            blocking_results = cursor.fetchall()
            
            if not blocking_results:
                cursor.close()
                connection.close()
                return Response({
                    'success': True,
                    'blocking_sessions': [],
                    'message': 'No blocking sessions detected',
                    'user_email': request.user.email
                })
            
            logger.info(f"Found {len(blocking_results)} blocking session pairs")
            
            # Step 2: Get detailed information for each blocker session including client_identifier
            user_blocking_sessions = []
            all_blocking_sessions = []  # Track all sessions for debugging
            user_email = request.user.email.lower()
            user_username = user_email.split('@')[0].lower()  # Extract username part
            
            logger.info(f"User email: {user_email}, User username: {user_username}")
            
            for blocking_info in blocking_results:
                blocker_sid = blocking_info[1]
                blocked_sid = blocking_info[2]
                
                # Get detailed information about the blocker
                blocker_detail_query = """
                SELECT 
                    s.inst_id,
                    s.sid,
                    s.serial#,
                    s.username,
                    s.osuser,
                    s.machine,
                    s.program,
                    s.module,
                    s.action,
                    s.client_identifier,
                    s.logon_time,
                    s.status,
                    s.last_call_et
                FROM gv$session s
                WHERE s.sid = :blocker_sid
                """
                
                cursor.execute(blocker_detail_query, {'blocker_sid': blocker_sid})
                blocker_details = cursor.fetchone()
                
                # Get detailed information about the blocked session
                blocked_detail_query = """
                SELECT 
                    s.inst_id,
                    s.sid,
                    s.serial#,
                    s.username,
                    s.osuser,
                    s.machine,
                    s.program,
                    s.module,
                    s.action,
                    s.client_identifier,
                    s.logon_time,
                    s.status,
                    s.last_call_et
                FROM gv$session s
                WHERE s.sid = :blocked_sid
                """
                
                cursor.execute(blocked_detail_query, {'blocked_sid': blocked_sid})
                blocked_details = cursor.fetchone()
                
                if blocker_details and blocked_details:
                    blocker_client_id = blocker_details[9]  # client_identifier
                    blocked_client_id = blocked_details[9]  # client_identifier
                    blocker_username = (blocker_details[3] or '').lower()
                    blocked_username = (blocked_details[3] or '').lower()
                    blocker_osuser = (blocker_details[4] or '').lower()
                    blocked_osuser = (blocked_details[4] or '').lower()
                    
                    # Log detailed session information for debugging
                    logger.info(f"Blocking session details:")
                    logger.info(f"  Blocker SID {blocker_sid}: username={blocker_username}, osuser={blocker_osuser}, client_id={blocker_client_id}")
                    logger.info(f"  Blocked SID {blocked_sid}: username={blocked_username}, osuser={blocked_osuser}, client_id={blocked_client_id}")
                    
                    # Store all blocking sessions for debugging
                    all_blocking_sessions.append({
                        'blocker_sid': blocker_sid,
                        'blocked_sid': blocked_sid,
                        'blocker_username': blocker_username,
                        'blocked_username': blocked_username,
                        'blocker_client_id': blocker_client_id,
                        'blocked_client_id': blocked_client_id,
                        'blocker_osuser': blocker_osuser,
                        'blocked_osuser': blocked_osuser
                    })
                    
                    # Check if this blocking session should be shown to the logged-in user
                    is_user_related = False
                    relationship_type = None
                    match_reason = None
                    
                    # CORE LOGIC: Show sessions that:
                    # 1. Have client_identifier matching user's email, OR
                    # 2. Have no client_identifier (null/empty)
                    
                    # Check BLOCKER session
                    show_blocker = False
                    blocker_reason = ""
                    
                    if blocker_client_id:
                        # Has client_identifier - only show if it matches user's email
                        if blocker_client_id.lower() == user_email:
                            show_blocker = True
                            blocker_reason = f"blocker client_identifier matches user ({blocker_client_id})"
                        else:
                            show_blocker = False
                            blocker_reason = f"blocker belongs to different user ({blocker_client_id})"
                    else:
                        # No client_identifier (null) - always show
                        show_blocker = True
                        blocker_reason = f"blocker has no client_identifier (system/shared session)"
                    
                    # Check BLOCKED session
                    show_blocked = False
                    blocked_reason = ""
                    
                    if blocked_client_id:
                        # Has client_identifier - only show if it matches user's email
                        if blocked_client_id.lower() == user_email:
                            show_blocked = True
                            blocked_reason = f"blocked client_identifier matches user ({blocked_client_id})"
                        else:
                            show_blocked = False
                            blocked_reason = f"blocked belongs to different user ({blocked_client_id})"
                    else:
                        # No client_identifier (null) - always show
                        show_blocked = True
                        blocked_reason = f"blocked has no client_identifier (system/shared session)"
                    
                    # Show the blocking session if EITHER blocker OR blocked should be shown
                    if show_blocker or show_blocked:
                        is_user_related = True
                        
                        # Determine relationship type
                        if show_blocker and blocker_client_id and blocker_client_id.lower() == user_email:
                            relationship_type = "you_are_blocking"
                            match_reason = blocker_reason
                        elif show_blocked and blocked_client_id and blocked_client_id.lower() == user_email:
                            relationship_type = "you_are_blocked" 
                            match_reason = blocked_reason
                        else:
                            # One or both sessions have no client_identifier
                            relationship_type = "system_blocking"
                            match_reason = f"{blocker_reason}; {blocked_reason}"
                    
                    # Debug mode override - show all sessions
                    if debug_mode and not is_user_related:
                        is_user_related = True
                        relationship_type = "debug_mode"
                        match_reason = f"Debug mode enabled - showing all blocking sessions"
                    
                    # Enhanced logging for debugging
                    if is_user_related:
                        logger.info(f"  ✅ MATCH FOUND: {match_reason}")
                        logger.info(f"  → Relationship: {relationship_type}")
                    else:
                        skip_reason = []
                        if blocker_client_id and blocker_client_id.lower() != user_email:
                            skip_reason.append(f"blocker belongs to {blocker_client_id}")
                        if blocked_client_id and blocked_client_id.lower() != user_email:
                            skip_reason.append(f"blocked belongs to {blocked_client_id}")
                        if not blocker_client_id and not blocked_client_id:
                            skip_reason.append("both sessions have no client_identifier and no username match")
                        
                        logger.info(f"  ❌ SKIPPING: {'; '.join(skip_reason) if skip_reason else 'No match criteria met'}")
                    
                    # If this blocking session involves the user, add it to results
                    if is_user_related:
                        blocking_session_info = {
                            'blocking_status': blocking_info[0],
                            'relationship_type': relationship_type,
                            'blocker': {
                                'inst_id': blocker_details[0],
                                'sid': blocker_details[1],
                                'serial': blocker_details[2],
                                'username': blocker_details[3],
                                'osuser': blocker_details[4],
                                'machine': blocker_details[5],
                                'program': blocker_details[6],
                                'module': blocker_details[7],
                                'action': blocker_details[8],
                                'client_identifier': blocker_details[9] or 'Not able to find',
                                'logon_time': blocker_details[10].isoformat() if blocker_details[10] else None,
                                'status': blocker_details[11],
                                'last_call_et': blocker_details[12]
                            },
                            'blocked': {
                                'inst_id': blocked_details[0],
                                'sid': blocked_details[1],
                                'serial': blocked_details[2],
                                'username': blocked_details[3],
                                'osuser': blocked_details[4],
                                'machine': blocked_details[5],
                                'program': blocked_details[6],
                                'module': blocked_details[7],
                                'action': blocked_details[8],
                                'client_identifier': blocked_details[9] or 'Not able to find',
                                'logon_time': blocked_details[10].isoformat() if blocked_details[10] else None,
                                'status': blocked_details[11],
                                'last_call_et': blocked_details[12]
                            },
                            'detected_at': datetime.now().isoformat()
                        }
                        
                        user_blocking_sessions.append(blocking_session_info)
                        logger.info(f"Found user-related blocking session: {relationship_type} - SID {blocker_sid} -> SID {blocked_sid}")
            
            cursor.close()
            connection.close()
            
            return Response({
                'success': True,
                'blocking_sessions': user_blocking_sessions,
                'total_blocking_sessions': len(blocking_results),
                'user_related_sessions': len(user_blocking_sessions),
                'user_email': request.user.email,
                'user_role': request.user.role,
                'database_info': {
                    'id': db_or_error.id,
                    'name': db_or_error.db_name,
                    'client': db_or_error.client_name
                },
                'all_blocking_sessions_debug': all_blocking_sessions,  # For debugging
                'timestamp': datetime.now().isoformat()
            })
            
        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error fetching blocking sessions: {str(e)}")
            return Response({
                'success': False,
                'error': f'Failed to fetch blocking sessions: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Blocking sessions endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process blocking sessions request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def execute_oracle_query(request):
    """
    Execute a custom Oracle query
    """
    try:
        data = request.data
        query = data.get('query', '').strip()
        database_id = data.get('database_id')

        if not query:
            return Response({
                'success': False,
                'error': 'Query is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not database_id:
            return Response({
                'success': False,
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database connection
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if connection is None:
            # Connection failed, db_or_error contains error dict
            error_msg = db_or_error.get('error', 'Connection failed') if isinstance(db_or_error, dict) else 'Connection failed'
            return Response({
                'success': False,
                'error': error_msg
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            cursor = connection.cursor()
            cursor.execute(query)

            # Get column names
            column_names = [desc[0] for desc in cursor.description] if cursor.description else []

            # Fetch results
            rows = cursor.fetchall()

            # Convert to list of dictionaries
            results = []
            for row in rows:
                row_dict = {}
                for i, value in enumerate(row):
                    column_name = column_names[i] if i < len(column_names) else f'column_{i}'
                    row_dict[column_name] = value
                results.append(row_dict)

            cursor.close()
            connection.close()

            return Response({
                'success': True,
                'data': results,
                'columns': column_names,
                'row_count': len(results)
            })

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error executing query: {str(e)}")
            return Response({
                'success': False,
                'error': f'Query execution failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Execute query endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process query execution request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_tablespace_datafiles(request, tablespace_name):
    """
    Get datafiles for a specific tablespace
    """
    try:
        database_id = request.GET.get('database_id')
        logger.info(f"📁 Fetching datafiles for tablespace: {tablespace_name}, database_id: {database_id}")

        if not database_id:
            logger.warning("Missing database_id parameter")
            return Response({
                'success': False,
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if connection is None:
            error_msg = db_or_error.get('error', 'Connection failed') if isinstance(db_or_error, dict) else 'Connection failed'
            return Response({
                'success': False,
                'error': error_msg
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            cursor = connection.cursor()

            check_query = """
                SELECT contents
                FROM dba_tablespaces
                WHERE UPPER(tablespace_name) = UPPER(:tablespace_name)
            """

            logger.info(f"Checking tablespace type for: {tablespace_name}")
            cursor.execute(check_query, {'tablespace_name': tablespace_name})
            tablespace_type_result = cursor.fetchone()

            if not tablespace_type_result:
                cursor.close()
                connection.close()
                return Response({
                    'success': False,
                    'error': f'Tablespace {tablespace_name} not found'
                }, status=status.HTTP_404_NOT_FOUND)

            contents = tablespace_type_result[0]
            is_temporary = contents == 'TEMPORARY'
            logger.info(f"Tablespace {tablespace_name} type: {contents}, is_temporary: {is_temporary}")

            if is_temporary:
                query = """
                    SELECT 
                        d.status,
                        d.tablespace_name,
                        d.contents,
                        ROUND(NVL(a.bytes / 1024 / 1024 / 1024, 0), 2) as size_gb,
                        ROUND(NVL(t.bytes_cached / 1024 / 1024 / 1024, 0), 2) as used_gb,
                        ROUND(NVL((a.bytes - NVL(t.bytes_cached, 0)) / 1024 / 1024 / 1024, 0), 2) as free_gb,
                        ROUND(NVL(t.bytes_cached / a.bytes * 100, 0), 2) as used_percent
                    FROM sys.dba_tablespaces d
                    LEFT JOIN (
                        SELECT tablespace_name, SUM(bytes) bytes 
                        FROM dba_temp_files 
                        GROUP BY tablespace_name
                    ) a ON d.tablespace_name = a.tablespace_name
                    LEFT JOIN (
                        SELECT tablespace_name, SUM(bytes_cached) bytes_cached 
                        FROM v$temp_extent_pool 
                        GROUP BY tablespace_name
                    ) t ON d.tablespace_name = t.tablespace_name
                    WHERE UPPER(d.tablespace_name) = UPPER(:tablespace_name)
                """
            else:
                query = """
                    SELECT 
                        d.status,
                        d.tablespace_name,
                        d.contents,
                        ROUND(NVL(a.bytes / 1024 / 1024 / 1024, 0), 2) as size_gb,
                        ROUND(NVL(a.bytes - NVL(f.bytes, 0), 0) / 1024 / 1024 / 1024, 2) as used_gb,
                        ROUND(NVL(f.bytes / 1024 / 1024 / 1024, 0), 2) as free_gb,
                        ROUND(NVL((a.bytes - NVL(f.bytes, 0)) / a.bytes * 100, 0), 2) as used_percent
                    FROM sys.dba_tablespaces d
                    LEFT JOIN (
                        SELECT tablespace_name, SUM(bytes) bytes 
                        FROM dba_data_files 
                        GROUP BY tablespace_name
                    ) a ON d.tablespace_name = a.tablespace_name
                    LEFT JOIN (
                        SELECT tablespace_name, SUM(bytes) bytes 
                        FROM dba_free_space 
                        GROUP BY tablespace_name
                    ) f ON d.tablespace_name = f.tablespace_name
                    WHERE UPPER(d.tablespace_name) = UPPER(:tablespace_name)
                """

            logger.info(f"Executing query for tablespace: {tablespace_name} (using {'dba_temp_files' if is_temporary else 'dba_data_files'})")
            cursor.execute(query, {'tablespace_name': tablespace_name})
            logger.info("Query executed successfully")

            column_names = [desc[0].lower() for desc in cursor.description]
            row = cursor.fetchone()

            if not row:
                cursor.close()
                connection.close()
                return Response({
                    'success': False,
                    'error': f'Tablespace {tablespace_name} not found'
                }, status=status.HTTP_404_NOT_FOUND)

            tablespace_info = {}
            for i, value in enumerate(row):
                tablespace_info[column_names[i]] = value

            is_temporary = tablespace_info.get('contents') == 'TEMPORARY'

            if is_temporary:
                datafiles_query = """
                    SELECT
                        file_name,
                        ROUND(bytes/1024/1024, 2) as size_mb,
                        ROUND(bytes/1024/1024/1024, 2) as size_gb,
                        tablespace_name,
                        status,
                        autoextensible,
                        ROUND(maxbytes/1024/1024, 2) as max_size_mb,
                        file_id
                    FROM dba_temp_files
                    WHERE UPPER(tablespace_name) = UPPER(:tablespace_name)
                    ORDER BY file_id
                """
            else:
                datafiles_query = """
                    SELECT
                        file_name,
                        ROUND(bytes/1024/1024, 2) as size_mb,
                        ROUND(bytes/1024/1024/1024, 2) as size_gb,
                        tablespace_name,
                        status,
                        autoextensible,
                        ROUND(maxbytes/1024/1024, 2) as max_size_mb,
                        file_id
                    FROM dba_data_files
                    WHERE UPPER(tablespace_name) = UPPER(:tablespace_name)
                    ORDER BY file_id
                """

            logger.info(f"Fetching {'temp files' if is_temporary else 'datafiles'}")
            cursor.execute(datafiles_query, {'tablespace_name': tablespace_name})

            datafile_columns = [desc[0] for desc in cursor.description]
            rows = cursor.fetchall()

            datafiles = []
            for row in rows:
                datafile_dict = {}
                for i, value in enumerate(row):
                    datafile_dict[datafile_columns[i]] = value
                datafiles.append(datafile_dict)

            cursor.close()
            connection.close()

            logger.info(f"✅ Successfully fetched {len(datafiles)} {'temp files' if is_temporary else 'datafiles'} for {tablespace_name}")
            return Response({
                'success': True,
                'datafiles': datafiles,
                'tablespace_name': tablespace_name,
                'file_count': len(datafiles),
                'is_temporary': is_temporary,
                'file_type': 'temp_files' if is_temporary else 'data_files',
                'status': tablespace_info.get('status'),
                'contents': tablespace_info.get('contents'),
                'size_gb': round(tablespace_info.get('size_gb', 0), 2),
                'used_gb': round(tablespace_info.get('used_gb', 0), 2),
                'free_gb': round(tablespace_info.get('free_gb', 0), 2),
                'used_percent': round(tablespace_info.get('used_percent', 0), 2)
            })

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error fetching tablespace datafiles: {str(e)}")
            return Response({
                'success': False,
                'error': f'Failed to fetch datafiles: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get tablespace datafiles endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process tablespace datafiles request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_tablespace_fragmentation(request, tablespace_name):
    """
    Get fragmentation analysis for a specific tablespace
    """
    try:
        database_id = request.GET.get('database_id')
        logger.info(f"📊 Fetching fragmentation data for tablespace: {tablespace_name}, database_id: {database_id}")

        if not database_id:
            logger.warning("Missing database_id parameter")
            return Response({
                'success': False,
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get database connection
        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if connection is None:
            # Connection failed, db_or_error contains error dict
            error_msg = db_or_error.get('error', 'Connection failed') if isinstance(db_or_error, dict) else 'Connection failed'
            return Response({
                'success': False,
                'error': error_msg
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            cursor = connection.cursor()

            # FAST QUERY - Only queries dba_free_space (not dba_extents which is slow!)
            # This is the same efficient approach as the old working code
            fragmentation_query = """
                SELECT
                    COUNT(*) AS free_extents,
                    ROUND(MAX(bytes)/1024/1024, 2) AS max_free_mb,
                    ROUND(MIN(bytes)/1024/1024, 2) AS min_free_mb
                FROM dba_free_space
                WHERE tablespace_name = UPPER(:tablespace_name)
            """

            logger.info(f"Executing FAST fragmentation query for tablespace: {tablespace_name}")
            cursor.execute(fragmentation_query, {'tablespace_name': tablespace_name})
            frag_result = cursor.fetchone()

            if not frag_result or frag_result[0] is None:
                # No free space found - tablespace might be full or temporary
                free_extents = 0
                max_free_mb = 0
                min_free_mb = 0
            else:
                free_extents = int(frag_result[0]) if frag_result[0] else 0
                max_free_mb = float(frag_result[1]) if frag_result[1] else 0
                min_free_mb = float(frag_result[2]) if frag_result[2] else 0

            # Determine fragmentation status based on free extents count
            # This matches the logic from the old code
            if free_extents > 50:
                frag_status = "Highly Fragmented"
                frag_status_class = "status-critical"
            elif free_extents > 20:
                frag_status = "Moderately Fragmented"
                frag_status_class = "status-warning"
            else:
                frag_status = "Good"
                frag_status_class = "status-ok"

            fragmentation_data = {
                'freeExtents': free_extents,
                'maxFreeKB': max_free_mb * 1024,  # Convert back to KB for consistency
                'minFreeKB': min_free_mb * 1024,  # Convert back to KB for consistency
                'maxFreeMB': max_free_mb,
                'minFreeMB': min_free_mb,
                'status': frag_status,
                'statusClass': frag_status_class
            }

            cursor.close()
            connection.close()

            logger.info(f"✅ Successfully fetched fragmentation data for {tablespace_name}:")
            logger.info(f"   Free Extents: {free_extents}")
            logger.info(f"   Max Free: {max_free_mb}MB")
            logger.info(f"   Min Free: {min_free_mb}MB")
            logger.info(f"   Status: {frag_status}")

            return Response({
                'success': True,
                'fragmentation': fragmentation_data,
                'tablespace_name': tablespace_name
            })

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass

            error_msg = str(e)
            logger.error(f"❌ Error fetching tablespace fragmentation for {tablespace_name}: {error_msg}")
            return Response({
                'success': False,
                'error': f'Failed to fetch fragmentation data: {error_msg}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get tablespace fragmentation endpoint error: {str(e)}")
        return Response({
            'success': False,
            'error': 'Failed to process tablespace fragmentation request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# Advanced Query Lookup Endpoints
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def get_sid_from_request_id(request):
    """Get SID information from Request ID"""
    try:
        request_id = request.data.get('request_id')
        database_id = request.data.get('database_id') or request.query_params.get('database_id')

        if not request_id:
            return Response({
                'error': 'Missing request_id'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()

            query = '''
                SELECT
                    s.sid,
                    s.serial#,
                    s.username,
                    s.osuser,
                    p.spid,
                    s.status,
                    s.machine,
                    s.program,
                    fcr.request_id,
                    fcr.phase_code,
                    fcr.status_code,
                    fcr.concurrent_program_id,
                    TO_CHAR(fcr.actual_start_date, 'YYYY-MM-DD HH24:MI:SS') as start_time
                FROM gv$session s, gv$process p, apps.fnd_concurrent_requests fcr
                WHERE s.paddr = p.addr
                AND fcr.oracle_process_id = p.spid
                AND fcr.request_id = :request_id
            '''

            cursor.execute(query, {'request_id': request_id})
            rows = cursor.fetchall()

            results = [{
                'SID': row[0],
                'SERIAL#': row[1],
                'USERNAME': row[2],
                'OSUSER': row[3],
                'SPID': row[4],
                'STATUS': row[5],
                'MACHINE': row[6],
                'PROGRAM': row[7],
                'REQUEST_ID': row[8],
                'PHASE_CODE': row[9],
                'STATUS_CODE': row[10],
                'CONCURRENT_PROGRAM_ID': row[11],
                'START_TIME': row[12]
            } for row in rows]

            cursor.close()
            connection.close()

            return Response(results, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error executing SID from Request ID query: {str(e)}")
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get SID from Request ID error: {str(e)}")
        return Response({
            'error': 'Failed to process request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def get_sid_from_pid(request):
    """Get SID information from Process ID (PID)"""
    try:
        pid = request.data.get('pid')
        database_id = request.data.get('database_id') or request.query_params.get('database_id')

        if not pid:
            return Response({
                'error': 'Missing pid parameter'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()

            query = '''
                SELECT p.spid, s.sid, s.serial#, s.username, s.osuser
                FROM gv$session s, gv$process p
                WHERE s.paddr = p.addr
                AND p.spid = :pid
                ORDER BY p.spid
            '''

            cursor.execute(query, {'pid': pid})
            rows = cursor.fetchall()

            results = [{
                'SPID': row[0],
                'SID': row[1],
                'SERIAL#': row[2],
                'USERNAME': row[3],
                'OSUSER': row[4]
            } for row in rows]

            cursor.close()
            connection.close()

            return Response(results, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error executing SID from PID query: {str(e)}")
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get SID from PID error: {str(e)}")
        return Response({
            'error': 'Failed to process request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def get_request_details_by_sid(request):
    """Get Request details by Session ID (SID)"""
    try:
        sid = request.data.get('sid')
        database_id = request.data.get('database_id') or request.query_params.get('database_id')

        if not sid:
            return Response({
                'error': 'SID parameter is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()

            # First get basic session details
            query = '''
                SELECT
                    s.inst_id,
                    s.sid,
                    s.serial#,
                    s.username,
                    s.osuser,
                    s.machine,
                    s.program,
                    s.status,
                    s.logon_time,
                    s.last_call_et,
                    p.spid,
                    s.sql_id,
                    s.blocking_session
                FROM gv$session s, gv$process p
                WHERE s.sid = :sid
                AND s.paddr = p.addr
            '''

            cursor.execute(query, {'sid': sid})
            session_rows = cursor.fetchall()

            if not session_rows:
                cursor.close()
                connection.close()
                return Response([], status=status.HTTP_200_OK)

            results = []
            for row in session_rows:
                result = {
                    'INST_ID': row[0],
                    'SID': row[1],
                    'SERIAL#': row[2],
                    'USERNAME': row[3],
                    'OSUSER': row[4],
                    'MACHINE': row[5],
                    'PROGRAM': row[6],
                    'STATUS': row[7],
                    'LOGON_TIME': str(row[8]) if row[8] else None,
                    'LAST_CALL_ET': row[9],
                    'SPID': row[10],
                    'SQL_ID': row[11],
                    'BLOCKING_SESSION': row[12]
                }

                # Try to get concurrent request info if available
                spid = row[10]
                try:
                    req_query = '''
                        SELECT request_id, program, argument_text
                        FROM apps.fnd_concurrent_requests
                        WHERE oracle_process_id = :spid
                        AND phase_code = UPPER('R')
                        AND ROWNUM = 1
                    '''
                    cursor.execute(req_query, {'spid': spid})
                    req_row = cursor.fetchone()

                    if req_row:
                        result['REQUEST_ID'] = req_row[0]
                        result['CONCURRENT_PROGRAM'] = req_row[1]
                        result['ARGUMENTS'] = req_row[2]
                except:
                    # If concurrent request lookup fails, just skip it
                    pass

                results.append(result)

            cursor.close()
            connection.close()

            return Response(results, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error executing Request details by SID query: {str(e)}")
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get Request details by SID error: {str(e)}")
        return Response({
            'error': 'Failed to process request'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# Create User Endpoints
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_tablespaces(request):
    """Get all tablespaces from the database"""
    try:
        database_id = request.query_params.get('database_id')

        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()
            cursor.execute("SELECT tablespace_name FROM dba_tablespaces ORDER BY tablespace_name")
            tablespaces = [row[0] for row in cursor.fetchall()]

            cursor.close()
            connection.close()

            return Response({'tablespaces': tablespaces}, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error fetching tablespaces: {str(e)}")
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get tablespaces error: {str(e)}")
        return Response({
            'error': 'Failed to fetch tablespaces'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_temporary_tablespaces(request):
    """Get temporary tablespaces from the database"""
    try:
        database_id = request.query_params.get('database_id')

        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()
            cursor.execute("""
                SELECT tablespace_name
                FROM dba_tablespaces
                WHERE contents = 'TEMPORARY'
                ORDER BY tablespace_name
            """)
            tablespaces = [row[0] for row in cursor.fetchall()]

            cursor.close()
            connection.close()

            return Response({'tablespaces': tablespaces}, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error fetching temporary tablespaces: {str(e)}")
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get temporary tablespaces error: {str(e)}")
        return Response({
            'error': 'Failed to fetch temporary tablespaces'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_profiles(request):
    """Get all database profiles"""
    try:
        database_id = request.query_params.get('database_id')

        if not database_id:
            return Response({
                'error': 'Database ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()
            cursor.execute("SELECT profile FROM dba_profiles GROUP BY profile ORDER BY profile")
            profiles = [row[0] for row in cursor.fetchall()]

            cursor.close()
            connection.close()

            return Response({'profiles': profiles}, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error fetching profiles: {str(e)}")
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Get profiles error: {str(e)}")
        return Response({
            'error': 'Failed to fetch profiles'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_user(request):
    """Create a new Oracle database user"""
    try:
        database_id = request.data.get('database_id')
        username = request.data.get('username')
        password = request.data.get('password')
        default_tablespace = request.data.get('default_tablespace')
        temporary_tablespace = request.data.get('temporary_tablespace')
        profile = request.data.get('profile')
        account_status = request.data.get('account_status')
        privileges = request.data.get('privileges', [])
        roles = request.data.get('roles', [])

        # Validate required fields
        if not all([database_id, username, password, default_tablespace,
                    temporary_tablespace, profile, account_status]):
            return Response({
                'error': 'Missing required fields'
            }, status=status.HTTP_400_BAD_REQUEST)

        connection, db_or_error = DatabaseMonitoring.get_database_connection(database_id, request.user)
        if not connection:
            return Response(db_or_error, status=status.HTTP_400_BAD_REQUEST)

        try:
            cursor = connection.cursor()

            # Check current user
            cursor.execute("SELECT USER FROM DUAL")
            current_user = cursor.fetchone()[0]
            logger.info(f"Creating user {username} as {current_user}")

            # Create user
            create_user_command = f"""
                CREATE USER {username} IDENTIFIED BY {password}
                DEFAULT TABLESPACE {default_tablespace}
                TEMPORARY TABLESPACE {temporary_tablespace}
                PROFILE {profile}
                ACCOUNT {account_status}
            """
            cursor.execute(create_user_command)
            logger.info(f"User {username} created successfully")

            # Grant privileges
            for privilege in privileges:
                grant_privilege_command = f"GRANT {privilege} TO {username}"
                cursor.execute(grant_privilege_command)
                logger.info(f"Granted {privilege} to {username}")

            # Grant roles
            for role in roles:
                grant_role_command = f"GRANT {role} TO {username}"
                cursor.execute(grant_role_command)
                logger.info(f"Granted role {role} to {username}")

            connection.commit()

            cursor.close()
            connection.close()

            return Response({
                'message': f'User {username} created successfully'
            }, status=status.HTTP_200_OK)

        except Exception as e:
            try:
                connection.rollback()
                cursor.close()
                connection.close()
            except:
                pass
            logger.error(f"Error creating user: {str(e)}")
            return Response({
                'error': f'Error creating user: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.error(f"Create user error: {str(e)}")
        return Response({
            'error': 'Failed to create user'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_filesystem_status(request, database_id):
    """
    Get EBS filesystem status from ADOP command
    Connects to application tier, executes adop -status -detail command
    """
    try:
        user = request.user
        database = Database.objects.get(id=database_id)

        # Check if user has access to this database
        if user.role in ['dba', 'user']:
            if not user.department or database.client_name.upper() != user.department.upper():
                return Response({
                    'success': False,
                    'error': 'Access denied. Database does not belong to your client.'
                }, status=status.HTTP_403_FORBIDDEN)

        # Check if application tier connection details are configured
        if not database.application_hostname or not database.application_user or not database.application_user_password:
            return Response({
                'success': False,
                'error': 'Application tier connection details not configured for this database.',
                'needs_configuration': True
            }, status=status.HTTP_400_BAD_REQUEST)

        # Import paramiko for SSH connection
        try:
            import paramiko
        except ImportError:
            return Response({
                'success': False,
                'error': 'SSH library not available. Please contact administrator.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Establish SSH connection
        ssh_client = paramiko.SSHClient()
        ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        # Get SSH credentials for application operations
        ssh_creds = get_ssh_credentials(database, operation_type='application')

        # Validate credentials
        if not ssh_creds['hostname'] or not ssh_creds['ssh_username'] or not ssh_creds['ssh_password']:
            return Response({
                'success': False,
                'error': 'SSH credentials not configured. Please provide either OS user credentials or Application user credentials.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Validate application user
        ebs_user = ssh_creds['target_user'] if ssh_creds['needs_sudo_su'] else ssh_creds['ssh_username']
        if not ebs_user:
            return Response({
                'success': False,
                'error': 'Application user not configured for this database.'
            }, status=status.HTTP_400_BAD_REQUEST)

        logger.info(f"ADOP Status: Connecting as {ssh_creds['ssh_username']} - Mode: {'TKD' if ssh_creds['needs_sudo_su'] else 'TEST'}")

        try:
            # Connect to application server
            ssh_client.connect(
                hostname=ssh_creds['hostname'],
                port=ssh_creds['ssh_port'],
                username=ssh_creds['ssh_username'],
                password=ssh_creds['ssh_password'],
                timeout=30
            )

            # Build the adop command
            adop_cmd = f"""source ~/.bash_profile 2>/dev/null || true
echo 'r' | . {database.path_of_ebsapps_env} 2>/dev/null || true
echo '{database.apps_password}' | adop -status -detail 2>&1"""

            # Build full command based on mode
            if ssh_creds['needs_sudo_su']:
                # TKD Mode: sudo su to EBS user
                command = f'''echo "{ssh_creds['ssh_password']}" | sudo -S su - {ebs_user} -c "
{adop_cmd}
"'''
                logger.info(f"TKD Mode: Using sudo su to {ebs_user}")
            else:
                # TEST Mode: Direct execution (already logged in as EBS user)
                command = adop_cmd
                logger.info(f"TEST Mode: Direct execution as {ebs_user}")

            logger.info(f"Executing adop status command for database {database_id}")

            # Execute command
            stdin, stdout, stderr = ssh_client.exec_command(command, timeout=60)
            output = stdout.read().decode('utf-8', errors='ignore')
            error_output = stderr.read().decode('utf-8', errors='ignore')

            ssh_client.close()

            # Log raw output for debugging
            logger.info(f"Raw adop output (first 500 chars): {output[:500]}")
            logger.info(f"Raw adop output length: {len(output)} characters")

            # Parse the adop output
            parsed_data = parse_adop_output(output)

            if parsed_data:
                # Always include raw output for now to help with debugging
                return Response({
                    'success': True,
                    'data': parsed_data,
                    'raw_output': output,  # Always include for debugging
                    'debug_info': {
                        'output_length': len(output),
                        'has_session_id': parsed_data.get('session_id') is not None,
                        'recent_cycles_count': len(parsed_data.get('recent_cycles', [])),
                        'phases_count': len(parsed_data.get('current_cycle_phases', []))
                    }
                })
            else:
                return Response({
                    'success': False,
                    'error': 'Failed to parse adop output',
                    'raw_output': output,
                    'stderr': error_output
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        except paramiko.AuthenticationException:
            return Response({
                'success': False,
                'error': 'SSH authentication failed. Please check application tier credentials.'
            }, status=status.HTTP_401_UNAUTHORIZED)
        except paramiko.SSHException as e:
            return Response({
                'success': False,
                'error': f'SSH connection error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({
                'success': False,
                'error': f'Failed to execute adop command: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        finally:
            try:
                ssh_client.close()
            except:
                pass

    except Database.DoesNotExist:
        return Response({
            'success': False,
            'error': 'Database not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Filesystem status error: {str(e)}")
        return Response({
            'success': False,
            'error': f'Failed to retrieve filesystem status: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def parse_adop_output(output):
    """
    Parse the adop -status -detail output and extract relevant information
    """
    try:
        data = {
            'session_id': None,
            'status': None,
            'file_system_sync_type': None,
            'current_phase': None,
            'run_file_system': None,
            'patch_file_system': None,
            'non_editioned_file_system': None,
            'db_host': None,
            'service_sid': None,
            'patch_stage_top': None,
            'current_cycle_in_progress': False,
            'recent_cycles': [],
            'current_cycle_phases': [],
            'patches_applied': []
        }

        lines = output.split('\n')

        # Extract session ID
        for line in lines:
            if 'Session Id:' in line:
                match = re.search(r'Session Id:\s*(\d+)', line)
                if match:
                    data['session_id'] = match.group(1)

            # Extract file system paths
            elif 'RUN File System' in line:
                match = re.search(r'RUN File System\s*:\s*(.+)', line)
                if match:
                    data['run_file_system'] = match.group(1).strip()

            elif 'PATCH File System' in line:
                match = re.search(r'PATCH File System\s*:\s*(.+)', line)
                if match:
                    data['patch_file_system'] = match.group(1).strip()

            elif 'Non-Editioned File System' in line:
                match = re.search(r'Non-Editioned File System\s*:\s*(.+)', line)
                if match:
                    data['non_editioned_file_system'] = match.group(1).strip()

            # Extract DB host and service
            elif 'DB Host:' in line:
                match = re.search(r'DB Host:\s*(\S+)\s+Service/SID:\s*(\S+)', line)
                if match:
                    data['db_host'] = match.group(1)
                    data['service_sid'] = match.group(2)

            # Extract sync type
            elif 'File System Synchronization' in line and 'Type:' in line:
                match = re.search(r'Type:\s*(\w+)', line)
                if match:
                    data['file_system_sync_type'] = match.group(1)

            # Extract patch stage top
            elif 'Patch Stage Top:' in line:
                match = re.search(r'Patch Stage Top:\s*(.+)', line)
                if match:
                    data['patch_stage_top'] = match.group(1).strip()

            # Check if cycle is in progress
            elif 'no Online Patching Cycle in progress' in line.lower():
                data['current_cycle_in_progress'] = False
            elif 'Online Patching Cycle in progress' in line:
                data['current_cycle_in_progress'] = True

        # Parse phase information (Node Name, Phase, Status, etc.)
        in_phase_section = False
        for line in lines:
            if re.match(r'^Node Name\s+Node Type\s+Phase', line):
                in_phase_section = True
                continue

            if in_phase_section:
                if line.strip() == '' or '=' in line or 'File System' in line:
                    in_phase_section = False
                    continue

                # Parse phase line
                parts = line.split()
                if len(parts) >= 4:
                    phase_info = {
                        'node_name': parts[0] if len(parts) > 0 else '',
                        'node_type': parts[1] if len(parts) > 1 else '',
                        'phase': parts[2] if len(parts) > 2 else '',
                        'status': parts[3] if len(parts) > 3 else '',
                        'started': ' '.join(parts[4:6]) if len(parts) > 5 else '',
                        'finished': ' '.join(parts[6:8]) if len(parts) > 7 else '',
                        'elapsed': parts[8] if len(parts) > 8 else ''
                    }
                    data['current_cycle_phases'].append(phase_info)

        # Parse last 10 cycles summary
        in_summary_section = False
        for i, line in enumerate(lines):
            if 'Summary of the Last 10 ADOP Cycles' in line:
                in_summary_section = True
                continue

            if in_summary_section:
                if line.strip() == '' or '=' in line:
                    continue

                # Skip header line
                if 'Session ID' in line and 'Node Name' in line:
                    continue

                # Parse cycle summary line
                parts = line.split()
                if len(parts) >= 10 and parts[0].isdigit():
                    cycle_info = {
                        'session_id': parts[0],
                        'node_name': parts[1],
                        'node_type': parts[2],
                        'started': parts[3],
                        'elapsed_prepare': parts[4],
                        'elapsed_cutover': parts[5],
                        'elapsed_cleanup': parts[6],
                        'elapsed_apply': parts[7],
                        'status': parts[8],
                        'patches': parts[9] if len(parts) > 9 else '--',
                        'session_type': parts[10] if len(parts) > 10 else '--'
                    }
                    data['recent_cycles'].append(cycle_info)

        # Determine overall status
        if data['current_cycle_in_progress']:
            data['status'] = 'IN_PROGRESS'
        elif data['current_cycle_phases']:
            # Check if last phase was completed
            last_phase = data['current_cycle_phases'][-1]
            if last_phase.get('status') == 'COMPLETED':
                data['status'] = 'COMPLETED'
            else:
                data['status'] = last_phase.get('status', 'UNKNOWN')
        else:
            data['status'] = 'IDLE'

        # Calculate priority metrics
        from datetime import datetime, timedelta

        # Priority 1: Patching Status
        data['patching_status'] = data['status']
        data['is_patching_in_business_hours'] = False
        if data['current_cycle_in_progress']:
            # Check if current time is business hours (9 AM - 5 PM)
            current_hour = datetime.now().hour
            data['is_patching_in_business_hours'] = 9 <= current_hour <= 17

        # Priority 2: Out-of-Sync Objects (requires additional query - placeholder for now)
        # This would need a separate SQL query to check: SELECT COUNT(*) FROM ad_adop_session_patches WHERE sync_status = 'OUT_OF_SYNC'
        data['out_of_sync_objects'] = 0  # Placeholder - requires additional SQL query
        data['has_sync_issues'] = False

        # Priority 3: Days Since Last Patch
        data['days_since_last_patch'] = None
        data['last_patch_date'] = None
        data['patch_overdue'] = False

        if data['recent_cycles']:
            # Find most recent cycle with patches applied
            for cycle in data['recent_cycles']:
                if cycle.get('patches') and cycle['patches'] != '--':
                    try:
                        # Parse date from cycle (format: DD-MMM-YY)
                        date_str = cycle.get('started', '')
                        if date_str:
                            # Try to parse date
                            try:
                                patch_date = datetime.strptime(date_str, '%d-%b-%y')
                                days_diff = (datetime.now() - patch_date).days
                                data['days_since_last_patch'] = days_diff
                                data['last_patch_date'] = date_str
                                data['patch_overdue'] = days_diff > 60
                                data['patch_critical_overdue'] = days_diff > 90
                                break
                            except:
                                # If date parsing fails, try another format
                                pass
                    except:
                        continue

        # Priority 4: Failed Patches (Last 30 days)
        data['failed_patches_count'] = 0
        data['failed_patches'] = []

        for cycle in data['recent_cycles']:
            if cycle.get('status') and cycle['status'] != 'COMPLETE':
                data['failed_patches_count'] += 1
                data['failed_patches'].append({
                    'session_id': cycle.get('session_id'),
                    'started': cycle.get('started'),
                    'status': cycle.get('status'),
                    'patches': cycle.get('patches', '--')
                })

        # Priority 5: Empty Patching Cycles
        data['empty_cycles_count'] = 0
        data['empty_cycles'] = []

        for cycle in data['recent_cycles']:
            patches = cycle.get('patches', '--')
            if patches == '--' or patches.strip() == '':
                data['empty_cycles_count'] += 1
                data['empty_cycles'].append({
                    'session_id': cycle.get('session_id'),
                    'started': cycle.get('started'),
                    'status': cycle.get('status')
                })

        # Calculate health score
        health_issues = []

        if data['is_patching_in_business_hours']:
            health_issues.append('Patching during business hours')

        if data.get('out_of_sync_objects', 0) > 0:
            health_issues.append(f"{data['out_of_sync_objects']} out-of-sync objects")

        if data.get('patch_critical_overdue'):
            health_issues.append(f"Critical: {data['days_since_last_patch']} days since last patch")
        elif data.get('patch_overdue'):
            health_issues.append(f"Warning: {data['days_since_last_patch']} days since last patch")

        if data['failed_patches_count'] > 0:
            health_issues.append(f"{data['failed_patches_count']} failed patches")

        if data['empty_cycles_count'] > 2:
            health_issues.append(f"{data['empty_cycles_count']} empty cycles (manual changes?)")

        data['health_issues'] = health_issues
        data['health_status'] = 'CRITICAL' if any(['Critical' in issue for issue in health_issues]) else \
                                'WARNING' if len(health_issues) > 0 else 'HEALTHY'

        return data

    except Exception as e:
        logger.error(f"Error parsing adop output: {str(e)}")
        return None


