# F1 Betting Platform - Local Setup Guide

Complete guide to running the F1 Betting Platform on your local machine.

## Prerequisites

Before you begin, make sure you have:

- **Node.js 18+** and **npm** installed
- **Git** installed
- A **Supabase account** (free tier works fine)
- A code editor (VS Code recommended)

## Step 1: Clone and Install

```bash
# Clone the repository (if not already done)
git clone <your-repo-url>
cd f1

# Install dependencies
npm install
```

## Step 2: Set Up Supabase

### 2.1 Create a Supabase Project

1. Go to [https://supabase.com](https://supabase.com)
2. Sign in or create an account
3. Click "New Project"
4. Fill in:
   - **Name**: F1 Betting Platform (or any name)
   - **Database Password**: Choose a strong password (save this!)
   - **Region**: Choose closest to you
5. Click "Create new project" and wait for it to initialize (~2 minutes)

### 2.2 Get Your Supabase Credentials

Once your project is ready:

1. Go to **Project Settings** (gear icon in sidebar)
2. Click **API** in the left menu
3. You'll need these values:
   - **Project URL** (looks like: `https://xxxxx.supabase.co`)
   - **anon public** key (under "Project API keys")
   - **service_role** key (under "Project API keys" - click "Reveal" to see it)

### 2.3 Apply Database Schema

1. In your Supabase project, go to **SQL Editor** (in sidebar)
2. Click **New Query**
3. Copy the contents of `supabase/schema.sql` from this project
4. Paste into the SQL editor
5. Click **Run** (or press Ctrl+Enter)
6. You should see "Success. No rows returned"

### 2.4 Apply Row Level Security Policies

1. Still in **SQL Editor**, click **New Query**
2. Copy the contents of `supabase/rls_policies.sql`
3. Paste and **Run**
4. You should see "Success. No rows returned"

### 2.5 Enable Realtime for odds_cache Table

1. In **SQL Editor**, click **New Query**
2. Run this SQL:
```sql
-- Enable realtime for odds_cache table
ALTER PUBLICATION supabase_realtime ADD TABLE odds_cache;
```
3. Click **Run**

### 2.6 Seed the Database

You have two options:

**Option A: Using the Node.js seeding script (Recommended)**

```bash
# Make sure you've set up .env first (see Step 3)
node supabase/seed.js
```

**Option B: Using SQL directly**

1. In **SQL Editor**, click **New Query**
2. Copy the contents of `supabase/seed.sql`
3. Paste and **Run**

This will populate:
- 24 races from the 2026 F1 calendar
- 22 drivers from the 2026 F1 roster
- An admin user (you'll need to create this manually or via the script)

## Step 3: Configure Environment Variables

### 3.1 Create .env File

```bash
# Copy the example file
cp .env.example .env
```

### 3.2 Fill in Your Credentials

Open `.env` in your editor and fill in the values from Step 2.2:

```env
# Supabase Configuration
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_public_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

**Important Notes:**
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are used by the frontend (exposed to browser)
- `SUPABASE_SERVICE_ROLE_KEY` is used by serverless functions (server-side only, never exposed)
- Never commit `.env` to git (it's already in `.gitignore`)

## Step 4: Create an Admin User

You need at least one admin user to manage the platform.

### Option A: Using Supabase Dashboard

1. Go to **Authentication** → **Users** in Supabase dashboard
2. Click **Add user** → **Create new user**
3. Fill in:
   - **Email**: your email
   - **Password**: choose a password
   - **Auto Confirm User**: ✅ Check this
4. Click **Create user**
5. Go to **Table Editor** → **profiles** table
6. Find your user row and set `is_admin` to `true`

### Option B: Using SQL

**IMPORTANT:** First, set up the automatic profile creation trigger:

1. In **SQL Editor**, copy and run the entire contents of `supabase/fix_profile_creation.sql`
   - This creates a trigger that automatically creates profiles for new users
   - It also creates a profile for your existing admin user if needed
   - **Make sure to change the email in the script to match your admin email!**

2. The script will:
   - Create a trigger for future user signups
   - Create a profile for your existing admin user
   - Set the user as admin
   - Create the initial balance transaction

**Alternative: Manual Profile Creation**

If you already have a user in `auth.users` but no profile, run this:

```sql
-- Replace 'YOUR_USER_ID' with the actual UUID from auth.users table
-- Replace 'admin@example.com' with your actual email

INSERT INTO profiles (id, email, gp_balance, is_admin)
SELECT 
  id,
  email,
  10000,
  true
FROM auth.users
WHERE email = 'admin@example.com' -- Change this to your email
ON CONFLICT (id) DO UPDATE SET is_admin = true;

-- Create initial balance transaction
INSERT INTO transactions (user_id, transaction_type, amount, balance_after, notes)
SELECT 
  id,
  'initial_balance',
  10000,
  10000,
  'Initial GP balance on registration'
FROM auth.users
WHERE email = 'admin@example.com' -- Change this to your email
AND NOT EXISTS (
  SELECT 1 FROM transactions 
  WHERE user_id = auth.users.id 
  AND transaction_type = 'initial_balance'
);
```

## Step 5: Generate Invite Codes

Users need invite codes to register. Create some:

### Option A: Using the Admin Panel (After Step 6)

1. Start the dev server (see Step 6)
2. Log in as admin
3. Go to Admin page
4. Click "Generate Invite Codes"
5. Enter how many codes you want
6. Share the codes with your friends

### Option B: Using SQL

```sql
-- Generate 10 invite codes
INSERT INTO invite_codes (code, created_by)
SELECT 
  substr(md5(random()::text), 1, 8),
  (SELECT id FROM profiles WHERE is_admin = true LIMIT 1)
FROM generate_series(1, 10);

-- View the generated codes
SELECT code, used FROM invite_codes WHERE used = false;
```

## Step 6: Start the Development Server

```bash
npm run dev
```

You should see:

```
  VITE v7.3.1  ready in XXX ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

Open your browser to `http://localhost:5173/`

## Step 7: Test the Application

### 7.1 Register a User

1. Go to `http://localhost:5173/register`
2. Enter:
   - Email
   - Password
   - One of the invite codes you generated
3. Click "Register"
4. You should be redirected to the home page

### 7.2 Activate a Race Weekend (Admin Only)

1. Log in as admin
2. Go to `/admin`
3. Find an upcoming race
4. Click "Activate"
5. The race should now show as active on the home page

### 7.3 Place a Bet

1. Go to home page
2. Click "Place Bets" on the active race
3. Select a driver in each market
4. Enter bet amounts
5. Click "Place Bet"
6. Your GP balance should decrease

## Common Issues and Solutions

### Issue: "Failed to fetch" or "Network Error"

**Solution:** Make sure your Supabase credentials in `.env` are correct.

```bash
# Check your .env file
cat .env

# Verify the URL is correct (should start with https://)
# Verify the keys are complete (they're long strings)
```

### Issue: "Invalid API key" or "Unauthorized"

**Solution:** You might be using the wrong key. Make sure:
- Frontend uses `VITE_SUPABASE_ANON_KEY`
- Serverless functions use `SUPABASE_SERVICE_ROLE_KEY`

### Issue: "Table does not exist"

**Solution:** You need to apply the database schema.

```bash
# Go to Supabase SQL Editor and run:
# 1. supabase/schema.sql
# 2. supabase/rls_policies.sql
```

### Issue: "No drivers found" or "No races found"

**Solution:** You need to seed the database.

```bash
# Run the seeding script
node supabase/seed.js

# Or apply supabase/seed.sql in SQL Editor
```

### Issue: User exists in auth.users but not in profiles table

**Solution:** The automatic profile creation trigger wasn't set up. Run this SQL:

```sql
-- Run the fix script
-- Copy and paste the entire contents of supabase/fix_profile_creation.sql
-- Make sure to change the email to match your user's email!
```

Or manually create the profile:

```sql
-- Replace with your actual email
INSERT INTO profiles (id, email, gp_balance, is_admin)
SELECT id, email, 10000, true
FROM auth.users
WHERE email = 'your@email.com'
ON CONFLICT (id) DO UPDATE SET is_admin = true;

-- Create initial transaction
INSERT INTO transactions (user_id, transaction_type, amount, balance_after, notes)
SELECT id, 'initial_balance', 10000, 10000, 'Initial GP balance'
FROM auth.users
WHERE email = 'your@email.com'
AND NOT EXISTS (
  SELECT 1 FROM transactions 
  WHERE user_id = auth.users.id 
  AND transaction_type = 'initial_balance'
);
```

### Issue: Port 5173 already in use

**Solution:** Another process is using that port.

```bash
# Kill the process using port 5173
# Windows:
netstat -ano | findstr :5173
taskkill /PID <PID> /F

# Mac/Linux:
lsof -ti:5173 | xargs kill -9

# Or use a different port
npm run dev -- --port 3000
```

### Issue: "Cannot find module" errors

**Solution:** Reinstall dependencies.

```bash
# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

## Running Tests

### Run All Tests (Excluding API Tests)
```bash
npm test
```

### Run Unit Tests Only (Fast)
```bash
npm run test:unit
```

### Run Integration Tests (Requires Supabase)
```bash
npm run test:integration
```

### Run API Tests (Requires Dev Server)
```bash
# Terminal 1: Start dev server
npm run dev

# Terminal 2: Run API tests
vitest --run tests/api/
```

## Project Structure

```
f1/
├── api/                          # Vercel serverless functions
│   ├── auth/                    # Authentication endpoints
│   ├── bets/                    # Betting endpoints
│   ├── odds/                    # Odds endpoints
│   ├── admin/                   # Admin endpoints
│   ├── cron/                    # Cron jobs
│   └── lib/                     # Shared backend utilities
├── src/
│   ├── components/              # React components
│   │   ├── Navbar/             # Navigation bar
│   │   ├── DriverCard/         # Driver selection card
│   │   ├── BetActionModal/     # Bet modification modal
│   │   └── ...
│   ├── pages/                   # Page components
│   │   ├── HomePage/           # Dashboard
│   │   ├── BettingPage/        # Betting interface
│   │   ├── AdminPage/          # Admin panel
│   │   └── ...
│   ├── contexts/                # React contexts
│   │   └── AuthContext.tsx     # Authentication state
│   ├── hooks/                   # Custom React hooks
│   │   └── useOddsSubscription.ts  # Real-time odds
│   ├── lib/                     # Frontend utilities
│   │   ├── supabase.ts         # Supabase client
│   │   └── errors.ts           # Error handling
│   └── types/                   # TypeScript types
├── supabase/
│   ├── schema.sql              # Database schema
│   ├── rls_policies.sql        # Security policies
│   ├── seed.sql                # Seed data (SQL)
│   └── seed.js                 # Seed data (Node.js)
├── tests/
│   ├── api/                    # API endpoint tests
│   ├── integration/            # Integration tests
│   ├── property/               # Property-based tests
│   └── unit/                   # Unit tests
├── .env                        # Environment variables (create this)
├── .env.example                # Environment template
├── package.json                # Dependencies and scripts
└── vite.config.ts              # Vite configuration
```

## Available Scripts

```bash
# Development
npm run dev              # Start dev server (http://localhost:5173)
npm run build            # Build for production
npm run preview          # Preview production build

# Testing
npm test                 # Run all tests
npm run test:unit        # Run unit tests only
npm run test:integration # Run integration tests
npm run test:watch       # Run tests in watch mode
npm run test:ui          # Run tests with UI

# Code Quality
npm run lint             # Run ESLint
```

## Next Steps

Once you have the application running locally:

1. **Explore the Admin Panel** - Activate races, generate invite codes, manage users
2. **Test the Betting Flow** - Place bets, raise, fold, switch
3. **Check Real-time Updates** - Open two browser windows and see odds update live
4. **Review the Code** - Explore the codebase to understand the architecture
5. **Run Tests** - Verify everything works with `npm test`

## Need Help?

- Check the [Design Document](.kiro/specs/f1-betting-platform/design.md) for architecture details
- Check the [Requirements Document](.kiro/specs/f1-betting-platform/requirements.md) for feature specifications
- Check the [Test Results Summary](TEST_RESULTS_SUMMARY.md) for test information
- Review the API documentation in `api/*/README.md` files

## Deployment

When you're ready to deploy to production, see the deployment guide in the main README.md.

---

**Happy Betting! 🏎️💨**
