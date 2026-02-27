import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { recalculateOdds } from '../lib/odds.js';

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

interface PlaceBetRequest {
  raceId: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driverIds: string[];
  amount: number;
}

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Recalculates odds for all drivers in a specific market
 */
// Removed: recalculateOdds is now imported from ../lib/odds.js


export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST requests are allowed'
      }
    } as ErrorResponse);
  }

  try {
    // Get user from authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid authorization header'
        }
      } as ErrorResponse);
    }

    const token = authHeader.substring(7);
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token'
        }
      } as ErrorResponse);
    }

    const userId = user.id;

    // Parse and validate request body
    const { raceId, market, driverIds, amount } = req.body as PlaceBetRequest;

    // Validate required fields
    if (!raceId || !market || !driverIds || amount === undefined) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Race ID, market, driver IDs, and amount are required'
        }
      } as ErrorResponse);
    }

    // Validate market type
    if (!['race_winner', 'podium', 'fastest_lap'].includes(market)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_MARKET',
          message: 'Market must be race_winner, podium, or fastest_lap'
        }
      } as ErrorResponse);
    }

    // Validate driver IDs array
    if (!Array.isArray(driverIds) || driverIds.length === 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_DRIVER_IDS',
          message: 'Driver IDs must be a non-empty array'
        }
      } as ErrorResponse);
    }

    // Validate driver count based on market
    if (market === 'podium' && driverIds.length !== 3) {
      return res.status(400).json({
        error: {
          code: 'INVALID_DRIVER_COUNT',
          message: 'Podium market requires exactly 3 drivers'
        }
      } as ErrorResponse);
    }

    if ((market === 'race_winner' || market === 'fastest_lap') && driverIds.length !== 1) {
      return res.status(400).json({
        error: {
          code: 'INVALID_DRIVER_COUNT',
          message: `${market} market requires exactly 1 driver`
        }
      } as ErrorResponse);
    }

    // Validate amount
    if (typeof amount !== 'number' || amount <= 0 || !Number.isInteger(amount)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_AMOUNT',
          message: 'Amount must be a positive integer'
        }
      } as ErrorResponse);
    }

    // Step 1: Get user's current GP balance
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('gp_balance')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      return res.status(500).json({
        error: {
          code: 'PROFILE_ERROR',
          message: 'Failed to fetch user profile'
        }
      } as ErrorResponse);
    }

    // Step 2: Validate sufficient GP balance
    if (profile.gp_balance < amount) {
      return res.status(400).json({
        error: {
          code: 'INSUFFICIENT_BALANCE',
          message: `Insufficient GP balance. You have ${profile.gp_balance} GP but need ${amount} GP`
        }
      } as ErrorResponse);
    }

    // Step 3: Get race weekend details
    const { data: raceWeekend, error: raceError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, status, current_stage')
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

    // Step 4: Validate betting stage allows placement
    if (raceWeekend.status !== 'active') {
      return res.status(400).json({
        error: {
          code: 'RACE_NOT_ACTIVE',
          message: 'This race weekend is not currently active for betting'
        }
      } as ErrorResponse);
    }

    if (raceWeekend.current_stage < 1 || raceWeekend.current_stage > 3) {
      return res.status(400).json({
        error: {
          code: 'INVALID_BETTING_STAGE',
          message: 'Betting is not allowed in the current stage'
        }
      } as ErrorResponse);
    }

    const currentStage = raceWeekend.current_stage;

    // Step 5: Validate one bet per market in Stage 1
    if (currentStage === 1) {
      const { data: existingBets, error: existingBetsError } = await supabaseAdmin
        .from('bets')
        .select('id')
        .eq('user_id', userId)
        .eq('race_weekend_id', raceId)
        .eq('market', market)
        .eq('status', 'active');

      if (existingBetsError) {
        return res.status(500).json({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to check existing bets'
          }
        } as ErrorResponse);
      }

      if (existingBets && existingBets.length > 0) {
        return res.status(409).json({
          error: {
            code: 'DUPLICATE_BET',
            message: 'You already have an active bet in this market. Only one bet per market is allowed in Stage 1.'
          }
        } as ErrorResponse);
      }
    }

    // Step 6: Validate driver IDs exist
    const { data: validDrivers, error: driverValidationError } = await supabaseAdmin
      .from('drivers')
      .select('id')
      .in('id', driverIds);

    if (driverValidationError || !validDrivers || validDrivers.length !== driverIds.length) {
      return res.status(400).json({
        error: {
          code: 'INVALID_DRIVERS',
          message: 'One or more driver IDs are invalid'
        }
      } as ErrorResponse);
    }

    // Step 7: Deduct GP from user balance
    const newBalance = profile.gp_balance - amount;
    const { error: balanceUpdateError } = await supabaseAdmin
      .from('profiles')
      .update({ gp_balance: newBalance })
      .eq('id', userId);

    if (balanceUpdateError) {
      return res.status(500).json({
        error: {
          code: 'BALANCE_UPDATE_ERROR',
          message: 'Failed to update GP balance'
        }
      } as ErrorResponse);
    }

    // Step 8: Insert bet record
    const { data: bet, error: betError } = await supabaseAdmin
      .from('bets')
      .insert({
        user_id: userId,
        race_weekend_id: raceId,
        market,
        driver_ids: JSON.stringify(driverIds),
        amount,
        placed_at_stage: currentStage,
        status: 'active'
      })
      .select()
      .single();

    if (betError || !bet) {
      // Rollback: Restore GP balance
      await supabaseAdmin
        .from('profiles')
        .update({ gp_balance: profile.gp_balance })
        .eq('id', userId);

      return res.status(500).json({
        error: {
          code: 'BET_CREATION_ERROR',
          message: 'Failed to create bet',
          details: betError?.message
        }
      } as ErrorResponse);
    }

    // Step 9: Record transaction
    const { error: transactionError } = await supabaseAdmin
      .from('transactions')
      .insert({
        user_id: userId,
        transaction_type: 'bet_placed',
        amount: -amount,
        balance_after: newBalance,
        race_weekend_id: raceId,
        bet_id: bet.id,
        notes: `Bet placed on ${market} market`
      });

    if (transactionError) {
      // Log error but don't fail the bet placement
      console.error('Failed to create transaction:', transactionError);
    }

    // Step 10: Trigger odds recalculation
    await recalculateOdds(raceId, market);

    // Return success response
    return res.status(201).json({
      bet: {
        id: bet.id,
        raceId: bet.race_weekend_id,
        market: bet.market,
        driverIds: JSON.parse(bet.driver_ids as any),
        amount: bet.amount,
        placedAtStage: bet.placed_at_stage,
        status: bet.status,
        createdAt: bet.created_at
      },
      newBalance
    });

  } catch (error) {
    console.error('Bet placement error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while placing bet'
      }
    } as ErrorResponse);
  }
}
