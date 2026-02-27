/**
 * GET /api/transactions
 * 
 * Returns paginated transaction history for user in reverse chronological order.
 * 
 * Requirements:
 * - 19.1: Display transaction history page for each authenticated user
 * - 19.2: List all transactions in reverse chronological order (newest first)
 * - 19.3: Display transaction type, amount, timestamp, and associated race weekend
 * - 19.4: Categorize transactions
 * - 19.5: Display running GP balance after each transaction
 */

import { createClient } from '@supabase/supabase-js';

export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request) {
  // Only allow GET requests
  if (req.method !== 'GET') {
    return new Response(
      JSON.stringify({
        error: {
          code: 'METHOD_NOT_ALLOWED',
          message: 'Only GET requests are allowed',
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

    // Parse query parameters
    const url = new URL(req.url);
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);
    const offset = parseInt(url.searchParams.get('offset') || '0', 10);

    // Validate pagination parameters
    if (limit < 1 || limit > 100) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_PARAMETER',
            message: 'Limit must be between 1 and 100',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (offset < 0) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_PARAMETER',
            message: 'Offset must be non-negative',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 19.2: Get transactions in reverse chronological order (newest first)
    // Requirement 19.3: Include transaction type, amount, timestamp, and race weekend
    const { data: transactions, error: transactionsError } = await supabase
      .from('transactions')
      .select(`
        id,
        transaction_type,
        amount,
        balance_after,
        race_weekend_id,
        bet_id,
        admin_id,
        notes,
        created_at,
        race_weekends (
          name
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (transactionsError) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to fetch transactions',
            details: transactionsError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Get total count for pagination
    const { count, error: countError } = await supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    if (countError) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to count transactions',
            details: countError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Format transactions for response
    // Requirement 19.4: Categorize transactions
    // Requirement 19.5: Display running balance after each transaction
    const formattedTransactions = (transactions || []).map((transaction: any) => ({
      id: transaction.id,
      type: transaction.transaction_type,
      amount: transaction.amount,
      balanceAfter: transaction.balance_after,
      raceWeekend: transaction.race_weekends?.name || null,
      raceWeekendId: transaction.race_weekend_id,
      betId: transaction.bet_id,
      adminId: transaction.admin_id,
      notes: transaction.notes,
      timestamp: transaction.created_at,
    }));

    return new Response(
      JSON.stringify({
        transactions: formattedTransactions,
        total: count || 0,
        limit,
        offset,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching transactions:', error);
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
