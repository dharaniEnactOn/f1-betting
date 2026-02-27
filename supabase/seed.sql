-- ============================================================================
-- F1 BETTING PLATFORM - DATABASE SEEDING SCRIPT
-- ============================================================================
-- This script seeds the database with 2026 F1 season data:
-- 1. 24 races from the 2026 F1 calendar
-- 2. 22 drivers from the 2026 roster with teams and colors
-- 3. Initial admin user setup
--
-- IDEMPOTENT: This script can be run multiple times safely.
-- It uses ON CONFLICT DO NOTHING to prevent duplicate entries.
--
-- USAGE:
--   psql -h <host> -U <user> -d <database> -f seed.sql
--   OR via Supabase CLI:
--   supabase db reset (applies all migrations including seed)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. SEED DRIVERS (22 drivers for 2026 season)
-- ============================================================================

INSERT INTO drivers (name, team, team_color, driver_number)
VALUES
  -- McLaren
  ('Lando Norris', 'McLaren', '#FF8000', 1),
  ('Oscar Piastri', 'McLaren', '#FF8000', 81),
  
  -- Red Bull Racing
  ('Max Verstappen', 'Red Bull Racing', '#3671C6', 3),
  ('Isack Hadjar', 'Red Bull Racing', '#3671C6', 6),
  
  -- Mercedes
  ('George Russell', 'Mercedes', '#27F4D2', 63),
  ('Andrea Kimi Antonelli', 'Mercedes', '#27F4D2', 12),
  
  -- Ferrari
  ('Charles Leclerc', 'Ferrari', '#E8002D', 16),
  ('Lewis Hamilton', 'Ferrari', '#E8002D', 44),
  
  -- Aston Martin
  ('Fernando Alonso', 'Aston Martin', '#229971', 14),
  ('Lance Stroll', 'Aston Martin', '#229971', 18),
  
  -- Williams
  ('Alex Albon', 'Williams', '#64C4FF', 23),
  ('Carlos Sainz', 'Williams', '#64C4FF', 55),
  
  -- Racing Bulls
  ('Liam Lawson', 'Racing Bulls', '#6692FF', 30),
  ('Arvid Lindblad', 'Racing Bulls', '#6692FF', 41),
  
  -- Haas
  ('Esteban Ocon', 'Haas', '#B6BABD', 31),
  ('Oliver Bearman', 'Haas', '#B6BABD', 87),
  
  -- Audi
  ('Nico Hulkenberg', 'Audi', '#000000', 27),
  ('Gabriel Bortoleto', 'Audi', '#000000', 5),
  
  -- Alpine
  ('Pierre Gasly', 'Alpine', '#0093CC', 10),
  ('Franco Colapinto', 'Alpine', '#0093CC', 43),
  
  -- Cadillac
  ('Sergio Perez', 'Cadillac', '#FFD700', 11),
  ('Valtteri Bottas', 'Cadillac', '#FFD700', 77)
ON CONFLICT (driver_number) DO NOTHING;

-- ============================================================================
-- 2. SEED RACE WEEKENDS (24 races for 2026 season)
-- ============================================================================

-- Create a temporary table to store race data with a unique constraint
CREATE TEMP TABLE temp_races (
  name TEXT NOT NULL,
  circuit TEXT NOT NULL,
  country TEXT NOT NULL,
  scheduled_date DATE NOT NULL,
  UNIQUE(name, scheduled_date)
);

-- Insert race data into temp table
INSERT INTO temp_races (name, circuit, country, scheduled_date)
VALUES
  -- March
  ('Australian Grand Prix', 'Albert Park Circuit', 'Australia', '2026-03-08'),
  ('Chinese Grand Prix', 'Shanghai International Circuit', 'China', '2026-03-15'),
  ('Japanese Grand Prix', 'Suzuka Circuit', 'Japan', '2026-03-29'),
  
  -- April
  ('Bahrain Grand Prix', 'Bahrain International Circuit', 'Bahrain', '2026-04-12'),
  ('Saudi Arabian Grand Prix', 'Jeddah Corniche Circuit', 'Saudi Arabia', '2026-04-19'),
  
  -- May
  ('Miami Grand Prix', 'Miami International Autodrome', 'USA', '2026-05-03'),
  ('Canadian Grand Prix', 'Circuit Gilles Villeneuve', 'Canada', '2026-05-24'),
  
  -- June
  ('Monaco Grand Prix', 'Circuit de Monaco', 'Monaco', '2026-06-07'),
  ('Barcelona-Catalunya Grand Prix', 'Circuit de Barcelona-Catalunya', 'Spain', '2026-06-14'),
  ('Austrian Grand Prix', 'Red Bull Ring', 'Austria', '2026-06-28'),
  
  -- July
  ('British Grand Prix', 'Silverstone Circuit', 'United Kingdom', '2026-07-05'),
  ('Belgian Grand Prix', 'Circuit de Spa-Francorchamps', 'Belgium', '2026-07-19'),
  ('Hungarian Grand Prix', 'Hungaroring', 'Hungary', '2026-07-26'),
  
  -- August
  ('Dutch Grand Prix', 'Circuit Zandvoort', 'Netherlands', '2026-08-23'),
  
  -- September
  ('Italian Grand Prix', 'Autodromo Nazionale di Monza', 'Italy', '2026-09-06'),
  ('Spanish Grand Prix', 'IFEMA Madrid Street Circuit', 'Spain', '2026-09-13'),
  ('Azerbaijan Grand Prix', 'Baku City Circuit', 'Azerbaijan', '2026-09-26'),
  
  -- October
  ('Singapore Grand Prix', 'Marina Bay Street Circuit', 'Singapore', '2026-10-11'),
  ('United States Grand Prix', 'Circuit of the Americas', 'USA', '2026-10-25'),
  
  -- November
  ('Mexico City Grand Prix', 'Autódromo Hermanos Rodríguez', 'Mexico', '2026-11-01'),
  ('São Paulo Grand Prix', 'Autódromo José Carlos Pace', 'Brazil', '2026-11-08'),
  ('Las Vegas Grand Prix', 'Las Vegas Street Circuit', 'USA', '2026-11-21'),
  ('Qatar Grand Prix', 'Lusail International Circuit', 'Qatar', '2026-11-29'),
  
  -- December
  ('Abu Dhabi Grand Prix', 'Yas Marina Circuit', 'UAE', '2026-12-06');

-- Insert races from temp table into race_weekends, avoiding duplicates
INSERT INTO race_weekends (name, circuit, country, scheduled_date, status, current_stage)
SELECT name, circuit, country, scheduled_date, 'upcoming', 0
FROM temp_races
WHERE NOT EXISTS (
  SELECT 1 FROM race_weekends rw
  WHERE rw.name = temp_races.name
  AND rw.scheduled_date = temp_races.scheduled_date
);

-- Drop temp table
DROP TABLE temp_races;

-- ============================================================================
-- 3. INITIAL ADMIN USER SETUP
-- ============================================================================
-- This creates a trigger that automatically makes the first registered user an admin.
-- This is useful for initial setup - the first person to register becomes the admin.
-- ============================================================================

-- Create function to set first user as admin (if not exists)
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

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS set_first_user_admin_trigger ON profiles;
CREATE TRIGGER set_first_user_admin_trigger
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_first_user_as_admin();

COMMIT;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Display seeding results
DO $
BEGIN
  RAISE NOTICE '============================================';
  RAISE NOTICE 'F1 BETTING PLATFORM - SEEDING COMPLETE';
  RAISE NOTICE '============================================';
  RAISE NOTICE 'Drivers seeded: %', (SELECT COUNT(*) FROM drivers);
  RAISE NOTICE 'Races seeded: %', (SELECT COUNT(*) FROM race_weekends);
  RAISE NOTICE 'Admin trigger: ACTIVE (first user will be admin)';
  RAISE NOTICE '============================================';
END $;

-- Show seeded drivers
SELECT 
  driver_number,
  name,
  team,
  team_color
FROM drivers
ORDER BY driver_number;

-- Show seeded races
SELECT 
  name,
  circuit,
  country,
  scheduled_date,
  status
FROM race_weekends
ORDER BY scheduled_date;
