# Authentication Context

This directory contains the authentication context and hooks for the F1 Betting Platform.

## AuthContext

The `AuthContext` provides authentication state and functions throughout the application.

### Features

- **Session Persistence**: Automatically maintains user session across page refreshes (Requirement 1.7)
- **Profile Management**: Fetches and caches user profile data including GP balance and admin status
- **Real-time Updates**: Listens for authentication state changes via Supabase
- **Automatic Refresh**: Handles token refresh automatically through Supabase client

### Usage

#### 1. Wrap your app with AuthProvider

```tsx
import { AuthProvider } from './contexts/AuthContext';

function App() {
  return (
    <AuthProvider>
      {/* Your app components */}
    </AuthProvider>
  );
}
```

#### 2. Use the useAuth hook in components

```tsx
import { useAuth } from './contexts/AuthContext';

function MyComponent() {
  const { user, profile, loading, login, logout, refreshProfile } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <div>Please log in</div>;
  }

  return (
    <div>
      <p>Welcome, {profile?.email}</p>
      <p>GP Balance: {profile?.gp_balance}</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

### API Reference

#### AuthContextType

```typescript
interface AuthContextType {
  user: User | null;              // Current authenticated user from Supabase Auth
  profile: Profile | null;        // User profile with GP balance and admin status
  session: Session | null;        // Current session object
  loading: boolean;               // True during initial auth state check
  login: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;  // Refresh profile data (e.g., after bet placement)
}
```

#### login(email, password)

Authenticates a user with email and password.

**Parameters:**
- `email` (string): User's email address
- `password` (string): User's password

**Returns:**
- `Promise<{ error: AuthError | null }>`: Error object if login fails, null on success

**Example:**
```tsx
const { login } = useAuth();

const handleLogin = async () => {
  const { error } = await login('user@example.com', 'password123');
  if (error) {
    console.error('Login failed:', error.message);
  }
};
```

#### logout()

Logs out the current user and clears session state.

**Returns:**
- `Promise<void>`

**Example:**
```tsx
const { logout } = useAuth();

const handleLogout = async () => {
  await logout();
  // User is now logged out
};
```

#### refreshProfile()

Refreshes the user's profile data from the database. Useful after operations that modify the user's GP balance or other profile fields.

**Returns:**
- `Promise<void>`

**Example:**
```tsx
const { refreshProfile } = useAuth();

const handleBetPlacement = async () => {
  // Place bet...
  await placeBet();
  
  // Refresh profile to get updated GP balance
  await refreshProfile();
};
```

### Session Persistence

The authentication context automatically handles session persistence across page refreshes:

1. On initial load, it checks for an existing session using `supabase.auth.getSession()`
2. If a session exists, it restores the user and fetches their profile
3. It sets up a listener for auth state changes to handle token refresh automatically
4. When the user logs out, it clears all session data

This satisfies **Requirement 1.7**: "Platform maintains user session state across page refreshes"

### Error Handling

The context handles errors gracefully:

- Profile fetch errors are logged to console but don't crash the app
- Login errors are returned to the caller for display to the user
- Logout errors are logged but don't prevent session cleanup

### Integration with Supabase

The context uses the Supabase client configured in `src/lib/supabase.ts`:

- Authentication: `supabase.auth.signInWithPassword()`, `supabase.auth.signOut()`
- Profile data: `supabase.from('profiles').select()`
- Auth state listener: `supabase.auth.onAuthStateChange()`

### Testing

The authentication functionality is covered by property-based tests in task 3.4:

- **Property 3**: Valid Login Grants Access
- **Property 4**: Invalid Login Rejects Access
- **Property 5**: Session Persistence
- **Property 6**: Logout Terminates Session

These tests validate the authentication flow end-to-end using the actual API endpoints.

### Manual Testing

To manually test the authentication context:

1. Start the development server: `npm run dev`
2. Open the browser console to see auth state logs
3. The app will display:
   - Loading state while checking for existing session
   - Login prompt if no user is authenticated
   - User dashboard with GP balance if authenticated
4. Test session persistence by refreshing the page while logged in
5. Test logout by clicking the logout button

### Future Enhancements

The following features may be added in future tasks:

- Registration flow integration (task 3.1)
- Protected route guards (task 14.1)
- Admin-only route protection (task 14.2)
- Error toast notifications (task 15.1)
- Remember me functionality
- Password reset flow
