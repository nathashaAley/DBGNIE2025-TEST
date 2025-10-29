# Signup Approval Workflow - Implementation Complete

## What Was Added

### 1. Database Model
**File:** `backend/authentication/models.py`

Added `RegistrationRequest` model (lines 280-325):
- Stores pending signup requests
- Fields: email, first_name, last_name, department, requested_role, password_hash
- Status tracking: pending, approved, rejected
- Timestamps and approval tracking

**Migration:** `authentication/migrations/0010_registrationrequest.py` ✅ Applied

### 2. API Views
**File:** `backend/authentication/views.py`

Added 4 new views (lines 3859-4126):

1. **`registration_request_view`** (POST `/api/auth/registration-request/`)
   - Public endpoint (no authentication required)
   - Creates pending registration request
   - Validates email uniqueness
   - Stores hashed password

2. **`get_registration_requests_view`** (GET `/api/auth/registration-requests/`)
   - Superadmin only
   - Returns all pending registration requests
   - Includes detailed logging

3. **`approve_registration_request_view`** (POST `/api/auth/approve-request/<id>/`)
   - Superadmin only
   - Creates user account from pending request
   - Marks request as approved

4. **`reject_registration_request_view`** (POST `/api/auth/reject-request/<id>/`)
   - Superadmin only
   - Marks request as rejected
   - Stores rejection reason

### 3. URL Routes
**File:** `backend/authentication/urls.py`

Added routes (lines 113-117):
- `registration-request/` → Submit signup request
- `registration-requests/` → Get pending requests
- `approve-request/<int:request_id>/` → Approve request
- `reject-request/<int:request_id>/` → Reject request

## API Endpoints

### Submit Signup Request
```http
POST /api/auth/registration-request/
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "first_name": "John",
  "last_name": "Doe",
  "department": "Engineering",
  "requested_role": "user"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Registration request submitted successfully"
}
```

### Get Pending Requests (Superadmin Only)
```http
GET /api/auth/registration-requests/
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "requests": [
    {
      "id": 1,
      "email": "user@example.com",
      "first_name": "John",
      "last_name": "Doe",
      "department": "Engineering",
      "requested_role": "user",
      "status": "pending",
      "requested_at": "2025-10-22T08:00:00",
      "processed_at": null,
      "processed_by": null,
      "rejection_reason": null
    }
  ]
}
```

### Approve Request (Superadmin Only)
```http
POST /api/auth/approve-request/1/
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Registration request approved and user account created"
}
```

### Reject Request (Superadmin Only)
```http
POST /api/auth/reject-request/1/
Authorization: Bearer <token>
Content-Type: application/json

{
  "reason": "Invalid credentials"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Registration request rejected"
}
```

## Logging

All endpoints include detailed logging:

**Signup Request:**
```
============================================================
📝 REGISTRATION REQUEST RECEIVED
============================================================
Request data: user@example.com - John Doe
✅ NEW REGISTRATION REQUEST CREATED!
   Email: user@example.com
   Name: John Doe
   Department: Engineering
   Role: user
   Status: PENDING - Awaiting superadmin approval
============================================================
```

**Fetch Pending Requests:**
```
============================================================
📋 FETCHING PENDING REGISTRATION REQUESTS
============================================================
Request by: admin@example.com (ID: 1)
User role: admin
✅ Found 2 pending request(s)
   - user1@example.com (John Doe) - Role: user
   - user2@example.com (Jane Smith) - Role: dba
============================================================
```

## Workflow

1. **User Submits Signup Form**
   - Frontend POST to `/api/auth/registration-request/`
   - Request stored with status='pending'
   - User sees success message

2. **Superadmin Views Pending Requests**
   - Frontend GET from `/api/auth/registration-requests/`
   - Displays list of pending signups
   - Shows user details and requested role

3. **Superadmin Approves/Rejects**
   - **Approve:** POST to `/api/auth/approve-request/<id>/`
     - Creates User account
     - Sets request status to 'approved'
   - **Reject:** POST to `/api/auth/reject-request/<id>/`
     - Sets request status to 'rejected'
     - Stores rejection reason

4. **Approved User Can Login**
   - User account created with requested role
   - User can login via `/api/auth/login/`

## Security

- ✅ Passwords hashed with Django's `make_password()`
- ✅ Superadmin-only endpoints protected by role check
- ✅ Email uniqueness validated
- ✅ Duplicate pending requests prevented
- ✅ JWT authentication required for protected endpoints

## Testing

### Test the Complete Flow

```bash
# 1. Submit signup request
curl -X POST http://localhost:8000/api/auth/registration-request/ \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"test123","first_name":"Test","last_name":"User","department":"Engineering","requested_role":"user"}'

# 2. Login as superadmin
curl -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"adminpass"}'
# Save the token from response

# 3. Get pending requests
curl -X GET http://localhost:8000/api/auth/registration-requests/ \
  -H "Authorization: Bearer <token>"

# 4. Approve request (use ID from step 3)
curl -X POST http://localhost:8000/api/auth/approve-request/1/ \
  -H "Authorization: Bearer <token>"

# 5. Login as new user
curl -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"test123"}'
```

## Database Schema

**Table:** `registration_requests`

| Column | Type | Description |
|--------|------|-------------|
| id | Integer | Primary key |
| email | EmailField | User's email |
| first_name | CharField(30) | First name |
| last_name | CharField(30) | Last name |
| department | CharField(100) | Client/Department |
| requested_role | CharField(20) | Requested role (user/dba/admin) |
| password_hash | CharField(255) | Hashed password |
| status | CharField(20) | pending/approved/rejected |
| requested_at | DateTime | When request was submitted |
| processed_at | DateTime | When request was processed |
| processed_by_id | ForeignKey | Superadmin who processed |
| rejection_reason | TextField | Reason if rejected |

## Next Steps

### For Development:
1. Start Django server: `python manage.py runserver`
2. Test endpoints with Postman or curl
3. Check server logs for detailed output

### For Production:
1. Update SECRET_KEY in settings.py
2. Set DEBUG=False
3. Configure ALLOWED_HOSTS
4. Use PostgreSQL instead of SQLite
5. Set up email notifications for approvals

## Notes

- Superadmin role is 'admin' in this system (not 'superadmin')
- Department field is optional and stored uppercase
- Approved requests create users with is_active=True
- Rejected requests remain in database for audit trail
- All views include comprehensive error handling and logging

## Files Modified

1. ✅ `backend/authentication/models.py` - Added RegistrationRequest model
2. ✅ `backend/authentication/views.py` - Added 4 new views
3. ✅ `backend/authentication/urls.py` - Added 4 new routes
4. ✅ `backend/authentication/migrations/0010_registrationrequest.py` - Migration applied

## Status

✅ **Implementation Complete and Ready to Use!**

The signup approval workflow is now fully functional. Users can submit signup requests, and superadmins can approve or reject them from the pending requests dashboard.
