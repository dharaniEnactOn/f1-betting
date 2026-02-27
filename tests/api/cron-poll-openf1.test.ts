import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Integration tests for GET /api/cron/poll-openf1 endpoint
 * 
 * These tests verify:
 * - Polling skips when no race weekend is active (Requirement 13.5)
 * - Polling skips when race is not in Stage 4
 * - Polling skips when results already exist
 * - Execution is logged to cron_logs table (Requirement 13.6)
 * 
 * Note: Full OpenF1 API integration tests are in property tests
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

describe('GET /api/cron/poll-openf1', () => {
  let testRaceId: string;

  afterAll(async () => {
    // Cleanup: Delete test data
    if (testRaceId) {
      await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceId);
    }
    
    // Clean up any cron logs created during tests
    await supabaseAdmin.from('cron_logs').delete().eq('race_weekend_id', testRaceId);
  });

  test('should skip polling when no race weekend is active', async () => {
    const response = await fetch('http://localhost:3000/api/cron/poll-openf1', {
      method: 'GET'
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    
    expect(data.polled).toBe(false);
    expect(data.settled).toBe(false);
    expect(data.message).toContain('No active race weekend');

    // Verify cron log was created
    const { data: logs } = await supabaseAdmin
      .from('cron_logs')
      .select('*')
      .is('race_weekend_id', null)
      .order('created_at', { ascending: false })
      .limit(1);

    expect(logs).toBeDefined();
    expect(logs!.length).toBeGreaterThan(0);
    expect(logs![0].settled).toBe(false);
    expect(logs![0].error).toBeNull();
  });

  test('should skip polling when race is in Stage 1', async () => {
    // Create a test race weekend in Stage 1
    const { data: race } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test Cron Grand Prix Stage 1',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 1
      })
      .select()
      .single();

    testRaceId = race!.id;

    const response = await fetch('http://localhost:3000/api/cron/poll-openf1', {
      method: 'GET'
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    
    expect(data.polled).toBe(false);
    expect(data.settled).toBe(false);
    expect(data.message).toContain('stage 1');
    expect(data.raceWeekendId).toBe(testRaceId);

    // Verify cron log was created
    const { data: logs } = await supabaseAdmin
      .from('cron_logs')
      .select('*')
      .eq('race_weekend_id', testRaceId)
      .order('created_at', { ascending: false })
      .limit(1);

    expect(logs).toBeDefined();
    expect(logs!.length).toBeGreaterThan(0);
    expect(logs![0].settled).toBe(false);
    expect(logs![0].error).toBeNull();

    // Cleanup
    await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceId);
  });

  test('should skip polling when race is in Stage 2', async () => {
    // Create a test race weekend in Stage 2
    const { data: race } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test Cron Grand Prix Stage 2',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 2
      })
      .select()
      .single();

    testRaceId = race!.id;

    const response = await fetch('http://localhost:3000/api/cron/poll-openf1', {
      method: 'GET'
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    
    expect(data.polled).toBe(false);
    expect(data.settled).toBe(false);
    expect(data.message).toContain('stage 2');
    expect(data.raceWeekendId).toBe(testRaceId);

    // Cleanup
    await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceId);
  });

  test('should skip polling when race is in Stage 3', async () => {
    // Create a test race weekend in Stage 3
    const { data: race } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test Cron Grand Prix Stage 3',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 3
      })
      .select()
      .single();

    testRaceId = race!.id;

    const response = await fetch('http://localhost:3000/api/cron/poll-openf1', {
      method: 'GET'
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    
    expect(data.polled).toBe(false);
    expect(data.settled).toBe(false);
    expect(data.message).toContain('stage 3');
    expect(data.raceWeekendId).toBe(testRaceId);

    // Cleanup
    await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceId);
  });

  test('should reject non-GET requests', async () => {
    const response = await fetch('http://localhost:3000/api/cron/poll-openf1', {
      method: 'POST'
    });

    expect(response.status).toBe(405);
    const data = await response.json();
    
    expect(data.polled).toBe(false);
    expect(data.settled).toBe(false);
    expect(data.message).toContain('Only GET requests are allowed');
  });

  test('should skip polling when results already exist for Stage 4 race', async () => {
    // Create a test race weekend in Stage 4
    const { data: race } = await supabaseAdmin
      .from('race_weekends')
      .insert({
        name: 'Test Cron Grand Prix Stage 4',
        circuit: 'Test Circuit',
        country: 'Test Country',
        scheduled_date: new Date('2026-12-31').toISOString().split('T')[0],
        status: 'active',
        current_stage: 4
      })
      .select()
      .single();

    testRaceId = race!.id;

    // Get a driver ID for test results
    const { data: driver } = await supabaseAdmin
      .from('drivers')
      .select('id')
      .limit(3);

    const driverIds = driver!.map(d => d.id);

    // Create race results
    await supabaseAdmin.from('race_results').insert({
      race_weekend_id: testRaceId,
      winner_driver_id: driverIds[0],
      podium_driver_ids: JSON.stringify(driverIds),
      fastest_lap_driver_id: driverIds[0],
      openf1_data: JSON.stringify({ test: true })
    });

    const response = await fetch('http://localhost:3000/api/cron/poll-openf1', {
      method: 'GET'
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    
    expect(data.polled).toBe(false);
    expect(data.settled).toBe(true);
    expect(data.message).toContain('already stored');
    expect(data.raceWeekendId).toBe(testRaceId);

    // Cleanup
    await supabaseAdmin.from('race_results').delete().eq('race_weekend_id', testRaceId);
    await supabaseAdmin.from('race_weekends').delete().eq('id', testRaceId);
  });
});
