# Routing and Navigation Implementation

This document describes the routing and navigation implementation for the F1 Betting Platform.

## Overview

The application uses React Router v6 for client-side routing with protected routes and navigation guards.

## Route Structure

### Public Routes
- `/login` - Login page (LoginPage)
- `/register` - Registration page with invite code (RegisterPage)

### Protected Routes (Require Authentication)
- `/` - Home page with active race dashboard (HomePage)
- `/bet/:raceId` - Betting page for specific race (BettingPage)
- `/leaderboard` - User leaderboard by GP balance (LeaderboardPage)
- `/wallet` - Transaction history (WalletPage)
- `/how-it-works` - Platform guide (HowItWorksPage)
- `/results/:raceId` - Race results and settlement (ResultsPage)

### Admin-Only Routes
- `/admin` - Admin dashboard (AdminPage)
  - Requires authentication AND admin privileges
  - Non-admin users are redirected to home page

### Special Routes
- `*` - 404 Not Found page (NotFoundPage)

## Navigation Guards

### ProtectedRoute Component
Located at `src/components/ProtectedRoute/index.tsx`

**Features:**
1. **Authentication Check**: Redirects unauthenticated users to `/login`
2. **Route Persistence**: Saves intended route in location state
3. **Admin Check**: Redirects non-admin users from admin routes to home
4. **Loading State**: Shows loading indicator while checking auth status

**Usage:**
```tsx
<Route
  path="/protected"
  element={
    <ProtectedRoute>
      <ProtectedPage />
    </ProtectedRoute>
  }
/>

<Route
  path="/admin"
  element={
    <ProtectedRoute requireAdmin={true}>
      <AdminPage />
    </ProtectedRoute>
  }
/>
```

## Route Persistence After Login

When an unauthenticated user tries to access a protected route:

1. `ProtectedRoute` redirects to `/login` with `state={{ from: location }}`
2. `LoginPage` reads the intended route from location state
3. After successful login, user is redirected to the intended route
4. If no intended route exists, user is redirected to home (`/`)

**Example Flow:**
```
User visits /wallet (protected)
  → Redirected to /login (with state.from = /wallet)
  → User logs in successfully
  → Redirected to /wallet (original destination)
```

## Layout Component

Located at `src/components/Layout/index.tsx`

Wraps all protected routes with:
- Navbar with navigation links and GP balance
- Consistent dark theme background
- Mobile-responsive layout

## Navigation Links

The Navbar component provides navigation to:
- Home
- Leaderboard
- Wallet
- How It Works
- Admin (visible only to admins)
- Logout button

Mobile users see a hamburger menu with the same links.

## Implementation Details

### App.tsx
Main routing configuration using `BrowserRouter` and `Routes`.

### Authentication Integration
- Uses `useAuth()` hook from `AuthContext`
- Checks `user` for authentication status
- Checks `profile.is_admin` for admin privileges
- Handles loading state during auth initialization

### Toast Notifications
- Configured with F1 theme colors
- Shows success/error messages for login/logout
- Positioned at top-right

## Testing

Integration tests located at `tests/integration/routing.test.tsx`

**Test Coverage:**
- ✅ Redirects unauthenticated users to login
- ✅ Renders 404 page for unknown routes
- ✅ Allows access to public routes without authentication

## Requirements Validated

- **Requirement 3.7**: Routing configuration for all 7 pages
- **Requirement 1.9**: Navigation guards and route persistence
- All routes properly configured with authentication checks
- Admin routes restricted to admin users only
- Intended route persisted after login
- 404 handling for unknown routes
