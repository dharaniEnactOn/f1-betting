-- Enable Realtime for odds_cache table
-- This allows clients to subscribe to changes on the odds_cache table

-- Set replica identity to FULL so that Realtime can send the full row data
-- This is necessary for DELETE events to include the old row data
ALTER TABLE odds_cache REPLICA IDENTITY FULL;

-- Enable Realtime publication for the odds_cache table
-- Note: In Supabase, tables are automatically added to the 'supabase_realtime' publication
-- when Realtime is enabled in the dashboard. This is a manual alternative.

-- Add the table to the realtime publication if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    -- Add odds_cache to the realtime publication
    ALTER PUBLICATION supabase_realtime ADD TABLE odds_cache;
  END IF;
END $$;

-- Grant necessary permissions for Realtime
-- The authenticated role needs to be able to read from odds_cache for Realtime to work
GRANT SELECT ON odds_cache TO authenticated;
GRANT SELECT ON odds_cache TO anon;

-- Add comment explaining the Realtime configuration
COMMENT ON TABLE odds_cache IS 'Realtime enabled: Broadcasts odds updates to all connected clients when bets are placed, raised, folded, or switched';
