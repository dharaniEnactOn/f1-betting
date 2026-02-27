import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { supabase } from '../../src/lib/supabase';
import { randomUUID } from 'crypto';

/**
 * Integration test for Supabase Realtime subscription on odds_cache table
 * 
 * This test verifies that:
 * 1. Realtime is properly configured on the odds_cache table
 * 2. Subscriptions can be established
 * 3. Changes to odds_cache trigger real-time updates
 * 
 * Note: This test requires a live Supabase connection
 */
describe('Odds Subscription Integration', () => {
  const testRaceId = randomUUID();
  const testDriverId = randomUUID();
  let receivedUpdates: any[] = [];
  let channel: any;

  beforeAll(async () => {
    // Clean up any existing test data for this specific test run
    await supabase
      .from('odds_cache')
      .delete()
      .eq('race_weekend_id', testRaceId);
  });

  afterAll(async () => {
    // Clean up test data
    if (channel) {
      await supabase.removeChannel(channel);
    }
    
    await supabase
      .from('odds_cache')
      .delete()
      .eq('race_weekend_id', testRaceId);
  });

  it('should be able to establish a Realtime subscription on odds_cache', async () => {
    // Create a subscription
    channel = supabase
      .channel(`test-odds-${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'odds_cache',
          filter: `race_weekend_id=eq.${testRaceId}`,
        },
        (payload) => {
          receivedUpdates.push(payload);
        }
      );

    // Subscribe and wait for confirmation
    const subscriptionPromise = new Promise<string>((resolve) => {
      channel.subscribe((status: string) => {
        resolve(status);
      });
    });

    const status = await subscriptionPromise;
    
    // Verify subscription was successful
    expect(status).toBe('SUBSCRIBED');
  }, 10000);

  it('should receive INSERT events when odds are added', async () => {
    // Reset received updates
    receivedUpdates = [];

    // Insert a test odds entry
    const { error } = await supabase
      .from('odds_cache')
      .insert({
        race_weekend_id: testRaceId,
        market: 'race_winner',
        driver_id: testDriverId,
        odds: 2.5,
        total_pool: 1000,
        total_on_driver: 400,
      });

    expect(error).toBeNull();

    // Wait for the real-time update (give it up to 3 seconds)
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Verify we received the update
    expect(receivedUpdates.length).toBeGreaterThan(0);
    
    const insertEvent = receivedUpdates.find(u => u.eventType === 'INSERT');
    expect(insertEvent).toBeDefined();
    expect(insertEvent?.new.race_weekend_id).toBe(testRaceId);
    expect(insertEvent?.new.driver_id).toBe(testDriverId);
    expect(insertEvent?.new.odds).toBe('2.50'); // Decimal comes back as string
  }, 15000);

  it('should receive UPDATE events when odds are modified', async () => {
    // Reset received updates
    receivedUpdates = [];

    // Update the odds
    const { error } = await supabase
      .from('odds_cache')
      .update({ odds: 3.5 })
      .eq('race_weekend_id', testRaceId)
      .eq('driver_id', testDriverId);

    expect(error).toBeNull();

    // Wait for the real-time update
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Verify we received the update
    const updateEvent = receivedUpdates.find(u => u.eventType === 'UPDATE');
    expect(updateEvent).toBeDefined();
    expect(updateEvent?.new.odds).toBe('3.50');
  }, 15000);

  it('should receive DELETE events when odds are removed', async () => {
    // Reset received updates
    receivedUpdates = [];

    // Delete the odds
    const { error } = await supabase
      .from('odds_cache')
      .delete()
      .eq('race_weekend_id', testRaceId)
      .eq('driver_id', testDriverId);

    expect(error).toBeNull();

    // Wait for the real-time update
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Verify we received the delete event
    const deleteEvent = receivedUpdates.find(u => u.eventType === 'DELETE');
    expect(deleteEvent).toBeDefined();
  }, 15000);
});
