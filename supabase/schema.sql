-- F1 Betting Platform Database Schema
-- This schema creates all 10 tables with foreign key relationships, constraints, and indexes

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles table (extends Supabase auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  username TEXT,
  gp_balance INTEGER NOT NULL DEFAULT 10000,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Invite codes table
CREATE TABLE invite_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  used BOOLEAN NOT NULL DEFAULT false,
  used_by UUID REFERENCES profiles(id),
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ
);

-- 3. Drivers table
CREATE TABLE drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  team TEXT NOT NULL,
  team_color TEXT NOT NULL, -- hex color code
  driver_number INTEGER NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Race weekends table
CREATE TABLE race_weekends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL, -- e.g., "Australian Grand Prix"
  circuit TEXT NOT NULL,
  country TEXT NOT NULL,
  scheduled_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming', -- upcoming, active, completed
  current_stage INTEGER DEFAULT 0, -- 0=inactive, 1=blind, 2=post-practice, 3=post-qualifying, 4=race
  stage_end_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

-- 5. Sessions table
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_weekend_id UUID NOT NULL REFERENCES race_weekends(id) ON DELETE CASCADE,
  session_type TEXT NOT NULL, -- practice, qualifying, race
  scheduled_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled, in_progress, completed
  openf1_session_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Bets table
CREATE TABLE bets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  race_weekend_id UUID NOT NULL REFERENCES race_weekends(id) ON DELETE CASCADE,
  market TEXT NOT NULL, -- race_winner, podium, fastest_lap
  driver_ids JSONB NOT NULL, -- array of driver UUIDs (1 for winner/fastest, 3 for podium)
  amount INTEGER NOT NULL,
  placed_at_stage INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', -- active, folded, settled
  payout INTEGER DEFAULT 0,
  correct_picks INTEGER DEFAULT NULL, -- Number of correct picks for podium market (0-3), NULL for other markets
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Transactions table
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL, -- initial_balance, bet_placed, raise, fold, switch, payout, manual_adjustment
  amount INTEGER NOT NULL, -- positive for credits, negative for debits
  balance_after INTEGER NOT NULL,
  race_weekend_id UUID REFERENCES race_weekends(id),
  bet_id UUID REFERENCES bets(id),
  admin_id UUID REFERENCES profiles(id), -- for manual adjustments
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Odds cache table
CREATE TABLE odds_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_weekend_id UUID NOT NULL REFERENCES race_weekends(id) ON DELETE CASCADE,
  market TEXT NOT NULL,
  driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  odds DECIMAL(10, 2),
  total_pool INTEGER NOT NULL,
  total_on_driver INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(race_weekend_id, market, driver_id)
);

-- 9. Cron logs table
CREATE TABLE cron_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  race_weekend_id UUID REFERENCES race_weekends(id),
  openf1_response JSONB,
  error TEXT,
  settled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Race results table
CREATE TABLE race_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_weekend_id UUID NOT NULL UNIQUE REFERENCES race_weekends(id) ON DELETE CASCADE,
  winner_driver_id UUID NOT NULL REFERENCES drivers(id),
  podium_driver_ids JSONB NOT NULL, -- array of 3 driver UUIDs
  fastest_lap_driver_id UUID NOT NULL REFERENCES drivers(id),
  openf1_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for performance optimization
CREATE INDEX idx_bets_user_id ON bets(user_id);
CREATE INDEX idx_bets_race_weekend_id ON bets(race_weekend_id);
CREATE INDEX idx_bets_market ON bets(market);
CREATE INDEX idx_bets_status ON bets(status);

-- Create partial unique index to enforce one active bet per market per user per race
CREATE UNIQUE INDEX idx_bets_unique_active ON bets(user_id, race_weekend_id, market) WHERE status = 'active';

CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_race_weekend_id ON transactions(race_weekend_id);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);

CREATE INDEX idx_odds_cache_race_weekend_id ON odds_cache(race_weekend_id);
CREATE INDEX idx_odds_cache_market ON odds_cache(market);
CREATE INDEX idx_odds_cache_driver_id ON odds_cache(driver_id);

CREATE INDEX idx_race_weekends_status ON race_weekends(status);
CREATE INDEX idx_race_weekends_scheduled_date ON race_weekends(scheduled_date);

CREATE INDEX idx_sessions_race_weekend_id ON sessions(race_weekend_id);
CREATE INDEX idx_sessions_status ON sessions(status);

CREATE INDEX idx_invite_codes_code ON invite_codes(code);
CREATE INDEX idx_invite_codes_used ON invite_codes(used);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at columns
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bets_updated_at
  BEFORE UPDATE ON bets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable Row Level Security on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE race_weekends ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bets ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE odds_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE cron_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE race_results ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. PROFILES TABLE POLICIES
-- ============================================================================

-- Users can read all profiles (for leaderboard)
CREATE POLICY "profiles_select_all" ON profiles
  FOR SELECT
  USING (true);

-- Users can update only their own profile (excluding is_admin and gp_balance)
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id AND
    -- Prevent users from modifying these protected fields
    is_admin = (SELECT is_admin FROM profiles WHERE id = auth.uid()) AND
    gp_balance = (SELECT gp_balance FROM profiles WHERE id = auth.uid())
  );

-- Only admins can update is_admin and gp_balance fields
CREATE POLICY "profiles_admin_update" ON profiles
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Users can insert their own profile (during registration)
CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ============================================================================
-- 2. INVITE_CODES TABLE POLICIES
-- ============================================================================

-- Anyone (including unauthenticated) can read unused codes for registration validation
CREATE POLICY "invite_codes_select_unused" ON invite_codes
  FOR SELECT
  USING (used = false);

-- Only admins can read all codes
CREATE POLICY "invite_codes_select_admin" ON invite_codes
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Only admins can insert new invite codes
CREATE POLICY "invite_codes_insert_admin" ON invite_codes
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Only admins can update invite codes (to mark as used)
CREATE POLICY "invite_codes_update_admin" ON invite_codes
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- ============================================================================
-- 3. DRIVERS TABLE POLICIES
-- ============================================================================

-- All users can read drivers (public data)
CREATE POLICY "drivers_select_all" ON drivers
  FOR SELECT
  USING (true);

-- Only admins can insert drivers
CREATE POLICY "drivers_insert_admin" ON drivers
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Only admins can update drivers
CREATE POLICY "drivers_update_admin" ON drivers
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- ============================================================================
-- 4. RACE_WEEKENDS TABLE POLICIES
-- ============================================================================

-- All users can read race weekends
CREATE POLICY "race_weekends_select_all" ON race_weekends
  FOR SELECT
  USING (true);

-- Only admins can insert race weekends
CREATE POLICY "race_weekends_insert_admin" ON race_weekends
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Only admins can update race weekends
CREATE POLICY "race_weekends_update_admin" ON race_weekends
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- ============================================================================
-- 5. SESSIONS TABLE POLICIES
-- ============================================================================

-- All users can read sessions
CREATE POLICY "sessions_select_all" ON sessions
  FOR SELECT
  USING (true);

-- Only admins can insert sessions
CREATE POLICY "sessions_insert_admin" ON sessions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Only admins can update sessions
CREATE POLICY "sessions_update_admin" ON sessions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- ============================================================================
-- 6. BETS TABLE POLICIES
-- ============================================================================

-- Users can read only their own bets
CREATE POLICY "bets_select_own" ON bets
  FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can read all bets
CREATE POLICY "bets_select_admin" ON bets
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Users can insert their own bets
CREATE POLICY "bets_insert_own" ON bets
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update only their own active bets
CREATE POLICY "bets_update_own" ON bets
  FOR UPDATE
  USING (auth.uid() = user_id AND status = 'active')
  WITH CHECK (auth.uid() = user_id);

-- Admins can update any bet (for settlement)
CREATE POLICY "bets_update_admin" ON bets
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- ============================================================================
-- 7. TRANSACTIONS TABLE POLICIES
-- ============================================================================

-- Users can read only their own transactions
CREATE POLICY "transactions_select_own" ON transactions
  FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can read all transactions
CREATE POLICY "transactions_select_admin" ON transactions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- System can insert transactions (via service role key)
-- Note: This is handled by using the service role key which bypasses RLS
-- No INSERT policy needed for regular users

-- ============================================================================
-- 8. ODDS_CACHE TABLE POLICIES
-- ============================================================================

-- All users can read odds cache
CREATE POLICY "odds_cache_select_all" ON odds_cache
  FOR SELECT
  USING (true);

-- System can insert/update odds cache (via service role key)
-- Note: This is handled by using the service role key which bypasses RLS
-- No INSERT/UPDATE policies needed for regular users

-- ============================================================================
-- 9. CRON_LOGS TABLE POLICIES
-- ============================================================================

-- Only admins can read cron logs
CREATE POLICY "cron_logs_select_admin" ON cron_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- System can insert cron logs (via service role key)
-- Note: This is handled by using the service role key which bypasses RLS
-- No INSERT policy needed for regular users

-- ============================================================================
-- 10. RACE_RESULTS TABLE POLICIES
-- ============================================================================

-- All users can read race results
CREATE POLICY "race_results_select_all" ON race_results
  FOR SELECT
  USING (true);

-- System can insert race results (via service role key)
-- Note: This is handled by using the service role key which bypasses RLS
-- No INSERT policy needed for regular users

-- Admins can insert race results (for manual settlement)
CREATE POLICY "race_results_insert_admin" ON race_results
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_admin = true
    )
  );
