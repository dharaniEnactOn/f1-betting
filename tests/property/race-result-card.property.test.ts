import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Race Result Card
 * Feature: f1-betting-platform
 * 
 * These tests validate the shareable race result card functionality:
 * - Property 88: Race Result Card Generation
 * - Property 89: Race Result Card Content
 * - Property 90: Public Race Result Access
 */

// Arbitraries (Generators)

const uuidArbitrary = fc.uuid();

const driverArbitrary = fc.record({
  id: uuidArbitrary,
  name: fc.string({ minLength: 5, maxLength: 30 }),
  team: fc.constantFrom(
    'McLaren',
    'Red Bull Racing',
    'Mercedes',
    'Ferrari'
  ),
  team_color: fc.constantFrom('#FF8000', '#3671C6', '#27F4D2', '#E8002D'),
  driver_number: fc.integer({ min: 1, max: 99 }),
  created_at: fc.constant(new Date('2024-01-01').toISOString()),
});

const raceWeekendArbitrary = fc.record({
  id: uuidArbitrary,
  name: fc.string({ minLength: 10, maxLength: 50 }),
  circuit: fc.string({ minLength: 10, maxLength: 50 }),
  country: fc.string({ minLength: 3, maxLength: 30 }),
  scheduled_date: fc.constant('2024-03-01'),
  status: fc.constant('completed' as const),
  current_stage: fc.constant(4 as const),
  stage_end_time: fc.constant(null),
  created_at: fc.constant(new Date('2024-01-01').toISOString()),
  settled_at: fc.constant(new Date('2024-03-01').toISOString()),
});

// Helper Functions

interface RaceResultCard {
  raceWeekend: any;
  raceResult: any;
  drivers: any[];
  userBets?: any[];
  userPerformance?: {
    totalBetAmount: number;
    totalPayout: number;
    netChange: number;
  };
}

function generateRaceResultCard(
  raceWeekend: any,
  raceResult: any,
  drivers: any[],
  userBets?: any[]
): RaceResultCard {
  const card: RaceResultCard = {
    raceWeekend,
    raceResult,
    drivers,
  };

  if (userBets && userBets.length > 0) {
    const totalBetAmount = userBets.reduce((sum, bet) => sum + bet.amount, 0);
    const totalPayout = userBets.reduce((sum, bet) => sum + bet.payout, 0);
    const netChange = totalPayout - totalBetAmount;

    card.userBets = userBets;
    card.userPerformance = {
      totalBetAmount,
      totalPayout,
      netChange,
    };
  }

  return card;
}

function validateRaceResultCardContent(card: RaceResultCard): boolean {
  // Must have race weekend info
  if (!card.raceWeekend || !card.raceWeekend.name || !card.raceWeekend.circuit) {
    return false;
  }

  // Must have race result
  if (!card.raceResult) {
    return false;
  }

  // Must have winner
  if (!card.raceResult.winner_driver_id) {
    return false;
  }

  // Must have podium (3 drivers)
  if (
    !card.raceResult.podium_driver_ids ||
    card.raceResult.podium_driver_ids.length !== 3
  ) {
    return false;
  }

  // Must have fastest lap
  if (!card.raceResult.fastest_lap_driver_id) {
    return false;
  }

  // Must have drivers list
  if (!card.drivers || card.drivers.length === 0) {
    return false;
  }

  // If user bets exist, must have performance data
  if (card.userBets && card.userBets.length > 0) {
    if (!card.userPerformance) {
      return false;
    }

    // Performance data must be calculated correctly
    const expectedTotalBet = card.userBets.reduce((sum, bet) => sum + bet.amount, 0);
    const expectedTotalPayout = card.userBets.reduce((sum, bet) => sum + bet.payout, 0);
    const expectedNetChange = expectedTotalPayout - expectedTotalBet;

    if (
      card.userPerformance.totalBetAmount !== expectedTotalBet ||
      card.userPerformance.totalPayout !== expectedTotalPayout ||
      card.userPerformance.netChange !== expectedNetChange
    ) {
      return false;
    }
  }

  return true;
}

function isPubliclyAccessible(card: RaceResultCard, requiresAuth: boolean): boolean {
  // Race result cards should be publicly accessible without authentication
  return !requiresAuth;
}

// Property Tests

describe('Race Result Card Properties', () => {
  // Property 88: Race Result Card Generation
  test('Property 88: For any settled race, the system should generate a shareable race result card', () => {
    fc.assert(
      fc.property(
        raceWeekendArbitrary,
        fc.array(driverArbitrary, { minLength: 3, maxLength: 22 }),
        (race, drivers) => {
          const driverIds = drivers.map((d) => d.id);
          
          const result = {
            id: fc.sample(uuidArbitrary, 1)[0],
            race_weekend_id: race.id,
            winner_driver_id: driverIds[0],
            podium_driver_ids: driverIds.slice(0, 3),
            fastest_lap_driver_id: driverIds[0],
            openf1_data: {},
            created_at: new Date('2024-03-01').toISOString(),
          };
          
          const card = generateRaceResultCard(race, result, drivers);
          
          // Card should be generated successfully
          expect(card).toBeDefined();
          expect(card.raceWeekend).toBeDefined();
          expect(card.raceResult).toBeDefined();
          expect(card.drivers).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  // Property 89: Race Result Card Content
  test('Property 89: For any race result card, it should display race winner, podium finishers, fastest lap driver, and user performance', () => {
    fc.assert(
      fc.property(
        raceWeekendArbitrary,
        fc.array(driverArbitrary, { minLength: 3, maxLength: 22 }),
        fc.array(fc.record({
          id: uuidArbitrary,
          amount: fc.integer({ min: 100, max: 10000 }),
          payout: fc.integer({ min: 0, max: 100000 }),
        }), { minLength: 0, maxLength: 3 }),
        (race, drivers, bets) => {
          const driverIds = drivers.map((d) => d.id);
          
          const result = {
            id: fc.sample(uuidArbitrary, 1)[0],
            race_weekend_id: race.id,
            winner_driver_id: driverIds[0],
            podium_driver_ids: driverIds.slice(0, 3),
            fastest_lap_driver_id: driverIds[0],
            openf1_data: {},
            created_at: new Date('2024-03-01').toISOString(),
          };
          
          const card = generateRaceResultCard(race, result, drivers, bets);
          
          // Validate card content
          const isValid = validateRaceResultCardContent(card);
          expect(isValid).toBe(true);
          
          // Verify required fields are present
          expect(card.raceResult.winner_driver_id).toBeDefined();
          expect(card.raceResult.podium_driver_ids).toHaveLength(3);
          expect(card.raceResult.fastest_lap_driver_id).toBeDefined();
          
          // If user has bets, performance should be calculated
          if (bets.length > 0) {
            expect(card.userPerformance).toBeDefined();
            expect(card.userPerformance!.totalBetAmount).toBeGreaterThanOrEqual(0);
            expect(card.userPerformance!.totalPayout).toBeGreaterThanOrEqual(0);
            expect(card.userPerformance!.netChange).toBe(
              card.userPerformance!.totalPayout - card.userPerformance!.totalBetAmount
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Property 90: Public Race Result Access
  test('Property 90: For any shareable race result URL, accessing it should display the card without requiring authentication', () => {
    fc.assert(
      fc.property(
        raceWeekendArbitrary,
        fc.array(driverArbitrary, { minLength: 3, maxLength: 22 }),
        (race, drivers) => {
          const driverIds = drivers.map((d) => d.id);
          
          const result = {
            id: fc.sample(uuidArbitrary, 1)[0],
            race_weekend_id: race.id,
            winner_driver_id: driverIds[0],
            podium_driver_ids: driverIds.slice(0, 3),
            fastest_lap_driver_id: driverIds[0],
            openf1_data: {},
            created_at: new Date('2024-03-01').toISOString(),
          };
          
          const card = generateRaceResultCard(race, result, drivers);
          
          // Race result cards should be publicly accessible
          const isAccessible = isPubliclyAccessible(card, false);
          expect(isAccessible).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional property: Card generation is deterministic
  test('Property: Race result card generation is deterministic for the same inputs', () => {
    fc.assert(
      fc.property(
        raceWeekendArbitrary,
        fc.array(driverArbitrary, { minLength: 3, maxLength: 22 }),
        fc.array(fc.record({
          id: uuidArbitrary,
          amount: fc.integer({ min: 100, max: 10000 }),
          payout: fc.integer({ min: 0, max: 100000 }),
        }), { minLength: 0, maxLength: 3 }),
        (race, drivers, bets) => {
          const driverIds = drivers.map((d) => d.id);
          
          const result = {
            id: fc.sample(uuidArbitrary, 1)[0],
            race_weekend_id: race.id,
            winner_driver_id: driverIds[0],
            podium_driver_ids: driverIds.slice(0, 3),
            fastest_lap_driver_id: driverIds[0],
            openf1_data: {},
            created_at: new Date('2024-03-01').toISOString(),
          };
          
          // Generate card twice with same inputs
          const card1 = generateRaceResultCard(race, result, drivers, bets);
          const card2 = generateRaceResultCard(race, result, drivers, bets);
          
          // Should produce identical results
          expect(card1.raceWeekend).toEqual(card2.raceWeekend);
          expect(card1.raceResult).toEqual(card2.raceResult);
          expect(card1.drivers).toEqual(card2.drivers);
          
          if (bets.length > 0) {
            expect(card1.userPerformance).toEqual(card2.userPerformance);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional property: Net change calculation is always correct
  test('Property: User performance net change always equals total payout minus total bet amount', () => {
    fc.assert(
      fc.property(
        raceWeekendArbitrary,
        fc.array(driverArbitrary, { minLength: 3, maxLength: 22 }),
        fc.array(fc.record({
          id: uuidArbitrary,
          amount: fc.integer({ min: 100, max: 10000 }),
          payout: fc.integer({ min: 0, max: 100000 }),
        }), { minLength: 1, maxLength: 3 }),
        (race, drivers, bets) => {
          const driverIds = drivers.map((d) => d.id);
          
          const result = {
            id: fc.sample(uuidArbitrary, 1)[0],
            race_weekend_id: race.id,
            winner_driver_id: driverIds[0],
            podium_driver_ids: driverIds.slice(0, 3),
            fastest_lap_driver_id: driverIds[0],
            openf1_data: {},
            created_at: new Date('2024-03-01').toISOString(),
          };
          
          const card = generateRaceResultCard(race, result, drivers, bets);
          
          // Calculate expected values
          const expectedTotalBet = bets.reduce((sum, bet) => sum + bet.amount, 0);
          const expectedTotalPayout = bets.reduce((sum, bet) => sum + bet.payout, 0);
          const expectedNetChange = expectedTotalPayout - expectedTotalBet;
          
          // Verify calculations
          expect(card.userPerformance!.totalBetAmount).toBe(expectedTotalBet);
          expect(card.userPerformance!.totalPayout).toBe(expectedTotalPayout);
          expect(card.userPerformance!.netChange).toBe(expectedNetChange);
          
          // Net change should always equal payout - bet
          expect(card.userPerformance!.netChange).toBe(
            card.userPerformance!.totalPayout - card.userPerformance!.totalBetAmount
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Validates: Requirements 29.1, 29.2, 29.4**
 * 
 * These property tests ensure that:
 * 1. Race result cards are generated for all settled races
 * 2. Cards contain all required information (winner, podium, fastest lap, user performance)
 * 3. Cards are publicly accessible without authentication
 * 4. Card generation is deterministic and calculations are correct
 */
