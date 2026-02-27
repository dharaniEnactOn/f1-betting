import { describe, test, expect } from 'vitest';
import fc from 'fast-check';
import { calculateDriverOdds } from '../../api/lib/odds.js';

/**
 * Property-Based Tests for Odds Calculation
 * Feature: f1-betting-platform
 * 
 * These tests validate the odds calculation logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 6.1, 6.2**
 */

describe('Odds Calculation Property Tests', () => {
  describe('Property 17: Odds Formula Correctness', () => {
    test('odds equals totalPool / totalOnDriver for any positive values', () => {
      /**
       * **Validates: Requirements 6.1, 6.2**
       * 
       * For any driver in any market, the calculated odds should equal 
       * (total_pool_for_market / total_gp_on_driver), or null if 
       * total_gp_on_driver is zero.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // totalPool
          fc.integer({ min: 1, max: 1000000 }), // totalOnDriver
          (totalPool, totalOnDriver) => {
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            // Verify odds is not null when totalOnDriver > 0
            expect(odds).not.toBeNull();
            
            if (odds !== null) {
              // Verify odds equals totalPool / totalOnDriver
              const expectedOdds = totalPool / totalOnDriver;
              expect(odds).toBe(expectedOdds);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds is null when totalOnDriver is zero', () => {
      /**
       * **Validates: Requirements 6.2**
       * 
       * When total GP on a driver is zero, the platform shall display odds as "N/A".
       * The calculation function should return null in this case.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1000000 }), // totalPool (can be 0 or positive)
          (totalPool) => {
            const odds = calculateDriverOdds(totalPool, 0);
            
            // Verify odds is null when no bets on driver
            expect(odds).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds is null when totalOnDriver is negative', () => {
      /**
       * **Validates: Requirements 6.2**
       * 
       * When total GP on a driver is negative (invalid state), 
       * the calculation should return null.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1000000 }), // totalPool
          fc.integer({ min: -1000000, max: -1 }), // totalOnDriver (negative)
          (totalPool, totalOnDriver) => {
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            // Verify odds is null for negative totalOnDriver
            expect(odds).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds equals 1.0 when totalPool equals totalOnDriver', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * When all bets in a market are on a single driver, the odds should be 1.0
       * (the driver gets back exactly what was bet on them).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // amount
          (amount) => {
            const odds = calculateDriverOdds(amount, amount);
            
            // Verify odds is exactly 1.0
            expect(odds).toBe(1.0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds is greater than 1.0 when totalPool > totalOnDriver', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * When a driver has less than the total pool bet on them, 
       * the odds should be greater than 1.0 (favorable odds).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 1000000 }), // totalPool
          fc.integer({ min: 1, max: 1000000 }), // totalOnDriver
          (totalPool, totalOnDriver) => {
            // Ensure totalPool > totalOnDriver
            fc.pre(totalPool > totalOnDriver);
            
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            // Verify odds is greater than 1.0
            expect(odds).not.toBeNull();
            if (odds !== null) {
              expect(odds).toBeGreaterThan(1.0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds is less than 1.0 when totalPool < totalOnDriver', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * When a driver has more than the total pool bet on them (impossible in practice
       * but mathematically valid), the odds should be less than 1.0.
       * 
       * Note: This scenario shouldn't occur in the real system since totalOnDriver
       * is a subset of totalPool, but we test the mathematical property.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // totalPool
          fc.integer({ min: 2, max: 1000000 }), // totalOnDriver
          (totalPool, totalOnDriver) => {
            // Ensure totalPool < totalOnDriver
            fc.pre(totalPool < totalOnDriver);
            
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            // Verify odds is less than 1.0
            expect(odds).not.toBeNull();
            if (odds !== null) {
              expect(odds).toBeLessThan(1.0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds calculation is commutative with respect to scaling', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * Scaling both totalPool and totalOnDriver by the same factor 
       * should not change the odds (mathematical property).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10000 }), // totalPool
          fc.integer({ min: 1, max: 10000 }), // totalOnDriver
          fc.integer({ min: 2, max: 100 }), // scaleFactor
          (totalPool, totalOnDriver, scaleFactor) => {
            const odds1 = calculateDriverOdds(totalPool, totalOnDriver);
            const odds2 = calculateDriverOdds(
              totalPool * scaleFactor, 
              totalOnDriver * scaleFactor
            );
            
            // Both should be non-null
            expect(odds1).not.toBeNull();
            expect(odds2).not.toBeNull();
            
            if (odds1 !== null && odds2 !== null) {
              // Odds should be equal (within floating point precision)
              expect(odds1).toBeCloseTo(odds2, 10);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds multiplied by totalOnDriver equals totalPool', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * The fundamental property of the parimutuel formula:
       * odds * totalOnDriver = totalPool (within floating point precision)
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // totalPool
          fc.integer({ min: 1, max: 1000000 }), // totalOnDriver
          (totalPool, totalOnDriver) => {
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            expect(odds).not.toBeNull();
            
            if (odds !== null) {
              // Verify odds * totalOnDriver = totalPool
              const reconstructedPool = odds * totalOnDriver;
              // Use 5 decimal places for floating point comparison
              expect(reconstructedPool).toBeCloseTo(totalPool, 5);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds is always a positive number when totalOnDriver > 0', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * Odds should always be positive when there are bets on a driver.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // totalPool
          fc.integer({ min: 1, max: 1000000 }), // totalOnDriver
          (totalPool, totalOnDriver) => {
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            expect(odds).not.toBeNull();
            
            if (odds !== null) {
              expect(odds).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds calculation handles very small amounts correctly', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * The formula should work correctly even with very small bet amounts.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }), // Small totalPool
          fc.integer({ min: 1, max: 100 }), // Small totalOnDriver
          (totalPool, totalOnDriver) => {
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            expect(odds).not.toBeNull();
            
            if (odds !== null) {
              const expectedOdds = totalPool / totalOnDriver;
              expect(odds).toBe(expectedOdds);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds calculation handles very large amounts correctly', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * The formula should work correctly even with very large bet amounts
       * (within JavaScript's safe integer range).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100000, max: 10000000 }), // Large totalPool
          fc.integer({ min: 100000, max: 10000000 }), // Large totalOnDriver
          (totalPool, totalOnDriver) => {
            const odds = calculateDriverOdds(totalPool, totalOnDriver);
            
            expect(odds).not.toBeNull();
            
            if (odds !== null) {
              const expectedOdds = totalPool / totalOnDriver;
              expect(odds).toBe(expectedOdds);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds calculation is deterministic', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * Calling the function multiple times with the same inputs 
       * should always produce the same result.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // totalPool
          fc.integer({ min: 1, max: 1000000 }), // totalOnDriver
          (totalPool, totalOnDriver) => {
            const odds1 = calculateDriverOdds(totalPool, totalOnDriver);
            const odds2 = calculateDriverOdds(totalPool, totalOnDriver);
            const odds3 = calculateDriverOdds(totalPool, totalOnDriver);
            
            // All three calls should return the same value
            expect(odds1).toBe(odds2);
            expect(odds2).toBe(odds3);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds increases as totalOnDriver decreases (inverse relationship)', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * For a fixed total pool, as fewer bets are placed on a driver,
       * the odds should increase (inverse relationship).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1000, max: 1000000 }), // totalPool
          fc.integer({ min: 100, max: 10000 }), // totalOnDriver1
          fc.integer({ min: 1, max: 99 }), // totalOnDriver2 (smaller)
          (totalPool, totalOnDriver1, totalOnDriver2) => {
            // Ensure totalOnDriver2 < totalOnDriver1
            fc.pre(totalOnDriver2 < totalOnDriver1);
            
            const odds1 = calculateDriverOdds(totalPool, totalOnDriver1);
            const odds2 = calculateDriverOdds(totalPool, totalOnDriver2);
            
            expect(odds1).not.toBeNull();
            expect(odds2).not.toBeNull();
            
            if (odds1 !== null && odds2 !== null) {
              // Smaller totalOnDriver should result in higher odds
              expect(odds2).toBeGreaterThan(odds1);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds decreases as totalOnDriver increases (inverse relationship)', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * For a fixed total pool, as more bets are placed on a driver,
       * the odds should decrease (inverse relationship).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1000, max: 1000000 }), // totalPool
          fc.integer({ min: 1, max: 10000 }), // totalOnDriver1
          fc.integer({ min: 10001, max: 100000 }), // totalOnDriver2 (larger)
          (totalPool, totalOnDriver1, totalOnDriver2) => {
            // Ensure totalOnDriver2 > totalOnDriver1
            fc.pre(totalOnDriver2 > totalOnDriver1);
            
            const odds1 = calculateDriverOdds(totalPool, totalOnDriver1);
            const odds2 = calculateDriverOdds(totalPool, totalOnDriver2);
            
            expect(odds1).not.toBeNull();
            expect(odds2).not.toBeNull();
            
            if (odds1 !== null && odds2 !== null) {
              // Larger totalOnDriver should result in lower odds
              expect(odds2).toBeLessThan(odds1);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('odds with zero totalPool returns zero', () => {
      /**
       * **Validates: Requirements 6.1**
       * 
       * When there are no bets in the market at all (totalPool = 0),
       * but totalOnDriver > 0, odds should be 0 (mathematically: 0 / x = 0).
       * 
       * Note: In practice, totalOnDriver cannot be > 0 if totalPool is 0,
       * but we test the mathematical behavior of the function.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }), // totalOnDriver (positive)
          (totalOnDriver) => {
            const odds = calculateDriverOdds(0, totalOnDriver);
            
            // With zero total pool, odds should be 0
            expect(odds).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
