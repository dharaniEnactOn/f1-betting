# Database Seeding Guide

This document explains how to seed the F1 Betting Platform database with the 2026 F1 season data.

## What Gets Seeded

The seeding scripts populate the database with:

1. **22 Drivers** from the 2026 F1 roster
   - Driver names, teams, team colors, and driver numbers
   - All 11 teams: McLaren, Red Bull Racing, Mercedes, Ferrari, Aston Martin, Williams, Racing Bulls, Haas, Audi, Alpine, Cadillac

2. **24 Race Weekends** from the 2026 F1 calendar
   - Race names, circuits, countries, and scheduled dates
   - All races from Australian GP (March 8) to Abu Dhabi GP (December 6)

3. **Initial Admin User Setup**
   - Automatic trigger that makes the first registered user an admin
   - Ensures there's always at least one admin to manage the platform

## Seeding Methods

There are three ways to seed the database:

### Method 1: SQL Migration (Recommended for Production)

The seeding data is included in the migration file `003_seed_2026_season.sql`.

**Using Supabase CLI:**
```bash
# Apply all migrations (including seeding)
supabase db reset

# Or apply only the seed migration
supabase migration up 003_seed_2026_season
```

**Using psql:**
```bash
psql -h <host> -U <user> -d <database> -f supabase/migrations/003_seed_2026_season.sql
```

### Method 2: Standalone SQL Script (Recommended for Development)

Use the `seed.sql` file for quick seeding during development.

```bash
# Using psql
psql -h <host> -U <user> -d <database> -f supabase/seed.sql

# Using Supabase CLI
supabase db execute -f supabase/seed.sql
```

This script:
- Shows progress messages
- Displays verification queries at the end
- Is fully idempotent (safe to run multiple times)

### Method 3: Node.js Script (Recommended for Automation)

Use the `seed.js` script for programmatic seeding (useful for testing and CI/CD).

**Prerequisites:**
```bash
npm install @supabase/supabase-js
```

**Environment Variables:**
```bash
export SUPABASE_URL="https://your-project.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
```

**Run the script:**
```bash
node supabase/seed.js
```

The script will:
- Check for existing data to avoid duplicates
- Show detailed progress for each operation
- Display a summary of seeded data
- Exit with error code if seeding fails

## Idempotency

All seeding methods are **idempotent**, meaning they can be run multiple times safely without creating duplicate data.

### How It Works:

**Drivers:**
- Uses `ON CONFLICT (driver_number) DO NOTHING`
- Driver numbers are unique, so duplicate drivers are automatically skipped

**Race Weekends:**
- Checks for existing races with the same name and date before inserting
- Skips races that already exist

**Admin Trigger:**
- Only affects the first user to register
- Subsequent users are not made admin automatically

## Verification

After seeding, verify the data was inserted correctly:

### Check Driver Count:
```sql
SELECT COUNT(*) as driver_count FROM drivers;
-- Expected: 22
```

### Check Race Count:
```sql
SELECT COUNT(*) as race_count FROM race_weekends;
-- Expected: 24
```

### View All Drivers:
```sql
SELECT driver_number, name, team, team_color 
FROM drivers 
ORDER BY driver_number;
```

### View All Races:
```sql
SELECT name, country, scheduled_date, status 
FROM race_weekends 
ORDER BY scheduled_date;
```

### Check Admin Setup:
```sql
SELECT id, email, is_admin 
FROM profiles 
WHERE is_admin = true;
```

## Troubleshooting

### "Duplicate key value violates unique constraint"

This error means the data already exists. This is expected behavior when running the seed script multiple times. The script will skip existing records.

### "Permission denied for table drivers"

Make sure you're using the service role key (not the anon key) when running the Node.js script. The service role key bypasses Row Level Security policies.

### "Function set_first_user_as_admin does not exist"

Run the migration file first:
```bash
supabase migration up 003_seed_2026_season
```

### No Admin User Created

The admin trigger only activates when the **first** user registers. If you already have users in the database, you'll need to manually set a user as admin:

```sql
UPDATE profiles 
SET is_admin = true 
WHERE email = 'your-email@example.com';
```

## Manual Admin Creation

If you need to manually create an admin user:

1. Register a user through the normal registration flow
2. Update their profile to set admin status:

```sql
UPDATE profiles 
SET is_admin = true 
WHERE email = 'admin@example.com';
```

Or use the Supabase dashboard:
1. Go to Authentication > Users
2. Find the user
3. Go to Table Editor > profiles
4. Find the user's profile
5. Set `is_admin` to `true`

## Resetting the Database

To completely reset the database and re-seed:

```bash
# Using Supabase CLI (recommended)
supabase db reset

# This will:
# 1. Drop all tables
# 2. Re-run all migrations (including schema and seeding)
# 3. Apply RLS policies
```

**Warning:** This will delete ALL data in the database, including user accounts and bets!

## Data Sources

The seeding data comes from the design document:
- **Race Calendar:** `.kiro/specs/f1-betting-platform/design.md` - Section "2026 F1 Season Data"
- **Driver Roster:** `.kiro/specs/f1-betting-platform/design.md` - Section "Driver Roster (22 Drivers)"

## Next Steps

After seeding:

1. **Create an admin user** by registering the first account
2. **Generate invite codes** through the admin panel
3. **Invite users** by sharing the invite codes
4. **Activate a race weekend** to start betting

## Support

If you encounter issues with seeding:
1. Check the Supabase logs in the dashboard
2. Verify your environment variables are correct
3. Ensure you have the correct permissions (service role key)
4. Review the verification queries to confirm data was inserted
