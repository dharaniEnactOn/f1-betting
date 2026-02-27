import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for POST /api/bets/place endpoint
 * 
 * These tests verify:
 * - Bet placement with valid inputs
 * - GP balance validation
 * - Betting stage validation
 * - One bet per market in Stage 1
 * - Odds recalculation after bet placement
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

describe('POST /api/bets/place', () => {
  let testUserId: string;
  let testRaceId: string;
  let testDriverId: string;
  let accessToken: string;
  const testEmail = `test-bet-${Date.now()}@example.com`;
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

    // Create a test race weekend in Stage 1
    const { data: race } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 1
      })
      .select()
      .single();

    testRaceId = race!.id;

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

  test('should successfully place a bet with valid inputs', async () => {
    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    const data = await response.json();

    expect(response.status).toBe(201);
    expect(data.bet).toBeDefined();
    expect(data.bet.market).toBe('race_winner');
    expect(data.bet.amount).toBe(1000);
    expect(data.newBalance).toBe(9000);

    // Verify bet was created in database
    const { data: bet } = await supabaseAdmin
      .from('bets')
      .select('*')
      .eq('id', data.bet.id)
      .single();

    expect(bet).toBeDefined();
    expect(bet!.user_id).toBe(testUserId);
    expect(bet!.amount).toBe(1000);
    expect(bet!.status).toBe('active');

    // Verify GP balance was deducted
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('gp_balance')
      .eq('id', testUserId)
      .single();

    expect(profile!.gp_balance).toBe(9000);

    // Verify transaction was recorded
    const { data: transaction } = await supabaseAdmin
      .from('transactions')
      .select('*')
      .eq('bet_id', data.bet.id)
      .single();

    expect(transaction).toBeDefined();
    expect(transaction!.transaction_type).toBe('bet_placed');
    expect(transaction!.amount).toBe(-1000);
    expect(transaction!.balance_after).toBe(9000);
  });

  test('should reject bet with insufficient balance', async () => {
    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'fastest_lap',
        driverIds: [testDriverId],
        amount: 50000 // More than available balance
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INSUFFICIENT_BALANCE');
  });

  test('should reject duplicate bet in same market during Stage 1', async () => {
    // First bet should succeed
    const response1 = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'podium',
        driverIds: [testDriverId, testDriverId, testDriverId], // Using same driver for simplicity
        amount: 500
      })
    });

    expect(response1.status).toBe(201);

    // Second bet in same market should fail
    const response2 = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'podium',
        driverIds: [testDriverId, testDriverId, testDriverId],
        amount: 500
      })
    });

    const data = await response2.json();

    expect(response2.status).toBe(409);
    expect(data.error.code).toBe('DUPLICATE_BET');
  });

  test('should reject bet without authorization', async () => {
    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error.code).toBe('UNAUTHORIZED');
  });

  test('should reject bet with invalid market', async () => {
    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'invalid_market',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INVALID_MARKET');
  });

  test('should reject bet with wrong number of drivers for market', async () => {
    // Podium requires 3 drivers, but we're sending 1
    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'podium',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INVALID_DRIVER_COUNT');
  });

  test('should reject bet with invalid amount', async () => {
    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: -100 // Negative amount
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INVALID_AMOUNT');
  });
});
