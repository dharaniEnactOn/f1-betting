import { describe, test, expect, beforeAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for POST /api/auth/register endpoint
 * 
 * These tests validate:
 * - Valid registration creates account with 10,000 GP
 * - Invalid invite code rejects registration
 * - Used invite code rejects registration
 * - Missing fields reject registration
 * - Invalid email format rejects registration
 * - Weak password rejects registration
 * - Duplicate email rejects registration
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

describe('POST /api/auth/register', () => {
  let testInviteCode: string;
  let usedInviteCode: string;

  beforeAll(async () => {
    // Create test invite codes
    const code1 = Math.random().toString(36).substring(2, 10).toUpperCase();
    const code2 = Math.random().toString(36).substring(2, 10).toUpperCase();

    await supabaseAdmin.from('invite_codes').insert([
      { code: code1, used: false },
      { code: code2, used: true, used_at: new Date().toISOString() }
    ]);

    testInviteCode = code1;
    usedInviteCode = code2;
  });

  test('should reject registration with missing fields', async () => {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com'
        // Missing password and inviteCode
      })
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('MISSING_FIELDS');
  });

  test('should reject registration with invalid email format', async () => {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'invalid-email',
        password: 'password123',
        inviteCode: testInviteCode
      })
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('INVALID_EMAIL');
  });

  test('should reject registration with weak password', async () => {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: '12345', // Less than 6 characters
        inviteCode: testInviteCode
      })
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('WEAK_PASSWORD');
  });

  test('should reject registration with invalid invite code', async () => {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'password123',
        inviteCode: 'INVALID_CODE'
      })
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('INVALID_INVITE_CODE');
  });

  test('should reject registration with used invite code', async () => {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'password123',
        inviteCode: usedInviteCode
      })
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('INVITE_CODE_USED');
  });

  test('should successfully register with valid credentials and invite code', async () => {
    const testEmail = `test-${Date.now()}@example.com`;
    
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'password123',
        inviteCode: testInviteCode
      })
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    
    // Verify response structure
    expect(data.user).toBeDefined();
    expect(data.user.email).toBe(testEmail);
    expect(data.user.gpBalance).toBe(10000);
    expect(data.session).toBeDefined();
    expect(data.session.access_token).toBeDefined();

    // Verify profile was created with 10,000 GP
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('email', testEmail)
      .single();

    expect(profile).toBeDefined();
    expect(profile.gp_balance).toBe(10000);
    expect(profile.is_admin).toBe(false);

    // Verify initial transaction was created
    const { data: transaction } = await supabaseAdmin
      .from('transactions')
      .select('*')
      .eq('user_id', profile.id)
      .eq('transaction_type', 'initial_balance')
      .single();

    expect(transaction).toBeDefined();
    expect(transaction.amount).toBe(10000);
    expect(transaction.balance_after).toBe(10000);

    // Verify invite code was marked as used
    const { data: inviteCode } = await supabaseAdmin
      .from('invite_codes')
      .select('*')
      .eq('code', testInviteCode)
      .single();

    expect(inviteCode.used).toBe(true);
    expect(inviteCode.used_by).toBe(profile.id);
    expect(inviteCode.used_at).toBeDefined();

    // Cleanup: Delete test user
    await supabaseAdmin.auth.admin.deleteUser(profile.id);
  });

  test('should reject registration with duplicate email', async () => {
    const testEmail = `duplicate-${Date.now()}@example.com`;
    
    // Create first user
    const { data: authData } = await supabaseAdmin.auth.admin.createUser({
      email: testEmail,
      password: 'password123',
      email_confirm: true
    });

    await supabaseAdmin.from('profiles').insert({
      id: authData!.user.id,
      email: testEmail,
      gp_balance: 10000
    });

    // Try to register with same email
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'password123',
        inviteCode: testInviteCode
      })
    });

    expect(response.status).toBe(409);
    const data = await response.json();
    expect(data.error.code).toBe('USER_EXISTS');

    // Cleanup
    await supabaseAdmin.auth.admin.deleteUser(authData!.user.id);
  });

  test('should only allow POST requests', async () => {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'GET'
    });

    expect(response.status).toBe(405);
    const data = await response.json();
    expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
  });
});
