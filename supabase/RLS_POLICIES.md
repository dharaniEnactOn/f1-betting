# Row Level Security (RLS) Policies

## Overview

This document describes the Row Level Security policies implemented for the F1 Betting Platform. RLS ensures that users can only access data they're authorized to see, protecting privacy and maintaining data integrity.

## What is Row Level Security?

Row Level Security (RLS) is a PostgreSQL feature that allows you to control which rows users can access in a table. Instead of granting blanket access to entire tables, RLS policies define fine-grained rules that are automatically enforced at the database level.

## Policy Architecture

### Three Access Levels

1. **Public Access**: Anyone can read (e.g., drivers, race_weekends)
2. **User-Specific Access**: Users can only see their own data (e.g., bets, transactions)
3. **Admin-Only Access**: Only admins can access (e.g., cron_logs, all bets)

### Service Role Bypass

System operations (cron jobs, settlement processes) use the Supabase service role key, which bypasses RLS entirely. This allows automated processes to:
- Insert transactions
- Update odds cache
- Log cron executions
- Settle bets

## Policy Details by Table

### 1. Profiles

**Read Access**
- ✅ All authenticated users can read all profiles
- 📊 Required for leaderboard functionality

**Write Access**
- ✅ Users can insert their own profile during registration
- ✅ Users can update their own profile (username, email)
- ❌ Users CANNOT modify `is_admin` or `gp_balance` fields
- ✅ Admins can update any profile including protected fields

**Security Notes**
- Protected fields prevent users from giving themselves admin privileges
- Protected fields prevent users from artificially inflating their GP balance
- Leaderboard requires read access to all profiles

### 2. Invite Codes

**Read Access**
- ✅ Anyone (including unauthenticated) can read unused codes
- 📝 Required for registration validation
- ✅ Admins can read all codes (including used ones)

**Write Access**
- ✅ Admins can insert new invite codes
- ✅ Admins can update invite codes (mark as used)

**Security Notes**
- Unauthenticated access to unused codes allows registration validation
- Used codes are hidden from non-admins to prevent information leakage
- Only admins can generate and manage codes

### 3. Drivers

**Read Access**
- ✅ All users can read all drivers
- 📊 Public data needed for betting interface

**Write Access**
- ✅ Admins can insert drivers
- ✅ Admins can update drivers

**Security Notes**
- Driver data is public and static (2026 roster)
- Only admins can modify to prevent data corruption

### 4. Race Weekends

**Read Access**
- ✅ All users can read all race weekends
- 📊 Required for race calendar and betting interface

**Write Access**
- ✅ Admins can insert race weekends
- ✅ Admins can update race weekends (activate, change stage)

**Security Notes**
- Race weekend data is public
- Only admins can activate races and manage stages

### 5. Sessions

**Read Access**
- ✅ All users can read all sessions
- 📊 Required for session status and countdown timers

**Write Access**
- ✅ Admins can insert sessions
- ✅ Admins can update sessions

**Security Notes**
- Session data is public
- Only admins can manage session data

### 6. Bets

**Read Access**
- ✅ Users can read only their own bets
- ✅ Admins can read all bets
- 🔒 Privacy protection for betting activity

**Write Access**
- ✅ Users can insert their own bets
- ✅ Users can update only their own active bets
- ✅ Admins can update any bet (for settlement)

**Security Notes**
- Users cannot see other users' bets (privacy)
- Users can only modify active bets (not folded or settled)
- Admins need access to all bets for settlement and monitoring
- Service role can update bets during automated settlement

### 7. Transactions

**Read Access**
- ✅ Users can read only their own transactions
- ✅ Admins can read all transactions
- 🔒 Privacy protection for financial history

**Write Access**
- ✅ System can insert transactions (via service role)
- ❌ Users cannot insert or modify transactions

**Security Notes**
- Transaction history is private to each user
- Only system can create transactions (prevents fraud)
- Admins can view all transactions for auditing

### 8. Odds Cache

**Read Access**
- ✅ All users can read odds cache
- 📊 Required for real-time odds display

**Write Access**
- ✅ System can insert/update odds cache (via service role)
- ❌ Users and admins cannot modify odds

**Security Notes**
- Odds are public and calculated by system
- No user or admin can manipulate odds
- Real-time updates via Supabase Realtime

### 9. Cron Logs

**Read Access**
- ✅ Admins can read cron logs
- ❌ Regular users cannot access logs

**Write Access**
- ✅ System can insert cron logs (via service role)
- ❌ Users and admins cannot modify logs

**Security Notes**
- Logs contain sensitive API responses and errors
- Only admins need access for debugging
- System automatically logs all cron executions

### 10. Race Results

**Read Access**
- ✅ All users can read race results
- 📊 Required for settlement breakdown and results page

**Write Access**
- ✅ System can insert race results (via service role)
- ✅ Admins can insert race results (for manual settlement)

**Security Notes**
- Race results are public after settlement
- System automatically inserts results from OpenF1 API
- Admins can manually insert results if API fails

## Testing RLS Policies

### Test as Regular User

```sql
-- Set role to a regular user
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims TO '{"sub": "user-uuid-here"}';

-- Try to read own bets (should work)
SELECT * FROM bets WHERE user_id = 'user-uuid-here';

-- Try to read other user's bets (should return empty)
SELECT * FROM bets WHERE user_id = 'other-user-uuid';

-- Try to update own profile (should work)
UPDATE profiles SET username = 'newname' WHERE id = 'user-uuid-here';

-- Try to update gp_balance (should fail)
UPDATE profiles SET gp_balance = 999999 WHERE id = 'user-uuid-here';
```

### Test as Admin

```sql
-- Set role to an admin user
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims TO '{"sub": "admin-uuid-here"}';

-- Try to read all bets (should work)
SELECT * FROM bets;

-- Try to update any user's gp_balance (should work)
UPDATE profiles SET gp_balance = 15000 WHERE id = 'any-user-uuid';

-- Try to activate a race (should work)
UPDATE race_weekends SET status = 'active', current_stage = 1 WHERE id = 'race-uuid';
```

### Test as Service Role

```sql
-- Service role bypasses all RLS
-- Use service role key in Supabase client

-- Can insert transactions
INSERT INTO transactions (user_id, transaction_type, amount, balance_after)
VALUES ('user-uuid', 'payout', 5000, 15000);

-- Can update odds cache
UPDATE odds_cache SET odds = 2.5 WHERE race_weekend_id = 'race-uuid';
```

## Common Patterns

### Check if User is Admin

```sql
EXISTS (
  SELECT 1 FROM profiles
  WHERE id = auth.uid() AND is_admin = true
)
```

This pattern is used in all admin-only policies to verify admin status.

### Check if User Owns Resource

```sql
auth.uid() = user_id
```

This pattern is used in user-specific policies to verify ownership.

### Prevent Field Modification

```sql
WITH CHECK (
  field_name = (SELECT field_name FROM table WHERE id = auth.uid())
)
```

This pattern prevents users from modifying protected fields.

## Applying RLS Policies

### Method 1: Apply Full Schema (Recommended)

```bash
node supabase/apply-schema.js
```

This applies the complete schema including RLS policies.

### Method 2: Apply RLS Migration Only

```bash
# Using Supabase CLI
supabase db push

# Or manually in SQL editor
-- Copy contents of supabase/migrations/002_rls_policies.sql
-- Paste into Supabase SQL editor
-- Execute
```

### Method 3: Apply Standalone RLS File

```bash
# Using psql
psql "postgresql://postgres:password@host:5432/postgres" < supabase/rls_policies.sql

# Or in Supabase SQL editor
-- Copy contents of supabase/rls_policies.sql
-- Paste into Supabase SQL editor
-- Execute
```

## Verifying RLS Policies

### Check if RLS is Enabled

```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public';
```

All tables should have `rowsecurity = true`.

### List All Policies

```sql
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

Should show all policies defined in this document.

### Count Policies by Table

```sql
SELECT tablename, COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;
```

Expected counts:
- profiles: 4 policies
- invite_codes: 4 policies
- drivers: 3 policies
- race_weekends: 3 policies
- sessions: 3 policies
- bets: 5 policies
- transactions: 2 policies
- odds_cache: 1 policy
- cron_logs: 1 policy
- race_results: 2 policies

**Total: 28 policies**

## Security Best Practices

### 1. Always Use Authenticated Context

When making queries from the frontend, always use the authenticated Supabase client:

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY // Uses user's JWT
);

// This query automatically respects RLS
const { data, error } = await supabase
  .from('bets')
  .select('*');
```

### 2. Use Service Role for System Operations

For backend operations (cron jobs, settlement), use the service role key:

```typescript
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // Bypasses RLS
);

// This can insert transactions
await supabaseAdmin
  .from('transactions')
  .insert({ user_id, transaction_type, amount, balance_after });
```

### 3. Never Expose Service Role Key

- ❌ Never use service role key in frontend code
- ❌ Never commit service role key to version control
- ✅ Only use service role key in backend/serverless functions
- ✅ Store service role key in environment variables

### 4. Test Policies Thoroughly

- Test as regular user (should see only own data)
- Test as admin (should see all data)
- Test as unauthenticated (should see only public data)
- Test edge cases (empty results, unauthorized access)

## Troubleshooting

### "Row level security is enabled but no policy exists"

This error means RLS is enabled but no policy allows the operation.

**Solution**: Check if the appropriate policy exists for the operation you're trying to perform.

### "Permission denied for table X"

This error means the user doesn't have the required role or the policy check failed.

**Solution**: Verify the user's authentication status and admin flag.

### Policies Not Working

1. Check if RLS is enabled: `SELECT rowsecurity FROM pg_tables WHERE tablename = 'your_table';`
2. Check if policies exist: `SELECT * FROM pg_policies WHERE tablename = 'your_table';`
3. Verify user authentication: `SELECT auth.uid();` should return user UUID
4. Check policy logic: Review the USING and WITH CHECK clauses

## Requirements Validated

✅ **Requirement 2.11**: User-specific access controls (users see only their own bets/transactions)
✅ **Requirement 2.12**: Admin-only access controls for management functions
✅ **Requirement 2.13**: Privacy rules for betting stages and user data

## Files

- `supabase/rls_policies.sql` - Standalone RLS policies file
- `supabase/migrations/002_rls_policies.sql` - Migration file for RLS policies
- `supabase/schema.sql` - Complete schema including RLS policies
- `supabase/RLS_POLICIES.md` - This documentation file
