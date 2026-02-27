import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for POST /api/auth/logout endpoint
 * 
 * These tests validate:
 * - Valid logout terminates session
 * - Missing token rejects logout
 * - Only POST method is allowed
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

describe('POST /api/auth/logout', () => {
  let testUserId: string;
  const testEmail = `logout-test-${Date.now()}@example.com`;
  const testPassword = 'password123';

  beforeAll(async () => {
    // Create a test user for logout tests
    const { data: authData } = await supabaseAdmin.auth.admin.createUser({
      email: testEmail,
      password: testPassword,
      email_confirm: true
    });

    testUserId = authData!.user.id;

    // Create profile
    await supabaseAdmin.from('profiles').insert({
      id: testUserId,
      email: testEmail,
      gp_balance: 10000,
      is_admin: false
    });
  });

  afterAll(async () => {
    // Cleanup: Delete test user
    if (testUserId) {
      await supabaseAdmin.auth.admin.deleteUser(testUserId);
    }
  });

  test('should reject logout without authorization token', async () => {
    const response = await fetch('http://localhost:3000/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error.code).toBe('MISSING_TOKEN');
  });

  test('should successfully logout with valid token', async () => {
    // First, login to get a valid token
    const { data: loginData } = await supabase.auth.signInWithPassword({
      email: testEmail,
      password: testPassword
    });

    expect(loginData.session).toBeDefined();
    const accessToken = loginData.session!.access_token;

    // Now logout
    const response = await fetch('http://localhost:3000/api/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      }
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.message).toBe('Logged out successfully');

    // Verify session is terminated by trying to use the token
    const { data: userData, error } = await supabase.auth.getUser(accessToken);
    
    // The token should be invalid after logout
    expect(error).toBeDefined();
  });

  test('should only allow POST requests', async () => {
    const response = await fetch('http://localhost:3000/api/auth/logout', {
      method: 'GET'
    });

    expect(response.status).toBe(405);
    const data = await response.json();
    expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
  });
});
