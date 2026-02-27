import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const API_BASE_URL = 'http://localhost:3000';

describe('POST /api/bets/raise', () => {
  let testUserId: string;
  let testUserToken: string;
  let testRaceId: string;
  let testDriverId: string;
  let testBetId: string;

  beforeAll(async () => {
    // Create test user
    const email = `test-raise-${Date.now()}@example.com`;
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

    // Create a test race weekend in Stage 2
    const { data: race, error: raceError } = await supabase
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix Raise',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-06-01').toISOString(),
        status: 'active',
        current_stage: 1, // Start in Stage 1 to place initial bet
        stage_end_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      })
      .select()
      .single();

    if (raceError || !race) {
      throw new Error('Failed to create test race');
    }

    testRaceId = race.id;

    // Place an initial bet to raise using the API
    const placeBetResponse = await fetch(`${API_BASE_URL}/api/bets/place`, {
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

    if (!placeBetResponse.ok) {
      const errorData = await placeBetResponse.json();
      throw new Error(`Failed to place initial bet: ${JSON.stringify(errorData)}`);
    }

    const placeBetData = await placeBetResponse.json();
    testBetId = placeBetData.bet.id;

    // Transition race to Stage 2 to allow raises
    await supabase
      .from('race_weekends')
      .update({ current_stage: 2 })
      .eq('id', testRaceId);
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

  it('should successfully raise a bet with valid input', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetId,
        additionalAmount: 500
      })
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.bet).toBeDefined();
    expect(data.bet.id).toBe(testBetId);
    expect(data.bet.amount).toBe(1500); // 1000 + 500
    expect(data.newBalance).toBe(8500); // 9000 - 500
    expect(data.raiseAmount).toBe(500);
  });

  it('should reject raise below minimum amount in Stage 2', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetId,
        additionalAmount: 50 // Below 100 GP minimum
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('MINIMUM_RAISE_NOT_MET');
  });

  it('should reject raise with insufficient balance', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetId,
        additionalAmount: 10000 // More than available balance
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INSUFFICIENT_BALANCE');
  });

  it('should reject raise without authentication', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        betId: testBetId,
        additionalAmount: 100
      })
    });

    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error.code).toBe('UNAUTHORIZED');
  });

  it('should reject raise with invalid bet ID', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: '00000000-0000-0000-0000-000000000000',
        additionalAmount: 100
      })
    });

    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error.code).toBe('BET_NOT_FOUND');
  });

  it('should reject raise with negative amount', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetId,
        additionalAmount: -100
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INVALID_AMOUNT');
  });

  it('should reject raise with non-integer amount', async () => {
    const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${testUserToken}`
      },
      body: JSON.stringify({
        betId: testBetId,
        additionalAmount: 100.5
      })
    });

    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.code).toBe('INVALID_AMOUNT');
  });
});
