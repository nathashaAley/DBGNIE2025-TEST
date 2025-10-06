# Alert Logs Feature - Issues Fixed and Required Actions

## 🔍 Issues Found

### 1. **Backend Code Issues** ✅ FIXED
- **Wrong User**: Code was using `application_user` instead of `db_user` for SSH commands
- **Missing Validation**: No validation for required database user fields
- **Solution**: Updated `fetch_alert_logs_view` to use `db_user` with fallback to `application_user`

### 2. **Database Configuration Issues** ❌ NEEDS YOUR ACTION

| Database ID | Name | Status | Missing Fields |
|-------------|------|--------|----------------|
| 1 | INVNPRj2 | ❌ Incomplete | `db_user`, `application_user`, `alert_log_path` |
| 3 | INVNUAT | ❌ Incomplete | `db_user`, `application_user`, `alert_log_path` |
| 4 | INVNPRJ1 | ✅ Complete | None (working) |
| 5 | TESTDB | ❌ Incomplete | All fields |
| 6 | DATETEST_DB | ❌ Incomplete | All fields |

## 🛠️ How to Fix

### Option 1: Use SuperAdmin Dashboard (Recommended)
1. Login as SuperAdmin
2. Go to Database Management
3. Edit each database record
4. Fill in the missing fields:
   - **DB User**: Database username for SSH access
   - **Application User**: Application username (if different)
   - **Alert Log Path**: Full path to Oracle alert log file

### Option 2: Use Management Commands
Run these commands from the backend directory:

```bash
cd backend

# Check current status
venv/Scripts/python.exe manage.py show_db_details

# Update INVNPRj2 (ID: 1)
venv/Scripts/python.exe manage.py interactive_db_update 1 \
  --db-user "YOUR_DB_USER" \
  --app-user "YOUR_APP_USER" \
  --alert-path "YOUR_ALERT_LOG_PATH"

# Update INVNUAT (ID: 3)
venv/Scripts/python.exe manage.py interactive_db_update 3 \
  --db-user "YOUR_DB_USER" \
  --app-user "YOUR_APP_USER" \
  --alert-path "YOUR_ALERT_LOG_PATH"
```

## 📝 Required Information

You need to provide the following for each database:

### For INVNPRj2:
- **DB User**: ? (e.g., `dbebpr2`)
- **Application User**: ? (e.g., `apebpr2`)
- **Alert Log Path**: ? (e.g., `/oradata/INVNPRJ2/...`)

### For INVNUAT:
- **DB User**: ? (e.g., `dbebusr`)
- **Application User**: ? (e.g., `apebusr`)
- **Alert Log Path**: ? (e.g., `/oradata/INVNUAT/...`)

## 🔧 Backend Fixes Applied

### Modified `fetch_alert_logs_view` function:
1. ✅ Fixed SSH user selection logic
2. ✅ Added better error handling
3. ✅ Added validation for database user fields
4. ✅ Added detailed debugging logs

### Key Changes:
- Now uses `db_user` instead of `application_user` for SSH commands
- Falls back to `application_user` if `db_user` is empty
- Better error messages when fields are missing
- Detailed logging for troubleshooting

## 🧪 Testing

After updating the database records:
1. Connect to each database
2. Try the alert logs feature
3. Check Django logs for any remaining issues

## 📋 Next Steps

1. **Gather the correct information** for each database from your system administrator
2. **Update the database records** using SuperAdmin dashboard or management commands
3. **Test the alert logs feature** with each database
4. **Verify** that all databases now work properly

The main code issues have been fixed. Once you provide the correct database configuration, the alert logs feature will work with all databases, not just INVNPRJ1.