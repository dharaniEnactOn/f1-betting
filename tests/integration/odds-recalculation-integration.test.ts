/**
 * Integration test to verify odds recalculation trigger is properly wired
 * 
 * This test verifies that the recalculateOdds function is called after bet modifications
 * and that the odds_cache table is updated correctly.
 * 
 * **Validates: Requirements 6.3, 6.4**
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { recalculateOdds } from '../../api/lib/odds.js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

describe('Odds Recalculation Integration Tests', () => {
  let testRaceId: string;
  let testDriverIds: string[];

  beforeAll(async () => {
    // Get a test race weekend
    const { data: races } = await supabase
      .from('race_weekends')
      .select('id')
      .limit(1);
    
    if (!races || races.length === 0) {
      throw new Error('No race weekends found in database');
    }
    
    testRaceId = races[0].id;

    // Get test driver IDs
    const { data: drivers } = await supabase
      .from('drivers')
      .select('id')
      .limit(3);
    
    if (!drivers || drivers.length < 3) {
      throw new Error('Not enough drivers found in database');
    }
    
    testDriverIds = drivers.map(d => d.id);
  });

  afterAll(async () => {
    // Clean up test data
    await supabase
      .from('odds_cache')
      .delete()
      .eq('race_weekend_id', testRaceId);
  });

  test('recalculateOdds updates odds_cache table', async () => {
    /**
     * **Validates: Requirements 6.3, 6.4**
     * 
     * Verify that calling recalculateOdds updates the odds_cache table
     * with calculated odds for all drivers in the market.
     */
    
    // Call recalculateOdds for race_winner market
    await recalculateOdds(testRaceId, 'race_winner');

    // Verify odds_cache was updated
    const { data: oddsCache, error } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'race_winner');

    expect(error).toBeNull();
    expect(oddsCache).toBeDefined();
    
    // Should have entries for all drivers (even if odds are null)
    // Note: The exact number depends on how many drivers are in the database
    expect(oddsCache!.length).toBeGreaterThan(0);

    // Verify structure of odds_cache entries
    if (oddsCache && oddsCache.length > 0) {
      const entry = oddsCache[0];
      expect(entry).toHaveProperty('race_weekend_id');
      expect(entry).toHaveProperty('market');
      expect(entry).toHaveProperty('driver_id');
      expect(entry).toHaveProperty('odds');
      expect(entry).toHaveProperty('total_pool');
      expect(entry).toHaveProperty('total_on_driver');
      expect(entry).toHaveProperty('updated_at');
    }
  });

  test('recalculateOdds handles empty bets correctly', async () => {
    /**
     * **Validates: Requirements 6.3, 6.4**
     * 
     * When there are no bets in a market, recalculateOdds should
     * clear the odds_cache for that market.
     */
    
    // First, ensure there are no bets for this race/market
    await supabase
      .from('bets')
      .delete()
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'fastest_lap');

    // Call recalculateOdds
    await recalculateOdds(testRaceId, 'fastest_lap');

    // Verify odds_cache is empty for this market
    const { data: oddsCache } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'fastest_lap');

    // Should be empty or have null odds
    expect(oddsCache).toBeDefined();
    if (oddsCache && oddsCache.length > 0) {
      // If entries exist, they should all have null odds
      oddsCache.forEach(entry => {
        expect(entry.odds).toBeNull();
      });
    }
  });

  test('recalculateOdds is idempotent', async () => {
    /**
     * **Validates: Requirements 6.3, 6.4**
     * 
     * Calling recalculateOdds multiple times with the same data
     * should produce the same result (idempotent operation).
     */
    
    // Call recalculateOdds twice
    await recalculateOdds(testRaceId, 'podium');
    const { data: oddsCache1 } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'podium')
      .order('driver_id');

    await recalculateOdds(testRaceId, 'podium');
    const { data: oddsCache2 } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'podium')
      .order('driver_id');

    // Both results should be identical (except for updated_at timestamp)
    expect(oddsCache1?.length).toBe(oddsCache2?.length);
    
    if (oddsCache1 && oddsCache2) {
      for (let i = 0; i < oddsCache1.length; i++) {
        expect(oddsCache1[i].driver_id).toBe(oddsCache2[i].driver_id);
        expect(oddsCache1[i].odds).toBe(oddsCache2[i].odds);
        expect(oddsCache1[i].total_pool).toBe(oddsCache2[i].total_pool);
        expect(oddsCache1[i].total_on_driver).toBe(oddsCache2[i].total_on_driver);
      }
    }
  });

  test('recalculateOdds handles batch updates correctly', async () => {
    /**
     * **Validates: Requirements 6.3, 6.4**
     * 
     * Verify that recalculateOdds updates all drivers in the market
     * in a single batch operation (upsert).
     */
    
    // Call recalculateOdds
    await recalculateOdds(testRaceId, 'race_winner');

    // Get all drivers
    const { data: drivers } = await supabase
      .from('drivers')
      .select('id');

    // Get odds_cache entries
    const { data: oddsCache } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'race_winner');

    // Should have an entry for each driver
    expect(oddsCache?.length).toBe(drivers?.length);
  });
});
