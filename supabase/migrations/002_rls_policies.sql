-- F1 Betting Platform Row Level Security (RLS) Policies Migration
-- This migration implements RLS policies for all 10 tables to ensure data privacy and access control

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
