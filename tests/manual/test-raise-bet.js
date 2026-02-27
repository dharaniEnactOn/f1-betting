/**
 * Manual test script for raise bet endpoint
 * 
 * Prerequisites:
 * 1. Start Vercel dev server: vercel dev
 * 2. Have a test user account
 * 3. Have an active race weekend in Stage 2 or 3
 * 4. Have an existing bet to raise
 * 
 * Usage:
 * node tests/manual/test-raise-bet.js
 */

const API_BASE_URL = 'http://localhost:3000';

// Test configuration - UPDATE THESE VALUES
const TEST_CONFIG = {
  email: 'test@example.com',
  password: 'testpassword123',
  betId: '', // Will be set after placing initial bet
  additionalAmount: 500
};

async function login() {
  console.log('\n1. Logging in...');
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: TEST_CONFIG.email,
      password: TEST_CONFIG.password
    })
  });

  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(`Login failed: ${JSON.stringify(data)}`);
  }

  console.log('✓ Login successful');
  console.log(`  User ID: ${data.user.id}`);
  return data.session.access_token;
}

async function raiseBet(token, betId, additionalAmount) {
  console.log(`\n2. Raising bet ${betId} by ${additionalAmount} GP...`);
  const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId,
      additionalAmount
    })
  });

  const data = await response.json();

  if (!response.ok) {
    console.error('✗ Raise bet failed');
    console.error(`  Status: ${response.status}`);
    console.error(`  Error: ${JSON.stringify(data, null, 2)}`);
    return null;
  }

  console.log('✓ Bet raised successfully');
  console.log(`  Bet ID: ${data.bet.id}`);
  console.log(`  Market: ${data.bet.market}`);
  console.log(`  New Amount: ${data.bet.amount} GP`);
  console.log(`  Raise Amount: ${data.raiseAmount} GP`);
  console.log(`  New Balance: ${data.newBalance} GP`);
  return data;
}

async function testInvalidRaise(token, betId) {
  console.log('\n3. Testing invalid raise (below minimum)...');
  const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId,
      additionalAmount: 50 // Below 100 GP minimum
    })
  });

  const data = await response.json();

  if (response.status === 400 && data.error.code === 'MINIMUM_RAISE_NOT_MET') {
    console.log('✓ Correctly rejected raise below minimum');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected MINIMUM_RAISE_NOT_MET error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function testInsufficientBalance(token, betId) {
  console.log('\n4. Testing insufficient balance...');
  const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId,
      additionalAmount: 1000000 // More than any user would have
    })
  });

  const data = await response.json();

  if (response.status === 400 && data.error.code === 'INSUFFICIENT_BALANCE') {
    console.log('✓ Correctly rejected raise with insufficient balance');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected INSUFFICIENT_BALANCE error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function testInvalidBetId(token) {
  console.log('\n5. Testing invalid bet ID...');
  const response = await fetch(`${API_BASE_URL}/api/bets/raise`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId: '00000000-0000-0000-0000-000000000000',
      additionalAmount: 100
    })
  });

  const data = await response.json();

  if (response.status === 404 && data.error.code === 'BET_NOT_FOUND') {
    console.log('✓ Correctly rejected invalid bet ID');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected BET_NOT_FOUND error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function runTests() {
  try {
    console.log('=== Raise Bet API Test ===');
    
    // Login
    const token = await login();

    // Check if betId is provided
    if (!TEST_CONFIG.betId) {
      console.error('\n✗ Error: Please set TEST_CONFIG.betId in the script');
      console.error('  You need to have an existing bet in an active race (Stage 2 or 3)');
      console.error('  Run test-bet-placement.js first to create a bet, then update this script');
      return;
    }

    // Test valid raise
    const raiseResult = await raiseBet(token, TEST_CONFIG.betId, TEST_CONFIG.additionalAmount);
    
    if (raiseResult) {
      // Test error cases
      await testInvalidRaise(token, TEST_CONFIG.betId);
      await testInsufficientBalance(token, TEST_CONFIG.betId);
      await testInvalidBetId(token);
    }

    console.log('\n=== All Tests Complete ===');
  } catch (error) {
    console.error('\n✗ Test failed with error:', error.message);
    console.error(error.stack);
  }
}

runTests();
