import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Fold Bet Operation
 * Feature: f1-betting-platform
 * 
 * These tests validate the fold bet logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 10.2, 10.3, 10.4, 10.5, 10.6, 10.7**
 */

// Mock database state for property testing
interface UserProfile {
  id: string;
  email: string;
  gpBalance: number;
  isAdmin: boolean;
  createdAt: Date;
}

interface RaceWeekend {
  id: string;
  name: string;
  status: 'upcoming' | 'active' | 'completed';
  currentStage: 0 | 1 | 2 | 3 | 4;
  createdAt: Date;
}

interface Bet {
  id: string;
  userId: string;
  raceWeekendId: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driverIds: string[];
  amount: number;
  placedAtStage: 1 | 2 | 3;
  status: 'active' | 'folded' | 'settled';
  createdAt: Date;
  updatedAt: Date;
}

interface Transaction {
  id: string;
  userId: string;
  transactionType: string;
  amount: number;
  balanceAfter: number;
  raceWeekendId: string;
  betId: string;
  createdAt: Date;
}

class MockBettingSystem {
  private users: Map<string, UserProfile> = new Map();
  private races: Map<string, RaceWeekend> = new Map();
  private bets: Map<string, Bet> = new Map();
  private transactions: Transaction[] = [];

  addUser(id: string, gpBalance: number): void {
    this.users.set(id, {
      id,
      email: `user${id}@test.com`,
      gpBalance,
      isAdmin: false,
      createdAt: new Date()
    });
  }

  addRace(id: string, status: 'upcoming' | 'active' | 'completed', currentStage: 0 | 1 | 2 | 3 | 4): void {
    this.races.set(id, {
      id,
      name: `Race ${id}`,
      status,
      currentStage,
      createdAt: new Date()
    });
  }

  addBet(
    id: string,
    userId: string,
    raceId: string,
    market: 'race_winner' | 'podium' | 'fastest_lap',
    driverIds: string[],
    amount: number,
    placedAtStage: 1 | 2 | 3
  ): void {
    this.bets.set(id, {
      id,
      userId,
      raceWeekendId: raceId,
      market,
      driverIds,
      amount,
      placedAtStage,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  foldBet(
    betId: string
  ): { success: true; refundAmount: number; newBalance: number; feePercentage: number; originalAmount: number } | { success: false; error: string } {
    
    // Validate bet exists
    const bet = this.bets.get(betId);
    if (!bet) {
      return { success: false, error: 'BET_NOT_FOUND' };
    }

    // Validate bet is active
    if (bet.status !== 'active') {
      return { success: false, error: 'BET_NOT_ACTIVE' };
    }

    // Validate user exists
    const user = this.users.get(bet.userId);
    if (!user) {
      return { success: false, error: 'USER_NOT_FOUND' };
    }

    // Validate race exists
    const race = this.races.get(bet.raceWeekendId);
    if (!race) {
      return { success: false, error: 'RACE_NOT_FOUND' };
    }

    // Validate race is active
    if (race.status !== 'active') {
      return { success: false, error: 'RACE_NOT_ACTIVE' };
    }

    // Validate betting stage allows folds (Stage 2 or 3)
    if (race.currentStage < 2 || race.currentStage > 3) {
      return { success: false, error: 'INVALID_BETTING_STAGE' };
    }

    const currentStage = race.currentStage;

    // Calculate refund based on stage (90% Stage 2, 80% Stage 3)
    const refundPercentage = currentStage === 2 ? 0.9 : 0.8;
    const refundAmount = Math.floor(bet.amount * refundPercentage);
    const feePercentage = currentStage === 2 ? 10 : 20;

    // Add refund to user balance
    const newBalance = user.gpBalance + refundAmount;
    user.gpBalance = newBalance;

    // Mark bet as folded
    bet.status = 'folded';
    bet.updatedAt = new Date();

    // Record transaction
    const transaction: Transaction = {
      id: `txn-${Date.now()}-${Math.random()}`,
      userId: bet.userId,
      transactionType: 'fold',
      amount: refundAmount,
      balanceAfter: newBalance,
      raceWeekendId: bet.raceWeekendId,
      betId: bet.id,
      createdAt: new Date()
    };
    this.transactions.push(transaction);

    return { 
      success: true, 
      refundAmount, 
      newBalance, 
      feePercentage,
      originalAmount: bet.amount 
    };
  }

  getUser(userId: string): UserProfile | undefined {
    return this.users.get(userId);
  }

  getBet(betId: string): Bet | undefined {
    return this.bets.get(betId);
  }

  getTransactionsByUser(userId: string): Transaction[] {
    return this.transactions.filter(t => t.userId === userId);
  }

  clear(): void {
    this.users.clear();
    this.races.clear();
    this.bets.clear();
    this.transactions = [];
  }
}

// Arbitraries for property testing
const userIdArbitrary = fc.uuid();
const raceIdArbitrary = fc.uuid();
const betIdArbitrary = fc.uuid();
const driverIdArbitrary = fc.uuid();
const marketArbitrary = fc.constantFrom('race_winner', 'podium', 'fastest_lap');
const gpBalanceArbitrary = fc.integer({ min: 0, max: 100000 });
const betAmountArbitrary = fc.integer({ min: 100, max: 10000 });
const raiseAmountArbitrary = fc.integer({ min: 100, max: 5000 });
const stageArbitrary = fc.constantFrom(2, 3) as fc.Arbitrary<2 | 3>;

describe('Fold Bet Property Tests', () => {
  let system: MockBettingSystem;

  beforeEach(() => {
    system = new MockBettingSystem();
  });

  describe('Property 33: Fold Refund Stage 2', () => {
    test('fold in Stage 2 returns 90% refund (10% fee)', () => {
      /**
       * **Validates: Requirements 10.2, 10.7**
       * 
       * For any fold action in Stage 2, the refund should equal 90% of the 
       * bet amount (rounded down to nearest integer).
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }), // User balance
          fc.integer({ min: 100, max: 5000 }), // Bet amount
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2); // Stage 2
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(true);
            if (result.success) {
              // Verify refund is exactly 90% rounded down
              const expectedRefund = Math.floor(betAmount * 0.9);
              expect(result.refundAmount).toBe(expectedRefund);
              
              // Verify fee percentage is 10%
              expect(result.feePercentage).toBe(10);
              
              // Verify original amount is preserved
              expect(result.originalAmount).toBe(betAmount);
              
              // Verify balance increased by refund amount
              expect(result.newBalance).toBe(userBalance + expectedRefund);
              const user = testSystem.getUser(userId);
              expect(user?.gpBalance).toBe(userBalance + expectedRefund);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('fold refund rounds down to nearest integer in Stage 2', () => {
      /**
       * **Validates: Requirements 10.7**
       * 
       * Refund amounts should always be rounded down to the nearest integer,
       * ensuring no fractional GP is awarded.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 101, max: 5000 }).filter(n => (n * 0.9) % 1 !== 0), // Amounts that produce decimals
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            if (result.success) {
              // Verify refund is an integer
              expect(Number.isInteger(result.refundAmount)).toBe(true);
              
              // Verify refund is floor of 90%
              expect(result.refundAmount).toBe(Math.floor(betAmount * 0.9));
              
              // Verify refund is not ceiling
              expect(result.refundAmount).not.toBe(Math.ceil(betAmount * 0.9));
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 34: Fold Refund Stage 3', () => {
    test('fold in Stage 3 returns 80% refund (20% fee)', () => {
      /**
       * **Validates: Requirements 10.3, 10.7**
       * 
       * For any fold action in Stage 3, the refund should equal 80% of the 
       * bet amount (rounded down to nearest integer).
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }), // User balance
          fc.integer({ min: 100, max: 5000 }), // Bet amount
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 3); // Stage 3
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(true);
            if (result.success) {
              // Verify refund is exactly 80% rounded down
              const expectedRefund = Math.floor(betAmount * 0.8);
              expect(result.refundAmount).toBe(expectedRefund);
              
              // Verify fee percentage is 20%
              expect(result.feePercentage).toBe(20);
              
              // Verify original amount is preserved
              expect(result.originalAmount).toBe(betAmount);
              
              // Verify balance increased by refund amount
              expect(result.newBalance).toBe(userBalance + expectedRefund);
              const user = testSystem.getUser(userId);
              expect(user?.gpBalance).toBe(userBalance + expectedRefund);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('fold refund rounds down to nearest integer in Stage 3', () => {
      /**
       * **Validates: Requirements 10.7**
       * 
       * Refund amounts should always be rounded down to the nearest integer,
       * ensuring no fractional GP is awarded.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 101, max: 5000 }).filter(n => (n * 0.8) % 1 !== 0), // Amounts that produce decimals
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 3);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            if (result.success) {
              // Verify refund is an integer
              expect(Number.isInteger(result.refundAmount)).toBe(true);
              
              // Verify refund is floor of 80%
              expect(result.refundAmount).toBe(Math.floor(betAmount * 0.8));
              
              // Verify refund is not ceiling
              expect(result.refundAmount).not.toBe(Math.ceil(betAmount * 0.8));
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 3 fee is higher than Stage 2 fee', () => {
      /**
       * **Validates: Requirements 10.2, 10.3**
       * 
       * Stage 3 should have a higher fold fee (20%) compared to Stage 2 (10%),
       * incentivizing earlier betting decisions.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            // Test Stage 2
            const testSystem2 = new MockBettingSystem();
            testSystem2.addUser(userId, userBalance);
            testSystem2.addRace(raceId, 'active', 2);
            testSystem2.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);
            const result2 = testSystem2.foldBet(betId);

            // Test Stage 3
            const testSystem3 = new MockBettingSystem();
            testSystem3.addUser(userId, userBalance);
            testSystem3.addRace(raceId, 'active', 3);
            testSystem3.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);
            const result3 = testSystem3.foldBet(betId);

            if (result2.success && result3.success) {
              // Stage 3 refund should be less than Stage 2 refund
              expect(result3.refundAmount).toBeLessThan(result2.refundAmount);
              
              // Stage 3 fee should be higher than Stage 2 fee
              expect(result3.feePercentage).toBeGreaterThan(result2.feePercentage);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 35: Fold Operation', () => {
    test('valid fold adds refund to balance, marks bet as folded, and records transaction', () => {
      /**
       * **Validates: Requirements 10.4, 10.5, 10.6**
       * 
       * For any valid fold, the system should add the calculated refund to user 
       * balance, mark the bet as folded, and record a transaction.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }), // User balance
          fc.integer({ min: 100, max: 5000 }), // Bet amount
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(true);
            if (result.success) {
              const expectedRefund = Math.floor(betAmount * (stage === 2 ? 0.9 : 0.8));
              
              // Verify refund added to user balance
              expect(result.newBalance).toBe(userBalance + expectedRefund);
              const user = testSystem.getUser(userId);
              expect(user?.gpBalance).toBe(userBalance + expectedRefund);

              // Verify bet marked as folded
              const bet = testSystem.getBet(betId);
              expect(bet?.status).toBe('folded');

              // Verify transaction recorded
              const transactions = testSystem.getTransactionsByUser(userId);
              expect(transactions.length).toBe(1);

              const transaction = transactions[0];
              expect(transaction.transactionType).toBe('fold');
              expect(transaction.amount).toBe(expectedRefund); // Positive for credit
              expect(transaction.balanceAfter).toBe(userBalance + expectedRefund);
              expect(transaction.raceWeekendId).toBe(raceId);
              expect(transaction.betId).toBe(betId);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('fold transaction records correct details', () => {
      /**
       * **Validates: Requirements 10.6**
       * 
       * The transaction record should contain all necessary details about the
       * fold operation for audit and history purposes.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            if (result.success) {
              const transactions = testSystem.getTransactionsByUser(userId);
              expect(transactions.length).toBe(1);

              const transaction = transactions[0];
              
              // Verify all required fields are present
              expect(transaction.id).toBeDefined();
              expect(transaction.userId).toBe(userId);
              expect(transaction.transactionType).toBe('fold');
              expect(transaction.amount).toBeGreaterThan(0); // Credit
              expect(transaction.balanceAfter).toBeDefined();
              expect(transaction.raceWeekendId).toBe(raceId);
              expect(transaction.betId).toBe(betId);
              expect(transaction.createdAt).toBeInstanceOf(Date);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Additional Fold Validation Properties', () => {
    test('fold is rejected when bet is not active', () => {
      /**
       * Validates that only active bets can be folded.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);
            
            // Mark bet as settled
            const bet = testSystem.getBet(betId);
            if (bet) {
              bet.status = 'settled';
            }

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('BET_NOT_ACTIVE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('fold is rejected when race is not active', () => {
      /**
       * Validates that folds are only allowed during active race weekends.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          fc.constantFrom('upcoming', 'completed') as fc.Arbitrary<'upcoming' | 'completed'>,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raceStatus, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, raceStatus, 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('RACE_NOT_ACTIVE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('fold is rejected in Stage 1 or Stage 4', () => {
      /**
       * Validates that folds are only allowed in Stages 2 and 3.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          fc.constantFrom(1, 4) as fc.Arbitrary<1 | 4>,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_BETTING_STAGE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('fold rejection does not affect user balance or bet status', () => {
      /**
       * When a fold is rejected, the user's balance and bet status should 
       * remain unchanged.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1); // Stage 1 - folds not allowed
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const balanceBeforeFold = testSystem.getUser(userId)?.gpBalance;
            const betStatusBeforeFold = testSystem.getBet(betId)?.status;

            const result = testSystem.foldBet(betId);

            expect(result.success).toBe(false);

            // Verify balance unchanged
            const balanceAfterFold = testSystem.getUser(userId)?.gpBalance;
            expect(balanceAfterFold).toBe(balanceBeforeFold);

            // Verify bet status unchanged
            const betStatusAfterFold = testSystem.getBet(betId)?.status;
            expect(betStatusAfterFold).toBe(betStatusBeforeFold);
            expect(betStatusAfterFold).toBe('active');

            // Verify no transaction recorded
            const transactions = testSystem.getTransactionsByUser(userId);
            expect(transactions.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('cannot fold the same bet twice', () => {
      /**
       * Once a bet is folded, it cannot be folded again.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 5000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            // First fold - should succeed
            const firstResult = testSystem.foldBet(betId);
            expect(firstResult.success).toBe(true);

            const balanceAfterFirstFold = testSystem.getUser(userId)?.gpBalance;

            // Second fold attempt - should fail
            const secondResult = testSystem.foldBet(betId);
            expect(secondResult.success).toBe(false);
            if (!secondResult.success) {
              expect(secondResult.error).toBe('BET_NOT_ACTIVE');
            }

            // Verify balance unchanged after second attempt
            const balanceAfterSecondFold = testSystem.getUser(userId)?.gpBalance;
            expect(balanceAfterSecondFold).toBe(balanceAfterFirstFold);

            // Verify only one transaction recorded
            const transactions = testSystem.getTransactionsByUser(userId);
            expect(transactions.length).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
