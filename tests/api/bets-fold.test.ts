import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const API_BASE_URL = 'http://localhost:3000';

describe('POST /api/bets/fold', () => {
  let testUserId: string;
  let testUserToken: string;
  let testRaceId: string;
  let testDriverId: string;
  let testBetIdStage2: string;
  let testBetIdStage3: string;

  beforeAll(async () => {
    // Create test user
    const email = `test-fold-${Date.now()}@example.com`;
    const password = 'testpassword123';

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });

    if (authError || !authData.user) {
      throw new Error('Failed to create test user');
    }

    testUserId = authData.user.id;

    // Sign in to get token
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (signInError || !signInData.session) {
      throw new Error('Failed to sign in test user');
    }

    testUserToken = signInData.session.access_token;

    // Initialize user profile with GP balance
    await supabase
      .from('profiles')
      .update({ gp_balance: 10000 })
      .eq('id', testUserId);

    // Get a test driver
    const { data: drivers } = await supabase
      .from('drivers')
      .select('id')
      .limit(1);

    if (!drivers || drivers.length === 0) {
      throw new Error('No drivers found in database');
    }

    testDriverId = drivers[0].id;

    // Create a test race weekend in Stage 1
    const { data: race, error: raceError } = await supabase
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix Fold',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-06-01').toISOString(),
        status: 'active',
        current_stage: 1,
        stage_end_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      })
      .select()
      .single();

    if (raceError || !race) {
      throw new Error('Failed to create test race');
    }

    testRaceId = race.id;

    // Place initial bets for Stage 2 and Stage 3 tests
    const placeBetResponse1 = await fetch(`${API_BASE_URL}/api/bets/place`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    if (!placeBetResponse1.ok) {
      const errorData = await placeBetResponse1.json();
      throw new Error(`Failed to place initial bet 1: ${JSON.stringify(errorData)}`);
    }

    const placeBetData1 = await placeBetResponse1.json();
    testBetIdStage2 = placeBetData1.bet.id;

    // Place second bet for Stage 3 test
    const placeBetResponse2 = await fetch(`${API_BASE_URL}/api/bets/place`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'fastest_lap',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    if (!placeBetResponse2.ok) {
      const errorData = await placeBetResponse2.json();
      throw new Error(`Failed to place initial bet 2: ${JSON.stringify(errorData)}`);
    }

    const placeBetData2 = await placeBetResponse2.json();
    testBetIdStage3 = placeBetData2.bet.id;
  });

  afterAll(async () => {
    // Clean up test data
    if (testRaceId) {
      await supabase.from('race_weekends').delete().eq('id', testRaceId);
    }
    if (testUserId) {
      await supabase.auth.admin.deleteUser(testUserId);
    }
  });

  it('should successfully fold a bet in Stage 2 with 90% refund', async () => {
    // Transition race to Stage 2
    await supabase
      .from('race_weekends')
      .update({ current_stage: 2 })
      .eq('id', testRaceId);

    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetIdStage2
      })
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.refundAmount).toBe(900); // 90% of 1000
    expect(data.feePercentage).toBe(10);
    expect(data.originalAmount).toBe(1000);
    expect(data.newBalance).toBe(8900); // 8000 (after placing 2 bets) + 900 refund

    // Verify bet is marked as folded
    const { data: bet } = await supabase
      .from('bets')
      .select('status')
      .eq('id', testBetIdStage2)
      .single();

    expect(bet?.status).toBe('folded');
  });

  it('should successfully fold a bet in Stage 3 with 80% refund', async () => {
    // Transition race to Stage 3
    await supabase
      .from('race_weekends')
      .update({ current_stage: 3 })
      .eq('id', testRaceId);

    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetIdStage3
      })
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.refundAmount).toBe(800); // 80% of 1000
    expect(data.feePercentage).toBe(20);
    expect(data.originalAmount).toBe(1000);
    expect(data.newBalance).toBe(9700); // 8900 (previous) + 800 refund

    // Verify bet is marked as folded
    const { data: bet } = await supabase
      .from('bets')
      .select('status')
      .eq('id', testBetIdStage3)
      .single();

    expect(bet?.status).toBe('folded');
  });

  it('should reject fold in Stage 1', async () => {
    // Create another race in Stage 1
    const { data: race } = await supabase
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix Fold Stage 1',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-07-01').toISOString(),
        status: 'active',
        current_stage: 1,
        stage_end_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      })
      .select()
      .single();

    // Place a bet
    const placeBetResponse = await fetch(`${API_BASE_URL}/api/bets/place`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        raceId: race!.id,
        market: 'podium',
        driverIds: [testDriverId, testDriverId, testDriverId],
        amount: 500
      })
    });

    const placeBetData = await placeBetResponse.json();

    // Try to fold in Stage 1
    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: placeBetData.bet.id
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INVALID_BETTING_STAGE');

    // Clean up
    await supabase.from('race_weekends').delete().eq('id', race!.id);
  });

  it('should reject fold without authentication', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        betId: testBetIdStage2
      })
    });

    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error.code).toBe('UNAUTHORIZED');
  });

  it('should reject fold with invalid bet ID', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: '00000000-0000-0000-0000-000000000000'
      })
    });

    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error.code).toBe('BET_NOT_FOUND');
  });

  it('should reject fold of already folded bet', async () => {
    // testBetIdStage2 was already folded in the first test
    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetIdStage2
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('BET_NOT_ACTIVE');
  });

  it('should reject fold without bet ID', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({})
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('MISSING_FIELDS');
  });
});
