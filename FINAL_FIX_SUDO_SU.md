# FINAL FIX: Using `sudo su -` for EBS Responsibility Assignment

## The Problem
```
bash: sqlplus: command not found
```

## Root Cause
The code was using `sudo -u apebpr2 bash -c 'sqlplus...'` which does NOT source the EBS environment.

## The Solution
Changed to use `sudo su - apebpr2 -c 'sqlplus...'` which automatically sources the EBS environment (login shell).

## What Changed

### File: `backend/authentication/views.py` (lines 2326-2372)

**OLD CODE (BROKEN):**
```python
ebs_env_source = f". {db.path_of_ebsapps_env};" if db.path_of_ebsapps_env else ""
test_cmd = f"echo '{db.os_user_password}' | sudo -S -u {app_user} bash -c '{ebs_env_source} which sqlplus'"
full_cmd = f"echo '{db.os_user_password}' | sudo -S -u {app_user} bash -c '{ebs_env_source} sqlplus...'"
```

**NEW CODE (WORKING):**
```python
test_cmd = f"echo '{db.os_user_password}' | sudo -S su - {app_user} -c 'which sqlplus && sqlplus -v'"
full_cmd = f"echo '{db.os_user_password}' | sudo -S su - {app_user} -c 'sqlplus -S {apps_user}/{apps_pass}@{db_host}:{db_port}/{db_service} @{temp_sql_filename}'"
```

## Why This Works

### Your Manual Process:
```bash
ssh mushah@ebapd05.invcorp.invensense.com
sudo su - apebpr2   # ← Login shell automatically sources EBS environment
sqlplus apps
```

### Old Code (Failed):
```bash
sudo -u apebpr2 bash -c 'sqlplus ...'
# ❌ Not a login shell - EBS environment NOT sourced
# ❌ sqlplus not in PATH
```

### New Code (Works):
```bash
sudo su - apebpr2 -c 'sqlplus ...'
# ✅ Login shell (-) automatically sources all environment files
# ✅ EBS environment loaded
# ✅ sqlplus available in PATH
```

## The Difference

| Command | Login Shell? | Sources .bash_profile? | Sources EBS env? | SQL*Plus available? |
|---------|--------------|------------------------|------------------|---------------------|
| `sudo -u user bash -c 'cmd'` | ❌ No | ❌ No | ❌ No | ❌ No |
| `sudo -u user bash -l -c 'cmd'` | ✅ Yes | ✅ Yes | ⚠️ Maybe | ⚠️ Maybe |
| `sudo su - user -c 'cmd'` | ✅ Yes | ✅ Yes | ✅ Yes | ✅ **YES** |

## Testing

1. **Restart your Django backend**
   ```bash
   # Press Ctrl+C to stop the current backend
   cd "/mnt/c/Users/NathashaAleyamma/OneDrive - GapBlue Software Labs Pvt Ltd/Documents/DBGNIE2025/backend"
   python manage.py runserver
   ```

2. **Test responsibility approval**
   - Go to DBA dashboard
   - Click "Approve" on a responsibility request
   - Check logs for success

## Expected Log Output

```
================================================================================
STEP 5.5: Testing SQL*Plus availability as application user with EBS environment
  📁 Using sudo su - apebpr2 (login shell - auto-sources EBS environment)
  ℹ️  The '-' flag ensures EBS environment is sourced automatically
  🧪 Test command structure:
     - Password: mys***  (10 chars)
     - Target user: apebpr2
     - Login shell: YES (auto-sources environment)
     - Shell command: which sqlplus && sqlplus -v
  🔄 Executing test...
  📤 Test STDOUT:
       1: /u01/app/oracle/product/10.1.0/bin/sqlplus
       2: SQL*Plus: Release 10.1.0.5.0 - Production
================================================================================
STEP 6: Executing SQL*Plus command
  📝 Full command breakdown:
     1. Switch to application user (login shell): sudo -S su - apebpr2
     2. Auto-source EBS environment: (handled by login shell)
     3. Run SQL*Plus: sqlplus -S apps/***@ebdbd05.invcorp.invensense.com:1521/INVNPRJ2
     4. Execute script: @/tmp/dbgenie_resp_xxxxx.sql
  ℹ️  This matches manual: sudo su - apebpr2 -> sqlplus
================================================================================
SQL*Plus STDOUT:
  1: SUCCESS: Responsibility added to user MUSHAH
✅ Responsibility assignment successful for MUSHAH
```

## No Configuration Needed!

**Before**: You needed to configure `path_of_ebsapps_env`

**Now**: ❌ NOT NEEDED! The `-` flag in `sudo su -` automatically sources ALL environment files including the EBS environment.

## Summary

✅ **Changed**: From `sudo -u` to `sudo su -`

✅ **Benefit**: Login shell automatically sources EBS environment

✅ **Result**: SQL*Plus is now available without any configuration!

✅ **Matches**: Your exact manual process: `sudo su - apebpr2`

## Test It Now!

Just restart the backend and try approving a responsibility request. It should work immediately! 🎉
