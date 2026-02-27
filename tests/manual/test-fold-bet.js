/**
 * Manual test script for fold bet endpoint
 * 
 * Prerequisites:
 * 1. Start Vercel dev server: vercel dev
 * 2. Have a test user account
 * 3. Have an active race weekend in Stage 2 or 3
 * 4. Have an existing bet to fold
 * 
 * Usage:
 * node tests/manual/test-fold-bet.js
 */

const API_BASE_URL = 'http://localhost:3000';

// Test configuration - UPDATE THESE VALUES
const TEST_CONFIG = {
  email: 'test@example.com',
  password: 'testpassword123',
  betId: '' // Will be set after placing initial bet or use existing bet ID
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

async function foldBet(token, betId) {
  console.log(`\n2. Folding bet ${betId}...`);
  const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId
    })
  });

  const data = await response.json();

  if (!response.ok) {
    console.error('✗ Fold bet failed');
    console.error(`  Status: ${response.status}`);
    console.error(`  Error: ${JSON.stringify(data, null, 2)}`);
    return null;
  }

  console.log('✓ Bet folded successfully');
  console.log(`  Original Amount: ${data.originalAmount} GP`);
  console.log(`  Refund Amount: ${data.refundAmount} GP`);
  console.log(`  Fee Percentage: ${data.feePercentage}%`);
  console.log(`  New Balance: ${data.newBalance} GP`);
  return data;
}

async function testFoldInStage1(token, betId) {
  console.log('\n3. Testing fold in Stage 1 (should fail)...');
  const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId
    })
  });

  const data = await response.json();

  if (response.status === 400 && data.error.code === 'INVALID_BETTING_STAGE') {
    console.log('✓ Correctly rejected fold in Stage 1');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected INVALID_BETTING_STAGE error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function testFoldAlreadyFolded(token, betId) {
  console.log('\n4. Testing fold of already folded bet...');
  const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId
    })
  });

  const data = await response.json();

  if (response.status === 400 && data.error.code === 'BET_NOT_ACTIVE') {
    console.log('✓ Correctly rejected fold of already folded bet');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected BET_NOT_ACTIVE error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function testInvalidBetId(token) {
  console.log('\n5. Testing invalid bet ID...');
  const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      betId: '00000000-0000-0000-0000-000000000000'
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

async function testMissingBetId(token) {
  console.log('\n6. Testing missing bet ID...');
  const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({})
  });

  const data = await response.json();

  if (response.status === 400 && data.error.code === 'MISSING_FIELDS') {
    console.log('✓ Correctly rejected missing bet ID');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected MISSING_FIELDS error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function testNoAuth() {
  console.log('\n7. Testing without authentication...');
  const response = await fetch(`${API_BASE_URL}/api/bets/fold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      betId: '00000000-0000-0000-0000-000000000000'
    })
  });

  const data = await response.json();

  if (response.status === 401 && data.error.code === 'UNAUTHORIZED') {
    console.log('✓ Correctly rejected request without authentication');
    console.log(`  Error: ${data.error.message}`);
  } else {
    console.error('✗ Expected UNAUTHORIZED error');
    console.error(`  Got: ${JSON.stringify(data, null, 2)}`);
  }
}

async function runTests() {
  try {
    console.log('=== Fold Bet API Test ===');
    
    // Login
    const token = await login();

    // Check if betId is provided
    if (!TEST_CONFIG.betId) {
      console.error('\n✗ Error: Please set TEST_CONFIG.betId in the script');
      console.error('  You need to have an existing bet in an active race (Stage 2 or 3)');
      console.error('  Run test-bet-placement.js first to create a bet, then update this script');
      console.error('  Make sure the race is in Stage 2 or 3 (not Stage 1)');
      return;
    }

    // Test valid fold
    const foldResult = await foldBet(token, TEST_CONFIG.betId);
    
    if (foldResult) {
      // Test error cases
      await testFoldAlreadyFolded(token, TEST_CONFIG.betId);
      await testInvalidBetId(token);
      await testMissingBetId(token);
      await testNoAuth();
    }

    console.log('\n=== All Tests Complete ===');
    console.log('\nNote: To test Stage 1 rejection, you need to:');
    console.log('  1. Create a race in Stage 1');
    console.log('  2. Place a bet on it');
    console.log('  3. Try to fold it (should fail)');
  } catch (error) {
    console.error('\n✗ Test failed with error:', error.message);
    console.error(error.stack);
  }
}

runTests();
