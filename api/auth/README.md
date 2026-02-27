# Authentication API Endpoints

This directory contains serverless functions for user authentication.

## Endpoints

- [POST /api/auth/register](#post-apiauthregister) - Create new user account
- [POST /api/auth/login](#post-apiauthlogin) - Authenticate user
- [POST /api/auth/logout](#post-apiauthlogout) - Terminate user session

---

## POST /api/auth/register

Creates a new user account with an invite code.

### Request

**Method:** `POST`

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "inviteCode": "ABC123XYZ"
}
```

**Parameters:**
- `email` (string, required): Valid email address
- `password` (string, required): Password (minimum 6 characters)
- `inviteCode` (string, required): Valid unused invite code

### Response

**Success (201 Created):**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "gpBalance": 10000
  },
  "session": {
    "access_token": "jwt_token",
    "refresh_token": "jwt_token",
    "expires_at": 1234567890
  }
}
```

**Error Responses:**

**400 Bad Request - Missing Fields:**
```json
{
  "error": {
    "code": "MISSING_FIELDS",
    "message": "Email, password, and invite code are required"
  }
}
```

**400 Bad Request - Invalid Email:**
```json
{
  "error": {
    "code": "INVALID_EMAIL",
    "message": "Invalid email format"
  }
}
```

**400 Bad Request - Weak Password:**
```json
{
  "error": {
    "code": "WEAK_PASSWORD",
    "message": "Password must be at least 6 characters long"
  }
}
```

**400 Bad Request - Invalid Invite Code:**
```json
{
  "error": {
    "code": "INVALID_INVITE_CODE",
    "message": "Invalid invite code"
  }
}
```

**400 Bad Request - Used Invite Code:**
```json
{
  "error": {
    "code": "INVITE_CODE_USED",
    "message": "This invite code has already been used"
  }
}
```

**405 Method Not Allowed:**
```json
{
  "error": {
    "code": "METHOD_NOT_ALLOWED",
    "message": "Only POST requests are allowed"
  }
}
```

**409 Conflict - User Exists:**
```json
{
  "error": {
    "code": "USER_EXISTS",
    "message": "A user with this email already exists"
  }
}
```

**500 Internal Server Error:**
```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "An unexpected error occurred during registration"
  }
}
```

### Implementation Details

The registration endpoint performs the following operations:

1. **Validates input:**
   - Checks all required fields are present
   - Validates email format using regex
   - Validates password length (minimum 6 characters)

2. **Validates invite code:**
   - Checks if invite code exists in database
   - Verifies invite code has not been used

3. **Creates user account:**
   - Creates user via Supabase Auth
   - Auto-confirms email for simplicity
   - Handles duplicate email errors

4. **Initializes profile:**
   - Creates profile record with 10,000 GP balance
   - Sets is_admin to false
   - Rolls back auth user if profile creation fails

5. **Records initial transaction:**
   - Creates transaction record for initial 10,000 GP
   - Non-critical: logs error but doesn't fail registration

6. **Marks invite code as used:**
   - Updates invite code with used=true, used_by, and used_at
   - Non-critical: logs error but doesn't fail registration

7. **Creates session:**
   - Generates session tokens for immediate login
   - Returns user data and session tokens

### Testing

**Manual Test:**
```bash
# Set environment variables
export VITE_SUPABASE_URL=https://your-project.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Run manual test script
node tests/manual/test-registration.js [invite-code]
```

**Integration Test:**
```bash
npm test tests/api/auth-register.test.ts
```

### Requirements Validated

This endpoint validates the following requirements:
- **Requirement 1.1:** Platform provides registration form accepting email, password, and invite code
- **Requirement 1.2:** Valid credentials with valid unused invite code creates new user account
- **Requirement 1.3:** Invalid or used invite code rejects registration
- **Requirement 2.4:** Invite code is marked as used and associated with user
- **Requirement 3.1:** New user account is initialized with 10,000 GP balance

### Security Considerations

- Uses Supabase service role key for admin operations (bypasses RLS)
- Validates all input before processing
- Implements transaction rollback on profile creation failure
- Auto-confirms email (consider adding email verification in production)
- Password minimum length enforced (consider stronger requirements)
- Rate limiting should be added in production (via Vercel or Supabase)

### Environment Variables

Required environment variables:
- `VITE_SUPABASE_URL`: Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service role key (for admin operations)

### Error Handling

The endpoint implements comprehensive error handling:
- Input validation errors return 400 Bad Request
- Duplicate email returns 409 Conflict
- Server errors return 500 Internal Server Error
- All errors include error code and human-readable message
- Critical failures trigger rollback (delete auth user if profile fails)
- Non-critical failures are logged but don't fail registration


---

## POST /api/auth/login

Authenticates a user with email and password.

### Request

**Method:** `POST`

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Parameters:**
- `email` (string, required): User's email address
- `password` (string, required): User's password

### Response

**Success (200 OK):**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "gpBalance": 10000,
    "isAdmin": false,
    "username": null
  },
  "session": {
    "access_token": "jwt_token",
    "refresh_token": "jwt_token",
    "expires_at": 1234567890
  }
}
```

**Error Responses:**

**400 Bad Request - Missing Fields:**
```json
{
  "error": {
    "code": "MISSING_FIELDS",
    "message": "Email and password are required"
  }
}
```

**401 Unauthorized - Invalid Credentials:**
```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

**405 Method Not Allowed:**
```json
{
  "error": {
    "code": "METHOD_NOT_ALLOWED",
    "message": "Only POST requests are allowed"
  }
}
```

**500 Internal Server Error:**
```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "An unexpected error occurred during login"
  }
}
```

### Implementation Details

The login endpoint performs the following operations:

1. **Validates input:**
   - Checks email and password are present

2. **Authenticates user:**
   - Calls Supabase Auth signInWithPassword
   - Returns 401 if credentials are invalid

3. **Fetches user profile:**
   - Retrieves GP balance, admin status, and username
   - Continues without profile data if fetch fails (non-critical)

4. **Returns session:**
   - Returns user data and session tokens
   - Client stores tokens for subsequent authenticated requests

### Testing

**Manual Test:**
```bash
# Set environment variables
export VITE_SUPABASE_URL=https://your-project.supabase.co
export VITE_SUPABASE_ANON_KEY=your_anon_key
export SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Run manual test script
node tests/manual/test-login-logout.js
```

**Integration Test:**
```bash
npm test tests/api/auth-login.test.ts
```

### Requirements Validated

This endpoint validates the following requirements:
- **Requirement 1.5:** Platform provides login form accepting email and password
- **Requirement 1.6:** Valid login credentials authenticate via Supabase Auth and grant access

### Security Considerations

- Uses Supabase anon key (respects RLS policies)
- Does not expose detailed error messages (generic "Invalid email or password")
- Returns session tokens for client-side storage
- Session tokens should be stored securely (httpOnly cookies in production)
- Rate limiting should be added in production

### Environment Variables

Required environment variables:
- `VITE_SUPABASE_URL`: Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: Supabase anon key

---

## POST /api/auth/logout

Terminates a user's session.

### Request

**Method:** `POST`

**Headers:**
```
Content-Type: application/json
Authorization: Bearer {access_token}
```

**Body:** Empty

### Response

**Success (200 OK):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

**Error Responses:**

**401 Unauthorized - Missing Token:**
```json
{
  "error": {
    "code": "MISSING_TOKEN",
    "message": "Authorization token is required"
  }
}
```

**405 Method Not Allowed:**
```json
{
  "error": {
    "code": "METHOD_NOT_ALLOWED",
    "message": "Only POST requests are allowed"
  }
}
```

**500 Internal Server Error - Logout Failed:**
```json
{
  "error": {
    "code": "LOGOUT_ERROR",
    "message": "Failed to logout",
    "details": "error details"
  }
}
```

**500 Internal Server Error:**
```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "An unexpected error occurred during logout"
  }
}
```

### Implementation Details

The logout endpoint performs the following operations:

1. **Validates authorization:**
   - Checks Authorization header is present
   - Extracts Bearer token from header

2. **Signs out user:**
   - Creates Supabase client with user's token
   - Calls Supabase Auth signOut
   - Invalidates the session token

3. **Returns success:**
   - Returns success message
   - Client should clear stored tokens

### Testing

**Manual Test:**
```bash
# Set environment variables
export VITE_SUPABASE_URL=https://your-project.supabase.co
export VITE_SUPABASE_ANON_KEY=your_anon_key
export SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Run manual test script
node tests/manual/test-login-logout.js
```

**Integration Test:**
```bash
npm test tests/api/auth-logout.test.ts
```

### Requirements Validated

This endpoint validates the following requirements:
- **Requirement 1.8:** Platform provides logout function that terminates user session

### Security Considerations

- Requires valid access token in Authorization header
- Invalidates session on server side
- Client must clear stored tokens after logout
- Token should be removed from client storage immediately

### Environment Variables

Required environment variables:
- `VITE_SUPABASE_URL`: Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: Supabase anon key

---

## Session Management

### Session Persistence (Requirement 1.7)

Session persistence is handled on the client side:

1. **After Login:**
   - Client receives `access_token` and `refresh_token`
   - Client stores tokens in localStorage or sessionStorage
   - Client includes `Authorization: Bearer {access_token}` header in subsequent requests

2. **On Page Refresh:**
   - Client reads tokens from storage
   - Client validates token expiration
   - If token expired, client uses refresh_token to get new access_token
   - If refresh fails, client redirects to login

3. **Token Refresh:**
   - Supabase client handles automatic token refresh
   - Client should implement token refresh logic using Supabase client
   - Refresh tokens are long-lived (default 30 days)

4. **On Logout:**
   - Client calls logout endpoint
   - Client clears all stored tokens
   - Client redirects to login page

### Example Client Implementation

```typescript
// Store session after login
const { user, session } = await loginResponse.json();
localStorage.setItem('access_token', session.access_token);
localStorage.setItem('refresh_token', session.refresh_token);

// Restore session on page load
const accessToken = localStorage.getItem('access_token');
if (accessToken) {
  // Validate and use token
  // Supabase client will handle refresh automatically
}

// Clear session on logout
await fetch('/api/auth/logout', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`
  }
});
localStorage.removeItem('access_token');
localStorage.removeItem('refresh_token');
```

### Security Best Practices

1. **Token Storage:**
   - Use httpOnly cookies in production (prevents XSS attacks)
   - Avoid localStorage for sensitive tokens if possible
   - Implement CSRF protection with cookies

2. **Token Expiration:**
   - Access tokens expire after 1 hour (default)
   - Refresh tokens expire after 30 days (default)
   - Implement automatic token refresh

3. **Rate Limiting:**
   - Add rate limiting to login endpoint (prevent brute force)
   - Add rate limiting to logout endpoint (prevent abuse)
   - Use Vercel Edge Config or Supabase rate limiting

4. **Password Requirements:**
   - Current: minimum 6 characters
   - Production: enforce stronger requirements (uppercase, lowercase, numbers, symbols)
   - Consider implementing password strength meter

5. **Email Verification:**
   - Current: auto-confirm email for simplicity
   - Production: send verification email before allowing login
   - Implement email verification flow
