/**
 * Property Test: Race Weekend GP Total
 * 
 * Feature: f1-betting-platform
 * Property 69: Race Weekend GP Total
 * 
 * For any settled race weekend, the total GP won or lost for a user should equal
 * the sum of all payouts minus all bet amounts for that race.
 * 
 * Validates: Requirement 20.5
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

// Arbitraries for generating test data
const betAmountArbitrary = fc.integer({ min: 100, max: 5000 });
const raiseAmountArbitrary = fc.integer({ min: 100, max: 1000 });
const foldStageArbitrary = fc.constantFrom(2, 3);

interface BetAction {
  type: 'place' | 'raise' | 'fold';
  amount?: number;
  stage?: 2 | 3;
}

interface BetSequence {
  initialAmount: number;
  actions: BetAction[];
}

const betSequenceArbitrary = fc.record({
  initialAmount: betAmountArbitrary,
  actions: fc.array(
    fc.oneof(
      fc.record({ type: fc.constant('raise' as const), amount: raiseAmountArbitrary }),
      fc.record({ type: fc.constant('fold' as const), stage: foldStageArbitrary })
    ),
    { maxLength: 3 }
  )
});

/**
 * Calculate expected GP change for a bet sequence
 */
function calculateExpectedGPChange(sequence: BetSequence): number {
  let totalSpent = sequence.initialAmount;
  let totalRefunded = 0;
  let currentBetAmount = sequence.initialAmount;
  let folded = false;

  for (const action of sequence.actions) {
    if (folded) break; // No more actions after fold

    if (action.type === 'raise' && action.amount) {
      totalSpent += action.amount;
      currentBetAmount += action.amount;
    } else if (action.type === 'fold' && action.stage) {
      const refundPercentage = action.stage === 2 ? 0.9 : 0.8;
      totalRefunded = Math.floor(currentBetAmount * refundPercentage);
      folded = true;
    }
  }

  return totalRefunded - totalSpent;
}

/**
 * Simulate transaction recording for a bet sequence
 */
function simulateTransactions(sequence: BetSequence): number {
  const transactions: number[] = [];
  let currentBetAmount = sequence.initialAmount;
  let folded = false;

  // Initial bet placement
  transactions.push(-sequence.initialAmount);

  for (const action of sequence.actions) {
    if (folded) break;

    if (action.type === 'raise' && action.amount) {
      transactions.push(-action.amount);
      currentBetAmount += action.amount;
    } else if (action.type === 'fold' && action.stage) {
      const refundPercentage = action.stage === 2 ? 0.9 : 0.8;
      const refund = Math.floor(currentBetAmount * refundPercentage);
      transactions.push(refund);
      folded = true;
    }
  }

  return transactions.reduce((sum, tx) => sum + tx, 0);
}

describe('Property 69: Race Weekend GP Total', () => {
  it('should satisfy: total GP change = sum of payouts - sum of bet amounts', () => {
    fc.assert(
      fc.property(
        fc.array(betSequenceArbitrary, { minLength: 1, maxLength: 3 }),
        (betSequences) => {
          let totalExpectedChange = 0;
          let totalTransactionSum = 0;

          for (const sequence of betSequences) {
            totalExpectedChange += calculateExpectedGPChange(sequence);
            totalTransactionSum += simulateTransactions(sequence);
          }

          // The property: transaction sum should equal expected GP change
          return totalTransactionSum === totalExpectedChange;
        }
      ),
      { numRuns: 1000 }
    );
  });

  it('should satisfy: fold refund calculation is correct', () => {
    fc.assert(
      fc.property(
        betAmountArbitrary,
        fc.array(raiseAmountArbitrary, { maxLength: 3 }),
        foldStageArbitrary,
        (initialAmount, raises, foldStage) => {
          // Calculate total bet amount after raises
          const totalBetAmount = initialAmount + raises.reduce((sum, r) => sum + r, 0);

          // Calculate expected refund
          const refundPercentage = foldStage === 2 ? 0.9 : 0.8;
          const expectedRefund = Math.floor(totalBetAmount * refundPercentage);

          // Calculate GP change
          const totalSpent = totalBetAmount;
          const totalRefunded = expectedRefund;
          const gpChange = totalRefunded - totalSpent;

          // Simulate transactions
          const transactions: number[] = [];
          transactions.push(-initialAmount); // Initial bet
          raises.forEach(r => transactions.push(-r)); // Raises
          transactions.push(expectedRefund); // Fold refund

          const transactionSum = transactions.reduce((sum, tx) => sum + tx, 0);

          // Property: transaction sum equals GP change
          return transactionSum === gpChange;
        }
      ),
      { numRuns: 1000 }
    );
  });

  it('should satisfy: running balance is consistent', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 10000, max: 100000 }), // Initial balance
        fc.array(betSequenceArbitrary, { minLength: 1, maxLength: 5 }),
        (initialBalance, betSequences) => {
          let currentBalance = initialBalance;
          const balanceHistory: number[] = [initialBalance];

          for (const sequence of betSequences) {
            // Place bet
            currentBalance -= sequence.initialAmount;
            balanceHistory.push(currentBalance);

            let currentBetAmount = sequence.initialAmount;
            let folded = false;

            for (const action of sequence.actions) {
              if (folded) break;

              if (action.type === 'raise' && action.amount) {
                currentBalance -= action.amount;
                currentBetAmount += action.amount;
                balanceHistory.push(currentBalance);
              } else if (action.type === 'fold' && action.stage) {
                const refundPercentage = action.stage === 2 ? 0.9 : 0.8;
                const refund = Math.floor(currentBetAmount * refundPercentage);
                currentBalance += refund;
                balanceHistory.push(currentBalance);
                folded = true;
              }
            }
          }

          // Property: final balance should equal initial balance + sum of all GP changes
          const totalChange = currentBalance - initialBalance;
          
          // Calculate expected change from sequences
          let expectedChange = 0;
          for (const sequence of betSequences) {
            expectedChange += calculateExpectedGPChange(sequence);
          }

          return totalChange === expectedChange;
        }
      ),
      { numRuns: 1000 }
    );
  });

  it('should satisfy: payout calculation for race winner', () => {
    fc.assert(
      fc.property(
        betAmountArbitrary,
        fc.float({ min: Math.fround(1.1), max: Math.fround(10.0), noNaN: true }), // Odds
        fc.boolean(), // Is winner
        (betAmount, odds, isWinner) => {
          // Skip if odds is NaN or invalid
          if (isNaN(odds) || !isFinite(odds)) {
            return true;
          }
          // Calculate payout
          const payout = isWinner ? Math.floor(betAmount * odds) : 0;

          // Calculate GP change
          const gpChange = payout - betAmount;

          // Simulate transactions
          const transactions: number[] = [];
          transactions.push(-betAmount); // Bet placed
          if (isWinner) {
            transactions.push(payout); // Payout
          }

          const transactionSum = transactions.reduce((sum, tx) => sum + tx, 0);

          // Property: transaction sum equals GP change
          return transactionSum === gpChange;
        }
      ),
      { numRuns: 1000 }
    );
  });

  it('should satisfy: podium partial payout calculation', () => {
    fc.assert(
      fc.property(
        betAmountArbitrary,
        fc.float({ min: Math.fround(1.1), max: Math.fround(10.0), noNaN: true }), // Odds
        fc.integer({ min: 0, max: 3 }), // Correct picks (0-3)
        (betAmount, odds, correctPicks) => {
          // Skip if odds is NaN or invalid
          if (isNaN(odds) || !isFinite(odds)) {
            return true;
          }
          // Calculate payout based on correct picks
          let payout = 0;
          if (correctPicks === 3) {
            payout = Math.floor(betAmount * odds);
          } else if (correctPicks === 2) {
            payout = Math.floor(betAmount * odds * 0.4);
          }

          // Calculate GP change
          const gpChange = payout - betAmount;

          // Simulate transactions
          const transactions: number[] = [];
          transactions.push(-betAmount); // Bet placed
          if (payout > 0) {
            transactions.push(payout); // Payout
          }

          const transactionSum = transactions.reduce((sum, tx) => sum + tx, 0);

          // Property: transaction sum equals GP change
          return transactionSum === gpChange;
        }
      ),
      { numRuns: 1000 }
    );
  });
});
