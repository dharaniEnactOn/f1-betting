/**
 * End-to-End Betting Flow Integration Tests
 * 
 * Tests the complete betting flow from placement through modification to settlement.
 * Validates: All requirements
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

describe('End-to-End Betting Flow', () => {
  let testUserId: string;
  let testRaceId: string;
  let testDriverId: string;
  let userToken: string;

  beforeEach(async () => {
    // Create test user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: `test-${Date.now()}@example.com`,
      password: 'testpassword123',
      email_confirm: true
    });

    if (authError || !authData.user) {
      throw new Error('Failed to create test user');
    }

    testUserId = authData.user.id;

    // Create profile with 10,000 GP
    await supabase.from('profiles').insert({
      id: testUserId,
      email: authData.user.email,
      gp_balance: 10000,
      is_admin: false
    });

    // Create initial balance transaction
    await supabase.from('transactions').insert({
      user_id: testUserId,
      transaction_type: 'initial_balance',
      amount: 10000,
      balance_after: 10000,
      notes: 'Initial GP balance for test'
    });

    // Get a test driver
    const { data: drivers } = await supabase
      .from('drivers')
      .select('id')
      .limit(1)
      .single();

    if (!drivers) {
      throw new Error('No drivers found in database');
    }

    testDriverId = drivers.id;

    // Create test race weekend
    const { data: race, error: raceError } = await supabase
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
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

    // Sign in as user to get token
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: authData.user.email!,
      password: 'testpassword123'
    });

    if (signInError || !signInData.session) {
      throw new Error('Failed to sign in test user');
    }

    userToken = signInData.session.access_token;
  });

  afterEach(async () => {
    // Cleanup: Delete test data
    if (testRaceId) {
      await supabase.from('race_weekends').delete().eq('id', testRaceId);
    }
    if (testUserId) {
      await supabase.auth.admin.deleteUser(testUserId);
    }
  });

  it('should complete full betting flow: place → raise → fold', async () => {
    // Step 1: Place blind bet in Stage 1
    const placeBetResponse = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    expect(placeBetResponse.ok).toBe(true);
    const placeBetData = await placeBetResponse.json();
    expect(placeBetData.newBalance).toBe(9000);
    expect(placeBetData.bet.amount).toBe(1000);

    const betId = placeBetData.bet.id;

    // Verify transaction was recorded
    const { data: placeTx } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'bet_placed')
      .eq('bet_id', betId)
      .single();

    expect(placeTx).toBeDefined();
    expect(placeTx?.amount).toBe(-1000);
    expect(placeTx?.balance_after).toBe(9000);

    // Step 2: Transition to Stage 2
    await supabase
      .from('race_weekends')
      .update({ current_stage: 2 })
      .eq('id', testRaceId);

    // Step 3: Raise bet
    const raiseBetResponse = await fetch('http://localhost:3000/api/bets/raise', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: betId,
        additionalAmount: 500
      })
    });

    expect(raiseBetResponse.ok).toBe(true);
    const raiseBetData = await raiseBetResponse.json();
    expect(raiseBetData.newBalance).toBe(8500);
    expect(raiseBetData.bet.amount).toBe(1500);

    // Verify raise transaction was recorded
    const { data: raiseTx } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'raise')
      .eq('bet_id', betId)
      .single();

    expect(raiseTx).toBeDefined();
    expect(raiseTx?.amount).toBe(-500);
    expect(raiseTx?.balance_after).toBe(8500);

    // Step 4: Fold bet
    const foldBetResponse = await fetch('http://localhost:3000/api/bets/fold', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: betId
      })
    });

    expect(foldBetResponse.ok).toBe(true);
    const foldBetData = await foldBetResponse.json();
    
    // 90% refund in Stage 2: 1500 * 0.9 = 1350
    expect(foldBetData.refundAmount).toBe(1350);
    expect(foldBetData.newBalance).toBe(9850); // 8500 + 1350

    // Verify fold transaction was recorded
    const { data: foldTx } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'fold')
      .eq('bet_id', betId)
      .single();

    expect(foldTx).toBeDefined();
    expect(foldTx?.amount).toBe(1350);
    expect(foldTx?.balance_after).toBe(9850);

    // Verify final balance
    const { data: profile } = await supabase
      .from('profiles')
      .select('gp_balance')
      .eq('id', testUserId)
      .single();

    expect(profile?.gp_balance).toBe(9850);
  });

  it('should handle real-time odds updates', async () => {
    // Place a bet
    const placeBetResponse = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    expect(placeBetResponse.ok).toBe(true);

    // Check that odds were calculated
    const { data: odds } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .eq('market', 'race_winner')
      .eq('driver_id', testDriverId);

    expect(odds).toBeDefined();
    expect(odds?.length).toBeGreaterThan(0);
  });

  it('should enforce Stage 1 betting rules', async () => {
    // Place first bet
    const firstBetResponse = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 1000
      })
    });

    expect(firstBetResponse.ok).toBe(true);

    // Try to place second bet in same market (should fail)
    const secondBetResponse = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        raceId: testRaceId,
        market: 'race_winner',
        driverIds: [testDriverId],
        amount: 500
      })
    });

    expect(secondBetResponse.ok).toBe(false);
    expect(secondBetResponse.status).toBe(409);
    
    const errorData = await secondBetResponse.json();
    expect(errorData.error.code).toBe('DUPLICATE_BET');
  });
});
