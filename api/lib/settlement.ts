/**
 * Settlement utilities for the F1 Betting Platform
 * 
 * This module provides functions for settling bets after race completion.
 * Handles payout calculations, balance updates, and transaction recording.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization of Supabase admin client
let supabaseAdmin: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    const supabaseUrl = process.env.VITE_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables');
    }

    supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return supabaseAdmin;
}

interface SettlementResult {
  settledBets: number;
  totalPayout: number;
  errors: string[];
}

/**
 * Settles all race_winner market bets for a completed race.
 * 
 * Process:
 * 1. Identify race winner from race_results table (Requirement 14.1)
 * 2. Identify all bets on race_winner market (Requirement 14.2)
 * 3. Calculate payouts: bet_amount * odds (Requirement 14.3)
 * 4. Update user GP balances (Requirement 14.4)
 * 5. Mark bets as settled (Requirement 14.5)
 * 6. Record payout transactions (Requirement 14.6)
 * 7. Mark losing bets as settled with 0 payout (Requirement 14.7)
 * 
 * @param raceWeekendId - The UUID of the race weekend to settle
 * @returns Settlement result with counts and any errors
 */
export async function settleRaceWinnerMarket(raceWeekendId: string): Promise<SettlementResult> {
  const supabase = getSupabaseAdmin();
  const errors: string[] = [];
  let settledBets = 0;
  let totalPayout = 0;

  try {
    // Step 1: Identify race winner from race_results table (Requirement 14.1)
    const { data: raceResult, error: resultError } = await supabase
      .from('race_results')
      .select('winner_driver_id')
      .eq('race_weekend_id', raceWeekendId)
      .single();

    if (resultError || !raceResult) {
      errors.push(`Failed to fetch race results: ${resultError?.message || 'No results found'}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    const winnerDriverId = raceResult.winner_driver_id;

    // Step 2: Identify all active bets in race_winner market (Requirement 14.2)
    const { data: bets, error: betsError } = await supabase
      .from('bets')
      .select('id, user_id, driver_ids, amount')
      .eq('race_weekend_id', raceWeekendId)
      .eq('market', 'race_winner')
      .eq('status', 'active');

    if (betsError) {
      errors.push(`Failed to fetch bets: ${betsError.message}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    if (!bets || bets.length === 0) {
      // No bets to settle
      return { settledBets: 0, totalPayout: 0, errors: [] };
    }

    // Step 3: Get odds for the winner from odds_cache
    const { data: oddsData, error: oddsError } = await supabase
      .from('odds_cache')
      .select('odds')
      .eq('race_weekend_id', raceWeekendId)
      .eq('market', 'race_winner')
      .eq('driver_id', winnerDriverId)
      .single();

    if (oddsError || !oddsData || oddsData.odds === null) {
      errors.push(`Failed to fetch odds for winner: ${oddsError?.message || 'No odds found'}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    const winnerOdds = parseFloat(oddsData.odds.toString());

    // Process each bet
    for (const bet of bets) {
      try {
        // Parse driver_ids (stored as JSONB)
        const driverIds = Array.isArray(bet.driver_ids)
          ? bet.driver_ids
          : JSON.parse(bet.driver_ids as any);

        // Check if this bet is on the winning driver
        const isWinningBet = driverIds.includes(winnerDriverId);

        // Step 3: Calculate payout (Requirement 14.3)
        // Payout = bet_amount * odds, rounded down to nearest integer
        const payout = isWinningBet ? Math.floor(bet.amount * winnerOdds) : 0;

        if (isWinningBet) {
          // Step 4: Update user GP balance (Requirement 14.4)
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('gp_balance')
            .eq('id', bet.user_id)
            .single();

          if (profileError || !profile) {
            errors.push(`Failed to fetch profile for user ${bet.user_id}: ${profileError?.message}`);
            continue;
          }

          const newBalance = profile.gp_balance + payout;

          const { error: balanceError } = await supabase
            .from('profiles')
            .update({ gp_balance: newBalance })
            .eq('id', bet.user_id);

          if (balanceError) {
            errors.push(`Failed to update balance for user ${bet.user_id}: ${balanceError.message}`);
            continue;
          }

          // Step 6: Record payout transaction (Requirement 14.6)
          const { error: transactionError } = await supabase
            .from('transactions')
            .insert({
              user_id: bet.user_id,
              transaction_type: 'payout',
              amount: payout,
              balance_after: newBalance,
              race_weekend_id: raceWeekendId,
              bet_id: bet.id,
              notes: `Race winner payout (${bet.amount} GP * ${winnerOdds.toFixed(2)}x odds)`
            });

          if (transactionError) {
            errors.push(`Failed to record transaction for bet ${bet.id}: ${transactionError.message}`);
          }

          totalPayout += payout;
        }

        // Step 5: Mark bet as settled (Requirement 14.5, 14.7)
        const { error: settleError } = await supabase
          .from('bets')
          .update({
            status: 'settled',
            payout: payout,
            settled_at: new Date().toISOString()
          })
          .eq('id', bet.id);

        if (settleError) {
          errors.push(`Failed to mark bet ${bet.id} as settled: ${settleError.message}`);
          continue;
        }

        settledBets++;
      } catch (betError) {
        errors.push(`Error processing bet ${bet.id}: ${betError instanceof Error ? betError.message : 'Unknown error'}`);
      }
    }

    return { settledBets, totalPayout, errors };
  } catch (error) {
    errors.push(`Settlement error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return { settledBets, totalPayout, errors };
  }
}

/**
 * Settles all podium market bets for a completed race.
 * 
 * Process:
 * 1. Identify podium finishers (top 3) from race_results table (Requirement 15.1)
 * 2. Identify all bets on podium market (Requirement 15.2)
 * 3. Count correct picks for each bet (0-3) (Requirement 15.3)
 * 4. Calculate payouts based on correct picks: (Requirement 15.4, 15.5, 15.6)
 *    - 3 correct: bet_amount * odds
 *    - 2 correct: bet_amount * odds * 0.4
 *    - 0-1 correct: 0
 * 5. Add payout to user GP balance (Requirement 15.5)
 * 6. Mark bet as settled with payout amount (Requirement 15.6)
 * 7. Record transaction with type 'payout' (Requirement 15.7)
 * 8. Mark bets with 0-1 correct picks as settled with 0 payout (Requirement 15.8)
 * 9. Store correct_picks count in bet record (Requirement 15.9)
 * 
 * @param raceWeekendId - The UUID of the race weekend to settle
 * @returns Settlement result with counts and any errors
 */
export async function settlePodiumMarket(raceWeekendId: string): Promise<SettlementResult> {
  const supabase = getSupabaseAdmin();
  const errors: string[] = [];
  let settledBets = 0;
  let totalPayout = 0;

  try {
    // Step 1: Identify podium finishers (top 3) from race_results table (Requirement 15.1)
    const { data: raceResult, error: resultError } = await supabase
      .from('race_results')
      .select('podium_driver_ids')
      .eq('race_weekend_id', raceWeekendId)
      .single();

    if (resultError || !raceResult) {
      errors.push(`Failed to fetch race results: ${resultError?.message || 'No results found'}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    // Parse podium_driver_ids (stored as JSONB array of 3 driver UUIDs)
    const podiumDriverIds = Array.isArray(raceResult.podium_driver_ids)
      ? raceResult.podium_driver_ids
      : JSON.parse(raceResult.podium_driver_ids as any);

    if (!Array.isArray(podiumDriverIds) || podiumDriverIds.length !== 3) {
      errors.push(`Invalid podium data: expected 3 drivers, got ${podiumDriverIds?.length || 0}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    // Step 2: Identify all active bets in podium market (Requirement 15.2)
    const { data: bets, error: betsError } = await supabase
      .from('bets')
      .select('id, user_id, driver_ids, amount')
      .eq('race_weekend_id', raceWeekendId)
      .eq('market', 'podium')
      .eq('status', 'active');

    if (betsError) {
      errors.push(`Failed to fetch bets: ${betsError.message}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    if (!bets || bets.length === 0) {
      // No bets to settle
      return { settledBets: 0, totalPayout: 0, errors: [] };
    }

    // Get odds for podium market (we'll use a representative driver's odds)
    // Note: For podium market, odds are typically calculated based on the total pool
    // We'll fetch odds from the first podium finisher as a reference
    const { data: oddsData, error: oddsError } = await supabase
      .from('odds_cache')
      .select('odds')
      .eq('race_weekend_id', raceWeekendId)
      .eq('market', 'podium')
      .eq('driver_id', podiumDriverIds[0])
      .single();

    if (oddsError || !oddsData || oddsData.odds === null) {
      errors.push(`Failed to fetch odds for podium market: ${oddsError?.message || 'No odds found'}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    const podiumOdds = parseFloat(oddsData.odds.toString());

    // Process each bet
    for (const bet of bets) {
      try {
        // Parse driver_ids (stored as JSONB - should be array of 3 driver UUIDs)
        const betDriverIds = Array.isArray(bet.driver_ids)
          ? bet.driver_ids
          : JSON.parse(bet.driver_ids as any);

        if (!Array.isArray(betDriverIds) || betDriverIds.length !== 3) {
          errors.push(`Invalid bet ${bet.id}: expected 3 drivers, got ${betDriverIds?.length || 0}`);
          continue;
        }

        // Step 3: Count correct picks (Requirement 15.3)
        // Count how many of the user's selected drivers are in the actual podium
        const correctPicks = betDriverIds.filter((driverId: string) =>
          podiumDriverIds.includes(driverId)
        ).length;

        // Step 4: Calculate payout based on correct picks (Requirements 15.4, 15.5, 15.6)
        let payout = 0;
        if (correctPicks === 3) {
          // All 3 correct: full payout (Requirement 15.4)
          payout = Math.floor(bet.amount * podiumOdds);
        } else if (correctPicks === 2) {
          // 2 correct: 40% payout (Requirement 15.5)
          payout = Math.floor(bet.amount * podiumOdds * 0.4);
        } else {
          // 0 or 1 correct: no payout (Requirement 15.6)
          payout = 0;
        }

        if (payout > 0) {
          // Step 5: Add payout to user GP balance (Requirement 15.5)
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('gp_balance')
            .eq('id', bet.user_id)
            .single();

          if (profileError || !profile) {
            errors.push(`Failed to fetch profile for user ${bet.user_id}: ${profileError?.message}`);
            continue;
          }

          const newBalance = profile.gp_balance + payout;

          const { error: balanceError } = await supabase
            .from('profiles')
            .update({ gp_balance: newBalance })
            .eq('id', bet.user_id);

          if (balanceError) {
            errors.push(`Failed to update balance for user ${bet.user_id}: ${balanceError.message}`);
            continue;
          }

          // Step 7: Record payout transaction (Requirement 15.7)
          const { error: transactionError } = await supabase
            .from('transactions')
            .insert({
              user_id: bet.user_id,
              transaction_type: 'payout',
              amount: payout,
              balance_after: newBalance,
              race_weekend_id: raceWeekendId,
              bet_id: bet.id,
              notes: `Podium payout (${correctPicks}/3 correct picks, ${bet.amount} GP * ${podiumOdds.toFixed(2)}x odds${correctPicks === 2 ? ' * 0.4' : ''})`
            });

          if (transactionError) {
            errors.push(`Failed to record transaction for bet ${bet.id}: ${transactionError.message}`);
          }

          totalPayout += payout;
        }

        // Step 6 & 8: Mark bet as settled with payout amount (Requirements 15.6, 15.8)
        // Step 9: Store correct_picks count in bet record (Requirement 15.9)
        const { error: settleError } = await supabase
          .from('bets')
          .update({
            status: 'settled',
            payout: payout,
            correct_picks: correctPicks,
            settled_at: new Date().toISOString()
          })
          .eq('id', bet.id);

        if (settleError) {
          errors.push(`Failed to mark bet ${bet.id} as settled: ${settleError.message}`);
          continue;
        }

        settledBets++;
      } catch (betError) {
        errors.push(`Error processing bet ${bet.id}: ${betError instanceof Error ? betError.message : 'Unknown error'}`);
      }
    }

    return { settledBets, totalPayout, errors };
  } catch (error) {
    errors.push(`Settlement error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return { settledBets, totalPayout, errors };
  }
}

/**
 * Settles all fastest_lap market bets for a completed race.
 * 
 * Process:
 * 1. Identify fastest lap driver from race_results table (Requirement 16.1)
 * 2. Identify all bets on fastest_lap market (Requirement 16.2)
 * 3. Calculate payouts: bet_amount * odds (Requirement 16.3)
 * 4. Update user GP balances (Requirement 16.4)
 * 5. Mark bets as settled (Requirement 16.5)
 * 6. Record payout transactions (Requirement 16.6)
 * 7. Mark losing bets as settled with 0 payout (Requirement 16.7)
 * 
 * @param raceWeekendId - The UUID of the race weekend to settle
 * @returns Settlement result with counts and any errors
 */
export async function settleFastestLapMarket(raceWeekendId: string): Promise<SettlementResult> {
  const supabase = getSupabaseAdmin();
  const errors: string[] = [];
  let settledBets = 0;
  let totalPayout = 0;

  try {
    // Step 1: Identify fastest lap driver from race_results table (Requirement 16.1)
    const { data: raceResult, error: resultError } = await supabase
      .from('race_results')
      .select('fastest_lap_driver_id')
      .eq('race_weekend_id', raceWeekendId)
      .single();

    if (resultError || !raceResult) {
      errors.push(`Failed to fetch race results: ${resultError?.message || 'No results found'}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    const fastestLapDriverId = raceResult.fastest_lap_driver_id;

    // Step 2: Identify all active bets in fastest_lap market (Requirement 16.2)
    const { data: bets, error: betsError } = await supabase
      .from('bets')
      .select('id, user_id, driver_ids, amount')
      .eq('race_weekend_id', raceWeekendId)
      .eq('market', 'fastest_lap')
      .eq('status', 'active');

    if (betsError) {
      errors.push(`Failed to fetch bets: ${betsError.message}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    if (!bets || bets.length === 0) {
      // No bets to settle
      return { settledBets: 0, totalPayout: 0, errors: [] };
    }

    // Step 3: Get odds for the fastest lap driver from odds_cache
    const { data: oddsData, error: oddsError } = await supabase
      .from('odds_cache')
      .select('odds')
      .eq('race_weekend_id', raceWeekendId)
      .eq('market', 'fastest_lap')
      .eq('driver_id', fastestLapDriverId)
      .single();

    if (oddsError || !oddsData || oddsData.odds === null) {
      errors.push(`Failed to fetch odds for fastest lap driver: ${oddsError?.message || 'No odds found'}`);
      return { settledBets: 0, totalPayout: 0, errors };
    }

    const fastestLapOdds = parseFloat(oddsData.odds.toString());

    // Process each bet
    for (const bet of bets) {
      try {
        // Parse driver_ids (stored as JSONB)
        const driverIds = Array.isArray(bet.driver_ids)
          ? bet.driver_ids
          : JSON.parse(bet.driver_ids as any);

        // Check if this bet is on the fastest lap driver
        const isWinningBet = driverIds.includes(fastestLapDriverId);

        // Step 3: Calculate payout (Requirement 16.3)
        // Payout = bet_amount * odds, rounded down to nearest integer
        const payout = isWinningBet ? Math.floor(bet.amount * fastestLapOdds) : 0;

        if (isWinningBet) {
          // Step 4: Update user GP balance (Requirement 16.4)
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('gp_balance')
            .eq('id', bet.user_id)
            .single();

          if (profileError || !profile) {
            errors.push(`Failed to fetch profile for user ${bet.user_id}: ${profileError?.message}`);
            continue;
          }

          const newBalance = profile.gp_balance + payout;

          const { error: balanceError } = await supabase
            .from('profiles')
            .update({ gp_balance: newBalance })
            .eq('id', bet.user_id);

          if (balanceError) {
            errors.push(`Failed to update balance for user ${bet.user_id}: ${balanceError.message}`);
            continue;
          }

          // Step 6: Record payout transaction (Requirement 16.6)
          const { error: transactionError } = await supabase
            .from('transactions')
            .insert({
              user_id: bet.user_id,
              transaction_type: 'payout',
              amount: payout,
              balance_after: newBalance,
              race_weekend_id: raceWeekendId,
              bet_id: bet.id,
              notes: `Fastest lap payout (${bet.amount} GP * ${fastestLapOdds.toFixed(2)}x odds)`
            });

          if (transactionError) {
            errors.push(`Failed to record transaction for bet ${bet.id}: ${transactionError.message}`);
          }

          totalPayout += payout;
        }

        // Step 5: Mark bet as settled (Requirement 16.5, 16.7)
        const { error: settleError } = await supabase
          .from('bets')
          .update({
            status: 'settled',
            payout: payout,
            settled_at: new Date().toISOString()
          })
          .eq('id', bet.id);

        if (settleError) {
          errors.push(`Failed to mark bet ${bet.id} as settled: ${settleError.message}`);
          continue;
        }

        settledBets++;
      } catch (betError) {
        errors.push(`Error processing bet ${bet.id}: ${betError instanceof Error ? betError.message : 'Unknown error'}`);
      }
    }

    return { settledBets, totalPayout, errors };
  } catch (error) {
    errors.push(`Settlement error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return { settledBets, totalPayout, errors };
  }
}
