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

interface RaiseBetRequest {
  betId: string;
  additionalAmount: number;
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
    const { betId, additionalAmount } = req.body as RaiseBetRequest;

    // Validate required fields
    if (!betId || additionalAmount === undefined) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Bet ID and additional amount are required'
        }
      } as ErrorResponse);
    }

    // Validate amount
    if (typeof additionalAmount !== 'number' || additionalAmount <= 0 || !Number.isInteger(additionalAmount)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_AMOUNT',
          message: 'Additional amount must be a positive integer'
        }
      } as ErrorResponse);
    }

    // Step 1: Get the bet and verify ownership
    const { data: bet, error: betError } = await supabaseAdmin
      .from('bets')
      .select('id, user_id, race_weekend_id, market, amount, status')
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
          message: 'You can only raise your own bets'
        }
      } as ErrorResponse);
    }

    // Verify bet is active
    if (bet.status !== 'active') {
      return res.status(400).json({
        error: {
          code: 'BET_NOT_ACTIVE',
          message: 'Can only raise active bets'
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

    // Step 3: Validate betting stage allows raises (Stage 2 or 3)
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
          message: 'Raises are only allowed in Stage 2 (Post-Practice) and Stage 3 (Post-Qualifying)'
        }
      } as ErrorResponse);
    }

    const currentStage = raceWeekend.current_stage;

    // Step 4: Validate minimum raise amount based on stage
    const minRaise = currentStage === 2 ? 100 : 200;
    if (additionalAmount < minRaise) {
      return res.status(400).json({
        error: {
          code: 'MINIMUM_RAISE_NOT_MET',
          message: `Minimum raise amount is ${minRaise} GP in Stage ${currentStage}`
        }
      } as ErrorResponse);
    }

    // Step 5: Get user's current GP balance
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

    // Step 6: Validate sufficient GP balance
    if (profile.gp_balance < additionalAmount) {
      return res.status(400).json({
        error: {
          code: 'INSUFFICIENT_BALANCE',
          message: `Insufficient GP balance. You have ${profile.gp_balance} GP but need ${additionalAmount} GP`
        }
      } as ErrorResponse);
    }

    // Step 7: Deduct GP from user balance
    const newBalance = profile.gp_balance - additionalAmount;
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

    // Step 8: Update bet amount
    const newBetAmount = bet.amount + additionalAmount;
    const { data: updatedBet, error: betUpdateError } = await supabaseAdmin
      .from('bets')
      .update({ 
        amount: newBetAmount,
        updated_at: new Date().toISOString()
      })
      .eq('id', betId)
      .select()
      .single();

    if (betUpdateError || !updatedBet) {
      // Rollback: Restore GP balance
      await supabaseAdmin
        .from('profiles')
        .update({ gp_balance: profile.gp_balance })
        .eq('id', userId);

      return res.status(500).json({
        error: {
          code: 'BET_UPDATE_ERROR',
          message: 'Failed to update bet amount',
          details: betUpdateError?.message
        }
      } as ErrorResponse);
    }

    // Step 9: Record transaction
    const { error: transactionError } = await supabaseAdmin
      .from('transactions')
      .insert({
        user_id: userId,
        transaction_type: 'raise',
        amount: -additionalAmount,
        balance_after: newBalance,
        race_weekend_id: bet.race_weekend_id,
        bet_id: bet.id,
        notes: `Raised bet on ${bet.market} market by ${additionalAmount} GP`
      });

    if (transactionError) {
      // Log error but don't fail the raise operation
      console.error('Failed to create transaction:', transactionError);
    }

    // Step 10: Trigger odds recalculation
    await recalculateOdds(bet.race_weekend_id, bet.market);

    // Return success response
    return res.status(200).json({
      bet: {
        id: updatedBet.id,
        raceId: updatedBet.race_weekend_id,
        market: updatedBet.market,
        driverIds: JSON.parse(updatedBet.driver_ids as any),
        amount: updatedBet.amount,
        placedAtStage: updatedBet.placed_at_stage,
        status: updatedBet.status,
        createdAt: updatedBet.created_at,
        updatedAt: updatedBet.updated_at
      },
      newBalance,
      raiseAmount: additionalAmount
    });

  } catch (error) {
    console.error('Raise bet error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while raising bet'
      }
    } as ErrorResponse);
  }
}
