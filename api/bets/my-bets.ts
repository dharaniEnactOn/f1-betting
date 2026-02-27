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

    // Get race_weekend_id from query parameters
    const { race_weekend_id } = req.query;

    if (!race_weekend_id || typeof race_weekend_id !== 'string') {
      return res.status(400).json({
        error: {
          code: 'MISSING_RACE_ID',
          message: 'race_weekend_id query parameter is required'
        }
      } as ErrorResponse);
    }

    // Get race weekend details to check current stage
    const { data: raceWeekend, error: raceError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, current_stage, status')
      .eq('id', race_weekend_id)
      .single();

    if (raceError || !raceWeekend) {
      return res.status(404).json({
        error: {
          code: 'RACE_NOT_FOUND',
          message: 'Race weekend not found'
        }
      } as ErrorResponse);
    }

    // Get all user's bets for this race weekend
    const { data: bets, error: betsError } = await supabaseAdmin
      .from('bets')
      .select('id, market, driver_ids, amount, status, placed_at_stage, created_at, updated_at')
      .eq('user_id', userId)
      .eq('race_weekend_id', race_weekend_id)
      .order('created_at', { ascending: false });

    if (betsError) {
      return res.status(500).json({
        error: {
          code: 'DATABASE_ERROR',
          message: 'Failed to fetch bets',
          details: betsError.message
        }
      } as ErrorResponse);
    }

    // Format bets for response
    const formattedBets = (bets || []).map(bet => ({
      id: bet.id,
      market: bet.market,
      driverIds: Array.isArray(bet.driver_ids) 
        ? bet.driver_ids 
        : JSON.parse(bet.driver_ids as any),
      amount: bet.amount,
      status: bet.status,
      placedAtStage: bet.placed_at_stage,
      createdAt: bet.created_at,
      updatedAt: bet.updated_at
    }));

    // Return success response
    return res.status(200).json({
      bets: formattedBets,
      raceWeekendId: race_weekend_id,
      currentStage: raceWeekend.current_stage
    });

  } catch (error) {
    console.error('Get user bets error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while fetching bets'
      }
    } as ErrorResponse);
  }
}
