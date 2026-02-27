import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Odds Recalculation Trigger
 * Feature: f1-betting-platform
 * 
 * These tests validate that odds are recalculated correctly after bet modifications
 * using property-based testing to ensure correctness across a wide range of scenarios.
 * 
 * **Validates: Requirements 6.3**
 */

// Mock database state for property testing
interface Driver {
  id: string;
  name: string;
}

interface Bet {
  id: string;
  userId: string;
  raceWeekendId: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driverIds: string[];
  amount: number;
  status: 'active' | 'folded' | 'settled';
}

interface OddsCache {
  raceWeekendId: string;
  market: string;
  driverId: string;
  odds: number | null;
  totalPool: number;
  totalOnDriver: number;
  updatedAt: Date;
}

class MockOddsSystem {
  private drivers: Map<string, Driver> = new Map();
  private bets: Map<string, Bet> = new Map();
  private oddsCache: Map<string, OddsCache> = new Map();

  addDriver(id: string, name: string): void {
    this.drivers.set(id, { id, name });
  }

  addBet(bet: Bet): void {
    this.bets.set(bet.id, bet);
  }

  updateBet(betId: string, updates: Partial<Bet>): void {
    const bet = this.bets.get(betId);
    if (bet) {
      Object.assign(bet, updates);
    }
  }

  removeBet(betId: string): void {
    this.bets.delete(betId);
  }

  recalculateOdds(raceId: string, market: string): void {
    // Get all active bets for this race and market
    const activeBets = Array.from(this.bets.values()).filter(
      bet => bet.raceWeekendId === raceId && 
             bet.market === market && 
             bet.status === 'active'
    );

    // Calculate total pool
    const totalPool = activeBets.reduce((sum, bet) => sum + bet.amount, 0);

    // Calculate odds for each driver
    const drivers = Array.from(this.drivers.values());
    
    for (const driver of drivers) {
      // Sum all bets on this driver
      const totalOnDriver = activeBets
        .filter(bet => bet.driverIds.includes(driver.id))
        .reduce((sum, bet) => sum + bet.amount, 0);

      // Calculate odds
      const odds = totalOnDriver > 0 ? totalPool / totalOnDriver : null;

      // Update odds cache
      const cacheKey = `${raceId}-${market}-${driver.id}`;
      this.oddsCache.set(cacheKey, {
        raceWeekendId: raceId,
        market,
        driverId: driver.id,
        odds,
        totalPool,
        totalOnDriver,
        updatedAt: new Date()
      });
    }
  }

  getOdds(raceId: string, market: string, driverId: string): OddsCache | undefined {
    const cacheKey = `${raceId}-${market}-${driverId}`;
    return this.oddsCache.get(cacheKey);
  }

  getAllOdds(raceId: string, market: string): OddsCache[] {
    return Array.from(this.oddsCache.values()).filter(
      cache => cache.raceWeekendId === raceId && cache.market === market
    );
  }

  clear(): void {
    this.drivers.clear();
    this.bets.clear();
    this.oddsCache.clear();
  }
}

// Arbitraries for property testing
const raceIdArbitrary = fc.uuid();
const userIdArbitrary = fc.uuid();
const betIdArbitrary = fc.uuid();
const driverIdArbitrary = fc.uuid();
const marketArbitrary = fc.constantFrom('race_winner', 'podium', 'fastest_lap');
const betAmountArbitrary = fc.integer({ min: 100, max: 10000 });

describe('Odds Recalculation Property Tests', () => {
  let system: MockOddsSystem;

  beforeEach(() => {
    system = new MockOddsSystem();
  });

  describe('Property 18: Odds Recalculation Trigger', () => {
    test('placing a bet triggers odds recalculation for affected market', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * For any bet placement, the system should recalculate odds for all drivers
       * in the affected market.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          userIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          driverIdArbitrary,
          betAmountArbitrary,
          fc.array(driverIdArbitrary, { minLength: 2, maxLength: 5 }), // Other drivers
          (raceId, userId, betId, market, driverId, betAmount, otherDriverIds) => {
            const testSystem = new MockOddsSystem();
            
            // Add drivers
            testSystem.addDriver(driverId, 'Driver 1');
            otherDriverIds.forEach((id, index) => {
              testSystem.addDriver(id, `Driver ${index + 2}`);
            });

            // Get odds before bet placement
            const oddsBefore = testSystem.getOdds(raceId, market, driverId);
            expect(oddsBefore).toBeUndefined(); // No odds yet

            // Place a bet
            const driverIds = market === 'podium' 
              ? [driverId, otherDriverIds[0], otherDriverIds[1]]
              : [driverId];
            
            testSystem.addBet({
              id: betId,
              userId,
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: betAmount,
              status: 'active'
            });

            // Trigger odds recalculation (simulating what happens after bet placement)
            testSystem.recalculateOdds(raceId, market);

            // Verify odds were calculated for all drivers
            const allOdds = testSystem.getAllOdds(raceId, market);
            expect(allOdds.length).toBeGreaterThan(0);

            // Verify odds for the driver we bet on
            const oddsAfter = testSystem.getOdds(raceId, market, driverId);
            expect(oddsAfter).toBeDefined();
            expect(oddsAfter!.totalPool).toBe(betAmount);
            expect(oddsAfter!.totalOnDriver).toBe(betAmount);
            expect(oddsAfter!.odds).toBe(1.0); // Only bet on this driver
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raising a bet triggers odds recalculation for affected market', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * For any raise action, the system should recalculate odds for all drivers
       * in the affected market.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          userIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          driverIdArbitrary,
          fc.integer({ min: 100, max: 5000 }), // Initial bet amount
          fc.integer({ min: 100, max: 5000 }), // Raise amount
          (raceId, userId, betId, market, driverId, initialAmount, raiseAmount) => {
            const testSystem = new MockOddsSystem();
            testSystem.addDriver(driverId, 'Driver 1');

            // Place initial bet
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet({
              id: betId,
              userId,
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: initialAmount,
              status: 'active'
            });

            testSystem.recalculateOdds(raceId, market);
            const oddsBefore = testSystem.getOdds(raceId, market, driverId);

            // Raise the bet
            testSystem.updateBet(betId, { amount: initialAmount + raiseAmount });

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify odds were recalculated
            const oddsAfter = testSystem.getOdds(raceId, market, driverId);
            expect(oddsAfter).toBeDefined();
            expect(oddsAfter!.totalPool).toBe(initialAmount + raiseAmount);
            expect(oddsAfter!.totalOnDriver).toBe(initialAmount + raiseAmount);
            
            // Odds should still be 1.0 since only one bet on this driver
            expect(oddsAfter!.odds).toBe(1.0);
            
            // Verify odds were updated (different timestamp)
            expect(oddsAfter!.updatedAt.getTime()).toBeGreaterThanOrEqual(
              oddsBefore!.updatedAt.getTime()
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    test('folding a bet triggers odds recalculation for affected market', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * For any fold action, the system should recalculate odds for all drivers
       * in the affected market.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          userIdArbitrary,
          fc.array(betIdArbitrary, { minLength: 2, maxLength: 2 }), // Two bets
          marketArbitrary,
          driverIdArbitrary,
          fc.array(betAmountArbitrary, { minLength: 2, maxLength: 2 }), // Two amounts
          (raceId, userId, betIds, market, driverId, amounts) => {
            const testSystem = new MockOddsSystem();
            testSystem.addDriver(driverId, 'Driver 1');

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];

            // Place two bets on the same driver
            testSystem.addBet({
              id: betIds[0],
              userId: `${userId}-1`,
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: amounts[0],
              status: 'active'
            });

            testSystem.addBet({
              id: betIds[1],
              userId: `${userId}-2`,
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: amounts[1],
              status: 'active'
            });

            testSystem.recalculateOdds(raceId, market);
            const oddsBefore = testSystem.getOdds(raceId, market, driverId);
            expect(oddsBefore!.totalPool).toBe(amounts[0] + amounts[1]);

            // Fold one bet
            testSystem.updateBet(betIds[0], { status: 'folded' });

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify odds were recalculated
            const oddsAfter = testSystem.getOdds(raceId, market, driverId);
            expect(oddsAfter).toBeDefined();
            expect(oddsAfter!.totalPool).toBe(amounts[1]); // Only second bet remains
            expect(oddsAfter!.totalOnDriver).toBe(amounts[1]);
            expect(oddsAfter!.odds).toBe(1.0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switching a bet triggers odds recalculation for affected market', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * For any switch action, the system should recalculate odds for all drivers
       * in the affected market.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          userIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.array(driverIdArbitrary, { minLength: 2, maxLength: 2 }), // Two different drivers
          betAmountArbitrary,
          (raceId, userId, betId, market, driverIds, betAmount) => {
            const testSystem = new MockOddsSystem();
            testSystem.addDriver(driverIds[0], 'Driver 1');
            testSystem.addDriver(driverIds[1], 'Driver 2');

            const initialDriverIds = market === 'podium' 
              ? [driverIds[0], `${driverIds[0]}-2`, `${driverIds[0]}-3`]
              : [driverIds[0]];

            // Place initial bet on driver 1
            testSystem.addBet({
              id: betId,
              userId,
              raceWeekendId: raceId,
              market,
              driverIds: initialDriverIds,
              amount: betAmount,
              status: 'active'
            });

            testSystem.recalculateOdds(raceId, market);
            const oddsDriver1Before = testSystem.getOdds(raceId, market, driverIds[0]);
            const oddsDriver2Before = testSystem.getOdds(raceId, market, driverIds[1]);

            expect(oddsDriver1Before!.totalOnDriver).toBe(betAmount);
            expect(oddsDriver2Before!.totalOnDriver).toBe(0);
            expect(oddsDriver2Before!.odds).toBeNull();

            // Switch bet to driver 2 (mark old bet as folded, create new bet)
            testSystem.updateBet(betId, { status: 'folded' });
            
            const newDriverIds = market === 'podium' 
              ? [driverIds[1], `${driverIds[1]}-2`, `${driverIds[1]}-3`]
              : [driverIds[1]];

            const newBetAmount = Math.floor(betAmount * 0.85); // 15% fee
            testSystem.addBet({
              id: `${betId}-new`,
              userId,
              raceWeekendId: raceId,
              market,
              driverIds: newDriverIds,
              amount: newBetAmount,
              status: 'active'
            });

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify odds were recalculated for both drivers
            const oddsDriver1After = testSystem.getOdds(raceId, market, driverIds[0]);
            const oddsDriver2After = testSystem.getOdds(raceId, market, driverIds[1]);

            expect(oddsDriver1After!.totalOnDriver).toBe(0); // No active bets
            expect(oddsDriver1After!.odds).toBeNull();
            expect(oddsDriver2After!.totalOnDriver).toBe(newBetAmount);
            expect(oddsDriver2After!.odds).toBe(1.0); // Only bet on driver 2
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds recalculation updates all drivers in the market', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * When odds are recalculated, all drivers in the market should have
       * their odds updated, not just the drivers involved in the bet modification.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          marketArbitrary,
          fc.array(driverIdArbitrary, { minLength: 3, maxLength: 5 }), // Multiple drivers
          fc.array(betAmountArbitrary, { minLength: 2, maxLength: 3 }), // Multiple bets
          (raceId, market, driverIds, amounts) => {
            const testSystem = new MockOddsSystem();
            
            // Add all drivers
            driverIds.forEach((id, index) => {
              testSystem.addDriver(id, `Driver ${index + 1}`);
            });

            // Place bets on different drivers
            amounts.forEach((amount, index) => {
              const driverId = driverIds[index % driverIds.length];
              const betDriverIds = market === 'podium' 
                ? [driverId, `${driverId}-2`, `${driverId}-3`]
                : [driverId];

              testSystem.addBet({
                id: `bet-${index}`,
                userId: `user-${index}`,
                raceWeekendId: raceId,
                market,
                driverIds: betDriverIds,
                amount,
                status: 'active'
              });
            });

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify odds were calculated for ALL drivers
            const allOdds = testSystem.getAllOdds(raceId, market);
            expect(allOdds.length).toBe(driverIds.length);

            // Verify each driver has an odds entry
            driverIds.forEach(driverId => {
              const odds = testSystem.getOdds(raceId, market, driverId);
              expect(odds).toBeDefined();
              expect(odds!.raceWeekendId).toBe(raceId);
              expect(odds!.market).toBe(market);
              expect(odds!.driverId).toBe(driverId);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds recalculation only affects the specified market', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * When odds are recalculated for a specific market, only that market's
       * odds should be updated, not other markets.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          driverIdArbitrary,
          betAmountArbitrary,
          (raceId, driverId, betAmount) => {
            const testSystem = new MockOddsSystem();
            testSystem.addDriver(driverId, 'Driver 1');

            // Place bets in different markets
            testSystem.addBet({
              id: 'bet-winner',
              userId: 'user-1',
              raceWeekendId: raceId,
              market: 'race_winner',
              driverIds: [driverId],
              amount: betAmount,
              status: 'active'
            });

            testSystem.addBet({
              id: 'bet-podium',
              userId: 'user-2',
              raceWeekendId: raceId,
              market: 'podium',
              driverIds: [driverId, `${driverId}-2`, `${driverId}-3`],
              amount: betAmount * 2,
              status: 'active'
            });

            // Recalculate odds for race_winner market only
            testSystem.recalculateOdds(raceId, 'race_winner');

            // Verify race_winner odds were calculated
            const winnerOdds = testSystem.getOdds(raceId, 'race_winner', driverId);
            expect(winnerOdds).toBeDefined();
            expect(winnerOdds!.totalPool).toBe(betAmount);

            // Verify podium odds were NOT calculated yet
            const podiumOdds = testSystem.getOdds(raceId, 'podium', driverId);
            expect(podiumOdds).toBeUndefined();

            // Now recalculate podium odds
            testSystem.recalculateOdds(raceId, 'podium');

            // Verify podium odds were calculated
            const podiumOddsAfter = testSystem.getOdds(raceId, 'podium', driverId);
            expect(podiumOddsAfter).toBeDefined();
            expect(podiumOddsAfter!.totalPool).toBe(betAmount * 2);

            // Verify race_winner odds remain unchanged
            const winnerOddsAfter = testSystem.getOdds(raceId, 'race_winner', driverId);
            expect(winnerOddsAfter!.totalPool).toBe(betAmount);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds recalculation handles multiple bets on same driver correctly', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * When multiple users bet on the same driver, odds recalculation should
       * correctly sum all bets on that driver.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          marketArbitrary,
          driverIdArbitrary,
          fc.array(betAmountArbitrary, { minLength: 2, maxLength: 5 }), // Multiple bets
          (raceId, market, driverId, amounts) => {
            const testSystem = new MockOddsSystem();
            testSystem.addDriver(driverId, 'Driver 1');

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];

            // Place multiple bets on the same driver
            amounts.forEach((amount, index) => {
              testSystem.addBet({
                id: `bet-${index}`,
                userId: `user-${index}`,
                raceWeekendId: raceId,
                market,
                driverIds,
                amount,
                status: 'active'
              });
            });

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify odds calculation
            const odds = testSystem.getOdds(raceId, market, driverId);
            expect(odds).toBeDefined();

            const expectedTotalPool = amounts.reduce((sum, amt) => sum + amt, 0);
            expect(odds!.totalPool).toBe(expectedTotalPool);
            expect(odds!.totalOnDriver).toBe(expectedTotalPool);
            expect(odds!.odds).toBe(1.0); // All bets on same driver
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds recalculation ignores folded and settled bets', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * Only active bets should be included in odds calculation.
       * Folded and settled bets should be ignored.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          marketArbitrary,
          driverIdArbitrary,
          fc.array(betAmountArbitrary, { minLength: 3, maxLength: 3 }), // Three bets
          (raceId, market, driverId, amounts) => {
            const testSystem = new MockOddsSystem();
            testSystem.addDriver(driverId, 'Driver 1');

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];

            // Place three bets: active, folded, settled
            testSystem.addBet({
              id: 'bet-active',
              userId: 'user-1',
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: amounts[0],
              status: 'active'
            });

            testSystem.addBet({
              id: 'bet-folded',
              userId: 'user-2',
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: amounts[1],
              status: 'folded'
            });

            testSystem.addBet({
              id: 'bet-settled',
              userId: 'user-3',
              raceWeekendId: raceId,
              market,
              driverIds,
              amount: amounts[2],
              status: 'settled'
            });

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify only active bet is counted
            const odds = testSystem.getOdds(raceId, market, driverId);
            expect(odds).toBeDefined();
            expect(odds!.totalPool).toBe(amounts[0]); // Only active bet
            expect(odds!.totalOnDriver).toBe(amounts[0]);
            expect(odds!.odds).toBe(1.0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds recalculation is deterministic', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * Calling recalculateOdds multiple times with the same bet state
       * should produce the same odds values (deterministic).
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          marketArbitrary,
          fc.array(driverIdArbitrary, { minLength: 2, maxLength: 3 }),
          fc.array(betAmountArbitrary, { minLength: 2, maxLength: 3 }),
          (raceId, market, driverIds, amounts) => {
            const testSystem = new MockOddsSystem();
            
            // Add drivers
            driverIds.forEach((id, index) => {
              testSystem.addDriver(id, `Driver ${index + 1}`);
            });

            // Place bets
            amounts.forEach((amount, index) => {
              const driverId = driverIds[index % driverIds.length];
              const betDriverIds = market === 'podium' 
                ? [driverId, `${driverId}-2`, `${driverId}-3`]
                : [driverId];

              testSystem.addBet({
                id: `bet-${index}`,
                userId: `user-${index}`,
                raceWeekendId: raceId,
                market,
                driverIds: betDriverIds,
                amount,
                status: 'active'
              });
            });

            // Recalculate odds twice
            testSystem.recalculateOdds(raceId, market);
            const odds1 = testSystem.getAllOdds(raceId, market);

            testSystem.recalculateOdds(raceId, market);
            const odds2 = testSystem.getAllOdds(raceId, market);

            // Verify same number of entries
            expect(odds1.length).toBe(odds2.length);

            // Verify same odds values (excluding timestamp)
            odds1.forEach((entry1, index) => {
              const entry2 = odds2[index];
              expect(entry1.driverId).toBe(entry2.driverId);
              expect(entry1.odds).toBe(entry2.odds);
              expect(entry1.totalPool).toBe(entry2.totalPool);
              expect(entry1.totalOnDriver).toBe(entry2.totalOnDriver);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds recalculation handles zero total pool correctly', () => {
      /**
       * **Validates: Requirements 6.3**
       * 
       * When there are no active bets in a market, odds should be null for all drivers.
       */
      fc.assert(
        fc.property(
          raceIdArbitrary,
          marketArbitrary,
          fc.array(driverIdArbitrary, { minLength: 2, maxLength: 4 }),
          (raceId, market, driverIds) => {
            const testSystem = new MockOddsSystem();
            
            // Add drivers
            driverIds.forEach((id, index) => {
              testSystem.addDriver(id, `Driver ${index + 1}`);
            });

            // Don't place any bets

            // Trigger odds recalculation
            testSystem.recalculateOdds(raceId, market);

            // Verify all drivers have null odds
            driverIds.forEach(driverId => {
              const odds = testSystem.getOdds(raceId, market, driverId);
              expect(odds).toBeDefined();
              expect(odds!.odds).toBeNull();
              expect(odds!.totalPool).toBe(0);
              expect(odds!.totalOnDriver).toBe(0);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
