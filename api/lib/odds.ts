/**
 * Shared odds calculation utilities for the F1 Betting Platform
 * 
 * This module provides reusable functions for calculating and updating odds
 * across all betting markets using the parimutuel formula.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization of Supabase admin client
let supabaseAdmin: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
  }
  return supabaseAdmin;
}

/**
 * Calculates odds for all drivers in a specific market using the parimutuel formula.
 * 
 * Formula: odds = totalPool / totalOnDriver
 * - If no bets are placed on a driver, odds are null (not 0 or infinity)
 * - Updates the odds_cache table with calculated values
 * 
 * @param raceId - The UUID of the race weekend
 * @param market - The betting market ('race_winner', 'podium', or 'fastest_lap')
 * 
 * @example
 * await recalculateOdds('race-uuid', 'race_winner');
 */
export async function recalculateOdds(raceId: string, market: string): Promise<void> {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    
    // Get all active bets for this race and market
    const { data: bets, error: betsError } = await supabaseAdmin
      .from('bets')
      .select('driver_ids, amount')
      .eq('race_weekend_id', raceId)
      .eq('market', market)
      .eq('status', 'active');

    if (betsError) {
      console.error('Error fetching bets for odds calculation:', betsError);
      return;
    }

    if (!bets || bets.length === 0) {
      // No bets yet, clear odds cache for this market
      await supabaseAdmin
        .from('odds_cache')
        .delete()
        .eq('race_weekend_id', raceId)
        .eq('market', market);
      return;
    }

    // Calculate total pool for this market
    const totalPool = bets.reduce((sum, bet) => sum + bet.amount, 0);

    // Get all drivers
    const { data: drivers, error: driversError } = await supabaseAdmin
      .from('drivers')
      .select('id');

    if (driversError || !drivers) {
      console.error('Error fetching drivers:', driversError);
      return;
    }

    // Calculate odds for each driver
    const oddsUpdates = drivers.map(driver => {
      // Sum all bets on this driver
      const totalOnDriver = bets
        .filter(bet => {
          const driverIds = Array.isArray(bet.driver_ids) 
            ? bet.driver_ids 
            : JSON.parse(bet.driver_ids as any);
          return driverIds.includes(driver.id);
        })
        .reduce((sum, bet) => sum + bet.amount, 0);

      // Calculate odds: totalPool / totalOnDriver (null if no bets on driver)
      const odds = totalOnDriver > 0 ? totalPool / totalOnDriver : null;

      return {
        race_weekend_id: raceId,
        market,
        driver_id: driver.id,
        odds,
        total_pool: totalPool,
        total_on_driver: totalOnDriver,
        updated_at: new Date().toISOString()
      };
    });

    // Upsert odds to cache (insert or update)
    const { error: oddsError } = await supabaseAdmin
      .from('odds_cache')
      .upsert(oddsUpdates, {
        onConflict: 'race_weekend_id,market,driver_id'
      });

    if (oddsError) {
      console.error('Error updating odds cache:', oddsError);
    }
  } catch (error) {
    console.error('Error in recalculateOdds:', error);
  }
}

/**
 * Calculates odds for a single driver in a specific market.
 * 
 * This is a utility function for calculating odds without updating the database.
 * Useful for previewing odds or testing calculations.
 * 
 * @param totalPool - Total GP wagered in the market
 * @param totalOnDriver - Total GP wagered on this specific driver
 * @returns The calculated odds (decimal) or null if no bets on driver
 * 
 * @example
 * const odds = calculateDriverOdds(10000, 2500); // Returns 4.0
 * const noOdds = calculateDriverOdds(10000, 0); // Returns null
 */
export function calculateDriverOdds(totalPool: number, totalOnDriver: number): number | null {
  if (totalOnDriver <= 0) {
    return null;
  }
  return totalPool / totalOnDriver;
}
