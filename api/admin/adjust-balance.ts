/**
 * POST /api/admin/adjust-balance
 * 
 * Manually adjust a user's GP balance.
 * 
 * Requirements:
 * - 28.1: Admin privileges required
 * - 28.4: Manually adjust user GP balance
 * - 28.5: Record adjustment with admin identifier and reason
 */

import { createClient } from '@supabase/supabase-js';

export const config = {
  runtime: 'edge',
};

interface AdjustBalanceRequest {
  userId: string;
  amount: number; // positive for credit, negative for debit
  reason: string;
}

export default async function handler(req: Request) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({
        error: {
          code: 'METHOD_NOT_ALLOWED',
          message: 'Only POST requests are allowed',
        },
      }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Missing authorization header',
          },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client with user's token
    const supabaseUrl = process.env.VITE_SUPABASE_URL!;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY!;

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          authorization: authHeader,
        },
      },
    });

    // Verify user is authenticated
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid or expired token',
          },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 28.1: Validate user is admin
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (profileError || !profile || !profile.is_admin) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'FORBIDDEN',
            message: 'Admin privileges required',
          },
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const body: AdjustBalanceRequest = await req.json();
    const { userId, amount, reason } = body;

    // Validate request
    if (!userId || amount === undefined || !reason) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_REQUEST',
            message: 'userId, amount, and reason are required',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!Number.isInteger(amount)) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_REQUEST',
            message: 'amount must be an integer',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (reason.trim().length < 5) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_REQUEST',
            message: 'reason must be at least 5 characters',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Use service role key for admin operations
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Get current user balance
    const { data: targetUser, error: userError } = await supabaseAdmin
      .from('profiles')
      .select('gp_balance')
      .eq('id', userId)
      .single();

    if (userError || !targetUser) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
          },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 28.4: Calculate new balance
    const newBalance = targetUser.gp_balance + amount;

    // Prevent negative balance
    if (newBalance < 0) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_ADJUSTMENT',
            message: 'Adjustment would result in negative balance',
            details: {
              currentBalance: targetUser.gp_balance,
              adjustment: amount,
              resultingBalance: newBalance,
            },
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Update user balance
    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ gp_balance: newBalance })
      .eq('id', userId);

    if (updateError) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to update user balance',
            details: updateError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 28.5: Record transaction with admin identifier and reason
    const { error: transactionError } = await supabaseAdmin
      .from('transactions')
      .insert({
        user_id: userId,
        transaction_type: 'manual_adjustment',
        amount: amount,
        balance_after: newBalance,
        admin_id: user.id,
        notes: reason,
      });

    if (transactionError) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to record transaction',
            details: transactionError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        newBalance: newBalance,
        adjustment: amount,
        previousBalance: targetUser.gp_balance,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error adjusting balance:', error);
    return new Response(
      JSON.stringify({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: error instanceof Error ? error.message : 'Unknown error',
        },
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
