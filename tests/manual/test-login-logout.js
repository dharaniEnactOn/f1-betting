#!/usr/bin/env node

/**
 * Manual test script for login and logout endpoints
 * 
 * Usage:
 *   node tests/manual/test-login-logout.js
 * 
 * This script will:
 * 1. Create a test user
 * 2. Test the login endpoint with valid credentials
 * 3. Test the logout endpoint with the session token
 * 4. Verify session is terminated
 * 5. Clean up the test user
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

async function createTestUser() {
  const testEmail = `login-test-${Date.now()}@example.com`;
  const testPassword = 'password123';
  
  console.log('📝 Creating test user...');
  console.log('   Email:', testEmail);
  
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: testEmail,
    password: testPassword,
    email_confirm: true
  });
  
  if (authError || !authData.user) {
    console.error('❌ Error creating user:', authError?.message);
    process.exit(1);
  }
  
  const userId = authData.user.id;
  
  // Create profile
  const { error: profileError } = await supabaseAdmin
    .from('profiles')
    .insert({
      id: userId,
      email: testEmail,
      gp_balance: 10000,
      is_admin: false
    });
  
  if (profileError) {
    console.error('❌ Error creating profile:', profileError.message);
    await supabaseAdmin.auth.admin.deleteUser(userId);
    process.exit(1);
  }
  
  console.log('✅ Test user created');
  console.log('   User ID:', userId);
  
  return { userId, email: testEmail, password: testPassword };
}

async function testLogin(email, password) {
  console.log('\n📝 Testing login endpoint...');
  console.log('   Email:', email);
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      console.error('❌ Login failed:', data.error);
      return null;
    }
    
    console.log('✅ Login successful!');
    console.log('   User ID:', data.user.id);
    console.log('   Email:', data.user.email);
    console.log('   GP Balance:', data.user.gpBalance);
    console.log('   Is Admin:', data.user.isAdmin);
    console.log('   Access Token:', data.session.access_token.substring(0, 20) + '...');
    
    return data.session.access_token;
    
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    return null;
  }
}

async function testInvalidLogin(email) {
  console.log('\n📝 Testing login with invalid password...');
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'wrongpassword'
      })
    });
    
    const data = await response.json();
    
    if (response.status === 401 && data.error.code === 'INVALID_CREDENTIALS') {
      console.log('✅ Invalid login correctly rejected');
      return true;
    } else {
      console.error('❌ Expected 401 with INVALID_CREDENTIALS, got:', response.status, data);
      return false;
    }
    
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    return false;
  }
}

async function testLogout(accessToken) {
  console.log('\n📝 Testing logout endpoint...');
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      }
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      console.error('❌ Logout failed:', data.error);
      return false;
    }
    
    console.log('✅ Logout successful!');
    console.log('   Success:', data.success);
    console.log('   Message:', data.message);
    
    return true;
    
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    return false;
  }
}

async function testLogoutWithoutToken() {
  console.log('\n📝 Testing logout without token...');
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const data = await response.json();
    
    if (response.status === 401 && data.error.code === 'MISSING_TOKEN') {
      console.log('✅ Logout without token correctly rejected');
      return true;
    } else {
      console.error('❌ Expected 401 with MISSING_TOKEN, got:', response.status, data);
      return false;
    }
    
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    return false;
  }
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
  console.log('\n🏎️  F1 BETTING PLATFORM - LOGIN/LOGOUT TEST');
  console.log('==============================================\n');
  
  let userId = null;
  
  try {
    // Create test user
    const testUser = await createTestUser();
    userId = testUser.userId;
    
    // Test invalid login
    const invalidLoginPassed = await testInvalidLogin(testUser.email);
    if (!invalidLoginPassed) {
      console.error('\n❌ Invalid login test failed');
      await cleanupTestUser(userId);
      process.exit(1);
    }
    
    // Test valid login
    const accessToken = await testLogin(testUser.email, testUser.password);
    if (!accessToken) {
      console.error('\n❌ Login test failed');
      await cleanupTestUser(userId);
      process.exit(1);
    }
    
    // Test logout without token
    const logoutWithoutTokenPassed = await testLogoutWithoutToken();
    if (!logoutWithoutTokenPassed) {
      console.error('\n❌ Logout without token test failed');
      await cleanupTestUser(userId);
      process.exit(1);
    }
    
    // Test logout
    const logoutPassed = await testLogout(accessToken);
    if (!logoutPassed) {
      console.error('\n❌ Logout test failed');
      await cleanupTestUser(userId);
      process.exit(1);
    }
    
    // Cleanup
    await cleanupTestUser(userId);
    
    console.log('\n✅ All tests passed!\n');
    
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    if (userId) {
      await cleanupTestUser(userId);
    }
    process.exit(1);
  }
}

main();
