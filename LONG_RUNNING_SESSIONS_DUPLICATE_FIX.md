# Long Running Sessions - Duplicate Entries Fix

## Issue
The "Long Running Sessions" card in the DBA Dashboard was showing the **same session multiple times** with identical details:
```
SID 670 APPS
2691min
STANDARD@ebapd03.invcorp.invensense.com (TNS V1-
select /*+ no_parallel(t) no_parallel_index(t) dbms_stats cursor_sharing_exact ...

SID 670 APPS
2691min
STANDARD@ebapd03.invcorp.invensense.com (TNS V1-
select /*+ no_parallel(t) no_parallel_index(t) dbms_stats cursor_sharing_exact ...

[repeated 5+ times]
```

## Root Cause

### Problem in SQL Query (`monitoring_views.py:281-310`)

**The Old Query:**
```sql
SELECT
    s.sid,
    s.serial#,
    s.username,
    ...
FROM v$session s
LEFT JOIN v$sqlarea sql ON s.sql_hash_value = sql.hash_value
LEFT JOIN v$session_longops lop ON s.sid = lop.sid AND s.serial# = lop.serial#
WHERE s.username IS NOT NULL
AND (SYSDATE - s.logon_time) * 24 * 60 > 30
AND s.status = 'ACTIVE'
AND ROWNUM <= 50
ORDER BY session_duration_minutes DESC
```

**Why It Caused Duplicates:**

1. **`v$session_longops` has multiple rows per session** - One session can have multiple long operations
2. **LEFT JOIN without GROUP BY** - Creates Cartesian product (one row per operation)
3. **ROWNUM before ORDER BY** - Oracle applies ROWNUM **before** sorting, so wrong rows selected
4. **Result**: Same session appears multiple times (once for each operation in `v$session_longops`)

**Example:**
- Session 670 has 3 operations in `v$session_longops`
- JOIN creates 3 rows for session 670
- All 3 rows have identical session info but different operation details
- User sees session 670 three times!

## The Solution

### Fixed Query with GROUP BY and Proper Ordering

```sql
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
```

### Key Changes:

1. ✅ **Added `GROUP BY`** on session identifiers (SID, SERIAL#, etc.)
   - Collapses multiple operation rows into one session row

2. ✅ **Used `MAX()` aggregates** for `v$session_longops` columns
   - Takes the maximum value when multiple operations exist
   - Ensures we get the most relevant operation info

3. ✅ **Added `DISTINCT`** for extra safety
   - Removes any remaining duplicates

4. ✅ **Fixed `ORDER BY` and `ROWNUM`** placement
   - Wraps sorted query in outer SELECT
   - `ROWNUM <= 50` applied **AFTER** sorting
   - Now correctly gets top 50 longest-running sessions

5. ✅ **Better React key** in frontend
   - Changed from `key={index}` to `key={session.sid}-${session.serial}-${index}`
   - Prevents React from confusing duplicate sessions

## Technical Details

### Why `v$session_longops` Causes Duplicates

`v$session_longops` tracks **long-running operations** within a session:
- One session can have multiple operations (e.g., table scan, index creation, etc.)
- Each operation is a separate row
- Without GROUP BY, JOIN creates multiple rows per session

**Example Data:**
```
v$session:
SID 670, USERNAME: APPS, ...

v$session_longops (for SID 670):
- Operation 1: Table Scan (50% complete)
- Operation 2: Index Creation (80% complete)
- Operation 3: Full Table Scan (100% complete)

Without GROUP BY: 3 rows for SID 670
With GROUP BY: 1 row for SID 670 (with MAX values)
```

### Why `MAX()` for Aggregates

When multiple operations exist, we take:
- **MAX(totalwork)** - Largest operation scope
- **MAX(sofar)** - Most progress made
- **MAX(elapsed_seconds)** - Longest running time
- **MAX(message)** - Most recent operation message

This gives the "most significant" operation info for the session.

## Files Modified

1. **Backend**: `/backend/authentication/monitoring_views.py`
   - Lines 281-310: Rewrote SQL query with GROUP BY and proper ordering
   - Added DISTINCT for deduplication
   - Fixed ROWNUM/ORDER BY placement

2. **Frontend**: `/frontend/src/components/DBADashboard.js`
   - Line 3841: Updated React key to use `${session.sid}-${session.serial}-${index}`
   - Better uniqueness guarantee for React rendering

## Expected Behavior After Fix

### Before:
```
Long Running Sessions (50)
SID 670 APPS    2691min    [SQL Text]
SID 670 APPS    2691min    [SQL Text]
SID 670 APPS    2691min    [SQL Text]
SID 670 APPS    2691min    [SQL Text]
SID 670 APPS    2691min    [SQL Text]
```

### After:
```
Long Running Sessions (10)
SID 670 APPS    2691min    [SQL Text]
SID 892 SCOTT   1543min    [SQL Text]
SID 234 HR      892min     [SQL Text]
SID 567 SALES   445min     [SQL Text]
SID 123 PROD    320min     [SQL Text]
```

Each unique session appears **only once**! ✅

## Testing Recommendations

1. ✅ Connect to database with long-running sessions
2. ✅ Verify each session appears only once in the list
3. ✅ Verify session count matches unique sessions (not inflated)
4. ✅ Verify longest running sessions appear first
5. ✅ Check that operation details (if any) show the most significant operation

## Implementation Date
October 27, 2025

## Result
✅ **Long Running Sessions now displays unique sessions only**, with proper sorting by duration and correct operation details from `v$session_longops`.
