-- Add correct_picks column to bets table for podium market settlement
-- This column stores the number of correct picks (0-3) for podium bets
-- Requirement 15.9: Store correct_picks count in bet record

ALTER TABLE bets
ADD COLUMN correct_picks INTEGER DEFAULT NULL;

COMMENT ON COLUMN bets.correct_picks IS 'Number of correct picks for podium market bets (0-3). NULL for non-podium markets.';
