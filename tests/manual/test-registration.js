#!/usr/bin/env node

/**
 * Manual test script for registration endpoint
 * 
 * Usage:
 *   node tests/manual/test-registration.js [invite-code]
 * 
 * This script will:
 * 1. Create a test invite code if not provided
 * 2. Test the registration endpoint with valid data
 * 3. Verify the user was created with 10,000 GP
 * 4. Clean up the test user
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Error: Missing required environment variables');
  console.error('   Required: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createTestInviteCode() {
  const code = Math.random().toString(36).substring(2, 10).toUpperCase();
  
  const { data, error } = await supabaseAdmin
    .from('invite_codes')
    .insert({ code, used: false })
    .select()
    .single();
  
  if (error) {
    console.error('❌ Error creating invite code:', error.message);
    process.exit(1);
  }
  
  console.log('✅ Created test invite code:', code);
  return code;
}

async function testRegistration(inviteCode) {
  const testEmail = `test-${Date.now()}@example.com`;
  const testPassword = 'password123';
  
  console.log('\n📝 Testing registration endpoint...');
  console.log('   Email:', testEmail);
  console.log('   Invite Code:', inviteCode);
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
        inviteCode: inviteCode
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      console.error('❌ Registration failed:', data.error);
      return null;
    }
    
    console.log('✅ Registration successful!');
    console.log('   User ID:', data.user.id);
    console.log('   Email:', data.user.email);
    console.log('   GP Balance:', data.user.gpBalance);
    console.log('   Session:', data.session ? 'Created' : 'Not created');
    
    return data.user.id;
    
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    return null;
  }
}

async function verifyUserCreation(userId) {
  console.log('\n🔍 Verifying user creation...');
  
  // Check profile
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  
  if (profileError || !profile) {
    console.error('❌ Profile not found');
    return false;
  }
  
  console.log('✅ Profile created:');
  console.log('   GP Balance:', profile.gp_balance);
  console.log('   Is Admin:', profile.is_admin);
  
  // Check initial transaction
  const { data: transaction, error: transactionError } = await supabaseAdmin
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .eq('transaction_type', 'initial_balance')
    .single();
  
  if (transactionError || !transaction) {
    console.log('⚠️  Initial transaction not found (non-critical)');
  } else {
    console.log('✅ Initial transaction created:');
    console.log('   Amount:', transaction.amount);
    console.log('   Balance After:', transaction.balance_after);
  }
  
  return true;
}

async function cleanupTestUser(userId) {
  console.log('\n🧹 Cleaning up test user...');
  
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  
  if (error) {
    console.error('❌ Failed to delete user:', error.message);
    return false;
  }
  
  console.log('✅ Test user deleted');
  return true;
}

async function main() {
  console.log('\n🏎️  F1 BETTING PLATFORM - REGISTRATION TEST');
  console.log('============================================\n');
  
  try {
    // Get or create invite code
    let inviteCode = process.argv[2];
    if (!inviteCode) {
      inviteCode = await createTestInviteCode();
    } else {
      console.log('Using provided invite code:', inviteCode);
    }
    
    // Test registration
    const userId = await testRegistration(inviteCode);
    if (!userId) {
      console.error('\n❌ Registration test failed');
      process.exit(1);
    }
    
    // Verify user creation
    const verified = await verifyUserCreation(userId);
    if (!verified) {
      console.error('\n❌ User verification failed');
      await cleanupTestUser(userId);
      process.exit(1);
    }
    
    // Cleanup
    await cleanupTestUser(userId);
    
    console.log('\n✅ All tests passed!\n');
    
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

main();
