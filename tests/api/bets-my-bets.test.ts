import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for GET /api/bets/my-bets endpoint
 * 
 * These tests verify:
 * - Retrieving user's bets for a specific race weekend
 * - Authorization requirements
 * - Proper formatting of bet data
 * - Handling of missing race_weekend_id parameter
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

describe('GET /api/bets/my-bets', () => {
  let testUserId: string;
  let testRaceId: string;
  let testDriverId: string;
  let testBetId: string;
  let accessToken: string;
  const testEmail = `test-mybets-${Date.now()}@example.com`;
  const testPassword = 'password123';

  beforeAll(async () => {
    // Create a test user
    const { data: authData } = await supabaseAdmin.auth.admin.createUser({
      email: testEmail,
      password: testPassword,
      email_confirm: true
    });

    testUserId = authData!.user.id;

    // Create profile with GP balance
    await supabaseAdmin.from('profiles').insert({
      id: testUserId,
      email: testEmail,
      gp_balance: 10000,
      is_admin: false
    });

    // Get a driver ID for testing
    const { data: driver } = await supabaseAdmin
      .from('drivers')
      .select('id')
      .limit(1)
      .single();

    testDriverId = driver!.id;

    // Create a test race weekend
    const { data: race } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 2
      })
      .select()
      .single();

    testRaceId = race!.id;

    // Create test bets
    const { data: bet1 } = await supabaseAdmin
      .from('bets')
      .insert({
        user_id: testUserId,
        race_weekend_id: testRaceId,
        market: 'race_winner',
        driver_ids: JSON.stringify([testDriverId]),
        amount: 1000,
        placed_at_stage: 1,
        status: 'active'
      })
      .select()
      .single();

    testBetId = bet1!.id;

    await supabaseAdmin
      .from('bets')
      .insert({
        user_id: testUserId,
        race_weekend_id: testRaceId,
        market: 'fastest_lap',
        driver_ids: JSON.stringify([testDriverId]),
        amount: 500,
        placed_at_stage: 1,
        status: 'active'
      });

    // Create a folded bet
    await supabaseAdmin
      .from('bets')
      .insert({
        user_id: testUserId,
        race_weekend_id: testRaceId,
        market: 'podium',
        driver_ids: JSON.stringify([testDriverId, testDriverId, testDriverId]),
        amount: 750,
        placed_at_stage: 1,
        status: 'folded'
      });

    // Login to get access token
    const { data: loginData } = await supabase.auth.signInWithPassword({
      email: testEmail,
      password: testPassword
    });

    accessToken = loginData!.session!.access_token;
  });

  afterAll(async () => {
    // Cleanup: Delete test data
    if (testRaceId) {
      await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceId);
    }
    if (testUserId) {
      await supabaseAdmin.auth.admin.deleteUser(testUserId);
    }
  });

  test('should successfully retrieve user bets for a race weekend', async () => {
    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${testRaceId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.bets).toBeDefined();
    expect(Array.isArray(data.bets)).toBe(true);
    expect(data.bets.length).toBe(3); // 2 active + 1 folded
    expect(data.raceWeekendId).toBe(testRaceId);
    expect(data.currentStage).toBe(2);

    // Verify bet structure
    const bet = data.bets.find((b: any) => b.id === testBetId);
    expect(bet).toBeDefined();
    expect(bet.market).toBe('race_winner');
    expect(bet.amount).toBe(1000);
    expect(bet.status).toBe('active');
    expect(bet.placedAtStage).toBe(1);
    expect(Array.isArray(bet.driverIds)).toBe(true);
    expect(bet.driverIds.length).toBe(1);
    expect(bet.createdAt).toBeDefined();
    expect(bet.updatedAt).toBeDefined();
  });

  test('should return all bet statuses (active, folded, settled)', async () => {
    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${testRaceId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    
    const activeBets = data.bets.filter((b: any) => b.status === 'active');
    const foldedBets = data.bets.filter((b: any) => b.status === 'folded');
    
    expect(activeBets.length).toBe(2);
    expect(foldedBets.length).toBe(1);
  });

  test('should return empty array when user has no bets for race', async () => {
    // Create another race weekend
    const { data: race2 } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Another Test GP',
        circuit: 'Another Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-11-30').toISOString().split('T')[0],
        status: 'active',
        current_stage: 1
      })
      .select()
      .single();

    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${race2!.id}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.bets).toBeDefined();
    expect(Array.isArray(data.bets)).toBe(true);
    expect(data.bets.length).toBe(0);

    // Cleanup
    await supabaseAdmin.from('race_weekends').delete().eq('id', race2!.id);
  });

  test('should reject request without authorization', async () => {
    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${testRaceId}`, {
      method: 'GET'
    });

    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error.code).toBe('UNAUTHORIZED');
  });

  test('should reject request with invalid token', async () => {
    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${testRaceId}`, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer invalid_token_12345'
      }
    });

    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error.code).toBe('UNAUTHORIZED');
  });

  test('should reject request without race_weekend_id parameter', async () => {
    const response = await fetch('http://localhost:3000/api/bets/my-bets', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('MISSING_RACE_ID');
  });

  test('should return 404 for non-existent race weekend', async () => {
    const fakeRaceId = '00000000-0000-0000-0000-000000000000';
    
    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${fakeRaceId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error.code).toBe('RACE_NOT_FOUND');
  });

  test('should reject non-GET requests', async () => {
    const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${testRaceId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await response.json();

    expect(response.status).toBe(405);
    expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
  });
});
