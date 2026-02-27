/**
 * GET /api/race-weekend
 * 
 * Returns currently active race weekend with stage and countdown info.
 * 
 * Requirements:
 * - 4.6: Display currently active race weekend with stage and countdown info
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

    // Requirement 4.6: Get currently active race weekend
    const { data: race, error: raceError } = await supabase
      .from('race_weekends')
      .select('*')
      .eq('status', 'active')
      .single();

    if (raceError) {
      // If no active race found, return null
      if (raceError.code === 'PGRST116') {
        return new Response(
          JSON.stringify({
            race: null,
            stage: 0,
            stageEndTime: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to fetch race weekend',
            details: raceError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Return active race with stage and countdown info
    return new Response(
      JSON.stringify({
        race: {
          id: race.id,
          name: race.name,
          circuit: race.circuit,
          country: race.country,
          scheduledDate: race.scheduled_date,
          status: race.status,
          currentStage: race.current_stage,
          stageEndTime: race.stage_end_time,
          createdAt: race.created_at,
          settledAt: race.settled_at,
        },
        stage: race.current_stage,
        stageEndTime: race.stage_end_time,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching race weekend:', error);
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
