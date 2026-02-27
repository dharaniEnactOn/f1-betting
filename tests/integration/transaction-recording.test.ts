/**
 * Transaction Recording Integration Tests
 * 
 * Validates that ALL GP balance changes create transaction records.
 * Tests running balance calculations and transaction history display.
 * 
 * Validates: Requirements 19.1, 19.2, 19.3, 19.4, 19.5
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

describe('Transaction Recording', () => {
  let testUserId: string;
  let testRaceId: string;
  let testDriverId: string;
  let userToken: string;
  let adminUserId: string;
  let adminToken: string;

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

    // Create admin user
    const { data: adminAuthData } = await supabase.auth.admin.createUser({
      email: `admin-${Date.now()}@example.com`,
      password: 'adminpassword123',
      email_confirm: true
    });

    if (adminAuthData?.user) {
      adminUserId = adminAuthData.user.id;
      await supabase.from('profiles').insert({
        id: adminUserId,
        email: adminAuthData.user.email,
        gp_balance: 10000,
        is_admin: true
      });

      const { data: adminSessionData, error: adminSignInError } = await supabase.auth.signInWithPassword({
        email: adminAuthData.user.email!,
        password: 'adminpassword123'
      });

      if (!adminSignInError && adminSessionData.session) {
        adminToken = adminSessionData.session.access_token;
      }
    }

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
    const { data: race } = await supabase
      .from('race_weekends')
      .insert({
        name: 'Test Grand Prix',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        status: 'active',
        current_stage: 2, // Start in Stage 2 for modification tests
        stage_end_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      })
      .select()
      .single();

    if (race) {
      testRaceId = race.id;
    }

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
    // Cleanup
    if (testRaceId) {
      await supabase.from('race_weekends').delete().eq('id', testRaceId);
    }
    if (testUserId) {
      await supabase.auth.admin.deleteUser(testUserId);
    }
    if (adminUserId) {
      await supabase.auth.admin.deleteUser(adminUserId);
    }
  });

  it('should record transaction for bet placement', async () => {
    const response = await fetch('http://localhost:3000/api/bets/place', {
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

    expect(response.ok).toBe(true);
    const data = await response.json();

    // Verify transaction was created
    const { data: transaction } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'bet_placed')
      .eq('bet_id', data.bet.id)
      .single();

    expect(transaction).toBeDefined();
    expect(transaction?.amount).toBe(-1000); // Negative for debit
    expect(transaction?.balance_after).toBe(9000);
    expect(transaction?.race_weekend_id).toBe(testRaceId);
    expect(transaction?.notes).toContain('race_winner');
  });

  it('should record transaction for raise', async () => {
    // First place a bet
    const placeResponse = await fetch('http://localhost:3000/api/bets/place', {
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

    const placeData = await placeResponse.json();
    const betId = placeData.bet.id;

    // Then raise it
    const raiseResponse = await fetch('http://localhost:3000/api/bets/raise', {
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

    expect(raiseResponse.ok).toBe(true);

    // Verify raise transaction
    const { data: transaction } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'raise')
      .eq('bet_id', betId)
      .single();

    expect(transaction).toBeDefined();
    expect(transaction?.amount).toBe(-500); // Negative for debit
    expect(transaction?.balance_after).toBe(8500);
  });

  it('should record transaction for fold', async () => {
    // Place a bet first
    const placeResponse = await fetch('http://localhost:3000/api/bets/place', {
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

    const placeData = await placeResponse.json();
    const betId = placeData.bet.id;

    // Fold the bet
    const foldResponse = await fetch('http://localhost:3000/api/bets/fold', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: betId
      })
    });

    expect(foldResponse.ok).toBe(true);
    const foldData = await foldResponse.json();

    // Verify fold transaction
    const { data: transaction } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'fold')
      .eq('bet_id', betId)
      .single();

    expect(transaction).toBeDefined();
    expect(transaction?.amount).toBe(foldData.refundAmount); // Positive for credit
    expect(transaction?.balance_after).toBe(foldData.newBalance);
    expect(transaction?.notes).toContain('Folded bet');
  });

  it('should record transaction for switch', async () => {
    // Get another driver for switch
    const { data: drivers } = await supabase
      .from('drivers')
      .select('id')
      .limit(2);

    if (!drivers || drivers.length < 2) {
      throw new Error('Need at least 2 drivers for switch test');
    }

    const secondDriverId = drivers[1].id;

    // Place a bet first
    const placeResponse = await fetch('http://localhost:3000/api/bets/place', {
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

    const placeData = await placeResponse.json();
    const betId = placeData.bet.id;

    // Switch the bet
    const switchResponse = await fetch('http://localhost:3000/api/bets/switch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: betId,
        newDriverIds: [secondDriverId]
      })
    });

    expect(switchResponse.ok).toBe(true);
    const switchData = await switchResponse.json();

    // Verify switch transaction
    const { data: transaction } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'switch')
      .eq('bet_id', switchData.newBet.id)
      .single();

    expect(transaction).toBeDefined();
    expect(transaction?.amount).toBe(0); // No net balance change (fee is implicit)
    expect(transaction?.notes).toContain('Switched bet');
  });

  it('should record transaction for manual adjustment', async () => {
    if (!adminToken) {
      console.log('Skipping manual adjustment test - no admin token');
      return;
    }

    const response = await fetch('http://localhost:3000/api/admin/adjust-balance', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        userId: testUserId,
        amount: 500,
        reason: 'Test manual adjustment'
      })
    });

    expect(response.ok).toBe(true);

    // Verify manual adjustment transaction
    const { data: transaction } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .eq('transaction_type', 'manual_adjustment')
      .single();

    expect(transaction).toBeDefined();
    expect(transaction?.amount).toBe(500);
    expect(transaction?.balance_after).toBe(10500);
    expect(transaction?.admin_id).toBe(adminUserId);
    expect(transaction?.notes).toBe('Test manual adjustment');
  });

  it('should maintain correct running balance', async () => {
    // Perform multiple operations
    const operations = [
      { type: 'bet', amount: 1000 },
      { type: 'raise', amount: 500 },
      { type: 'fold', refundPercent: 0.9 }
    ];

    let expectedBalance = 10000;
    let betId: string;

    // Place bet
    const placeResponse = await fetch('http://localhost:3000/api/bets/place', {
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

    const placeData = await placeResponse.json();
    betId = placeData.bet.id;
    expectedBalance -= 1000;

    // Raise bet
    await fetch('http://localhost:3000/api/bets/raise', {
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

    expectedBalance -= 500;

    // Fold bet
    const foldResponse = await fetch('http://localhost:3000/api/bets/fold', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: betId
      })
    });

    const foldData = await foldResponse.json();
    expectedBalance += foldData.refundAmount;

    // Get all transactions in chronological order
    const { data: transactions } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUserId)
      .order('created_at', { ascending: true });

    expect(transactions).toBeDefined();

    // Verify running balance is correct for each transaction
    let runningBalance = 0;
    for (const tx of transactions!) {
      runningBalance += tx.amount;
      expect(tx.balance_after).toBe(runningBalance);
    }

    // Verify final balance matches expected
    expect(runningBalance).toBe(expectedBalance);

    // Verify profile balance matches
    const { data: profile } = await supabase
      .from('profiles')
      .select('gp_balance')
      .eq('id', testUserId)
      .single();

    expect(profile?.gp_balance).toBe(expectedBalance);
  });

  it('should categorize all transaction types correctly', async () => {
    // We already have initial_balance from setup
    
    // Place bet (bet_placed)
    const placeResponse = await fetch('http://localhost:3000/api/bets/place', {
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

    const placeData = await placeResponse.json();

    // Raise (raise)
    await fetch('http://localhost:3000/api/bets/raise', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: placeData.bet.id,
        additionalAmount: 100
      })
    });

    // Fold (fold)
    await fetch('http://localhost:3000/api/bets/fold', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userToken}`
      },
      body: JSON.stringify({
        betId: placeData.bet.id
      })
    });

    // Get all transactions
    const { data: transactions } = await supabase
      .from('transactions')
      .select('transaction_type')
      .eq('user_id', testUserId);

    const types = transactions?.map(t => t.transaction_type) || [];

    expect(types).toContain('initial_balance');
    expect(types).toContain('bet_placed');
    expect(types).toContain('raise');
    expect(types).toContain('fold');
  });
});
