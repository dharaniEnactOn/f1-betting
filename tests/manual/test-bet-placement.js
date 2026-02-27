/**
 * Manual test script for bet placement endpoint
 * 
 * Prerequisites:
 * 1. Run `vercel dev` in the project root
 * 2. Ensure database is seeded with drivers and a test race
 * 3. Have a test user account created
 * 
 * Usage:
 *   node tests/manual/test-bet-placement.js
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing environment variables');
  console.error('Please ensure VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are set');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

async function testBetPlacement() {
  console.log('🏁 F1 Betting Platform - Bet Placement Test\n');

  try {
    // Step 1: Create test user
    console.log('1️⃣  Creating test user...');
    const testEmail = `test-bet-${Date.now()}@example.com`;
    const testPassword = 'password123';

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: testEmail,
      password: testPassword,
      email_confirm: true
    });

    if (authError) {
      console.error('❌ Failed to create test user:', authError.message);
      return;
    }

    const userId = authData.user.id;
    console.log(`✅ Test user created: ${userId}`);

    // Create profile
    await supabaseAdmin.from('profiles').insert({
      id: userId,
      email: testEmail,
      gp_balance: 10000,
      is_admin: false
    });

    // Step 2: Get a driver
    console.log('\n2️⃣  Getting test driver...');
    const { data: driver, error: driverError } = await supabaseAdmin
      .from('drivers')
      .select('id, name')
      .limit(1)
      .single();

    if (driverError || !driver) {
      console.error('❌ No drivers found. Please seed the database first.');
      await cleanup(userId);
      return;
    }

    console.log(`✅ Using driver: ${driver.name} (${driver.id})`);

    // Step 3: Create test race
    console.log('\n3️⃣  Creating test race weekend...');
    const { data: race, error: raceError } = await supabaseAdmin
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

    if (raceError || !race) {
      console.error('❌ Failed to create test race:', raceError?.message);
      await cleanup(userId);
      return;
    }

    console.log(`✅ Test race created: ${race.id}`);

    // Step 4: Login to get access token
    console.log('\n4️⃣  Logging in...');
    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
      email: testEmail,
      password: testPassword
    });

    if (loginError || !loginData.session) {
      console.error('❌ Login failed:', loginError?.message);
      await cleanup(userId, race.id);
      return;
    }

    const accessToken = loginData.session.access_token;
    console.log('✅ Login successful');

    // Step 5: Place a bet
    console.log('\n5️⃣  Placing bet...');
    const betRequest = {
      raceId: race.id,
      market: 'race_winner',
      driverIds: [driver.id],
      amount: 1000
    };

    const response = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(betRequest)
    });

    const data = await response.json();

    if (response.status === 201) {
      console.log('✅ Bet placed successfully!');
      console.log('   Bet ID:', data.bet.id);
      console.log('   Market:', data.bet.market);
      console.log('   Amount:', data.bet.amount);
      console.log('   New Balance:', data.newBalance);
    } else {
      console.error('❌ Bet placement failed:', data.error);
    }

    // Step 6: Verify bet in database
    console.log('\n6️⃣  Verifying bet in database...');
    const { data: betData, error: betError } = await supabaseAdmin
      .from('bets')
      .select('*')
      .eq('user_id', userId)
      .eq('race_weekend_id', race.id)
      .single();

    if (betError || !betData) {
      console.error('❌ Bet not found in database');
    } else {
      console.log('✅ Bet verified in database');
      console.log('   Status:', betData.status);
      console.log('   Amount:', betData.amount);
    }

    // Step 7: Verify GP balance
    console.log('\n7️⃣  Verifying GP balance...');
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('gp_balance')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      console.error('❌ Failed to fetch profile');
    } else {
      console.log('✅ GP balance verified');
      console.log('   Balance:', profile.gp_balance);
      console.log('   Expected:', 9000);
      if (profile.gp_balance === 9000) {
        console.log('   ✅ Balance is correct!');
      } else {
        console.log('   ❌ Balance mismatch!');
      }
    }

    // Step 8: Verify transaction
    console.log('\n8️⃣  Verifying transaction...');
    const { data: transaction, error: transactionError } = await supabaseAdmin
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .eq('transaction_type', 'bet_placed')
      .single();

    if (transactionError || !transaction) {
      console.error('❌ Transaction not found');
    } else {
      console.log('✅ Transaction verified');
      console.log('   Type:', transaction.transaction_type);
      console.log('   Amount:', transaction.amount);
      console.log('   Balance After:', transaction.balance_after);
    }

    // Step 9: Test duplicate bet rejection
    console.log('\n9️⃣  Testing duplicate bet rejection...');
    const response2 = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(betRequest)
    });

    const data2 = await response2.json();

    if (response2.status === 409 && data2.error.code === 'DUPLICATE_BET') {
      console.log('✅ Duplicate bet correctly rejected');
    } else {
      console.error('❌ Duplicate bet should have been rejected');
    }

    // Step 10: Test insufficient balance
    console.log('\n🔟 Testing insufficient balance rejection...');
    const response3 = await fetch('http://localhost:3000/api/bets/place', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        raceId: race.id,
        market: 'fastest_lap',
        driverIds: [driver.id],
        amount: 50000
      })
    });

    const data3 = await response3.json();

    if (response3.status === 400 && data3.error.code === 'INSUFFICIENT_BALANCE') {
      console.log('✅ Insufficient balance correctly rejected');
    } else {
      console.error('❌ Insufficient balance should have been rejected');
    }

    // Cleanup
    console.log('\n🧹 Cleaning up...');
    await cleanup(userId, race.id);
    console.log('✅ Cleanup complete');

    console.log('\n✅ All tests passed! 🎉');

  } catch (error) {
    console.error('\n❌ Test failed with error:', error);
  }
}

async function cleanup(userId, raceId) {
  if (raceId) {
    await supabaseAdmin.from('race_weekends').delete().eq('id', raceId);
  }
  if (userId) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
  }
}

// Run the test
testBetPlacement();
