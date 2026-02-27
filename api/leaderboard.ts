/**
 * GET /api/leaderboard
 * 
 * Returns all users ranked by GP balance in descending order.
 * 
 * Requirements:
 * - 18.1: Display leaderboard page accessible to all authenticated users
 * - 18.2: Rank all users by current GP balance in descending order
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

    // Requirement 18.2: Rank all users by GP balance in descending order
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, username, gp_balance')
      .order('gp_balance', { ascending: false });

    if (profilesError) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to fetch leaderboard',
            details: profilesError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Add rank to each user
    const leaderboard = (profiles || []).map((profile, index) => ({
      rank: index + 1,
      userId: profile.id,
      username: profile.username || 'Anonymous',
      balance: profile.gp_balance,
    }));

    return new Response(
      JSON.stringify({
        leaderboard,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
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
