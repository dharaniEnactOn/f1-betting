import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';

// Initialize Supabase client with service role key for admin operations
const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables');
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

interface OddsResponse {
  raceWinner: Record<string, number | null>;
  podium: Record<string, number | null>;
  fastestLap: Record<string, number | null>;
  stage: number;
  isBlindBet: boolean;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Only allow GET requests
  if (req.method !== 'GET') {
    return res.status(405).json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only GET requests are allowed'
      }
    } as ErrorResponse);
  }

  try {
    // Get raceId from URL path
    const { raceId } = req.query;

    if (!raceId || typeof raceId !== 'string') {
      return res.status(400).json({
        error: {
          code: 'MISSING_RACE_ID',
          message: 'Race ID is required'
        }
      } as ErrorResponse);
    }

    // Get race weekend details to check current stage
    const { data: raceWeekend, error: raceError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, current_stage, status')
      .eq('id', raceId)
      .single();

    if (raceError || !raceWeekend) {
      return res.status(404).json({
        error: {
          code: 'RACE_NOT_FOUND',
          message: 'Race weekend not found'
        }
      } as ErrorResponse);
    }

    // Stage 1 is blind betting - return null odds
    const isBlindBet = raceWeekend.current_stage === 1;

    if (isBlindBet) {
      // Return null odds for all drivers in all markets during Stage 1
      return res.status(200).json({
        raceWinner: {},
        podium: {},
        fastestLap: {},
        stage: raceWeekend.current_stage,
        isBlindBet: true
      } as OddsResponse);
    }

    // Fetch odds from odds_cache table for all markets
    const { data: oddsCache, error: oddsError } = await supabaseAdmin
      .from('odds_cache')
      .select('market, driver_id, odds')
      .eq('race_weekend_id', raceId);

    if (oddsError) {
      return res.status(500).json({
        error: {
          code: 'DATABASE_ERROR',
          message: 'Failed to fetch odds',
          details: oddsError.message
        }
      } as ErrorResponse);
    }

    // Organize odds by market
    const raceWinner: Record<string, number | null> = {};
    const podium: Record<string, number | null> = {};
    const fastestLap: Record<string, number | null> = {};

    if (oddsCache && oddsCache.length > 0) {
      for (const entry of oddsCache) {
        const odds = entry.odds !== null ? Number(entry.odds) : null;
        
        switch (entry.market) {
          case 'race_winner':
            raceWinner[entry.driver_id] = odds;
            break;
          case 'podium':
            podium[entry.driver_id] = odds;
            break;
          case 'fastest_lap':
            fastestLap[entry.driver_id] = odds;
            break;
        }
      }
    }

    // Return odds for all three markets
    return res.status(200).json({
      raceWinner,
      podium,
      fastestLap,
      stage: raceWeekend.current_stage,
      isBlindBet: false
    } as OddsResponse);

  } catch (error) {
    console.error('Get odds error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while fetching odds'
      }
    } as ErrorResponse);
  }
}
