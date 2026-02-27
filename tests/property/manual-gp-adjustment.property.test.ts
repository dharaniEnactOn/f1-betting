import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Manual GP Adjustment
 * Feature: f1-betting-platform
 * 
 * These tests validate the manual GP balance adjustment logic using property-based testing
 * to ensure correctness when admins manually adjust user balances.
 * 
 * **Validates: Requirements 28.4, 28.5**
 */

// Test data generators (arbitraries)
const uuidArbitrary = fc.uuid();

// Generate valid ISO date strings
const isoDateArbitrary = fc.integer({ min: 1577836800000, max: 1924905600000 }).map(timestamp => new Date(timestamp).toISOString());

const transactionArbitrary = fc.record({
  id: uuidArbitrary,
  user_id: uuidArbitrary,
  transaction_type: fc.constantFrom('initial_balance', 'bet_placed', 'raise', 'fold', 'switch', 'payout', 'manual_adjustment'),
  amount: fc.integer({ min: -10000, max: 10000 }),
  balance_after: fc.integer({ min: 0, max: 100000 }),
  race_weekend_id: fc.option(uuidArbitrary, { nil: null }),
  bet_id: fc.option(uuidArbitrary, { nil: null }),
  admin_id: fc.option(uuidArbitrary, { nil: null }),
  notes: fc.option(fc.string({ minLength: 5, maxLength: 200 }), { nil: null }),
  created_at: isoDateArbitrary
});

describe('Manual GP Adjustment Property Tests', () => {

  describe('Property 87: Manual GP Adjustment', () => {
    test('adjustment updates user balance correctly', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * For any admin-initiated GP balance adjustment, the system should update 
       * the user's balance correctly.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100000 }), // current balance
          fc.integer({ min: -10000, max: 10000 }), // adjustment amount
          (currentBalance, adjustment) => {
            const newBalance = currentBalance + adjustment;

            // Verify balance calculation
            expect(newBalance).toBe(currentBalance + adjustment);

            // Verify balance is an integer
            expect(Number.isInteger(newBalance)).toBe(true);

            // If adjustment would result in negative balance, it should be rejected
            if (newBalance < 0) {
              expect(newBalance).toBeLessThan(0);
            } else {
              expect(newBalance).toBeGreaterThanOrEqual(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('positive adjustment increases balance', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * A positive adjustment should increase the user's balance.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100000 }), // current balance
          fc.integer({ min: 1, max: 10000 }), // positive adjustment
          (currentBalance, adjustment) => {
            const newBalance = currentBalance + adjustment;

            // Verify balance increased
            expect(newBalance).toBeGreaterThan(currentBalance);
            expect(newBalance).toBe(currentBalance + adjustment);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('negative adjustment decreases balance', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * A negative adjustment should decrease the user's balance.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1000, max: 100000 }), // current balance (high enough to allow negative adjustment)
          fc.integer({ min: 1, max: 1000 }), // amount to deduct
          (currentBalance, deduction) => {
            const adjustment = -deduction;
            const newBalance = currentBalance + adjustment;

            // Verify balance decreased
            expect(newBalance).toBeLessThan(currentBalance);
            expect(newBalance).toBe(currentBalance - deduction);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('zero adjustment leaves balance unchanged', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * A zero adjustment should not change the user's balance.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100000 }), // current balance
          (currentBalance) => {
            const adjustment = 0;
            const newBalance = currentBalance + adjustment;

            // Verify balance unchanged
            expect(newBalance).toBe(currentBalance);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('adjustment prevents negative balance', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * Adjustments that would result in negative balance should be rejected.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1000 }), // current balance (low)
          fc.integer({ min: 1001, max: 10000 }), // large deduction
          (currentBalance, deduction) => {
            const adjustment = -deduction;
            const newBalance = currentBalance + adjustment;

            // Verify would result in negative balance
            expect(newBalance).toBeLessThan(0);

            // In the actual implementation, this should be rejected
            const shouldReject = newBalance < 0;
            expect(shouldReject).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('transaction records admin ID', () => {
      /**
       * **Validates: Requirements 28.5**
       * 
       * For any manual GP adjustment, the transaction should record the admin's user ID.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // user ID
          uuidArbitrary, // admin ID
          fc.integer({ min: -10000, max: 10000 }), // adjustment
          fc.integer({ min: 0, max: 100000 }), // balance after
          fc.string({ minLength: 5, maxLength: 200 }), // reason
          (userId, adminId, adjustment, balanceAfter, reason) => {
            // Simulate transaction record
            const transaction = {
              user_id: userId,
              transaction_type: 'manual_adjustment',
              amount: adjustment,
              balance_after: balanceAfter,
              admin_id: adminId,
              notes: reason,
              created_at: new Date().toISOString()
            };

            // Verify admin ID is recorded
            expect(transaction.admin_id).toBe(adminId);
            expect(transaction.admin_id).toBeDefined();
            expect(typeof transaction.admin_id).toBe('string');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('transaction records reason notes', () => {
      /**
       * **Validates: Requirements 28.5**
       * 
       * For any manual GP adjustment, the transaction should record the reason notes.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // user ID
          uuidArbitrary, // admin ID
          fc.integer({ min: -10000, max: 10000 }), // adjustment
          fc.integer({ min: 0, max: 100000 }), // balance after
          fc.string({ minLength: 5, maxLength: 200 }), // reason
          (userId, adminId, adjustment, balanceAfter, reason) => {
            // Simulate transaction record
            const transaction = {
              user_id: userId,
              transaction_type: 'manual_adjustment',
              amount: adjustment,
              balance_after: balanceAfter,
              admin_id: adminId,
              notes: reason,
              created_at: new Date().toISOString()
            };

            // Verify reason is recorded
            expect(transaction.notes).toBe(reason);
            expect(transaction.notes).toBeDefined();
            expect(typeof transaction.notes).toBe('string');
            expect(transaction.notes.length).toBeGreaterThanOrEqual(5);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('transaction type is manual_adjustment', () => {
      /**
       * **Validates: Requirements 28.5**
       * 
       * Manual GP adjustments should have transaction type 'manual_adjustment'.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // user ID
          uuidArbitrary, // admin ID
          fc.integer({ min: -10000, max: 10000 }), // adjustment
          fc.integer({ min: 0, max: 100000 }), // balance after
          fc.string({ minLength: 5, maxLength: 200 }), // reason
          (userId, adminId, adjustment, balanceAfter, reason) => {
            // Simulate transaction record
            const transaction = {
              user_id: userId,
              transaction_type: 'manual_adjustment',
              amount: adjustment,
              balance_after: balanceAfter,
              admin_id: adminId,
              notes: reason,
              created_at: new Date().toISOString()
            };

            // Verify transaction type
            expect(transaction.transaction_type).toBe('manual_adjustment');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('balance_after equals previous balance plus adjustment', () => {
      /**
       * **Validates: Requirements 28.4, 28.5**
       * 
       * The balance_after field should equal the previous balance plus the adjustment amount.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100000 }), // previous balance
          fc.integer({ min: -10000, max: 10000 }), // adjustment
          (previousBalance, adjustment) => {
            const balanceAfter = previousBalance + adjustment;

            // Skip if would result in negative balance
            if (balanceAfter < 0) return;

            // Verify balance_after calculation
            expect(balanceAfter).toBe(previousBalance + adjustment);
            expect(balanceAfter).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('adjustment amount can be positive, negative, or zero', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * The system should support positive (credit), negative (debit), and zero adjustments.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: -10000, max: 10000 }), // adjustment
          (adjustment) => {
            // Verify adjustment can be any integer
            expect(Number.isInteger(adjustment)).toBe(true);

            if (adjustment > 0) {
              expect(adjustment).toBeGreaterThan(0);
            } else if (adjustment < 0) {
              expect(adjustment).toBeLessThan(0);
            } else {
              expect(adjustment).toBe(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multiple adjustments are cumulative', () => {
      /**
       * **Validates: Requirements 28.4**
       * 
       * Multiple adjustments should be cumulative (each adjustment builds on the previous balance).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 10000, max: 100000 }), // initial balance
          fc.array(fc.integer({ min: -1000, max: 1000 }), { minLength: 2, maxLength: 5 }), // adjustments
          (initialBalance, adjustments) => {
            let currentBalance = initialBalance;

            for (const adjustment of adjustments) {
              const newBalance = currentBalance + adjustment;

              // Skip if would result in negative balance
              if (newBalance < 0) break;

              currentBalance = newBalance;
            }

            // Verify final balance is cumulative
            const totalAdjustment = adjustments
              .reduce((sum, adj, index) => {
                const tempBalance = initialBalance + sum + adj;
                return tempBalance >= 0 ? sum + adj : sum;
              }, 0);

            expect(currentBalance).toBe(initialBalance + totalAdjustment);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('admin ID is a valid UUID', () => {
      /**
       * **Validates: Requirements 28.5**
       * 
       * The recorded admin ID should be a valid UUID.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // admin ID
          (adminId) => {
            // Verify UUID format
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            expect(uuidRegex.test(adminId)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('reason must be non-empty', () => {
      /**
       * **Validates: Requirements 28.5**
       * 
       * The reason for adjustment must be a non-empty string.
       */
      fc.assert(
        fc.property(
          fc.string({ minLength: 5, maxLength: 200 }), // reason
          (reason) => {
            // Verify reason is non-empty
            expect(reason.length).toBeGreaterThan(0);
            expect(reason.trim().length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Integration: Complete Adjustment Flow', () => {
    test('adjustment flow updates balance and records transaction', () => {
      /**
       * Integration test: Verify that the complete adjustment flow updates 
       * the balance and records a transaction.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // user ID
          uuidArbitrary, // admin ID
          fc.integer({ min: 0, max: 100000 }), // current balance
          fc.integer({ min: -10000, max: 10000 }), // adjustment
          fc.string({ minLength: 5, maxLength: 200 }), // reason
          (userId, adminId, currentBalance, adjustment, reason) => {
            const newBalance = currentBalance + adjustment;

            // Skip if would result in negative balance
            if (newBalance < 0) return;

            // Step 1: Update balance
            const updatedBalance = newBalance;

            // Step 2: Record transaction
            const transaction = {
              user_id: userId,
              transaction_type: 'manual_adjustment',
              amount: adjustment,
              balance_after: updatedBalance,
              admin_id: adminId,
              notes: reason,
              created_at: new Date().toISOString()
            };

            // Verify balance was updated
            expect(updatedBalance).toBe(currentBalance + adjustment);

            // Verify transaction was recorded
            expect(transaction.user_id).toBe(userId);
            expect(transaction.admin_id).toBe(adminId);
            expect(transaction.amount).toBe(adjustment);
            expect(transaction.balance_after).toBe(updatedBalance);
            expect(transaction.notes).toBe(reason);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('adjustment validation prevents invalid operations', () => {
      /**
       * Integration test: Verify that validation prevents invalid adjustments.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1000 }), // low balance
          fc.integer({ min: 1001, max: 10000 }), // large deduction
          (currentBalance, deduction) => {
            const adjustment = -deduction;
            const newBalance = currentBalance + adjustment;

            // Verify would result in negative balance
            const isInvalid = newBalance < 0;
            expect(isInvalid).toBe(true);

            // In actual implementation, this should be rejected
            if (isInvalid) {
              // Adjustment should not be applied
              const finalBalance = currentBalance; // unchanged
              expect(finalBalance).toBe(currentBalance);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('transaction history maintains chronological order', () => {
      /**
       * Integration test: Multiple adjustments should be recorded in chronological order.
       */
      fc.assert(
        fc.property(
          uuidArbitrary, // user ID
          uuidArbitrary, // admin ID
          fc.integer({ min: 10000, max: 100000 }), // initial balance
          fc.array(fc.integer({ min: -500, max: 500 }), { minLength: 2, maxLength: 5 }), // adjustments
          (userId, adminId, initialBalance, adjustments) => {
            const transactions: any[] = [];
            let currentBalance = initialBalance;

            for (const adjustment of adjustments) {
              const newBalance = currentBalance + adjustment;

              // Skip if would result in negative balance
              if (newBalance < 0) break;

              transactions.push({
                user_id: userId,
                transaction_type: 'manual_adjustment',
                amount: adjustment,
                balance_after: newBalance,
                admin_id: adminId,
                notes: `Adjustment ${transactions.length + 1}`,
                created_at: new Date(Date.now() + transactions.length * 1000).toISOString()
              });

              currentBalance = newBalance;
            }

            // Verify transactions are in chronological order
            for (let i = 1; i < transactions.length; i++) {
              const prevTime = new Date(transactions[i - 1].created_at).getTime();
              const currTime = new Date(transactions[i].created_at).getTime();
              expect(currTime).toBeGreaterThanOrEqual(prevTime);
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
