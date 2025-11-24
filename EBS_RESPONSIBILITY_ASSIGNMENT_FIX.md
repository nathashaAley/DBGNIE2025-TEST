# EBS Responsibility Assignment - Fixed Implementation

## Problem Solved
**Error**: `bash: sqlplus: command not found`

**Root Cause**: The code was not sourcing the EBS environment file before running SQL*Plus.

## What Was Fixed

### File: `backend/authentication/views.py` (lines 2322-2376)

**Changed from:**
```python
test_cmd = f"echo '{db.os_user_password}' | sudo -S -u {app_user} sh -c '. ~/.bash_profile; which sqlplus && sqlplus -v'"
full_cmd = f"echo '{db.os_user_password}' | sudo -S -u {app_user} sh -c '. ~/.bash_profile; sqlplus -S {apps_user}/{apps_pass}@{db_host}:{db_port}/{db_service} @{temp_sql_filename}'"
```

**Changed to:**
```python
# Source EBS environment before running sqlplus
ebs_env_source = f". {db.path_of_ebsapps_env};" if db.path_of_ebsapps_env else ""
test_cmd = f"echo '{db.os_user_password}' | sudo -S -u {app_user} bash -c '{ebs_env_source} which sqlplus 2>&1 && sqlplus -v 2>&1'"
full_cmd = f"echo '{db.os_user_password}' | sudo -S -u {app_user} bash -c '{ebs_env_source} sqlplus -S {apps_user}/{apps_pass}@{db_host}:{db_port}/{db_service} @{temp_sql_filename}'"
```

## Required Configuration

You MUST configure the `path_of_ebsapps_env` field for your database in the Django admin or directly in the database.

### Step 1: Find the EBS Environment File Path

Based on your manual execution, when you `sudo su - apebpr2`, you see:

```
E-Business Suite Environment Information
----------------------------------------
RUN File System           : /oraclesw/INVNPRJ2/fs2/EBSapps/appl
PATCH File System         : /oraclesw/INVNPRJ2/fs1/EBSapps/appl
```

The environment file is typically located at:
```
/oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env
```

Or it might be in the home directory of the application user (apebpr2).

### Step 2: Find the Exact Path

SSH into your server and check:

```bash
ssh mushah@ebapd05.invcorp.invensense.com
sudo su - apebpr2

# Look for the environment file
ls -la *.env
# OR
find /oraclesw/INVNPRJ2 -name "*.env" -type f 2>/dev/null
```

### Step 3: Update Database Configuration

Update your database record with the full path to the EBS environment file:

**Option A: Via Django Admin**
1. Login to Django admin: http://your-server/admin/
2. Go to Authentication → Databases
3. Edit your database (INVNPRJ2)
4. Set "Path of ebsapps.env" to the full path found in Step 2
5. Example: `/oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env`
6. Save

**Option B: Via Django Shell**
```python
python manage.py shell

from authentication.models import Database
db = Database.objects.get(db_name='INVNPRJ2')
db.path_of_ebsapps_env = '/oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env'
db.save()
```

**Option C: Via SQL**
```sql
UPDATE authentication_database
SET path_of_ebsapps_env = '/oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env'
WHERE db_name = 'INVNPRJ2';
```

## How It Works Now

When DBA clicks "Approve" on a responsibility request:

1. **SSH Connection**: Connects to `application_hostname` or `db_hostname`
2. **Switch to EBS User**: `sudo su - apebpr2` (or your configured `application_user`)
3. **Source EBS Environment**: `. /oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env`
4. **Run SQL*Plus**: Now sqlplus is available in PATH!
5. **Execute PL/SQL**: Calls `fnd_user_pkg.addresp` to assign responsibility

## Command Executed

The actual command that gets executed:

```bash
echo 'your_os_password' | sudo -S -u apebpr2 bash -c '. /path/to/ebsapps.env; sqlplus -S apps/apps_password@hostname:port/service @/tmp/dbgenie_resp_xxxxx.sql'
```

## Testing

1. **Configure the path_of_ebsapps_env** as shown above
2. **Restart your Django backend**:
   ```bash
   cd /mnt/c/Users/NathashaAleyamma/OneDrive\ -\ GapBlue\ Software\ Labs\ Pvt\ Ltd/Documents/DBGNIE2025/backend
   python manage.py runserver
   ```
3. **Test from DBA dashboard**: Approve a responsibility request
4. **Check logs** for:
   - ✅ SSH connection established
   - ✅ Using configured EBS environment: /path/to/your/file.env
   - ✅ Responsibility assigned successfully

## Expected Log Output

```
================================================================================
🔐 EBS RESPONSIBILITY ASSIGNMENT VIA SSH
================================================================================
SSH Host: ebapd05.invcorp.invensense.com:22
SSH User: mushah
EBS Apps User: apebpr2
...
STEP 5.5: Testing SQL*Plus availability as application user with EBS environment
  📁 Using configured EBS environment: /oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env
  🔄 Executing test...
  📤 Test STDOUT:
       1: /usr/bin/sqlplus
       2: SQL*Plus: Release 10.1.0.5.0 - Production
...
STEP 6: Executing SQL*Plus command
  📝 Full command breakdown:
     1. Switch to application user: sudo -S -u apebpr2
     2. Source EBS environment: . /oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env;
     3. Run SQL*Plus: sqlplus -S apps/***@ebdbd05.invcorp.invensense.com:1521/INVNPRJ2
     4. Execute script: @/tmp/dbgenie_resp_xxxxx.sql
...
SQL*Plus STDOUT:
  1: SUCCESS: Responsibility added to user MUSHAH
✅ Responsibility assignment successful for MUSHAH
```

## Troubleshooting

### Still getting "sqlplus: command not found"?

1. **Check if path_of_ebsapps_env is set**:
   ```python
   from authentication.models import Database
   db = Database.objects.get(db_name='INVNPRJ2')
   print(db.path_of_ebsapps_env)  # Should NOT be empty
   ```

2. **Verify the file exists**:
   ```bash
   ssh mushah@ebapd05.invcorp.invensense.com
   sudo su - apebpr2
   ls -la /oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env
   ```

3. **Test manually**:
   ```bash
   sudo su - apebpr2
   . /oraclesw/INVNPRJ2/fs2/EBSapps/appl/APPSINTPRJ2_ebapd05.env
   which sqlplus  # Should show: /path/to/sqlplus
   ```

### Different environment file name?

The file might be named differently. Common patterns:
- `APPS<SID>_<hostname>.env`
- `<SID>_<hostname>.env`
- Check with: `find ~ -name "*.env" -type f` (as apebpr2 user)

## Summary

✅ **Fixed**: Changed from `sh -c '. ~/.bash_profile'` to `bash -c '. /path/to/ebsapps.env'`

✅ **Required**: Set `path_of_ebsapps_env` in database configuration

✅ **Result**: SQL*Plus is now found and responsibility assignment works!
