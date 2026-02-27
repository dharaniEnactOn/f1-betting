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

interface SwitchBetRequest {
  betId: string;
  newDriverIds: string[];
}

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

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
    const { betId, newDriverIds } = req.body as SwitchBetRequest;

    // Validate required fields
    if (!betId || !newDriverIds) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Bet ID and new driver IDs are required'
        }
      } as ErrorResponse);
    }

    // Validate newDriverIds is an array
    if (!Array.isArray(newDriverIds) || newDriverIds.length === 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_DRIVER_IDS',
          message: 'New driver IDs must be a non-empty array'
        }
      } as ErrorResponse);
    }

    // Step 1: Get the bet and verify ownership
    const { data: bet, error: betError } = await supabaseAdmin
      .from('bets')
      .select('id, user_id, race_weekend_id, market, driver_ids, amount, status, placed_at_stage')
      .eq('id', betId)
      .single();

    if (betError || !bet) {
      return res.status(404).json({
        error: {
          code: 'BET_NOT_FOUND',
          message: 'Bet not found'
        }
      } as ErrorResponse);
    }

    // Verify bet ownership
    if (bet.user_id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only switch your own bets'
        }
      } as ErrorResponse);
    }

    // Verify bet is active
    if (bet.status !== 'active') {
      return res.status(400).json({
        error: {
          code: 'BET_NOT_ACTIVE',
          message: 'Can only switch active bets'
        }
      } as ErrorResponse);
    }

    // Parse old driver IDs
    const oldDriverIds = Array.isArray(bet.driver_ids) 
      ? bet.driver_ids 
      : JSON.parse(bet.driver_ids as any);

    // Validate that new driver selection is different from old
    const oldDriverIdsSet = new Set(oldDriverIds);
    const newDriverIdsSet = new Set(newDriverIds);
    const isSameSelection = oldDriverIds.length === newDriverIds.length &&
      oldDriverIds.every((id: string) => newDriverIdsSet.has(id));

    if (isSameSelection) {
      return res.status(400).json({
        error: {
          code: 'SAME_DRIVER_SELECTION',
          message: 'New driver selection must be different from current selection'
        }
      } as ErrorResponse);
    }

    // Step 2: Get race weekend details
    const { data: raceWeekend, error: raceError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, status, current_stage')
      .eq('id', bet.race_weekend_id)
      .single();

    if (raceError || !raceWeekend) {
      return res.status(404).json({
        error: {
          code: 'RACE_NOT_FOUND',
          message: 'Race weekend not found'
        }
      } as ErrorResponse);
    }

    // Step 3: Validate betting stage allows switches (Stage 2 or 3)
    if (raceWeekend.status !== 'active') {
      return res.status(400).json({
        error: {
          code: 'RACE_NOT_ACTIVE',
          message: 'This race weekend is not currently active for betting'
        }
      } as ErrorResponse);
    }

    if (raceWeekend.current_stage < 2 || raceWeekend.current_stage > 3) {
      return res.status(400).json({
        error: {
          code: 'INVALID_BETTING_STAGE',
          message: 'Switches are only allowed in Stage 2 (Post-Practice) and Stage 3 (Post-Qualifying)'
        }
      } as ErrorResponse);
    }

    const currentStage = raceWeekend.current_stage;

    // Step 4: Calculate new bet amount based on stage (85% Stage 2, 75% Stage 3)
    const transferPercentage = currentStage === 2 ? 0.85 : 0.75;
    const newBetAmount = Math.floor(bet.amount * transferPercentage);
    const feePercentage = currentStage === 2 ? 15 : 25;

    // Step 5: Mark old bet as folded (remove it)
    const { error: oldBetUpdateError } = await supabaseAdmin
      .from('bets')
      .update({ 
        status: 'folded',
        updated_at: new Date().toISOString()
      })
      .eq('id', betId);

    if (oldBetUpdateError) {
      return res.status(500).json({
        error: {
          code: 'BET_UPDATE_ERROR',
          message: 'Failed to remove old bet',
          details: oldBetUpdateError?.message
        }
      } as ErrorResponse);
    }

    // Step 6: Create new bet with reduced amount
    const { data: newBet, error: newBetError } = await supabaseAdmin
      .from('bets')
      .insert({
        user_id: userId,
        race_weekend_id: bet.race_weekend_id,
        market: bet.market,
        driver_ids: JSON.stringify(newDriverIds),
        amount: newBetAmount,
        placed_at_stage: currentStage,
        status: 'active'
      })
      .select()
      .single();

    if (newBetError || !newBet) {
      // Rollback: Restore old bet
      await supabaseAdmin
        .from('bets')
        .update({ 
          status: 'active',
          updated_at: new Date().toISOString()
        })
        .eq('id', betId);

      return res.status(500).json({
        error: {
          code: 'NEW_BET_ERROR',
          message: 'Failed to create new bet',
          details: newBetError?.message
        }
      } as ErrorResponse);
    }

    // Step 7: Get user's current GP balance for transaction recording
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('gp_balance')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      console.error('Failed to fetch user profile for transaction:', profileError);
    }

    // Step 8: Record transaction
    const feeAmount = bet.amount - newBetAmount;
    const { error: transactionError } = await supabaseAdmin
      .from('transactions')
      .insert({
        user_id: userId,
        transaction_type: 'switch',
        amount: 0, // No net change to balance (fee is implicit in reduced bet)
        balance_after: profile?.gp_balance || 0,
        race_weekend_id: bet.race_weekend_id,
        bet_id: newBet.id,
        notes: `Switched bet on ${bet.market} market. Original: ${bet.amount} GP, New: ${newBetAmount} GP (${feePercentage}% fee = ${feeAmount} GP)`
      });

    if (transactionError) {
      // Log error but don't fail the switch operation
      console.error('Failed to create transaction:', transactionError);
    }

    // Step 9: Trigger odds recalculation
    await recalculateOdds(bet.race_weekend_id, bet.market);

    // Return success response
    return res.status(200).json({
      newBet: {
        id: newBet.id,
        raceId: newBet.race_weekend_id,
        market: newBet.market,
        driverIds: JSON.parse(newBet.driver_ids as any),
        amount: newBet.amount,
        placedAtStage: newBet.placed_at_stage,
        status: newBet.status,
        createdAt: newBet.created_at,
        updatedAt: newBet.updated_at
      },
      originalAmount: bet.amount,
      newAmount: newBetAmount,
      feePercentage,
      feeAmount
    });

  } catch (error) {
    console.error('Switch bet error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while switching bet'
      }
    } as ErrorResponse);
  }
}
