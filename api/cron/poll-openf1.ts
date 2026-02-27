import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  getSessions,
  getSessionResult,
  isSessionComplete,
  extractRaceWinner,
  extractPodium,
  extractFastestLap,
  OpenF1Error
} from '../lib/openf1-client.js';
import { settleRaceWinnerMarket } from '../lib/settlement.js';
import { logError, ErrorCode } from '../lib/errors.js';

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

interface CronResponse {
  polled: boolean;
  settled: boolean;
  message: string;
  raceWeekendId?: string;
}

/**
 * Cron polling endpoint for OpenF1 API
 * 
 * This endpoint is called by Vercel Cron every 60 seconds to:
 * 1. Check if a race weekend is active
 * 2. Poll OpenF1 API for session status
 * 3. Detect race completion
 * 4. Store race results when race completes
 * 5. Log execution to cron_logs table
 * 
 * Validates: Requirements 13.3, 13.4, 13.5, 13.6
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Only allow GET requests
  if (req.method !== 'GET') {
    return res.status(405).json({
      polled: false,
      settled: false,
      message: 'Only GET requests are allowed'
    });
  }

  const executionTime = new Date();
  let raceWeekendId: string | null = null;
  let openf1Response: any = null;
  let error: string | null = null;
  let settled = false;

  try {
    // Step 1: Check if any race weekend is active (Requirement 13.5)
    const { data: activeRace, error: raceError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, name, country, current_stage, status')
      .eq('status', 'active')
      .single();

    if (raceError || !activeRace) {
      // No active race weekend - skip polling
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: null,
        openf1_response: null,
        error: null,
        settled: false
      });

      return res.status(200).json({
        polled: false,
        settled: false,
        message: 'No active race weekend - polling skipped'
      });
    }

    raceWeekendId = activeRace.id;

    // Step 2: Check if race is in Stage 4 (race should be happening or completed)
    if (activeRace.current_stage !== 4) {
      // Race hasn't started yet - skip polling
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: null,
        error: null,
        settled: false
      });

      return res.status(200).json({
        polled: false,
        settled: false,
        message: `Race weekend is active but in stage ${activeRace.current_stage} - polling skipped`,
        raceWeekendId
      });
    }

    // Step 3: Check if race results already exist
    const { data: existingResults } = await supabaseAdmin
      .from('race_results')
      .select('id')
      .eq('race_weekend_id', raceWeekendId)
      .single();

    if (existingResults) {
      // Results already stored - skip polling
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: null,
        error: null,
        settled: true
      });

      return res.status(200).json({
        polled: false,
        settled: true,
        message: 'Race results already stored - polling skipped',
        raceWeekendId
      });
    }

    // Step 4: Poll OpenF1 API for session status (Requirement 13.2)
    const sessions = await getSessions({
      country_name: activeRace.country,
      session_name: 'Race',
      year: 2026
    });

    openf1Response = { sessions };

    if (!sessions || sessions.length === 0) {
      error = 'No race session found in OpenF1 API';
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error,
        settled: false
      });

      return res.status(200).json({
        polled: true,
        settled: false,
        message: error,
        raceWeekendId
      });
    }

    // Get the most recent race session
    const raceSession = sessions[sessions.length - 1];

    // Step 5: Check if race session is complete (Requirement 13.3)
    if (!isSessionComplete(raceSession)) {
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error: null,
        settled: false
      });

      return res.status(200).json({
        polled: true,
        settled: false,
        message: 'Race session not yet complete',
        raceWeekendId
      });
    }

    // Step 6: Fetch race results (Requirement 13.3)
    const sessionResults = await getSessionResult(raceSession.session_key);
    openf1Response.sessionResults = sessionResults;

    if (!sessionResults || sessionResults.length === 0) {
      error = 'No session results available yet';
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error,
        settled: false
      });

      return res.status(200).json({
        polled: true,
        settled: false,
        message: error,
        raceWeekendId
      });
    }

    // Step 7: Extract race results
    const winnerDriverNumber = extractRaceWinner(sessionResults);
    const podiumDriverNumbers = extractPodium(sessionResults);
    const fastestLapDriverNumber = extractFastestLap(sessionResults);

    if (!winnerDriverNumber || podiumDriverNumbers.length !== 3 || !fastestLapDriverNumber) {
      error = 'Incomplete race results - missing winner, podium, or fastest lap';
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error,
        settled: false
      });

      return res.status(200).json({
        polled: true,
        settled: false,
        message: error,
        raceWeekendId
      });
    }

    // Step 8: Map driver numbers to driver UUIDs
    const { data: drivers, error: driversError } = await supabaseAdmin
      .from('drivers')
      .select('id, driver_number')
      .in('driver_number', [winnerDriverNumber, ...podiumDriverNumbers, fastestLapDriverNumber]);

    if (driversError || !drivers || drivers.length === 0) {
      error = 'Failed to map driver numbers to database IDs';
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error,
        settled: false
      });

      return res.status(500).json({
        polled: true,
        settled: false,
        message: error,
        raceWeekendId
      });
    }

    // Create driver number to UUID mapping
    const driverMap = new Map(drivers.map(d => [d.driver_number, d.id]));

    const winnerDriverId = driverMap.get(winnerDriverNumber);
    const podiumDriverIds = podiumDriverNumbers.map(num => driverMap.get(num)).filter(Boolean);
    const fastestLapDriverId = driverMap.get(fastestLapDriverNumber);

    if (!winnerDriverId || podiumDriverIds.length !== 3 || !fastestLapDriverId) {
      error = 'Failed to map all driver numbers to database IDs';
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error,
        settled: false
      });

      return res.status(500).json({
        polled: true,
        settled: false,
        message: error,
        raceWeekendId
      });
    }

    // Step 9: Store race results in database (Requirement 13.3)
    const { error: resultsError } = await supabaseAdmin
      .from('race_results')
      .insert({
        race_weekend_id: raceWeekendId,
        winner_driver_id: winnerDriverId,
        podium_driver_ids: JSON.stringify(podiumDriverIds),
        fastest_lap_driver_id: fastestLapDriverId,
        openf1_data: JSON.stringify(openf1Response)
      });

    if (resultsError) {
      error = `Failed to store race results: ${resultsError.message}`;
      await supabaseAdmin.from('cron_logs').insert({
        execution_time: executionTime,
        race_weekend_id: raceWeekendId,
        openf1_response: JSON.stringify(openf1Response),
        error,
        settled: false
      });

      return res.status(500).json({
        polled: true,
        settled: false,
        message: error,
        raceWeekendId
      });
    }

    settled = true;

    // Step 10: Log successful execution (Requirement 13.6)
    await supabaseAdmin.from('cron_logs').insert({
      execution_time: executionTime,
      race_weekend_id: raceWeekendId,
      openf1_response: JSON.stringify(openf1Response),
      error: null,
      settled: true
    });

    // Step 11: Trigger settlement for race_winner market (Requirement 14.1-14.7)
    const settlementResult = await settleRaceWinnerMarket(raceWeekendId);
    
    if (settlementResult.errors.length > 0) {
      console.error('Settlement errors:', settlementResult.errors);
    }

    return res.status(200).json({
      polled: true,
      settled: true,
      message: `Race results stored and ${settlementResult.settledBets} bets settled with ${settlementResult.totalPayout} GP total payout`,
      raceWeekendId,
      settlement: {
        settledBets: settlementResult.settledBets,
        totalPayout: settlementResult.totalPayout,
        errors: settlementResult.errors
      }
    });

  } catch (err) {
    // Handle OpenF1 API errors (Requirement 13.6, 27.1, 27.2)
    let errorMessage: string;
    let errorCode: string;

    if (err instanceof OpenF1Error) {
      if (err.isNetworkError) {
        errorCode = ErrorCode.OPENF1_UNREACHABLE;
        errorMessage = `OpenF1 API unreachable: ${err.message}`;
      } else if (err.statusCode === 404) {
        errorCode = ErrorCode.OPENF1_INVALID_DATA;
        errorMessage = `OpenF1 API returned 404: ${err.message}`;
      } else {
        errorCode = ErrorCode.OPENF1_INVALID_DATA;
        errorMessage = `OpenF1 API error: ${err.message}`;
      }
    } else if (err instanceof Error) {
      errorCode = ErrorCode.INTERNAL_SERVER_ERROR;
      errorMessage = err.message;
    } else {
      errorCode = ErrorCode.UNKNOWN_ERROR;
      errorMessage = 'Unknown error occurred';
    }

    error = errorMessage;

    // Log error with context
    logError('Cron polling', err, {
      raceWeekendId,
      errorCode,
      openf1Response,
    });

    // Log error to cron_logs table
    await supabaseAdmin.from('cron_logs').insert({
      execution_time: executionTime,
      race_weekend_id: raceWeekendId,
      openf1_response: openf1Response ? JSON.stringify(openf1Response) : null,
      error: errorMessage,
      settled: false
    });

    return res.status(500).json({
      polled: true,
      settled: false,
      message: errorMessage,
      errorCode,
      raceWeekendId: raceWeekendId || undefined
    });
  }
}
