import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Raise Bet Operation
 * Feature: f1-betting-platform
 * 
 * These tests validate the raise bet logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 9.3, 9.4, 9.5, 9.6, 9.7**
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

  raiseBet(
    betId: string,
    additionalAmount: number
  ): { success: true; bet: Bet; newBalance: number; raiseAmount: number } | { success: false; error: string } {
    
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

    // Validate betting stage allows raises (Stage 2 or 3)
    if (race.currentStage < 2 || race.currentStage > 3) {
      return { success: false, error: 'INVALID_BETTING_STAGE' };
    }

    const currentStage = race.currentStage;

    // Validate minimum raise amount based on stage
    const minRaise = currentStage === 2 ? 100 : 200;
    if (additionalAmount < minRaise) {
      return { success: false, error: 'MINIMUM_RAISE_NOT_MET' };
    }

    // Validate amount is positive integer
    if (additionalAmount <= 0 || !Number.isInteger(additionalAmount)) {
      return { success: false, error: 'INVALID_AMOUNT' };
    }

    // Validate sufficient balance
    if (user.gpBalance < additionalAmount) {
      return { success: false, error: 'INSUFFICIENT_BALANCE' };
    }

    // Deduct GP from user balance
    const newBalance = user.gpBalance - additionalAmount;
    user.gpBalance = newBalance;

    // Update bet amount
    const newBetAmount = bet.amount + additionalAmount;
    bet.amount = newBetAmount;
    bet.updatedAt = new Date();

    // Record transaction
    const transaction: Transaction = {
      id: `txn-${Date.now()}-${Math.random()}`,
      userId: bet.userId,
      transactionType: 'raise',
      amount: -additionalAmount,
      balanceAfter: newBalance,
      raceWeekendId: bet.raceWeekendId,
      betId: bet.id,
      createdAt: new Date()
    };
    this.transactions.push(transaction);

    return { success: true, bet, newBalance, raiseAmount: additionalAmount };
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

describe('Raise Bet Property Tests', () => {
  let system: MockBettingSystem;

  beforeEach(() => {
    system = new MockBettingSystem();
  });

  describe('Property 29: Minimum Raise Stage 2', () => {
    test('raise is rejected when additional amount is less than 100 GP in Stage 2', () => {
      /**
       * **Validates: Requirements 9.3**
       * 
       * For any raise attempt in Stage 2, if the additional amount is less than 
       * 100 GP, the system should reject the raise and return an error.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }), // User balance
          fc.integer({ min: 500, max: 2000 }), // Initial bet amount
          fc.integer({ min: 1, max: 99 }), // Raise amount (below minimum)
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2); // Stage 2
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('MINIMUM_RAISE_NOT_MET');
            }

            // Verify user balance unchanged
            const user = testSystem.getUser(userId);
            expect(user?.gpBalance).toBe(userBalance);

            // Verify bet amount unchanged
            const bet = testSystem.getBet(betId);
            expect(bet?.amount).toBe(betAmount);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise succeeds when additional amount is exactly 100 GP in Stage 2', () => {
      /**
       * **Validates: Requirements 9.3**
       * 
       * For any raise attempt in Stage 2, if the additional amount equals 
       * 100 GP (the minimum), the system should accept the raise.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const raiseAmount = 100; // Exactly minimum
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(true);
            if (result.success) {
              expect(result.newBalance).toBe(userBalance - raiseAmount);
              expect(result.bet.amount).toBe(betAmount + raiseAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 30: Minimum Raise Stage 3', () => {
    test('raise is rejected when additional amount is less than 200 GP in Stage 3', () => {
      /**
       * **Validates: Requirements 9.4**
       * 
       * For any raise attempt in Stage 3, if the additional amount is less than 
       * 200 GP, the system should reject the raise and return an error.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          fc.integer({ min: 1, max: 199 }), // Raise amount (below minimum)
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 3); // Stage 3
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('MINIMUM_RAISE_NOT_MET');
            }

            // Verify user balance unchanged
            const user = testSystem.getUser(userId);
            expect(user?.gpBalance).toBe(userBalance);

            // Verify bet amount unchanged
            const bet = testSystem.getBet(betId);
            expect(bet?.amount).toBe(betAmount);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise succeeds when additional amount is exactly 200 GP in Stage 3', () => {
      /**
       * **Validates: Requirements 9.4**
       * 
       * For any raise attempt in Stage 3, if the additional amount equals 
       * 200 GP (the minimum), the system should accept the raise.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, driverId) => {
            const raiseAmount = 200; // Exactly minimum
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 3);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(true);
            if (result.success) {
              expect(result.newBalance).toBe(userBalance - raiseAmount);
              expect(result.bet.amount).toBe(betAmount + raiseAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 31: Raise Operation', () => {
    test('valid raise deducts GP from balance and adds to bet amount with no fee', () => {
      /**
       * **Validates: Requirements 9.5, 9.6**
       * 
       * For any valid raise, the system should deduct the additional amount from 
       * user balance and add it to the existing bet amount, with no fee applied.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 5000, max: 10000 }), // User balance
          fc.integer({ min: 500, max: 2000 }), // Initial bet amount
          fc.integer({ min: 100, max: 1000 }), // Raise amount (valid)
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, stage, driverId) => {
            // Ensure raise amount meets minimum for stage
            const adjustedRaiseAmount = stage === 2 
              ? Math.max(raiseAmount, 100) 
              : Math.max(raiseAmount, 200);

            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, adjustedRaiseAmount);

            expect(result.success).toBe(true);
            if (result.success) {
              // Verify GP deducted (no fee)
              expect(result.newBalance).toBe(userBalance - adjustedRaiseAmount);
              const user = testSystem.getUser(userId);
              expect(user?.gpBalance).toBe(userBalance - adjustedRaiseAmount);

              // Verify bet amount increased by full raise amount (no fee)
              expect(result.bet.amount).toBe(betAmount + adjustedRaiseAmount);
              const bet = testSystem.getBet(betId);
              expect(bet?.amount).toBe(betAmount + adjustedRaiseAmount);

              // Verify raise amount returned
              expect(result.raiseAmount).toBe(adjustedRaiseAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise records transaction with correct details', () => {
      /**
       * **Validates: Requirements 9.6**
       * 
       * For any valid raise, a transaction record should be created with the 
       * correct type, amount (negative for debit), and balance after.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 5000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          fc.integer({ min: 100, max: 1000 }),
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, stage, driverId) => {
            const adjustedRaiseAmount = stage === 2 
              ? Math.max(raiseAmount, 100) 
              : Math.max(raiseAmount, 200);

            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, adjustedRaiseAmount);

            if (result.success) {
              const transactions = testSystem.getTransactionsByUser(userId);
              expect(transactions.length).toBe(1);

              const transaction = transactions[0];
              expect(transaction.transactionType).toBe('raise');
              expect(transaction.amount).toBe(-adjustedRaiseAmount); // Negative for debit
              expect(transaction.balanceAfter).toBe(userBalance - adjustedRaiseAmount);
              expect(transaction.raceWeekendId).toBe(raceId);
              expect(transaction.betId).toBe(betId);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 32: Insufficient Balance Raise Rejection', () => {
    test('raise is rejected when user has insufficient GP balance', () => {
      /**
       * **Validates: Requirements 9.7**
       * 
       * For any raise attempt where user balance is less than the additional 
       * amount, the system should reject the raise and return an error.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 100, max: 500 }), // User balance (low)
          fc.integer({ min: 500, max: 2000 }), // Initial bet amount
          fc.integer({ min: 501, max: 1000 }), // Raise amount (more than balance)
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INSUFFICIENT_BALANCE');
            }

            // Verify user balance unchanged
            const user = testSystem.getUser(userId);
            expect(user?.gpBalance).toBe(userBalance);

            // Verify bet amount unchanged
            const bet = testSystem.getBet(betId);
            expect(bet?.amount).toBe(betAmount);

            // Verify no transaction recorded
            const transactions = testSystem.getTransactionsByUser(userId);
            expect(transactions.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise succeeds when user has exactly sufficient balance', () => {
      /**
       * **Validates: Requirements 9.7**
       * 
       * For any raise attempt where user balance equals the additional amount, 
       * the system should accept the raise.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 500, max: 2000 }), // Initial bet amount
          fc.integer({ min: 100, max: 1000 }), // Raise amount
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, betAmount, raiseAmount, stage, driverId) => {
            const adjustedRaiseAmount = stage === 2 
              ? Math.max(raiseAmount, 100) 
              : Math.max(raiseAmount, 200);
            
            const userBalance = adjustedRaiseAmount; // Balance equals raise amount

            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, adjustedRaiseAmount);

            expect(result.success).toBe(true);
            if (result.success) {
              expect(result.newBalance).toBe(0); // All balance used
              expect(result.bet.amount).toBe(betAmount + adjustedRaiseAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise rejection does not affect user balance or bet amount', () => {
      /**
       * **Validates: Requirements 9.7**
       * 
       * When a raise is rejected due to insufficient balance, the user's 
       * balance and bet amount should remain unchanged.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 100, max: 500 }),
          fc.integer({ min: 500, max: 2000 }),
          fc.integer({ min: 501, max: 1000 }),
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const balanceBeforeRaise = testSystem.getUser(userId)?.gpBalance;
            const betAmountBeforeRaise = testSystem.getBet(betId)?.amount;

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);

            // Verify balance unchanged
            const balanceAfterRaise = testSystem.getUser(userId)?.gpBalance;
            expect(balanceAfterRaise).toBe(balanceBeforeRaise);

            // Verify bet amount unchanged
            const betAmountAfterRaise = testSystem.getBet(betId)?.amount;
            expect(betAmountAfterRaise).toBe(betAmountBeforeRaise);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Additional Raise Validation Properties', () => {
    test('raise is rejected when race is not active', () => {
      /**
       * Validates that raises are only allowed during active race weekends.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 5000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          fc.integer({ min: 100, max: 1000 }),
          fc.constantFrom('upcoming', 'completed') as fc.Arbitrary<'upcoming' | 'completed'>,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, raceStatus, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, raceStatus, 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('RACE_NOT_ACTIVE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise is rejected in Stage 1 or Stage 4', () => {
      /**
       * Validates that raises are only allowed in Stages 2 and 3.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 5000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          fc.integer({ min: 100, max: 1000 }),
          fc.constantFrom(1, 4) as fc.Arbitrary<1 | 4>,
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_BETTING_STAGE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('raise is rejected when bet is not active', () => {
      /**
       * Validates that only active bets can be raised.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 5000, max: 10000 }),
          fc.integer({ min: 500, max: 2000 }),
          fc.integer({ min: 100, max: 1000 }),
          driverIdArbitrary,
          (userId, raceId, betId, market, userBalance, betAmount, raiseAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);
            
            // Mark bet as folded
            const bet = testSystem.getBet(betId);
            if (bet) {
              bet.status = 'folded';
            }

            const result = testSystem.raiseBet(betId, raiseAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('BET_NOT_ACTIVE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
