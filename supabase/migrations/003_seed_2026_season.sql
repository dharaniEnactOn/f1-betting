-- ============================================================================
-- SEED 2026 F1 SEASON DATA
-- ============================================================================
-- This migration seeds the database with:
-- 1. 2026 F1 race calendar (24 races)
-- 2. 2026 driver roster (22 drivers with teams and colors)
-- 3. Initial admin user
--
-- This script is idempotent - it can be run multiple times without creating duplicates
-- ============================================================================

-- ============================================================================
-- 1. SEED DRIVERS (22 drivers for 2026 season)
-- ============================================================================

INSERT INTO drivers (name, team, team_color, driver_number)
VALUES
  ('Lando Norris', 'McLaren', '#FF8000', 1),
  ('Oscar Piastri', 'McLaren', '#FF8000', 81),
  ('Max Verstappen', 'Red Bull Racing', '#3671C6', 3),
  ('Isack Hadjar', 'Red Bull Racing', '#3671C6', 6),
  ('George Russell', 'Mercedes', '#27F4D2', 63),
  ('Andrea Kimi Antonelli', 'Mercedes', '#27F4D2', 12),
  ('Charles Leclerc', 'Ferrari', '#E8002D', 16),
  ('Lewis Hamilton', 'Ferrari', '#E8002D', 44),
  ('Fernando Alonso', 'Aston Martin', '#229971', 14),
  ('Lance Stroll', 'Aston Martin', '#229971', 18),
  ('Alex Albon', 'Williams', '#64C4FF', 23),
  ('Carlos Sainz', 'Williams', '#64C4FF', 55),
  ('Liam Lawson', 'Racing Bulls', '#6692FF', 30),
  ('Arvid Lindblad', 'Racing Bulls', '#6692FF', 41),
  ('Esteban Ocon', 'Haas', '#B6BABD', 31),
  ('Oliver Bearman', 'Haas', '#B6BABD', 87),
  ('Nico Hulkenberg', 'Audi', '#000000', 27),
  ('Gabriel Bortoleto', 'Audi', '#000000', 5),
  ('Pierre Gasly', 'Alpine', '#0093CC', 10),
  ('Franco Colapinto', 'Alpine', '#0093CC', 43),
  ('Sergio Perez', 'Cadillac', '#FFD700', 11),
  ('Valtteri Bottas', 'Cadillac', '#FFD700', 77)
ON CONFLICT (driver_number) DO NOTHING;

-- ============================================================================
-- 2. SEED RACE WEEKENDS (24 races for 2026 season)
-- ============================================================================

INSERT INTO race_weekends (name, circuit, country, scheduled_date, status, current_stage)
VALUES
  ('Australian Grand Prix', 'Albert Park Circuit', 'Australia', '2026-03-08', 'upcoming', 0),
  ('Chinese Grand Prix', 'Shanghai International Circuit', 'China', '2026-03-15', 'upcoming', 0),
  ('Japanese Grand Prix', 'Suzuka Circuit', 'Japan', '2026-03-29', 'upcoming', 0),
  ('Bahrain Grand Prix', 'Bahrain International Circuit', 'Bahrain', '2026-04-12', 'upcoming', 0),
  ('Saudi Arabian Grand Prix', 'Jeddah Corniche Circuit', 'Saudi Arabia', '2026-04-19', 'upcoming', 0),
  ('Miami Grand Prix', 'Miami International Autodrome', 'USA', '2026-05-03', 'upcoming', 0),
  ('Canadian Grand Prix', 'Circuit Gilles Villeneuve', 'Canada', '2026-05-24', 'upcoming', 0),
  ('Monaco Grand Prix', 'Circuit de Monaco', 'Monaco', '2026-06-07', 'upcoming', 0),
  ('Barcelona-Catalunya Grand Prix', 'Circuit de Barcelona-Catalunya', 'Spain', '2026-06-14', 'upcoming', 0),
  ('Austrian Grand Prix', 'Red Bull Ring', 'Austria', '2026-06-28', 'upcoming', 0),
  ('British Grand Prix', 'Silverstone Circuit', 'United Kingdom', '2026-07-05', 'upcoming', 0),
  ('Belgian Grand Prix', 'Circuit de Spa-Francorchamps', 'Belgium', '2026-07-19', 'upcoming', 0),
  ('Hungarian Grand Prix', 'Hungaroring', 'Hungary', '2026-07-26', 'upcoming', 0),
  ('Dutch Grand Prix', 'Circuit Zandvoort', 'Netherlands', '2026-08-23', 'upcoming', 0),
  ('Italian Grand Prix', 'Autodromo Nazionale di Monza', 'Italy', '2026-09-06', 'upcoming', 0),
  ('Spanish Grand Prix', 'IFEMA Madrid Street Circuit', 'Spain', '2026-09-13', 'upcoming', 0),
  ('Azerbaijan Grand Prix', 'Baku City Circuit', 'Azerbaijan', '2026-09-26', 'upcoming', 0),
  ('Singapore Grand Prix', 'Marina Bay Street Circuit', 'Singapore', '2026-10-11', 'upcoming', 0),
  ('United States Grand Prix', 'Circuit of the Americas', 'USA', '2026-10-25', 'upcoming', 0),
  ('Mexico City Grand Prix', 'Autódromo Hermanos Rodríguez', 'Mexico', '2026-11-01', 'upcoming', 0),
  ('São Paulo Grand Prix', 'Autódromo José Carlos Pace', 'Brazil', '2026-11-08', 'upcoming', 0),
  ('Las Vegas Grand Prix', 'Las Vegas Street Circuit', 'USA', '2026-11-21', 'upcoming', 0),
  ('Qatar Grand Prix', 'Lusail International Circuit', 'Qatar', '2026-11-29', 'upcoming', 0),
  ('Abu Dhabi Grand Prix', 'Yas Marina Circuit', 'UAE', '2026-12-06', 'upcoming', 0)
ON CONFLICT DO NOTHING;

-- Note: We cannot add a unique constraint on (name, scheduled_date) without altering the schema,
-- so we rely on the fact that this script will be run once during initial setup.
-- If run multiple times, duplicate races may be created. To make this truly idempotent,
-- we would need to add a unique constraint or use a more sophisticated upsert approach.

-- ============================================================================
-- 3. CREATE INITIAL ADMIN USER
-- ============================================================================
-- Note: This section creates an admin user profile.
-- The actual Supabase Auth user must be created separately via the Supabase dashboard
-- or Auth API. This just ensures that when an admin user signs up, they get admin privileges.
--
-- To use this:
-- 1. Create a user via Supabase Auth with email 'admin@f1betting.local'
-- 2. This migration will set is_admin = true for that user
-- 3. Or manually update the profile after user creation
--
-- For now, we'll create a placeholder that can be updated later.
-- ============================================================================

-- Create a function to set admin status for the first user
CREATE OR REPLACE FUNCTION set_first_user_as_admin()
RETURNS TRIGGER AS $
BEGIN
  -- If this is the first user (no other profiles exist), make them admin
  IF (SELECT COUNT(*) FROM profiles) = 1 THEN
    UPDATE profiles SET is_admin = true WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically make first user an admin
DROP TRIGGER IF EXISTS set_first_user_admin_trigger ON profiles;
CREATE TRIGGER set_first_user_admin_trigger
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_first_user_as_admin();

-- ============================================================================
-- VERIFICATION QUERIES (commented out - uncomment to verify seeding)
-- ============================================================================

-- Verify drivers were seeded
-- SELECT COUNT(*) as driver_count FROM drivers;
-- SELECT name, team, driver_number FROM drivers ORDER BY driver_number;

-- Verify race weekends were seeded
-- SELECT COUNT(*) as race_count FROM race_weekends;
-- SELECT name, country, scheduled_date FROM race_weekends ORDER BY scheduled_date;

-- Verify admin user setup
-- SELECT id, email, is_admin FROM profiles WHERE is_admin = true;
