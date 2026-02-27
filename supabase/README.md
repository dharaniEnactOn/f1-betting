# Supabase Database Schema

This directory contains the database schema for the F1 Betting Platform.

## Files

- `schema.sql` - Complete database schema with all 10 tables, indexes, and triggers
- `seed.sql` - Standalone seeding script for 2026 F1 season data
- `seed.js` - Node.js seeding script for programmatic seeding
- `migrations/` - Database migration files
  - `001_initial_schema.sql` - Initial schema creation
  - `002_rls_policies.sql` - Row Level Security policies
  - `003_seed_2026_season.sql` - 2026 F1 season data seeding
- `SEEDING.md` - Comprehensive guide for database seeding

## Applying the Schema

### Option 1: Using psql command line

```bash
psql "postgresql://postgres:[YOUR-PASSWORD]@db.wqzcpcoazbpxbyceysym.supabase.co:5432/postgres" -f supabase/schema.sql
```

Replace `[YOUR-PASSWORD]` with your actual Supabase database password.

### Option 2: Using Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy the contents of `schema.sql`
4. Paste into the SQL Editor
5. Click "Run" to execute

### Option 3: Using Node.js script

Run the provided script:

```bash
node supabase/apply-schema.js
```

Make sure you have the `SUPABASE_DB_URL` environment variable set.

## Schema Overview

The schema includes 10 tables:

1. **profiles** - User profiles with GP balance
2. **invite_codes** - Invite codes for registration
3. **drivers** - 2026 F1 driver roster
4. **race_weekends** - Race calendar and status
5. **sessions** - Practice, qualifying, and race sessions
6. **bets** - User bets on race outcomes
7. **transactions** - GP transaction history
8. **odds_cache** - Cached odds calculations
9. **cron_logs** - OpenF1 API polling logs
10. **race_results** - Race results from OpenF1 API

## Indexes

Performance indexes are created on:
- `bets`: user_id, race_weekend_id, market, status
- `transactions`: user_id, race_weekend_id, created_at
- `odds_cache`: race_weekend_id, market, driver_id
- `race_weekends`: status, scheduled_date
- `sessions`: race_weekend_id, status
- `invite_codes`: code, used

## Triggers

- `update_profiles_updated_at` - Automatically updates `updated_at` on profile changes
- `update_bets_updated_at` - Automatically updates `updated_at` on bet changes
- `set_first_user_admin_trigger` - Automatically makes the first registered user an admin

## Database Seeding

The database needs to be seeded with 2026 F1 season data (22 drivers and 24 races).

See **[SEEDING.md](./SEEDING.md)** for detailed instructions on:
- How to seed the database using SQL or Node.js
- Verification steps
- Troubleshooting common issues
- Creating admin users

Quick start:
```bash
# Using SQL
psql -h <host> -U <user> -d <database> -f supabase/seed.sql

# Using Node.js
node supabase/seed.js

# Using Supabase CLI
supabase db reset  # Applies all migrations including seeding
```
