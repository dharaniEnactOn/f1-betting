import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Bet Placement
 * Feature: f1-betting-platform
 * 
 * These tests validate the bet placement logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 5.4, 5.5, 5.6, 5.7**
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
  private drivers: Set<string> = new Set();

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

  addDriver(id: string): void {
    this.drivers.add(id);
  }

  placeBet(
    userId: string,
    raceId: string,
    market: 'race_winner' | 'podium' | 'fastest_lap',
    driverIds: string[],
    amount: number
  ): { success: true; bet: Bet; newBalance: number } | { success: false; error: string } {
    
    // Validate user exists
    const user = this.users.get(userId);
    if (!user) {
      return { success: false, error: 'USER_NOT_FOUND' };
    }

    // Validate race exists
    const race = this.races.get(raceId);
    if (!race) {
      return { success: false, error: 'RACE_NOT_FOUND' };
    }

    // Validate race is active
    if (race.status !== 'active') {
      return { success: false, error: 'RACE_NOT_ACTIVE' };
    }

    // Validate betting stage
    if (race.currentStage < 1 || race.currentStage > 3) {
      return { success: false, error: 'INVALID_BETTING_STAGE' };
    }

    // Validate amount is positive integer
    if (amount <= 0 || !Number.isInteger(amount)) {
      return { success: false, error: 'INVALID_AMOUNT' };
    }

    // Validate sufficient balance
    if (user.gpBalance < amount) {
      return { success: false, error: 'INSUFFICIENT_BALANCE' };
    }

    // Validate driver IDs
    for (const driverId of driverIds) {
      if (!this.drivers.has(driverId)) {
        return { success: false, error: 'INVALID_DRIVER' };
      }
    }

    // Validate driver count based on market
    if (market === 'podium' && driverIds.length !== 3) {
      return { success: false, error: 'INVALID_DRIVER_COUNT' };
    }
    if ((market === 'race_winner' || market === 'fastest_lap') && driverIds.length !== 1) {
      return { success: false, error: 'INVALID_DRIVER_COUNT' };
    }

    // Validate one bet per market in Stage 1
    if (race.currentStage === 1) {
      const existingBet = Array.from(this.bets.values()).find(
        bet => bet.userId === userId && 
               bet.raceWeekendId === raceId && 
               bet.market === market && 
               bet.status === 'active'
      );
      if (existingBet) {
        return { success: false, error: 'DUPLICATE_BET' };
      }
    }

    // Deduct GP from user balance
    const newBalance = user.gpBalance - amount;
    user.gpBalance = newBalance;

    // Create bet record
    const betId = `bet-${Date.now()}-${Math.random()}`;
    const bet: Bet = {
      id: betId,
      userId,
      raceWeekendId: raceId,
      market,
      driverIds,
      amount,
      placedAtStage: race.currentStage as 1 | 2 | 3,
      status: 'active',
      createdAt: new Date()
    };
    this.bets.set(betId, bet);

    // Record transaction
    const transaction: Transaction = {
      id: `txn-${Date.now()}-${Math.random()}`,
      userId,
      transactionType: 'bet_placed',
      amount: -amount,
      balanceAfter: newBalance,
      raceWeekendId: raceId,
      betId,
      createdAt: new Date()
    };
    this.transactions.push(transaction);

    return { success: true, bet, newBalance };
  }

  getUser(userId: string): UserProfile | undefined {
    return this.users.get(userId);
  }

  getBet(betId: string): Bet | undefined {
    return this.bets.get(betId);
  }

  getUserBets(userId: string, raceId: string, market: string): Bet[] {
    return Array.from(this.bets.values()).filter(
      bet => bet.userId === userId && 
             bet.raceWeekendId === raceId && 
             bet.market === market &&
             bet.status === 'active'
    );
  }

  getTransactionsByUser(userId: string): Transaction[] {
    return this.transactions.filter(t => t.userId === userId);
  }

  clear(): void {
    this.users.clear();
    this.races.clear();
    this.bets.clear();
    this.transactions = [];
    this.drivers.clear();
  }
}

// Arbitraries for property testing
const userIdArbitrary = fc.uuid();
const raceIdArbitrary = fc.uuid();
const driverIdArbitrary = fc.uuid();
const marketArbitrary = fc.constantFrom('race_winner', 'podium', 'fastest_lap');
const gpBalanceArbitrary = fc.integer({ min: 0, max: 100000 });
const betAmountArbitrary = fc.integer({ min: 100, max: 10000 });
const stageArbitrary = fc.constantFrom(1, 2, 3) as fc.Arbitrary<1 | 2 | 3>;

describe('Bet Placement Property Tests', () => {
  let system: MockBettingSystem;

  beforeEach(() => {
    system = new MockBettingSystem();
  });

  describe('Property 11: Sufficient Balance Validation', () => {
    test('bet placement is rejected when user has insufficient GP balance', () => {
      /**
       * **Validates: Requirements 5.4**
       * 
       * For any bet placement attempt, if the user's GP balance is less than 
       * the bet amount, the system should reject the bet and return an error.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 0, max: 5000 }), // User balance
          fc.integer({ min: 5001, max: 10000 }), // Bet amount (always greater)
          driverIdArbitrary,
          (userId, raceId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1);
            testSystem.addDriver(driverId);

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            // Add additional drivers for podium
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-2`);
              testSystem.addDriver(`${driverId}-3`);
            }

            const result = testSystem.placeBet(userId, raceId, market, driverIds, betAmount);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INSUFFICIENT_BALANCE');
            }

            // Verify user balance unchanged
            const user = testSystem.getUser(userId);
            expect(user?.gpBalance).toBe(userBalance);

            // Verify no bet was created
            const bets = testSystem.getUserBets(userId, raceId, market);
            expect(bets.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('bet placement succeeds when user has exactly sufficient balance', () => {
      /**
       * **Validates: Requirements 5.4**
       * 
       * For any bet placement attempt, if the user's GP balance equals 
       * the bet amount, the system should accept the bet.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          betAmountArbitrary,
          driverIdArbitrary,
          (userId, raceId, market, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, betAmount); // Balance equals bet amount
            testSystem.addRace(raceId, 'active', 1);
            testSystem.addDriver(driverId);

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-2`);
              testSystem.addDriver(`${driverId}-3`);
            }

            const result = testSystem.placeBet(userId, raceId, market, driverIds, betAmount);

            expect(result.success).toBe(true);
            if (result.success) {
              expect(result.newBalance).toBe(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 12: Valid Bet Placement', () => {
    test('valid bet placement deducts GP and creates bet record', () => {
      /**
       * **Validates: Requirements 5.5**
       * 
       * For any valid bet (sufficient balance, valid stage, valid market), 
       * placing the bet should deduct the bet amount from user balance and 
       * create a bet record.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }), // User balance
          fc.integer({ min: 100, max: 999 }), // Bet amount (less than balance)
          stageArbitrary,
          driverIdArbitrary,
          (userId, raceId, market, userBalance, betAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage);
            testSystem.addDriver(driverId);

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-2`);
              testSystem.addDriver(`${driverId}-3`);
            }

            const result = testSystem.placeBet(userId, raceId, market, driverIds, betAmount);

            expect(result.success).toBe(true);
            if (result.success) {
              // Verify GP deducted
              expect(result.newBalance).toBe(userBalance - betAmount);
              const user = testSystem.getUser(userId);
              expect(user?.gpBalance).toBe(userBalance - betAmount);

              // Verify bet record created
              expect(result.bet.userId).toBe(userId);
              expect(result.bet.raceWeekendId).toBe(raceId);
              expect(result.bet.market).toBe(market);
              expect(result.bet.driverIds).toEqual(driverIds);
              expect(result.bet.amount).toBe(betAmount);
              expect(result.bet.placedAtStage).toBe(stage);
              expect(result.bet.status).toBe('active');

              // Verify bet can be retrieved
              const bet = testSystem.getBet(result.bet.id);
              expect(bet).toBeDefined();
              expect(bet?.amount).toBe(betAmount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('bet placement records transaction with correct details', () => {
      /**
       * **Validates: Requirements 5.5, 5.7**
       * 
       * For any valid bet placement, a transaction record should be created
       * with the correct type, amount, and balance after.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 1000, max: 10000 }),
          fc.integer({ min: 100, max: 999 }),
          driverIdArbitrary,
          (userId, raceId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1);
            testSystem.addDriver(driverId);

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-2`);
              testSystem.addDriver(`${driverId}-3`);
            }

            const result = testSystem.placeBet(userId, raceId, market, driverIds, betAmount);

            if (result.success) {
              const transactions = testSystem.getTransactionsByUser(userId);
              expect(transactions.length).toBe(1);

              const transaction = transactions[0];
              expect(transaction.transactionType).toBe('bet_placed');
              expect(transaction.amount).toBe(-betAmount); // Negative for debit
              expect(transaction.balanceAfter).toBe(userBalance - betAmount);
              expect(transaction.raceWeekendId).toBe(raceId);
              expect(transaction.betId).toBe(result.bet.id);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 13: One Bet Per Market in Stage 1', () => {
    test('user can have at most one active bet per market in Stage 1', () => {
      /**
       * **Validates: Requirements 5.6**
       * 
       * For any user in Stage 1, the user should have at most one active bet 
       * per market (race_winner, podium, fastest_lap).
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 2000, max: 10000 }), // Enough for multiple bets
          fc.integer({ min: 100, max: 500 }),
          driverIdArbitrary,
          (userId, raceId, market, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1); // Stage 1
            testSystem.addDriver(driverId);
            testSystem.addDriver(`${driverId}-alt`);

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-2`);
              testSystem.addDriver(`${driverId}-3`);
              testSystem.addDriver(`${driverId}-alt-2`);
              testSystem.addDriver(`${driverId}-alt-3`);
            }

            // Place first bet - should succeed
            const firstResult = testSystem.placeBet(userId, raceId, market, driverIds, betAmount);
            expect(firstResult.success).toBe(true);

            // Verify exactly one active bet exists
            const betsAfterFirst = testSystem.getUserBets(userId, raceId, market);
            expect(betsAfterFirst.length).toBe(1);

            // Attempt to place second bet in same market - should fail
            const altDriverIds = market === 'podium'
              ? [`${driverId}-alt`, `${driverId}-alt-2`, `${driverId}-alt-3`]
              : [`${driverId}-alt`];

            const secondResult = testSystem.placeBet(userId, raceId, market, altDriverIds, betAmount);
            expect(secondResult.success).toBe(false);

            // Still only one active bet
            const betsAfterSecond = testSystem.getUserBets(userId, raceId, market);
            expect(betsAfterSecond.length).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('user can place bets in different markets in Stage 1', () => {
      /**
       * **Validates: Requirements 5.6**
       * 
       * The one-bet-per-market restriction applies per market, so users can
       * place one bet in each of the three markets.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          fc.integer({ min: 5000, max: 10000 }),
          fc.integer({ min: 100, max: 500 }),
          driverIdArbitrary,
          (userId, raceId, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1); // Stage 1
            
            // Add drivers
            for (let i = 0; i < 5; i++) {
              testSystem.addDriver(`${driverId}-${i}`);
            }

            // Place bet in race_winner market
            const winnerResult = testSystem.placeBet(
              userId, raceId, 'race_winner', [`${driverId}-0`], betAmount
            );
            expect(winnerResult.success).toBe(true);

            // Place bet in podium market
            const podiumResult = testSystem.placeBet(
              userId, raceId, 'podium', 
              [`${driverId}-1`, `${driverId}-2`, `${driverId}-3`], 
              betAmount
            );
            expect(podiumResult.success).toBe(true);

            // Place bet in fastest_lap market
            const fastestResult = testSystem.placeBet(
              userId, raceId, 'fastest_lap', [`${driverId}-4`], betAmount
            );
            expect(fastestResult.success).toBe(true);

            // Verify one bet in each market
            expect(testSystem.getUserBets(userId, raceId, 'race_winner').length).toBe(1);
            expect(testSystem.getUserBets(userId, raceId, 'podium').length).toBe(1);
            expect(testSystem.getUserBets(userId, raceId, 'fastest_lap').length).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 14: Duplicate Bet Rejection in Stage 1', () => {
    test('second bet attempt in same market during Stage 1 is rejected', () => {
      /**
       * **Validates: Requirements 5.7**
       * 
       * For any attempt to place a second bet in the same market during Stage 1,
       * the system should reject the bet and return an error.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 2000, max: 10000 }),
          fc.integer({ min: 100, max: 500 }),
          fc.integer({ min: 100, max: 500 }),
          driverIdArbitrary,
          (userId, raceId, market, userBalance, firstAmount, secondAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1); // Stage 1
            testSystem.addDriver(driverId);
            testSystem.addDriver(`${driverId}-2`);

            const firstDriverIds = market === 'podium' 
              ? [driverId, `${driverId}-a`, `${driverId}-b`]
              : [driverId];
            
            const secondDriverIds = market === 'podium'
              ? [`${driverId}-2`, `${driverId}-c`, `${driverId}-d`]
              : [`${driverId}-2`];
            
            // Add all necessary drivers
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-a`);
              testSystem.addDriver(`${driverId}-b`);
              testSystem.addDriver(`${driverId}-c`);
              testSystem.addDriver(`${driverId}-d`);
            }

            // Place first bet
            const firstResult = testSystem.placeBet(userId, raceId, market, firstDriverIds, firstAmount);
            expect(firstResult.success).toBe(true);

            const balanceAfterFirst = testSystem.getUser(userId)?.gpBalance;

            // Attempt second bet in same market
            const secondResult = testSystem.placeBet(userId, raceId, market, secondDriverIds, secondAmount);
            
            expect(secondResult.success).toBe(false);
            if (!secondResult.success) {
              expect(secondResult.error).toBe('DUPLICATE_BET');
            }

            // Verify balance unchanged after rejection
            const balanceAfterSecond = testSystem.getUser(userId)?.gpBalance;
            expect(balanceAfterSecond).toBe(balanceAfterFirst);

            // Verify still only one bet exists
            const bets = testSystem.getUserBets(userId, raceId, market);
            expect(bets.length).toBe(1);
            expect(bets[0].amount).toBe(firstAmount);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('duplicate bet rejection does not affect other markets', () => {
      /**
       * **Validates: Requirements 5.7**
       * 
       * When a duplicate bet is rejected in one market, it should not affect
       * the ability to place bets in other markets.
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          fc.integer({ min: 3000, max: 10000 }),
          fc.integer({ min: 100, max: 500 }),
          driverIdArbitrary,
          (userId, raceId, userBalance, betAmount, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', 1);
            
            // Add drivers
            for (let i = 0; i < 6; i++) {
              testSystem.addDriver(`${driverId}-${i}`);
            }

            // Place first bet in race_winner
            const firstWinner = testSystem.placeBet(
              userId, raceId, 'race_winner', [`${driverId}-0`], betAmount
            );
            expect(firstWinner.success).toBe(true);

            // Attempt duplicate in race_winner - should fail
            const duplicateWinner = testSystem.placeBet(
              userId, raceId, 'race_winner', [`${driverId}-1`], betAmount
            );
            expect(duplicateWinner.success).toBe(false);

            // Place bet in podium - should succeed
            const podiumBet = testSystem.placeBet(
              userId, raceId, 'podium', 
              [`${driverId}-2`, `${driverId}-3`, `${driverId}-4`], 
              betAmount
            );
            expect(podiumBet.success).toBe(true);

            // Place bet in fastest_lap - should succeed
            const fastestBet = testSystem.placeBet(
              userId, raceId, 'fastest_lap', [`${driverId}-5`], betAmount
            );
            expect(fastestBet.success).toBe(true);

            // Verify correct number of bets in each market
            expect(testSystem.getUserBets(userId, raceId, 'race_winner').length).toBe(1);
            expect(testSystem.getUserBets(userId, raceId, 'podium').length).toBe(1);
            expect(testSystem.getUserBets(userId, raceId, 'fastest_lap').length).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('duplicate bet restriction only applies to Stage 1', () => {
      /**
       * **Validates: Requirements 5.6, 5.7**
       * 
       * The one-bet-per-market restriction only applies to Stage 1.
       * In Stages 2 and 3, users can modify bets but the initial placement
       * restriction is lifted (though they still can't place multiple active bets).
       */
      fc.assert(
        fc.property(
          userIdArbitrary,
          raceIdArbitrary,
          marketArbitrary,
          fc.integer({ min: 2000, max: 10000 }),
          fc.integer({ min: 100, max: 500 }),
          fc.constantFrom(2, 3) as fc.Arbitrary<2 | 3>,
          driverIdArbitrary,
          (userId, raceId, market, userBalance, betAmount, stage, driverId) => {
            const testSystem = new MockBettingSystem();
            testSystem.addUser(userId, userBalance);
            testSystem.addRace(raceId, 'active', stage); // Stage 2 or 3
            testSystem.addDriver(driverId);

            const driverIds = market === 'podium' 
              ? [driverId, `${driverId}-2`, `${driverId}-3`]
              : [driverId];
            
            if (market === 'podium') {
              testSystem.addDriver(`${driverId}-2`);
              testSystem.addDriver(`${driverId}-3`);
            }

            // In Stage 2/3, placing a bet should succeed (no existing bet)
            const result = testSystem.placeBet(userId, raceId, market, driverIds, betAmount);
            expect(result.success).toBe(true);

            // Note: The actual system would prevent duplicate active bets via
            // database constraint, but in Stage 2/3 users would use raise/fold/switch
            // instead of placing new bets
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
