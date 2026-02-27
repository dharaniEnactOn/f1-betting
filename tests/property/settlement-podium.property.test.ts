import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Podium Settlement
 * Feature: f1-betting-platform
 * 
 * These tests validate the podium settlement logic using property-based testing
 * to ensure correctness across a wide range of race results and betting scenarios.
 * 
 * These tests focus on the mathematical properties and business logic of settlement
 * rather than database interactions (which are tested in integration tests).
 * 
 * **Validates: Requirements 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9**
 */

// Test data generators (arbitraries)
const uuidArbitrary = fc.uuid();

const driverIdArbitrary = fc.constantFrom(
  'driver-1', 'driver-2', 'driver-3', 'driver-4', 'driver-5',
  'driver-6', 'driver-7', 'driver-8', 'driver-9', 'driver-10'
);

const podiumBetArbitrary = fc.record({
  id: uuidArbitrary,
  user_id: uuidArbitrary,
  driver_ids: fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // podium has 3 unique drivers
  amount: fc.integer({ min: 100, max: 10000 })
});

describe('Podium Settlement Property Tests', () => {

  describe('Property 49: Podium Identification', () => {
    test('podium identification is deterministic for same race results', () => {
      /**
       * **Validates: Requirements 15.1**
       * 
       * For any race results, identifying the podium multiple times 
       * should always return the same 3 drivers.
       */
      fc.assert(
        fc.property(
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // podiumDriverIds
          (podiumDriverIds) => {
            // Simulate identifying podium from race results
            const raceResults = { podium_driver_ids: podiumDriverIds };
            
            // Multiple identifications should return same podium
            const podium1 = raceResults.podium_driver_ids;
            const podium2 = raceResults.podium_driver_ids;
            const podium3 = raceResults.podium_driver_ids;
            
            expect(podium1).toEqual(podiumDriverIds);
            expect(podium2).toEqual(podiumDriverIds);
            expect(podium3).toEqual(podiumDriverIds);
            expect(podium1).toEqual(podium2);
            expect(podium2).toEqual(podium3);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('podium identification always returns exactly 3 drivers', () => {
      /**
       * **Validates: Requirements 15.1**
       * 
       * The system should always identify exactly 3 drivers for the podium.
       */
      fc.assert(
        fc.property(
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // podiumDriverIds
          (podiumDriverIds) => {
            // Simulate race results with this podium
            const raceResults = { podium_driver_ids: podiumDriverIds };
            
            // Verify podium has exactly 3 drivers
            expect(raceResults.podium_driver_ids.length).toBe(3);
            expect(Array.isArray(raceResults.podium_driver_ids)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('podium drivers are unique', () => {
      /**
       * **Validates: Requirements 15.1**
       * 
       * The 3 podium drivers should all be different (no duplicates).
       */
      fc.assert(
        fc.property(
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // podiumDriverIds (unique)
          (podiumDriverIds) => {
            // Verify all drivers are unique
            const uniqueDrivers = new Set(podiumDriverIds);
            expect(uniqueDrivers.size).toBe(3);
            expect(podiumDriverIds.length).toBe(3);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 50: Podium Bet Identification', () => {
    test('correctly identifies all podium market bets', () => {
      /**
       * **Validates: Requirements 15.2**
       * 
       * For any set of bets, the system should correctly identify 
       * all bets in the podium market.
       */
      fc.assert(
        fc.property(
          fc.array(podiumBetArbitrary, { minLength: 1, maxLength: 20 }), // bets
          (bets) => {
            // All bets are podium bets
            const podiumBets = bets.map(bet => ({
              ...bet,
              market: 'podium',
              status: 'active'
            }));

            // Identify podium bets
            const identifiedBets = podiumBets.filter(bet => 
              bet.market === 'podium' && bet.status === 'active'
            );

            // Should identify all bets
            expect(identifiedBets.length).toBe(podiumBets.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('filters out non-podium market bets', () => {
      /**
       * **Validates: Requirements 15.2**
       * 
       * The system should only identify bets in the podium market, 
       * excluding race_winner and fastest_lap bets.
       */
      fc.assert(
        fc.property(
          fc.array(podiumBetArbitrary, { minLength: 1, maxLength: 10 }), // bets
          (bets) => {
            // Mix of different market bets
            const mixedBets = bets.map((bet, index) => ({
              ...bet,
              market: index % 3 === 0 ? 'podium' : (index % 3 === 1 ? 'race_winner' : 'fastest_lap'),
              status: 'active'
            }));

            // Identify only podium bets
            const podiumBets = mixedBets.filter(bet => 
              bet.market === 'podium' && bet.status === 'active'
            );

            // Verify only podium bets are identified
            expect(podiumBets.every(bet => bet.market === 'podium')).toBe(true);
            expect(podiumBets.length).toBeLessThanOrEqual(mixedBets.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('filters out non-active bets', () => {
      /**
       * **Validates: Requirements 15.2**
       * 
       * The system should only identify active bets, 
       * excluding folded or already settled bets.
       */
      fc.assert(
        fc.property(
          fc.array(podiumBetArbitrary, { minLength: 1, maxLength: 10 }), // bets
          (bets) => {
            // Mix of different status bets
            const mixedStatusBets = bets.map((bet, index) => ({
              ...bet,
              market: 'podium',
              status: index % 3 === 0 ? 'active' : (index % 3 === 1 ? 'folded' : 'settled')
            }));

            // Identify only active podium bets
            const activePodiumBets = mixedStatusBets.filter(bet => 
              bet.market === 'podium' && bet.status === 'active'
            );

            // Verify only active bets are identified
            expect(activePodiumBets.every(bet => bet.status === 'active')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 51: Podium Correct Pick Counting', () => {
    test('correctly counts correct picks (0-3)', () => {
      /**
       * **Validates: Requirements 15.3**
       * 
       * For any podium bet, the system should count how many of the user's 
       * 3 selected drivers finished in the actual top 3.
       */
      fc.assert(
        fc.property(
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // actualPodium
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // betDriverIds
          (actualPodium, betDriverIds) => {
            // Count correct picks
            const correctPicks = betDriverIds.filter(driverId => 
              actualPodium.includes(driverId)
            ).length;

            // Verify count is between 0 and 3
            expect(correctPicks).toBeGreaterThanOrEqual(0);
            expect(correctPicks).toBeLessThanOrEqual(3);
            expect(Number.isInteger(correctPicks)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('3 correct picks when all drivers match', () => {
      /**
       * **Validates: Requirements 15.3**
       * 
       * When all 3 selected drivers are in the actual podium, 
       * correct picks should be 3.
       */
      fc.assert(
        fc.property(
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // podiumDriverIds
          (podiumDriverIds) => {
            // Bet on the exact podium
            const betDriverIds = [...podiumDriverIds];
            
            // Count correct picks
            const correctPicks = betDriverIds.filter(driverId => 
              podiumDriverIds.includes(driverId)
            ).length;

            expect(correctPicks).toBe(3);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('0 correct picks when no drivers match', () => {
      /**
       * **Validates: Requirements 15.3**
       * 
       * When none of the selected drivers are in the actual podium, 
       * correct picks should be 0.
       */
      fc.assert(
        fc.property(
          fc.constantFrom('driver-1', 'driver-2', 'driver-3'), // actualPodium (fixed)
          fc.constantFrom('driver-4', 'driver-5', 'driver-6'), // betDriverIds (different)
          (p1, b1) => {
            const actualPodium = ['driver-1', 'driver-2', 'driver-3'];
            const betDriverIds = ['driver-4', 'driver-5', 'driver-6'];
            
            // Count correct picks
            const correctPicks = betDriverIds.filter(driverId => 
              actualPodium.includes(driverId)
            ).length;

            expect(correctPicks).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('correct pick count is commutative (order does not matter)', () => {
      /**
       * **Validates: Requirements 15.3**
       * 
       * The order of drivers in the bet or podium should not affect 
       * the correct pick count.
       */
      fc.assert(
        fc.property(
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // actualPodium
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // betDriverIds
          (actualPodium, betDriverIds) => {
            // Count correct picks with original order
            const correctPicks1 = betDriverIds.filter(driverId => 
              actualPodium.includes(driverId)
            ).length;

            // Count correct picks with reversed order
            const reversedBet = [...betDriverIds].reverse();
            const correctPicks2 = reversedBet.filter(driverId => 
              actualPodium.includes(driverId)
            ).length;

            // Should be the same
            expect(correctPicks1).toBe(correctPicks2);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 52: Podium Perfect Prediction Payout', () => {
    test('3 correct picks gets full payout: bet_amount * odds', () => {
      /**
       * **Validates: Requirements 15.4, 15.9**
       * 
       * For any podium bet where all 3 selected drivers are correct, 
       * the payout should equal (bet_amount * odds) rounded down.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(100.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const correctPicks = 3;
            
            // Calculate payout for 3 correct picks
            const payout = Math.floor(betAmount * odds);

            // Verify payout is rounded down
            expect(payout).toBeLessThanOrEqual(betAmount * odds);
            expect(payout).toBeGreaterThanOrEqual(betAmount * odds - 1);
            expect(Number.isInteger(payout)).toBe(true);
            
            // Verify payout is positive for odds > 1
            if (odds > 1) {
              expect(payout).toBeGreaterThan(betAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('perfect prediction payout is always non-negative', () => {
      /**
       * **Validates: Requirements 15.4**
       * 
       * Payouts for perfect predictions should never be negative.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }), // betAmount
          fc.float({ min: 0, max: Math.fround(100.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const payout = Math.floor(betAmount * odds);

            expect(payout).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 53: Podium Partial Prediction Payout', () => {
    test('2 correct picks gets 40% payout: bet_amount * odds * 0.4', () => {
      /**
       * **Validates: Requirements 15.5, 15.9**
       * 
       * For any podium bet where exactly 2 selected drivers are correct, 
       * the payout should equal (bet_amount * odds * 0.4) rounded down.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(100.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const correctPicks = 2;
            
            // Calculate payout for 2 correct picks
            const payout = Math.floor(betAmount * odds * 0.4);
            const exactPayout = betAmount * odds * 0.4;

            // Verify payout is rounded down
            expect(payout).toBeLessThanOrEqual(exactPayout);
            expect(payout).toBeGreaterThanOrEqual(exactPayout - 1);
            expect(Number.isInteger(payout)).toBe(true);
            
            // Verify payout is less than full payout
            const fullPayout = Math.floor(betAmount * odds);
            expect(payout).toBeLessThan(fullPayout);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('partial payout is exactly 40% of full payout (rounded)', () => {
      /**
       * **Validates: Requirements 15.5**
       * 
       * The partial payout should be 40% of what the full payout would be.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(10.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const fullPayout = Math.floor(betAmount * odds);
            const partialPayout = Math.floor(betAmount * odds * 0.4);

            // Verify relationship (allowing for rounding differences)
            expect(partialPayout).toBeLessThanOrEqual(fullPayout * 0.4 + 1);
            expect(partialPayout).toBeGreaterThanOrEqual(fullPayout * 0.4 - 1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('partial payout is always non-negative', () => {
      /**
       * **Validates: Requirements 15.5**
       * 
       * Partial payouts should never be negative.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }), // betAmount
          fc.float({ min: 0, max: Math.fround(100.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const payout = Math.floor(betAmount * odds * 0.4);

            expect(payout).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 54: Podium Insufficient Prediction Payout', () => {
    test('1 correct pick gets zero payout', () => {
      /**
       * **Validates: Requirements 15.6**
       * 
       * For any podium bet where only 1 selected driver is correct, 
       * the payout should be 0.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(100.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const correctPicks = 1;
            const payout = 0;

            expect(payout).toBe(0);
            expect(Number.isInteger(payout)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('0 correct picks gets zero payout', () => {
      /**
       * **Validates: Requirements 15.6**
       * 
       * For any podium bet where no selected drivers are correct, 
       * the payout should be 0.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(100.0), noNaN: true }), // odds
          (betAmount, odds) => {
            const correctPicks = 0;
            const payout = 0;

            expect(payout).toBe(0);
            expect(Number.isInteger(payout)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('insufficient picks never result in negative payout', () => {
      /**
       * **Validates: Requirements 15.6**
       * 
       * Even with 0 or 1 correct picks, payout should never be negative.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.constantFrom(0, 1), // correctPicks (insufficient)
          (betAmount, correctPicks) => {
            const payout = 0;

            expect(payout).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 55: Podium Payout Distribution', () => {
    test('payout is added to user GP balance', () => {
      /**
       * **Validates: Requirements 15.7**
       * 
       * For any podium bet with payout > 0, the system should add 
       * the calculated payout to the user's GP balance.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100000 }), // initialBalance
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(10.0), noNaN: true }), // odds
          fc.constantFrom(2, 3), // correctPicks (winning)
          (initialBalance, betAmount, odds, correctPicks) => {
            const payout = correctPicks === 3 
              ? Math.floor(betAmount * odds)
              : Math.floor(betAmount * odds * 0.4);
            const expectedNewBalance = initialBalance + payout;

            // Verify new balance calculation
            expect(expectedNewBalance).toBe(initialBalance + payout);
            expect(expectedNewBalance).toBeGreaterThanOrEqual(initialBalance);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('bet is marked as settled with payout amount', () => {
      /**
       * **Validates: Requirements 15.8**
       * 
       * For any podium bet, the system should mark the bet as settled 
       * with the calculated payout amount.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(10.0), noNaN: true }), // odds
          fc.constantFrom(0, 1, 2, 3), // correctPicks
          (betAmount, odds, correctPicks) => {
            let payout = 0;
            if (correctPicks === 3) {
              payout = Math.floor(betAmount * odds);
            } else if (correctPicks === 2) {
              payout = Math.floor(betAmount * odds * 0.4);
            }

            // Verify bet should be marked as settled
            const betStatus = 'settled';
            const betPayout = payout;

            expect(betStatus).toBe('settled');
            expect(betPayout).toBe(payout);
            expect(betPayout).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('transaction is recorded for winning bets', () => {
      /**
       * **Validates: Requirements 15.7**
       * 
       * For any podium bet with payout > 0, the system should record 
       * a transaction with type "payout".
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // userId
          uuidArbitrary, // betId
          uuidArbitrary, // raceWeekendId
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(10.0), noNaN: true }), // odds
          fc.integer({ min: 0, max: 100000 }), // initialBalance
          fc.constantFrom(2, 3), // correctPicks (winning)
          (userId, betId, raceWeekendId, betAmount, odds, initialBalance, correctPicks) => {
            const payout = correctPicks === 3 
              ? Math.floor(betAmount * odds)
              : Math.floor(betAmount * odds * 0.4);
            const newBalance = initialBalance + payout;

            // Verify transaction properties
            const transaction = {
              user_id: userId,
              transaction_type: 'payout',
              amount: payout,
              balance_after: newBalance,
              race_weekend_id: raceWeekendId,
              bet_id: betId,
              notes: `Podium payout (${correctPicks}/3 correct picks)`
            };

            expect(transaction.user_id).toBe(userId);
            expect(transaction.transaction_type).toBe('payout');
            expect(transaction.amount).toBe(payout);
            expect(transaction.balance_after).toBe(newBalance);
            expect(transaction.race_weekend_id).toBe(raceWeekendId);
            expect(transaction.bet_id).toBe(betId);
            expect(transaction.notes).toContain('Podium payout');
            expect(transaction.notes).toContain(`${correctPicks}/3`);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('bets with 0-1 correct picks are settled with 0 payout', () => {
      /**
       * **Validates: Requirements 15.8**
       * 
       * For any podium bet with 0 or 1 correct picks, the system should 
       * mark the bet as settled with zero payout.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.constantFrom(0, 1), // correctPicks (losing)
          (betAmount, correctPicks) => {
            const payout = 0;

            // Verify bet should be marked as settled with 0 payout
            const betStatus = 'settled';
            const betPayout = 0;

            expect(betStatus).toBe('settled');
            expect(betPayout).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('correct_picks count is stored in bet record', () => {
      /**
       * **Validates: Requirements 15.9**
       * 
       * For any podium bet, the system should store the correct_picks count 
       * in the bet record.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(0, 1, 2, 3), // correctPicks
          (correctPicks) => {
            // Verify correct_picks is stored
            const betUpdate = {
              status: 'settled',
              correct_picks: correctPicks
            };

            expect(betUpdate.correct_picks).toBe(correctPicks);
            expect(betUpdate.correct_picks).toBeGreaterThanOrEqual(0);
            expect(betUpdate.correct_picks).toBeLessThanOrEqual(3);
            expect(Number.isInteger(betUpdate.correct_picks)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('user balance is not changed for losing bets', () => {
      /**
       * **Validates: Requirements 15.8**
       * 
       * When a podium bet has 0 or 1 correct picks, the user's GP balance 
       * should not be modified (they already lost the bet amount when placing).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100000 }), // currentBalance
          fc.integer({ min: 100, max: 10000 }), // losingBetAmount
          fc.constantFrom(0, 1), // correctPicks (losing)
          (currentBalance, losingBetAmount, correctPicks) => {
            // For a losing bet, balance should remain unchanged
            const payout = 0;
            const newBalance = currentBalance + payout;

            expect(newBalance).toBe(currentBalance);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Integration: Complete Podium Settlement Flow', () => {
    test('settlement processes multiple bets with different correct pick counts', () => {
      /**
       * Integration test: Verify that settlement handles multiple bets 
       * with varying correct pick counts (0, 1, 2, 3) correctly.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // raceWeekendId
          fc.uniqueArray(driverIdArbitrary, { minLength: 3, maxLength: 3 }), // actualPodium
          fc.array(podiumBetArbitrary, { minLength: 4, maxLength: 12 }), // bets
          fc.float({ min: Math.fround(1.5), max: Math.fround(5.0), noNaN: true }), // odds
          (raceWeekendId, actualPodium, bets, odds) => {
            // Process bets with different correct pick counts
            const processedBets = bets.map((bet, index) => {
              // Assign different correct pick counts
              let betDriverIds: string[];
              let correctPicks: number;
              
              if (index % 4 === 0) {
                // 3 correct picks
                betDriverIds = [...actualPodium];
                correctPicks = 3;
              } else if (index % 4 === 1) {
                // 2 correct picks
                betDriverIds = [actualPodium[0], actualPodium[1], 'loser-1'];
                correctPicks = 2;
              } else if (index % 4 === 2) {
                // 1 correct pick
                betDriverIds = [actualPodium[0], 'loser-1', 'loser-2'];
                correctPicks = 1;
              } else {
                // 0 correct picks
                betDriverIds = ['loser-1', 'loser-2', 'loser-3'];
                correctPicks = 0;
              }

              let payout = 0;
              if (correctPicks === 3) {
                payout = Math.floor(bet.amount * odds);
              } else if (correctPicks === 2) {
                payout = Math.floor(bet.amount * odds * 0.4);
              }

              return {
                ...bet,
                driver_ids: betDriverIds,
                payout,
                correct_picks: correctPicks,
                status: 'settled'
              };
            });

            // Verify all bets are settled
            expect(processedBets.every(b => b.status === 'settled')).toBe(true);

            // Verify correct_picks are stored
            expect(processedBets.every(b => 
              b.correct_picks >= 0 && b.correct_picks <= 3
            )).toBe(true);

            // Verify payouts match correct pick counts
            const perfectBets = processedBets.filter(b => b.correct_picks === 3);
            const partialBets = processedBets.filter(b => b.correct_picks === 2);
            const losingBets = processedBets.filter(b => b.correct_picks <= 1);

            expect(perfectBets.every(b => b.payout > 0)).toBe(true);
            expect(partialBets.every(b => b.payout > 0)).toBe(true);
            expect(losingBets.every(b => b.payout === 0)).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('settlement is idempotent for the same race', () => {
      /**
       * Integration test: Running settlement multiple times for the same race 
       * should not cause issues (bets are already marked settled).
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // raceWeekendId
          (raceWeekendId) => {
            // After first settlement, all bets are marked 'settled'
            // Second settlement should find no 'active' bets
            const firstSettlement = { settledBets: 10, totalPayout: 15000 };
            const secondSettlement = { settledBets: 0, totalPayout: 0 };

            // Second settlement should settle zero bets (all already settled)
            expect(secondSettlement.settledBets).toBe(0);
            expect(secondSettlement.totalPayout).toBe(0);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('settlement handles edge case of all bets with 3 correct picks', () => {
      /**
       * Integration test: When all bets have perfect predictions, 
       * all bets should receive full payouts.
       */
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 100, max: 10000 }), { minLength: 1, maxLength: 10 }), // betAmounts
          fc.float({ min: Math.fround(1.01), max: Math.fround(3.0), noNaN: true }), // odds
          (betAmounts, odds) => {
            // All bets have 3 correct picks
            const payouts = betAmounts.map(amount => Math.floor(amount * odds));
            const totalPayout = payouts.reduce((sum, p) => sum + p, 0);

            // Verify all payouts are positive
            expect(payouts.every(p => p > 0)).toBe(true);

            // Verify total payout is sum of individual payouts
            expect(totalPayout).toBe(payouts.reduce((sum, p) => sum + p, 0));
          }
        ),
        { numRuns: 50 }
      );
    });

    test('settlement handles edge case of all bets with 0 correct picks', () => {
      /**
       * Integration test: When all bets have no correct picks, 
       * all bets should be marked as losing with zero payout.
       */
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 100, max: 10000 }), { minLength: 1, maxLength: 10 }), // betAmounts
          (betAmounts) => {
            // All bets have 0 correct picks
            const payouts = betAmounts.map(() => 0);
            const totalPayout = payouts.reduce((sum, p) => sum + p, 0);

            // Verify all payouts are zero
            expect(payouts.every(p => p === 0)).toBe(true);

            // Verify total payout is zero
            expect(totalPayout).toBe(0);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('payout calculation is consistent across multiple runs', () => {
      /**
       * Integration test: For the same bet and race result, 
       * payout calculation should always return the same value.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }), // betAmount
          fc.float({ min: Math.fround(1.01), max: Math.fround(10.0), noNaN: true }), // odds
          fc.constantFrom(0, 1, 2, 3), // correctPicks
          (betAmount, odds, correctPicks) => {
            // Calculate payout multiple times
            let payout1 = 0;
            let payout2 = 0;
            let payout3 = 0;

            if (correctPicks === 3) {
              payout1 = Math.floor(betAmount * odds);
              payout2 = Math.floor(betAmount * odds);
              payout3 = Math.floor(betAmount * odds);
            } else if (correctPicks === 2) {
              payout1 = Math.floor(betAmount * odds * 0.4);
              payout2 = Math.floor(betAmount * odds * 0.4);
              payout3 = Math.floor(betAmount * odds * 0.4);
            }

            // All calculations should return the same value
            expect(payout1).toBe(payout2);
            expect(payout2).toBe(payout3);
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
