import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for GET /api/odds/[raceId] endpoint
 * 
 * These tests verify:
 * - Retrieving odds for all drivers in all markets
 * - Stage 1 blind betting (odds hidden)
 * - Stages 2+ (odds visible)
 * - Handling of races with no bets
 * - Proper formatting of odds data
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

describe('GET /api/odds/[raceId]', () => {
  let testRaceIdStage1: string;
  let testRaceIdStage2: string;
  let testDriverId1: string;
  let testDriverId2: string;
  let testUserId: string;

  beforeAll(async () => {
    // Get two driver IDs for testing
    const { data: drivers } = await supabaseAdmin
      .from('drivers')
      .select('id')
      .limit(2);

    testDriverId1 = drivers![0].id;
    testDriverId2 = drivers![1].id;

    // Create a test user for placing bets
    const { data: authData } = await supabaseAdmin.auth.admin.createUser({
      email: `test-odds-${Date.now()}@example.com`,
      password: 'password123',
      email_confirm: true
    });

    testUserId = authData!.user.id;

    await supabaseAdmin.from('profiles').insert({
      id: testUserId,
      email: authData!.user.email,
      gp_balance: 10000,
      is_admin: false
    });

    // Create test race weekend in Stage 1 (blind betting)
    const { data: race1 } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test GP Stage 1',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 1
      })
      .select()
      .single();

    testRaceIdStage1 = race1!.id;

    // Create test race weekend in Stage 2 (odds visible)
    const { data: race2 } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test GP Stage 2',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-11-30').toISOString().split('T')[0],
        status: 'active',
        current_stage: 2
      })
      .select()
      .single();

    testRaceIdStage2 = race2!.id;

    // Place some bets to generate odds for Stage 2 race
    await supabaseAdmin.from('bets').insert([
      {
        user_id: testUserId,
        race_weekend_id: testRaceIdStage2,
        market: 'race_winner',
        driver_ids: JSON.stringify([testDriverId1]),
        amount: 1000,
        placed_at_stage: 2,
        status: 'active'
      },
      {
        user_id: testUserId,
        race_weekend_id: testRaceIdStage2,
        market: 'race_winner',
        driver_ids: JSON.stringify([testDriverId2]),
        amount: 500,
        placed_at_stage: 2,
        status: 'active'
      },
      {
        user_id: testUserId,
        race_weekend_id: testRaceIdStage2,
        market: 'podium',
        driver_ids: JSON.stringify([testDriverId1, testDriverId2, testDriverId1]),
        amount: 750,
        placed_at_stage: 2,
        status: 'active'
      },
      {
        user_id: testUserId,
        race_weekend_id: testRaceIdStage2,
        market: 'fastest_lap',
        driver_ids: JSON.stringify([testDriverId1]),
        amount: 600,
        placed_at_stage: 2,
        status: 'active'
      }
    ]);

    // Manually populate odds_cache for Stage 2 race
    // Total pool for race_winner: 1500 GP
    // Driver 1: 1000 GP -> odds = 1500/1000 = 1.5
    // Driver 2: 500 GP -> odds = 1500/500 = 3.0
    await supabaseAdmin.from('odds_cache').insert([
      {
        race_weekend_id: testRaceIdStage2,
        market: 'race_winner',
        driver_id: testDriverId1,
        odds: 1.5,
        total_pool: 1500,
        total_on_driver: 1000
      },
      {
        race_weekend_id: testRaceIdStage2,
        market: 'race_winner',
        driver_id: testDriverId2,
        odds: 3.0,
        total_pool: 1500,
        total_on_driver: 500
      },
      {
        race_weekend_id: testRaceIdStage2,
        market: 'podium',
        driver_id: testDriverId1,
        odds: 1.0,
        total_pool: 750,
        total_on_driver: 750
      },
      {
        race_weekend_id: testRaceIdStage2,
        market: 'fastest_lap',
        driver_id: testDriverId1,
        odds: 1.0,
        total_pool: 600,
        total_on_driver: 600
      }
    ]);
  });

  afterAll(async () => {
    // Cleanup: Delete test data
    if (testRaceIdStage1) {
      await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceIdStage1);
    }
    if (testRaceIdStage2) {
      await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceIdStage2);
    }
    if (testUserId) {
      await supabaseAdmin.auth.admin.deleteUser(testUserId);
    }
  });

  test('should return empty odds for Stage 1 (blind betting)', async () => {
    const response = await fetch(`http://localhost:3000/api/odds/${testRaceIdStage1}`);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.isBlindBet).toBe(true);
    expect(data.stage).toBe(1);
    expect(data.raceWinner).toEqual({});
    expect(data.podium).toEqual({});
    expect(data.fastestLap).toEqual({});
  });

  test('should return odds for Stage 2+ (odds visible)', async () => {
    const response = await fetch(`http://localhost:3000/api/odds/${testRaceIdStage2}`);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.isBlindBet).toBe(false);
    expect(data.stage).toBe(2);
    
    // Verify race_winner odds
    expect(data.raceWinner).toBeDefined();
    expect(data.raceWinner[testDriverId1]).toBe(1.5);
    expect(data.raceWinner[testDriverId2]).toBe(3.0);
    
    // Verify podium odds
    expect(data.podium).toBeDefined();
    expect(data.podium[testDriverId1]).toBe(1.0);
    
    // Verify fastest_lap odds
    expect(data.fastestLap).toBeDefined();
    expect(data.fastestLap[testDriverId1]).toBe(1.0);
  });

  test('should handle null odds for drivers with no bets', async () => {
    // Add an odds_cache entry with null odds
    const { data: drivers } = await supabaseAdmin
      .from('drivers')
      .select('id')
      .limit(1)
      .not('id', 'in', `(${testDriverId1},${testDriverId2})`);

    if (drivers && drivers.length > 0) {
      const driverWithNoBets = drivers[0].id;
      
      await supabaseAdmin.from('odds_cache').insert({
        race_weekend_id: testRaceIdStage2,
        market: 'race_winner',
        driver_id: driverWithNoBets,
        odds: null,
        total_pool: 1500,
        total_on_driver: 0
      });

      const response = await fetch(`http://localhost:3000/api/odds/${testRaceIdStage2}`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.raceWinner[driverWithNoBets]).toBeNull();
    }
  });

  test('should return 404 for non-existent race', async () => {
    const fakeRaceId = '00000000-0000-0000-0000-000000000000';
    const response = await fetch(`http://localhost:3000/api/odds/${fakeRaceId}`);
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error.code).toBe('RACE_NOT_FOUND');
  });

  test('should return 400 for missing race ID', async () => {
    const response = await fetch('http://localhost:3000/api/odds/');
    const data = await response.json();

    // This might return 404 from Vercel routing, but we test the endpoint behavior
    expect([400, 404]).toContain(response.status);
  });

  test('should reject non-GET requests', async () => {
    const response = await fetch(`http://localhost:3000/api/odds/${testRaceIdStage2}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({})
    });

    const data = await response.json();

    expect(response.status).toBe(405);
    expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
  });

  test('should return empty objects for race with no bets', async () => {
    // Create a race with no bets
    const { data: race3 } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test GP No Bets',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-10-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 2
      })
      .select()
      .single();

    const response = await fetch(`http://localhost:3000/api/odds/${race3!.id}`);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.isBlindBet).toBe(false);
    expect(data.stage).toBe(2);
    expect(data.raceWinner).toEqual({});
    expect(data.podium).toEqual({});
    expect(data.fastestLap).toEqual({});

    // Cleanup
    await supabaseAdmin.from('race_weekends').delete().eq('id', race3!.id);
  });

  test('should return odds for all three markets', async () => {
    const response = await fetch(`http://localhost:3000/api/odds/${testRaceIdStage2}`);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toHaveProperty('raceWinner');
    expect(data).toHaveProperty('podium');
    expect(data).toHaveProperty('fastestLap');
    expect(data).toHaveProperty('stage');
    expect(data).toHaveProperty('isBlindBet');
  });

  test('should not require authentication', async () => {
    // Test that the endpoint works without any authorization header
    const response = await fetch(`http://localhost:3000/api/odds/${testRaceIdStage2}`);
    
    expect(response.status).toBe(200);
    // Should succeed without authentication since odds are public
  });
});
