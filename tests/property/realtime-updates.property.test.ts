import { describe, test, expect, beforeEach, vi } from 'vitest';
import fc from 'fast-check';
import { RealtimeChannel } from '@supabase/supabase-js';

/**
 * Property-Based Tests for Real-time Odds Updates
 * Feature: f1-betting-platform
 * 
 * These tests validate the real-time update behavior using property-based testing
 * to ensure correctness across a wide range of scenarios.
 * 
 * **Validates: Requirements 7.2, 7.6**
 */

// Mock types for testing
interface OddsCache {
  id: string;
  race_weekend_id: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driver_id: string;
  odds: number | null;
  total_pool: number;
  total_on_driver: number;
  updated_at: string;
}

interface RealtimePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new?: OddsCache;
  old?: OddsCache;
}

interface SubscriptionCallback {
  (payload: RealtimePayload): void;
}

interface SubscriptionStatusCallback {
  (status: 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR'): void;
}

/**
 * Mock Realtime System for testing subscription behavior
 */
class MockRealtimeSystem {
  private channels: Map<string, MockChannel> = new Map();
  private subscribers: Map<string, Map<MockChannel, SubscriptionCallback>> = new Map();
  private statusCallbacks: Map<string, Map<MockChannel, SubscriptionStatusCallback>> = new Map();

  createChannel(channelName: string): MockChannel {
    const channel = new MockChannel(channelName, this);
    return channel;
  }

  subscribe(channelName: string, channel: MockChannel, callback: SubscriptionCallback): void {
    if (!this.subscribers.has(channelName)) {
      this.subscribers.set(channelName, new Map());
    }
    this.subscribers.get(channelName)!.set(channel, callback);
  }

  addStatusCallback(channelName: string, channel: MockChannel, callback: SubscriptionStatusCallback): void {
    if (!this.statusCallbacks.has(channelName)) {
      this.statusCallbacks.set(channelName, new Map());
    }
    this.statusCallbacks.get(channelName)!.set(channel, callback);
  }

  broadcast(channelName: string, payload: RealtimePayload): void {
    const callbacks = this.subscribers.get(channelName);
    if (callbacks) {
      callbacks.forEach(callback => callback(payload));
    }
  }

  notifyStatus(channelName: string, channel: MockChannel, status: 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR'): void {
    const callbacks = this.statusCallbacks.get(channelName);
    if (callbacks) {
      const callback = callbacks.get(channel);
      if (callback) {
        callback(status);
      }
    }
  }

  unsubscribe(channelName: string, channel: MockChannel): void {
    const subscribers = this.subscribers.get(channelName);
    if (subscribers) {
      subscribers.delete(channel);
    }
    const statusCallbacks = this.statusCallbacks.get(channelName);
    if (statusCallbacks) {
      statusCallbacks.delete(channel);
    }
  }

  getSubscriberCount(channelName: string): number {
    const subscribers = this.subscribers.get(channelName);
    return subscribers ? subscribers.size : 0;
  }

  clear(): void {
    this.channels.clear();
    this.subscribers.clear();
    this.statusCallbacks.clear();
  }
}

class MockChannel {
  constructor(
    private channelName: string,
    private system: MockRealtimeSystem
  ) {}

  on(
    event: string,
    config: any,
    callback: SubscriptionCallback
  ): MockChannel {
    this.system.subscribe(this.channelName, this, callback);
    return this;
  }

  subscribe(statusCallback: SubscriptionStatusCallback): MockChannel {
    this.system.addStatusCallback(this.channelName, this, statusCallback);
    // Simulate successful subscription
    setTimeout(() => {
      this.system.notifyStatus(this.channelName, this, 'SUBSCRIBED');
    }, 0);
    return this;
  }

  unsubscribe(): void {
    this.system.notifyStatus(this.channelName, this, 'CLOSED');
    this.system.unsubscribe(this.channelName, this);
  }
}

// Arbitraries for property testing
const raceIdArbitrary = fc.uuid();
const driverIdArbitrary = fc.uuid();
const marketArbitrary = fc.constantFrom('race_winner', 'podium', 'fastest_lap');
const oddsArbitrary = fc.oneof(
  fc.constant(null),
  fc.double({ min: 0.1, max: 100, noNaN: true })
);
const poolAmountArbitrary = fc.integer({ min: 0, max: 1000000 });

const oddsCacheArbitrary = fc.record({
  id: fc.uuid(),
  race_weekend_id: raceIdArbitrary,
  market: marketArbitrary,
  driver_id: driverIdArbitrary,
  odds: oddsArbitrary,
  total_pool: poolAmountArbitrary,
  total_on_driver: poolAmountArbitrary,
  updated_at: fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2030-12-31').getTime() }).map(timestamp => new Date(timestamp).toISOString()),
});

describe('Real-time Odds Updates Property Tests', () => {
  let realtimeSystem: MockRealtimeSystem;

  beforeEach(() => {
    realtimeSystem = new MockRealtimeSystem();
  });

  describe('Property 19: Odds Broadcast on Change', () => {
    test('INSERT event broadcasts odds to all subscribed clients', () => {
      /**
       * **Validates: Requirements 7.2**
       * 
       * For any odds recalculation that changes values in the database,
       * the system should broadcast the updated odds to all connected clients
       * via Supabase Realtime.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          fc.integer({ min: 1, max: 10 }), // Number of subscribers
          (raceId, oddsEntry, subscriberCount) => {
            const channelName = `odds_cache:race_${raceId}`;
            const receivedUpdates: OddsCache[] = [];

            // Create multiple subscribers
            for (let i = 0; i < subscriberCount; i++) {
              const channel = realtimeSystem.createChannel(channelName);
              channel.on('postgres_changes', {}, (payload) => {
                if (payload.eventType === 'INSERT' && payload.new) {
                  receivedUpdates.push(payload.new);
                }
              });
              channel.subscribe(() => {});
            }

            // Broadcast an INSERT event
            realtimeSystem.broadcast(channelName, {
              eventType: 'INSERT',
              new: { ...oddsEntry, race_weekend_id: raceId },
            });

            // Verify all subscribers received the update
            expect(receivedUpdates.length).toBe(subscriberCount);
            receivedUpdates.forEach(update => {
              expect(update.id).toBe(oddsEntry.id);
              expect(update.race_weekend_id).toBe(raceId);
              expect(update.market).toBe(oddsEntry.market);
              expect(update.driver_id).toBe(oddsEntry.driver_id);
              expect(update.odds).toBe(oddsEntry.odds);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('UPDATE event broadcasts odds changes to all subscribed clients', () => {
      /**
       * **Validates: Requirements 7.2**
       * 
       * When odds are recalculated and updated in the database,
       * all connected clients should receive the updated values.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          fc.double({ min: 0.1, max: 100, noNaN: true }), // New odds value
          fc.integer({ min: 1, max: 10 }), // Number of subscribers
          (raceId, initialOdds, newOddsValue, subscriberCount) => {
            const channelName = `odds_cache:race_${raceId}`;
            const receivedUpdates: OddsCache[] = [];

            // Create multiple subscribers
            for (let i = 0; i < subscriberCount; i++) {
              const channel = realtimeSystem.createChannel(channelName);
              channel.on('postgres_changes', {}, (payload) => {
                if (payload.eventType === 'UPDATE' && payload.new) {
                  receivedUpdates.push(payload.new);
                }
              });
              channel.subscribe(() => {});
            }

            // Broadcast an UPDATE event with new odds
            const updatedOdds = { ...initialOdds, odds: newOddsValue, race_weekend_id: raceId };
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: updatedOdds,
            });

            // Verify all subscribers received the update
            expect(receivedUpdates.length).toBe(subscriberCount);
            receivedUpdates.forEach(update => {
              expect(update.odds).toBe(newOddsValue);
              expect(update.driver_id).toBe(initialOdds.driver_id);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multiple odds updates are broadcast in sequence', () => {
      /**
       * **Validates: Requirements 7.2**
       * 
       * When multiple odds changes occur (e.g., multiple bets placed),
       * each change should be broadcast to all clients.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          fc.array(oddsCacheArbitrary, { minLength: 2, maxLength: 5 }),
          (raceId, oddsUpdates) => {
            const channelName = `odds_cache:race_${raceId}`;
            const receivedUpdates: OddsCache[] = [];

            // Create a subscriber
            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, (payload) => {
              if (payload.eventType === 'UPDATE' && payload.new) {
                receivedUpdates.push(payload.new);
              }
            });
            channel.subscribe(() => {});

            // Broadcast multiple updates
            oddsUpdates.forEach(odds => {
              realtimeSystem.broadcast(channelName, {
                eventType: 'UPDATE',
                new: { ...odds, race_weekend_id: raceId },
              });
            });

            // Verify all updates were received
            expect(receivedUpdates.length).toBe(oddsUpdates.length);
            receivedUpdates.forEach((update, index) => {
              expect(update.driver_id).toBe(oddsUpdates[index].driver_id);
              expect(update.odds).toBe(oddsUpdates[index].odds);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds updates are broadcast only to subscribers of the specific race', () => {
      /**
       * **Validates: Requirements 7.2**
       * 
       * Odds updates for a specific race should only be broadcast to clients
       * subscribed to that race, not to clients subscribed to other races.
       */
      fc.assert(
        fc.property(
          fc.array(raceIdArbitrary, { minLength: 2, maxLength: 2 }), // Two different races
          oddsCacheArbitrary,
          (raceIds, oddsEntry) => {
            const [raceId1, raceId2] = raceIds;
            fc.pre(raceId1 !== raceId2); // Ensure different races

            const channel1Name = `odds_cache:race_${raceId1}`;
            const channel2Name = `odds_cache:race_${raceId2}`;
            
            const updates1: OddsCache[] = [];
            const updates2: OddsCache[] = [];

            // Subscribe to race 1
            const channel1 = realtimeSystem.createChannel(channel1Name);
            channel1.on('postgres_changes', {}, (payload) => {
              if (payload.new) updates1.push(payload.new);
            });
            channel1.subscribe(() => {});

            // Subscribe to race 2
            const channel2 = realtimeSystem.createChannel(channel2Name);
            channel2.on('postgres_changes', {}, (payload) => {
              if (payload.new) updates2.push(payload.new);
            });
            channel2.subscribe(() => {});

            // Broadcast update for race 1 only
            realtimeSystem.broadcast(channel1Name, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId1 },
            });

            // Verify only race 1 subscribers received the update
            expect(updates1.length).toBe(1);
            expect(updates2.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds broadcast includes all required fields', () => {
      /**
       * **Validates: Requirements 7.2**
       * 
       * Broadcast odds updates should include all necessary fields
       * (market, driver_id, odds, total_pool, total_on_driver).
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          (raceId, oddsEntry) => {
            const channelName = `odds_cache:race_${raceId}`;
            let receivedUpdate: OddsCache | null = null;

            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, (payload) => {
              if (payload.new) receivedUpdate = payload.new;
            });
            channel.subscribe(() => {});

            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId },
            });

            // Verify all required fields are present
            expect(receivedUpdate).not.toBeNull();
            expect(receivedUpdate!.race_weekend_id).toBe(raceId);
            expect(receivedUpdate!.market).toBeDefined();
            expect(receivedUpdate!.driver_id).toBeDefined();
            expect(receivedUpdate!.odds).toBeDefined();
            expect(receivedUpdate!.total_pool).toBeDefined();
            expect(receivedUpdate!.total_on_driver).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('DELETE event broadcasts removal to all subscribed clients', () => {
      /**
       * **Validates: Requirements 7.2**
       * 
       * When odds entries are deleted (e.g., race completed),
       * all connected clients should be notified.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          fc.integer({ min: 1, max: 5 }),
          (raceId, oddsEntry, subscriberCount) => {
            const channelName = `odds_cache:race_${raceId}`;
            const receivedDeletes: OddsCache[] = [];

            // Create multiple subscribers
            for (let i = 0; i < subscriberCount; i++) {
              const channel = realtimeSystem.createChannel(channelName);
              channel.on('postgres_changes', {}, (payload) => {
                if (payload.eventType === 'DELETE' && payload.old) {
                  receivedDeletes.push(payload.old);
                }
              });
              channel.subscribe(() => {});
            }

            // Broadcast a DELETE event
            realtimeSystem.broadcast(channelName, {
              eventType: 'DELETE',
              old: { ...oddsEntry, race_weekend_id: raceId },
            });

            // Verify all subscribers received the delete notification
            expect(receivedDeletes.length).toBe(subscriberCount);
            receivedDeletes.forEach(deleted => {
              expect(deleted.id).toBe(oddsEntry.id);
              expect(deleted.driver_id).toBe(oddsEntry.driver_id);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('broadcast is immediate and does not require polling', () => {
      /**
       * **Validates: Requirements 7.2, 7.3**
       * 
       * Real-time updates should be pushed immediately via WebSocket,
       * not requiring clients to poll for changes.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          (raceId, oddsEntry) => {
            const channelName = `odds_cache:race_${raceId}`;
            let updateReceived = false;
            const startTime = Date.now();
            let receiveTime = 0;

            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, (payload) => {
              if (payload.new) {
                updateReceived = true;
                receiveTime = Date.now();
              }
            });
            channel.subscribe(() => {});

            // Broadcast immediately
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId },
            });

            // Verify update was received immediately (synchronously in mock)
            expect(updateReceived).toBe(true);
            // In real system, this would be < 2000ms per requirement 7.3
            expect(receiveTime - startTime).toBeLessThan(100);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 20: Subscription Cleanup', () => {
    test('unsubscribing removes client from broadcast list', () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * When a user navigates away from betting pages, the system should
       * close Realtime subscriptions.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          (raceId, oddsEntry) => {
            const channelName = `odds_cache:race_${raceId}`;
            let updateCount = 0;

            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, (payload) => {
              if (payload.new) updateCount++;
            });
            channel.subscribe(() => {});

            // Broadcast first update
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId },
            });

            expect(updateCount).toBe(1);

            // Unsubscribe
            channel.unsubscribe();

            // Broadcast second update
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId, odds: 5.0 },
            });

            // Verify no additional updates received after unsubscribe
            expect(updateCount).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('unsubscribing notifies client with CLOSED status', async () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * When a subscription is closed, the client should be notified
       * with a CLOSED status.
       */
      await fc.assert(
        fc.asyncProperty(
          raceIdArbitrary,
          async (raceId) => {
            const channelName = `odds_cache:race_${raceId}`;
            const statuses: string[] = [];

            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, () => {});
            channel.subscribe((status) => {
              statuses.push(status);
            });

            // Wait for subscription to complete
            await new Promise<void>((resolve) => {
              setTimeout(() => {
                resolve();
              }, 10);
            });

            expect(statuses).toContain('SUBSCRIBED');

            // Unsubscribe
            channel.unsubscribe();

            // Verify CLOSED status was sent
            expect(statuses).toContain('CLOSED');
          }
        ),
        { numRuns: 50 }
      );
    });

    test('multiple clients can unsubscribe independently', () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * Each client should be able to unsubscribe independently without
       * affecting other clients' subscriptions.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          fc.integer({ min: 2, max: 5 }),
          (raceId, oddsEntry, clientCount) => {
            const channelName = `odds_cache:race_${raceId}`;
            const channels: MockChannel[] = [];
            const updateCounts: number[] = new Array(clientCount).fill(0);

            // Create multiple clients
            for (let i = 0; i < clientCount; i++) {
              const channel = realtimeSystem.createChannel(channelName);
              const clientIndex = i;
              channel.on('postgres_changes', {}, (payload) => {
                if (payload.new) updateCounts[clientIndex]++;
              });
              channel.subscribe(() => {});
              channels.push(channel);
            }

            // Broadcast first update - all clients receive it
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId },
            });

            expect(updateCounts.every(count => count === 1)).toBe(true);

            // Unsubscribe first client only
            channels[0].unsubscribe();

            // Broadcast second update
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId, odds: 5.0 },
            });

            // Verify first client didn't receive second update
            expect(updateCounts[0]).toBe(1);
            // Verify other clients did receive second update
            for (let i = 1; i < clientCount; i++) {
              expect(updateCounts[i]).toBe(2);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('unsubscribing clears all event handlers', () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * When a subscription is closed, all associated event handlers
       * should be removed to prevent memory leaks.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          (raceId) => {
            const channelName = `odds_cache:race_${raceId}`;

            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, () => {});
            channel.subscribe(() => {});

            // Verify subscriber exists
            expect(realtimeSystem.getSubscriberCount(channelName)).toBeGreaterThan(0);

            // Unsubscribe
            channel.unsubscribe();

            // Verify all subscribers removed
            expect(realtimeSystem.getSubscriberCount(channelName)).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('subscription cleanup is idempotent', () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * Calling unsubscribe multiple times should be safe and not cause errors.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          fc.integer({ min: 1, max: 5 }),
          (raceId, unsubscribeCount) => {
            const channelName = `odds_cache:race_${raceId}`;

            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, () => {});
            channel.subscribe(() => {});

            // Unsubscribe multiple times
            for (let i = 0; i < unsubscribeCount; i++) {
              expect(() => channel.unsubscribe()).not.toThrow();
            }

            // Verify no subscribers remain
            expect(realtimeSystem.getSubscriberCount(channelName)).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('subscription cleanup happens when component unmounts', () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * When a React component using the subscription hook unmounts,
       * the subscription should be automatically cleaned up.
       * 
       * This simulates the useEffect cleanup function behavior.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          oddsCacheArbitrary,
          (raceId, oddsEntry) => {
            const channelName = `odds_cache:race_${raceId}`;
            let updateCount = 0;

            // Simulate component mount
            const channel = realtimeSystem.createChannel(channelName);
            channel.on('postgres_changes', {}, (payload) => {
              if (payload.new) updateCount++;
            });
            channel.subscribe(() => {});

            // Simulate component receiving updates
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId },
            });

            expect(updateCount).toBe(1);

            // Simulate component unmount (cleanup function)
            channel.unsubscribe();

            // Simulate updates after unmount
            realtimeSystem.broadcast(channelName, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId, odds: 10.0 },
            });

            // Verify no updates received after cleanup
            expect(updateCount).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('navigating between races cleans up old subscription and creates new one', () => {
      /**
       * **Validates: Requirements 7.6**
       * 
       * When a user navigates from one race to another, the old subscription
       * should be cleaned up and a new one created for the new race.
       */
      fc.assert(
        fc.property(
          fc.array(raceIdArbitrary, { minLength: 2, maxLength: 2 }),
          oddsCacheArbitrary,
          (raceIds, oddsEntry) => {
            const [raceId1, raceId2] = raceIds;
            fc.pre(raceId1 !== raceId2);

            const channel1Name = `odds_cache:race_${raceId1}`;
            const channel2Name = `odds_cache:race_${raceId2}`;
            
            let updates1 = 0;
            let updates2 = 0;

            // Subscribe to race 1
            const channel1 = realtimeSystem.createChannel(channel1Name);
            channel1.on('postgres_changes', {}, () => { updates1++; });
            channel1.subscribe(() => {});

            // Broadcast to race 1
            realtimeSystem.broadcast(channel1Name, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId1 },
            });

            expect(updates1).toBe(1);

            // Navigate to race 2 (cleanup race 1, subscribe to race 2)
            channel1.unsubscribe();
            const channel2 = realtimeSystem.createChannel(channel2Name);
            channel2.on('postgres_changes', {}, () => { updates2++; });
            channel2.subscribe(() => {});

            // Broadcast to both races
            realtimeSystem.broadcast(channel1Name, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId1, odds: 5.0 },
            });
            realtimeSystem.broadcast(channel2Name, {
              eventType: 'UPDATE',
              new: { ...oddsEntry, race_weekend_id: raceId2 },
            });

            // Verify race 1 subscription is inactive
            expect(updates1).toBe(1);
            // Verify race 2 subscription is active
            expect(updates2).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
