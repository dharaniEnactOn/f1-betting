import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Switch Bet Operation
 * Feature: f1-betting-platform
 * 
 * These tests validate the switch bet logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 11.3, 11.4, 11.5, 11.6, 11.7**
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

  switchBet(
    betId: string,
    newDriverIds: string[]
  ): { success: true; newBet: Bet; originalAmount: number; newAmount: number; feePercentage: number } | { success: false; error: string } {
    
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

    // Validate betting stage allows switches (Stage 2 or 3)
    if (race.currentStage < 2 || race.currentStage > 3) {
      return { success: false, error: 'INVALID_BETTING_STAGE' };
    }

    // Validate new driver selection is different
    const oldDriverIdsSet = new Set(bet.driverIds);
    const newDriverIdsSet = new Set(newDriverIds);
    const isSameSelection = bet.driverIds.length === newDriverIds.length &&
      bet.driverIds.every(id => newDriverIdsSet.has(id));

    if (isSameSelection) {
      return { success: false, error: 'SAME_DRIVER_SELECTION' };
    }

    const currentStage = race.currentStage;

    // Calculate new bet amount based on stage (85% Stage 2, 75% Stage 3)
    const transferPercentage = currentStage === 2 ? 0.85 : 0.75;
    const newBetAmount = Math.floor(bet.amount * transferPercentage);
    const feePercentage = currentStage === 2 ? 15 : 25;

    // Mark old bet as folded
    bet.status = 'folded';
    bet.updatedAt = new Date();

    // Create new bet with reduced amount
    const newBet: Bet = {
      id: `bet-${Date.now()}-${Math.random()}`,
      userId: bet.userId,
      raceWeekendId: bet.raceWeekendId,
      market: bet.market,
      driverIds: newDriverIds,
      amount: newBetAmount,
      placedAtStage: currentStage as 1 | 2 | 3,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.bets.set(newBet.id, newBet);

    // Record transaction
    const transaction: Transaction = {
      id: `txn-${Date.now()}-${Math.random()}`,
      userId: bet.userId,
      transactionType: 'switch',
      amount: 0, // No net change to balance
      balanceAfter: user.gpBalance,
      raceWeekendId: bet.raceWeekendId,
      betId: newBet.id,
      createdAt: new Date()
    };
    this.transactions.push(transaction);

    return { 
      success: true, 
      newBet,
      originalAmount: bet.amount,
      newAmount: newBetAmount,
      feePercentage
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
const stageArbitrary = fc.constantFrom(2, 3) as fc.Arbitrary<2 | 3>;

describe('Switch Bet Property Tests', () => {
  let system: MockBettingSystem;

  beforeEach(() => {
    system = new MockBettingSystem();
  });

  describe('Property 36: Switch Fee Stage 2', () => {
    test('switch in Stage 2 transfers 85% of bet amount (15% fee)', () => {
      /**
       * **Validates: Requirements 11.3, 11.7**
       * 
       * For any switch action in Stage 2, the new bet amount should equal 85% 
       * of the original bet amount (rounded down to nearest integer).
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
          fc.uuid(), // New driver ID
          (userId, raceId, betId, market, userBalance, betAmount, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2); // Stage 2
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(true);
            if (result.success) {
              // Verify new bet amount is exactly 85% rounded down
              const expectedAmount = Math.floor(betAmount * 0.85);
              expect(result.newAmount).toBe(expectedAmount);
              expect(result.newBet.amount).toBe(expectedAmount);
              
              // Verify fee percentage is 15%
              expect(result.feePercentage).toBe(15);
              
              // Verify original amount is preserved
              expect(result.originalAmount).toBe(betAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch amount rounds down to nearest integer in Stage 2', () => {
      /**
       * **Validates: Requirements 11.7**
       * 
       * New bet amounts should always be rounded down to the nearest integer,
       * ensuring no fractional GP is transferred.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 101, max: 5000 }).filter(n => (n * 0.85) % 1 !== 0), // Amounts that produce decimals
          driverIdArbitrary,
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            if (result.success) {
              // Verify new amount is an integer
              expect(Number.isInteger(result.newAmount)).toBe(true);
              
              // Verify new amount is floor of 85%
              expect(result.newAmount).toBe(Math.floor(betAmount * 0.85));
              
              // Verify new amount is not ceiling
              expect(result.newAmount).not.toBe(Math.ceil(betAmount * 0.85));
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 37: Switch Fee Stage 3', () => {
    test('switch in Stage 3 transfers 75% of bet amount (25% fee)', () => {
      /**
       * **Validates: Requirements 11.4, 11.7**
       * 
       * For any switch action in Stage 3, the new bet amount should equal 75% 
       * of the original bet amount (rounded down to nearest integer).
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
          fc.uuid(), // New driver ID
          (userId, raceId, betId, market, userBalance, betAmount, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 3); // Stage 3
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(true);
            if (result.success) {
              // Verify new bet amount is exactly 75% rounded down
              const expectedAmount = Math.floor(betAmount * 0.75);
              expect(result.newAmount).toBe(expectedAmount);
              expect(result.newBet.amount).toBe(expectedAmount);
              
              // Verify fee percentage is 25%
              expect(result.feePercentage).toBe(25);
              
              // Verify original amount is preserved
              expect(result.originalAmount).toBe(betAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch amount rounds down to nearest integer in Stage 3', () => {
      /**
       * **Validates: Requirements 11.7**
       * 
       * New bet amounts should always be rounded down to the nearest integer,
       * ensuring no fractional GP is transferred.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          betIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 101, max: 5000 }).filter(n => (n * 0.75) % 1 !== 0), // Amounts that produce decimals
          driverIdArbitrary,
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 3);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            if (result.success) {
              // Verify new amount is an integer
              expect(Number.isInteger(result.newAmount)).toBe(true);
              
              // Verify new amount is floor of 75%
              expect(result.newAmount).toBe(Math.floor(betAmount * 0.75));
              
              // Verify new amount is not ceiling
              expect(result.newAmount).not.toBe(Math.ceil(betAmount * 0.75));
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 3 fee is higher than Stage 2 fee', () => {
      /**
       * **Validates: Requirements 11.3, 11.4**
       * 
       * Stage 3 should have a higher switch fee (25%) compared to Stage 2 (15%),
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, oldDriverId, newDriverId) => {
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            // Test Stage 2
            const testSystem2 = new MockBettingSystem();
            testSystem2.addUser(userId, userBalance);
            testSystem2.addRace(raceId, 'active', 2);
            testSystem2.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);
            const result2 = testSystem2.switchBet(betId, newDriverIds);

            // Test Stage 3
            const testSystem3 = new MockBettingSystem();
            testSystem3.addUser(userId, userBalance);
            testSystem3.addRace(raceId, 'active', 3);
            testSystem3.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);
            const result3 = testSystem3.switchBet(betId, newDriverIds);

            if (result2.success && result3.success) {
              // Stage 3 new bet amount should be less than Stage 2
              expect(result3.newAmount).toBeLessThan(result2.newAmount);
              
              // Stage 3 fee should be higher than Stage 2 fee
              expect(result3.feePercentage).toBeGreaterThan(result2.feePercentage);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 38: Switch Operation', () => {
    test('valid switch removes old bet, creates new bet with reduced amount, and records transaction', () => {
      /**
       * **Validates: Requirements 11.5, 11.6**
       * 
       * For any valid switch, the system should remove the original bet, create 
       * a new bet with the calculated reduced amount, and record a transaction.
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, stage, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(true);
            if (result.success) {
              const expectedAmount = Math.floor(betAmount * (stage === 2 ? 0.85 : 0.75));
              
              // Verify old bet marked as folded
              const oldBet = testSystem.getBet(betId);
              expect(oldBet?.status).toBe('folded');

              // Verify new bet created with correct details
              expect(result.newBet.userId).toBe(userId);
              expect(result.newBet.raceWeekendId).toBe(raceId);
              expect(result.newBet.market).toBe(market);
              expect(result.newBet.driverIds).toEqual(newDriverIds);
              expect(result.newBet.amount).toBe(expectedAmount);
              expect(result.newBet.status).toBe('active');
              expect(result.newBet.placedAtStage).toBe(stage);

              // Verify transaction recorded
              const transactions = testSystem.getTransactionsByUser(userId);
              expect(transactions.length).toBe(1);

              const transaction = transactions[0];
              expect(transaction.transactionType).toBe('switch');
              expect(transaction.amount).toBe(0); // No net change to balance
              expect(transaction.balanceAfter).toBe(userBalance);
              expect(transaction.raceWeekendId).toBe(raceId);
              expect(transaction.betId).toBe(result.newBet.id);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch transaction records correct details', () => {
      /**
       * **Validates: Requirements 11.6**
       * 
       * The transaction record should contain all necessary details about the
       * switch operation for audit and history purposes.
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, stage, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            if (result.success) {
              const transactions = testSystem.getTransactionsByUser(userId);
              expect(transactions.length).toBe(1);

              const transaction = transactions[0];
              
              // Verify all required fields are present
              expect(transaction.id).toBeDefined();
              expect(transaction.userId).toBe(userId);
              expect(transaction.transactionType).toBe('switch');
              expect(transaction.amount).toBe(0); // No net balance change
              expect(transaction.balanceAfter).toBe(userBalance);
              expect(transaction.raceWeekendId).toBe(raceId);
              expect(transaction.betId).toBe(result.newBet.id);
              expect(transaction.createdAt).toBeInstanceOf(Date);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch preserves market type', () => {
      /**
       * **Validates: Requirements 11.5**
       * 
       * When switching, the new bet should be in the same market as the original bet.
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, stage, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            if (result.success) {
              expect(result.newBet.market).toBe(market);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Additional Switch Validation Properties', () => {
    test('switch is rejected when bet is not active', () => {
      /**
       * Validates that only active bets can be switched.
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 2);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);
            
            // Mark bet as settled
            const bet = testSystem.getBet(betId);
            if (bet) {
              bet.status = 'settled';
            }

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('BET_NOT_ACTIVE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch is rejected when race is not active', () => {
      /**
       * Validates that switches are only allowed during active race weekends.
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, raceStatus, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, raceStatus, 2);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('RACE_NOT_ACTIVE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch is rejected in Stage 1 or Stage 4', () => {
      /**
       * Validates that switches are only allowed in Stages 2 and 3.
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, stage, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_BETTING_STAGE');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch is rejected when new driver selection is same as old', () => {
      /**
       * Validates that the new driver selection must be different from the old one.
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

            // Try to switch to same drivers
            const result = testSystem.switchBet(betId, driverIds);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('SAME_DRIVER_SELECTION');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('switch rejection does not affect bet status or create transaction', () => {
      /**
       * When a switch is rejected, the bet status should remain unchanged
       * and no transaction should be recorded.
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
            testSystem.addRace(raceId, 'active', 1); // Stage 1 - switches not allowed
            
            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            const newDriverIds = market === 'podium'
              ? [`${driverId}-new`, `${driverId}-new-2`, `${driverId}-new-3`]
              : [`${driverId}-new`];
            
            testSystem.addBet(betId, userId, raceId, market, driverIds, betAmount, 1);

            const betStatusBeforeSwitch = testSystem.getBet(betId)?.status;
            const betAmountBeforeSwitch = testSystem.getBet(betId)?.amount;

            const result = testSystem.switchBet(betId, newDriverIds);

            expect(result.success).toBe(false);

            // Verify bet status unchanged
            const betStatusAfterSwitch = testSystem.getBet(betId)?.status;
            expect(betStatusAfterSwitch).toBe(betStatusBeforeSwitch);
            expect(betStatusAfterSwitch).toBe('active');

            // Verify bet amount unchanged
            const betAmountAfterSwitch = testSystem.getBet(betId)?.amount;
            expect(betAmountAfterSwitch).toBe(betAmountBeforeSwitch);

            // Verify no transaction recorded
            const transactions = testSystem.getTransactionsByUser(userId);
            expect(transactions.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('user balance remains unchanged after switch', () => {
      /**
       * **Validates: Requirements 11.5**
       * 
       * Switch operation should not affect user's GP balance directly
       * (the fee is implicit in the reduced bet amount).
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
          fc.uuid(),
          (userId, raceId, betId, market, userBalance, betAmount, stage, oldDriverId, newDriverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            
            const oldDriverIds = market === 'podium' 
              ? [oldDriverId, `${oldDriverId}-2`, `${oldDriverId}-3`]
              : [oldDriverId];
            
            const newDriverIds = market === 'podium'
              ? [newDriverId, `${newDriverId}-2`, `${newDriverId}-3`]
              : [newDriverId];
            
            testSystem.addBet(betId, userId, raceId, market, oldDriverIds, betAmount, 1);

            const balanceBeforeSwitch = testSystem.getUser(userId)?.gpBalance;

            const result = testSystem.switchBet(betId, newDriverIds);

            if (result.success) {
              const balanceAfterSwitch = testSystem.getUser(userId)?.gpBalance;
              expect(balanceAfterSwitch).toBe(balanceBeforeSwitch);
              expect(balanceAfterSwitch).toBe(userBalance);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
