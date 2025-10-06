from django.conf import settings
import logging

# Optional database driver imports
try:
    import cx_Oracle
    ORACLE_AVAILABLE = True
except ImportError:
    ORACLE_AVAILABLE = False

try:
    import mysql.connector
    MYSQL_AVAILABLE = True
except ImportError:
    MYSQL_AVAILABLE = False

try:
    import psycopg2
    POSTGRESQL_AVAILABLE = True
except ImportError:
    POSTGRESQL_AVAILABLE = False

try:
    import pymongo
    MONGODB_AVAILABLE = True
except ImportError:
    MONGODB_AVAILABLE = False

try:
    import pyodbc
    SQLSERVER_AVAILABLE = True
except ImportError:
    SQLSERVER_AVAILABLE = False

try:
    import paramiko
    SSH_AVAILABLE = True
except ImportError:
    SSH_AVAILABLE = False

logger = logging.getLogger(__name__)

class DatabaseConnectionTester:
    """
    Utility class to test database connections with various database types
    """
    
    @staticmethod
    def test_oracle_connection(host, port, service_name, username, password, **kwargs):
        """Test Oracle database connection"""
        if not ORACLE_AVAILABLE:
            return {
                "success": False, 
                "error": "Oracle driver (cx_Oracle) not installed. Please install: pip install cx_Oracle"
            }
        
        try:
            # Create Oracle connection string
            dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
            connection = cx_Oracle.connect(username, password, dsn)
            connection.close()
            return {"success": True, "message": "Oracle connection successful"}
        except cx_Oracle.DatabaseError as e:
            error_obj, = e.args
            return {
                "success": False, 
                "error": f"Oracle connection failed: {error_obj.message}"
            }
        except Exception as e:
            return {
                "success": False, 
                "error": f"Oracle connection failed: {str(e)}"
            }
    
    @staticmethod
    def test_mysql_connection(host, port, database_name, username, password, **kwargs):
        """Test MySQL database connection"""
        if not MYSQL_AVAILABLE:
            return {
                "success": False, 
                "error": "MySQL driver not installed. Please install: pip install mysql-connector-python"
            }
        
        try:
            connection = mysql.connector.connect(
                host=host,
                port=port,
                database=database_name,
                user=username,
                password=password,
                connection_timeout=10
            )
            connection.close()
            return {"success": True, "message": "MySQL connection successful"}
        except mysql.connector.Error as e:
            return {
                "success": False, 
                "error": f"MySQL connection failed: {e.msg}"
            }
        except Exception as e:
            return {
                "success": False, 
                "error": f"MySQL connection failed: {str(e)}"
            }
    
    @staticmethod
    def test_postgresql_connection(host, port, database_name, username, password, **kwargs):
        """Test PostgreSQL database connection"""
        if not POSTGRESQL_AVAILABLE:
            return {
                "success": False, 
                "error": "PostgreSQL driver not installed. Please install: pip install psycopg2-binary"
            }
        
        try:
            connection = psycopg2.connect(
                host=host,
                port=port,
                database=database_name,
                user=username,
                password=password,
                connect_timeout=10
            )
            connection.close()
            return {"success": True, "message": "PostgreSQL connection successful"}
        except psycopg2.OperationalError as e:
            return {
                "success": False, 
                "error": f"PostgreSQL connection failed: {str(e)}"
            }
        except Exception as e:
            return {
                "success": False, 
                "error": f"PostgreSQL connection failed: {str(e)}"
            }
    
    @staticmethod
    def test_sqlserver_connection(host, port, database_name, username, password, **kwargs):
        """Test SQL Server database connection"""
        if not SQLSERVER_AVAILABLE:
            return {
                "success": False, 
                "error": "SQL Server driver not installed. Please install: pip install pyodbc"
            }
        
        try:
            connection_string = (
                f"DRIVER={{ODBC Driver 17 for SQL Server}};"
                f"SERVER={host},{port};"
                f"DATABASE={database_name};"
                f"UID={username};"
                f"PWD={password};"
                f"Encrypt=yes;"
                f"TrustServerCertificate=no;"
                f"Connection Timeout=10;"
            )
            connection = pyodbc.connect(connection_string)
            connection.close()
            return {"success": True, "message": "SQL Server connection successful"}
        except pyodbc.Error as e:
            return {
                "success": False, 
                "error": f"SQL Server connection failed: {str(e)}"
            }
        except Exception as e:
            return {
                "success": False, 
                "error": f"SQL Server connection failed: {str(e)}"
            }
    
    @staticmethod
    def test_mongodb_connection(host, port, database_name, username, password, **kwargs):
        """Test MongoDB database connection"""
        if not MONGODB_AVAILABLE:
            return {
                "success": False, 
                "error": "MongoDB driver not installed. Please install: pip install pymongo"
            }
        
        try:
            # Create MongoDB connection string
            if username and password:
                connection_string = f"mongodb://{username}:{password}@{host}:{port}/{database_name}"
            else:
                connection_string = f"mongodb://{host}:{port}/{database_name}"
            
            client = pymongo.MongoClient(connection_string, serverSelectionTimeoutMS=10000)
            # Test the connection
            client.server_info()
            client.close()
            return {"success": True, "message": "MongoDB connection successful"}
        except pymongo.errors.ServerSelectionTimeoutError as e:
            return {
                "success": False, 
                "error": f"MongoDB connection failed: Server selection timeout - {str(e)}"
            }
        except pymongo.errors.OperationFailure as e:
            return {
                "success": False, 
                "error": f"MongoDB connection failed: Authentication failed - {str(e)}"
            }
        except Exception as e:
            return {
                "success": False, 
                "error": f"MongoDB connection failed: {str(e)}"
            }
    
    @classmethod
    def test_connection(cls, database_type, host, port, database_name, username, password, service_name=None, **kwargs):
        """
        Test database connection based on database type
        """
        try:
            port = int(port) if port else None
            
            if database_type == 'oracle':
                return cls.test_oracle_connection(
                    host=host,
                    port=port or 1521,
                    service_name=service_name or database_name,
                    username=username,
                    password=password,
                    **kwargs
                )
            elif database_type == 'mysql':
                return cls.test_mysql_connection(
                    host=host,
                    port=port or 3306,
                    database_name=database_name,
                    username=username,
                    password=password,
                    **kwargs
                )
            elif database_type == 'postgresql':
                return cls.test_postgresql_connection(
                    host=host,
                    port=port or 5432,
                    database_name=database_name,
                    username=username,
                    password=password,
                    **kwargs
                )
            elif database_type == 'sqlserver':
                return cls.test_sqlserver_connection(
                    host=host,
                    port=port or 1433,
                    database_name=database_name,
                    username=username,
                    password=password,
                    **kwargs
                )
            elif database_type == 'mongodb':
                return cls.test_mongodb_connection(
                    host=host,
                    port=port or 27017,
                    database_name=database_name,
                    username=username,
                    password=password,
                    **kwargs
                )
            else:
                return {
                    "success": False,
                    "error": f"Unsupported database type: {database_type}"
                }
                
        except ValueError as e:
            return {
                "success": False,
                "error": f"Invalid port number: {port}"
            }
        except Exception as e:
            logger.error(f"Database connection test failed: {str(e)}")
            return {
                "success": False,
                "error": f"Connection test failed: {str(e)}"
            }


def test_ssh_connection(hostname, port, username, password=None, key_file=None):
    """
    Test SSH connection to database server
    """
    if not SSH_AVAILABLE:
        return {
            "success": False,
            "error": "SSH library not installed. Please install: pip install paramiko"
        }
    
    try:
        ssh_client = paramiko.SSHClient()
        ssh_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        
        if key_file:
            ssh_client.connect(
                hostname=hostname,
                port=port or 22,
                username=username,
                key_filename=key_file,
                timeout=10
            )
        else:
            ssh_client.connect(
                hostname=hostname,
                port=port or 22,
                username=username,
                password=password,
                timeout=10
            )
        
        ssh_client.close()
        return {"success": True, "message": "SSH connection successful"}
        
    except paramiko.AuthenticationException:
        return {
            "success": False,
            "error": "SSH authentication failed: Invalid username or password"
        }
    except paramiko.SSHException as e:
        return {
            "success": False,
            "error": f"SSH connection failed: {str(e)}"
        }
    except Exception as e:
        return {
            "success": False,
            "error": f"SSH connection failed: {str(e)}"
        }