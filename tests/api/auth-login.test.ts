import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for POST /api/auth/login endpoint
 * 
 * These tests validate:
 * - Valid login grants access with session
 * - Invalid credentials reject login
 * - Missing fields reject login
 * - Only POST method is allowed
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

describe('POST /api/auth/login', () => {
  let testUserId: string;
  const testEmail = `login-test-${Date.now()}@example.com`;
  const testPassword = 'password123';

  beforeAll(async () => {
    // Create a test user for login tests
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

  test('should reject login with missing fields', async () => {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail
        // Missing password
      })
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('MISSING_FIELDS');
  });

  test('should reject login with invalid credentials - wrong password', async () => {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'wrongpassword'
      })
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('should reject login with invalid credentials - non-existent user', async () => {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nonexistent@example.com',
        password: 'password123'
      })
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('should successfully login with valid credentials', async () => {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword
      })
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    
    // Verify response structure
    expect(data.user).toBeDefined();
    expect(data.user.id).toBe(testUserId);
    expect(data.user.email).toBe(testEmail);
    expect(data.user.gpBalance).toBe(10000);
    expect(data.user.isAdmin).toBe(false);
    
    expect(data.session).toBeDefined();
    expect(data.session.access_token).toBeDefined();
    expect(data.session.refresh_token).toBeDefined();
    expect(data.session.expires_at).toBeDefined();
  });

  test('should only allow POST requests', async () => {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'GET'
    });

    expect(response.status).toBe(405);
    const data = await response.json();
    expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
  });
});
