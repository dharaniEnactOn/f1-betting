# Authentication Context Integration Guide

This guide shows how to integrate the authentication context with the existing API endpoints and future frontend components.

## Integration with Existing API Endpoints

The authentication context works seamlessly with the API endpoints created in tasks 3.1 and 3.3:

### Login Flow

```tsx
import { useAuth } from './contexts/AuthContext';

function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // The login function calls the Supabase Auth API
    // which internally uses the POST /api/auth/login endpoint
    const { error } = await login(email, password);
    
    if (error) {
      setError(error.message);
    } else {
      // User is now authenticated
      // The context automatically fetches the profile
      // Navigate to home page
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
      />
      {error && <p className="error">{error}</p>}
      <button type="submit">Login</button>
    </form>
  );
}
```

### Registration Flow

For registration, you'll need to call the API endpoint directly since it requires an invite code:

```tsx
import { useAuth } from './contexts/AuthContext';

function RegisterPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Call the registration API endpoint
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, inviteCode }),
    });

    const data = await response.json();

    if (data.error) {
      setError(data.error.message);
    } else {
      // Registration successful, now log in
      await login(email, password);
      // User is now authenticated and redirected
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
      />
      <input
        type="text"
        value={inviteCode}
        onChange={(e) => setInviteCode(e.target.value)}
        placeholder="Invite Code"
      />
      {error && <p className="error">{error}</p>}
      <button type="submit">Register</button>
    </form>
  );
}
```

### Logout Flow

```tsx
import { useAuth } from './contexts/AuthContext';

function Navbar() {
  const { user, profile, logout } = useAuth();

  const handleLogout = async () => {
    // The logout function calls the Supabase Auth API
    // which internally uses the POST /api/auth/logout endpoint
    await logout();
    // User is now logged out
    // Navigate to login page
  };

  return (
    <nav>
      <div>GP Balance: {profile?.gp_balance}</div>
      <button onClick={handleLogout}>Logout</button>
    </nav>
  );
}
```

## Integration with Protected Routes

Use the auth context to protect routes that require authentication:

```tsx
import { useAuth } from './contexts/AuthContext';
import { Navigate } from 'react-router-dom';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  return <>{children}</>;
}

// Usage in router
<Route
  path="/betting"
  element={
    <ProtectedRoute>
      <BettingPage />
    </ProtectedRoute>
  }
/>
```

## Integration with Admin Routes

Protect admin-only routes:

```tsx
import { useAuth } from './contexts/AuthContext';
import { Navigate } from 'react-router-dom';

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user || !profile?.is_admin) {
    return <Navigate to="/" />;
  }

  return <>{children}</>;
}

// Usage in router
<Route
  path="/admin"
  element={
    <AdminRoute>
      <AdminPage />
    </AdminRoute>
  }
/>
```

## Integration with API Calls

Use the session token for authenticated API calls:

```tsx
import { useAuth } from './contexts/AuthContext';

function BettingPage() {
  const { session, refreshProfile } = useAuth();

  const placeBet = async (betData: any) => {
    const response = await fetch('/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token}`,
      },
      body: JSON.stringify(betData),
    });

    const data = await response.json();

    if (data.error) {
      // Handle error
      console.error(data.error.message);
    } else {
      // Bet placed successfully
      // Refresh profile to get updated GP balance
      await refreshProfile();
    }
  };

  return (
    <div>
      {/* Betting UI */}
    </div>
  );
}
```

## Integration with Real-time Updates

The auth context provides the user ID needed for real-time subscriptions:

```tsx
import { useAuth } from './contexts/AuthContext';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

function OddsDisplay({ raceId }: { raceId: string }) {
  const { user } = useAuth();
  const [odds, setOdds] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;

    // Subscribe to odds updates
    const channel = supabase
      .channel('odds-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'odds_cache',
          filter: `race_weekend_id=eq.${raceId}`,
        },
        (payload) => {
          // Update odds in real-time
          console.log('Odds updated:', payload);
          // Fetch latest odds
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, raceId]);

  return (
    <div>
      {/* Display odds */}
    </div>
  );
}
```

## Session Persistence Implementation

The authentication context implements session persistence as required by Requirement 1.7:

1. **Initial Load**: On app startup, the context calls `supabase.auth.getSession()` to check for an existing session
2. **Session Restoration**: If a valid session exists, it restores the user and fetches their profile
3. **Token Refresh**: Supabase automatically handles token refresh in the background
4. **State Listener**: The context listens for auth state changes via `onAuthStateChange()`
5. **Automatic Updates**: When the session is refreshed, the context automatically updates the user state

This means:
- Users stay logged in across page refreshes
- Users stay logged in across browser tabs
- Sessions are automatically refreshed before expiration
- No manual token management is required

## Error Handling

The context handles common authentication errors:

```tsx
import { useAuth } from './contexts/AuthContext';

function LoginPage() {
  const { login } = useAuth();

  const handleLogin = async (email: string, password: string) => {
    const { error } = await login(email, password);

    if (error) {
      // Handle specific error codes
      switch (error.message) {
        case 'Invalid login credentials':
          // Show "Invalid email or password" message
          break;
        case 'Email not confirmed':
          // Show "Please confirm your email" message
          break;
        default:
          // Show generic error message
          break;
      }
    }
  };
}
```

## Testing the Integration

To test the authentication context integration:

1. **Start the development server**:
   ```bash
   npm run dev
   ```

2. **Test session persistence**:
   - Log in with valid credentials
   - Refresh the page
   - Verify you're still logged in
   - Check that GP balance is displayed

3. **Test logout**:
   - Click the logout button
   - Verify you're redirected to login
   - Refresh the page
   - Verify you're still logged out

4. **Test profile refresh**:
   - Place a bet (when betting UI is implemented)
   - Verify GP balance updates automatically

## Next Steps

The authentication context is now ready for integration with:

- **Task 13.1**: HomePage component (display user's GP balance)
- **Task 13.2**: BettingPage component (use session for API calls)
- **Task 13.3**: LeaderboardPage component (display current user's position)
- **Task 13.4**: WalletPage component (display user's transactions)
- **Task 13.5**: AdminPage component (check admin status)
- **Task 14.1**: Protected routes (use loading and user state)
- **Task 14.2**: Admin routes (check is_admin flag)

All frontend components can now use the `useAuth()` hook to access authentication state and functions.
