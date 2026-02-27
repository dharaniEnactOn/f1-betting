/**
 * POST /api/admin/activate-weekend
 * 
 * Activates a race weekend for betting.
 * 
 * Requirements:
 * - 4.1: Admin privileges required
 * - 4.2: No other race can be active
 * - 4.3: Set race status to "active" and stage to 1
 * - 4.4: Only one race weekend can be active at a time
 * - 4.5: Reject activation if another race is already active
 */

import { createClient } from '@supabase/supabase-js';

export const config = {
  runtime: 'edge',
};

interface ActivateWeekendRequest {
  raceId: string;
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

    // Requirement 4.1: Validate user is admin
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
    const body: ActivateWeekendRequest = await req.json();
    const { raceId } = body;

    if (!raceId) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'INVALID_REQUEST',
            message: 'raceId is required',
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

    // Requirement 4.2, 4.4: Validate no other race is active
    const { data: activeRaces, error: activeRacesError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, name')
      .eq('status', 'active');

    if (activeRacesError) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to check for active races',
            details: activeRacesError.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 4.5: Reject if another race is already active
    if (activeRaces && activeRaces.length > 0) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'RACE_ALREADY_ACTIVE',
            message: `Cannot activate race: ${activeRaces[0].name} is already active`,
            details: { activeRaceId: activeRaces[0].id },
          },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Verify the race exists and is not already active
    const { data: race, error: raceError } = await supabaseAdmin
      .from('race_weekends')
      .select('*')
      .eq('id', raceId)
      .single();

    if (raceError || !race) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'RACE_NOT_FOUND',
            message: 'Race weekend not found',
          },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (race.status === 'active') {
      return new Response(
        JSON.stringify({
          error: {
            code: 'RACE_ALREADY_ACTIVE',
            message: 'This race is already active',
          },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 4.3: Set race status to "active" and stage to 1
    const { data: updatedRace, error: updateError } = await supabaseAdmin
      .from('race_weekends')
      .update({
        status: 'active',
        current_stage: 1,
        stage_end_time: null, // Stage 1 has no time limit (admin controlled)
      })
      .eq('id', raceId)
      .select()
      .single();

    if (updateError || !updatedRace) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'DATABASE_ERROR',
            message: 'Failed to activate race weekend',
            details: updateError?.message,
          },
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        race: updatedRace,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error activating race weekend:', error);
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
