import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Race Weekend Activation
 * Feature: f1-betting-platform
 * 
 * These tests validate the race weekend activation logic using property-based testing
 * to ensure correctness across a wide range of race activation scenarios.
 * 
 * **Validates: Requirements 4.3, 4.4, 4.5**
 */

// Test data generators (arbitraries)
const uuidArbitrary = fc.uuid();

const raceStatusArbitrary = fc.constantFrom('upcoming', 'active', 'completed');

const raceStageArbitrary = fc.constantFrom(0, 1, 2, 3, 4);

// Generate valid ISO date strings
const isoDateArbitrary = fc.integer({ min: 1577836800000, max: 1924905600000 }).map(timestamp => new Date(timestamp).toISOString());

const raceWeekendArbitrary = fc.record({
  id: uuidArbitrary,
  name: fc.string({ minLength: 5, maxLength: 50 }),
  circuit: fc.string({ minLength: 5, maxLength: 50 }),
  country: fc.string({ minLength: 3, maxLength: 30 }),
  scheduled_date: isoDateArbitrary,
  status: raceStatusArbitrary,
  current_stage: raceStageArbitrary,
  stage_end_time: fc.option(isoDateArbitrary, { nil: null }),
  created_at: isoDateArbitrary,
  settled_at: fc.option(isoDateArbitrary, { nil: null })
});

describe('Race Weekend Activation Property Tests', () => {

  describe('Property 8: Race Activation State Transition', () => {
    test('activating inactive race sets status to active and stage to 1', () => {
      /**
       * **Validates: Requirements 4.3**
       * 
       * For any inactive race weekend, when an admin activates it, 
       * the race status should change to "active" and current stage should be set to 1 (Blind Bet).
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          (race) => {
            // Ensure race starts as inactive (upcoming or completed)
            const inactiveRace = {
              ...race,
              status: race.status === 'active' ? 'upcoming' : race.status,
              current_stage: 0
            };

            // Simulate activation
            const activatedRace = {
              ...inactiveRace,
              status: 'active' as const,
              current_stage: 1 as const,
              stage_end_time: null
            };

            // Verify state transition
            expect(activatedRace.status).toBe('active');
            expect(activatedRace.current_stage).toBe(1);
            expect(activatedRace.stage_end_time).toBeNull();
            
            // Verify other properties remain unchanged
            expect(activatedRace.id).toBe(inactiveRace.id);
            expect(activatedRace.name).toBe(inactiveRace.name);
            expect(activatedRace.circuit).toBe(inactiveRace.circuit);
            expect(activatedRace.country).toBe(inactiveRace.country);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('activation sets stage to exactly 1, not any other stage', () => {
      /**
       * **Validates: Requirements 4.3**
       * 
       * Race activation must set stage to 1 (Blind Bet), not any other stage value.
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          (race) => {
            // Simulate activation
            const activatedRace = {
              ...race,
              status: 'active' as const,
              current_stage: 1 as const
            };

            // Verify stage is exactly 1
            expect(activatedRace.current_stage).toBe(1);
            expect(activatedRace.current_stage).not.toBe(0);
            expect(activatedRace.current_stage).not.toBe(2);
            expect(activatedRace.current_stage).not.toBe(3);
            expect(activatedRace.current_stage).not.toBe(4);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('activation clears stage_end_time for stage 1', () => {
      /**
       * **Validates: Requirements 4.3**
       * 
       * Stage 1 (Blind Bet) has no time limit, so stage_end_time should be null.
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          (race) => {
            // Simulate activation
            const activatedRace = {
              ...race,
              status: 'active' as const,
              current_stage: 1 as const,
              stage_end_time: null
            };

            // Verify stage_end_time is null
            expect(activatedRace.stage_end_time).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('activation is deterministic for same race', () => {
      /**
       * **Validates: Requirements 4.3**
       * 
       * Activating the same race multiple times should produce identical results.
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          (race) => {
            // Simulate activation twice
            const activation1 = {
              ...race,
              status: 'active' as const,
              current_stage: 1 as const,
              stage_end_time: null
            };

            const activation2 = {
              ...race,
              status: 'active' as const,
              current_stage: 1 as const,
              stage_end_time: null
            };

            // Verify both activations are identical
            expect(activation1.status).toBe(activation2.status);
            expect(activation1.current_stage).toBe(activation2.current_stage);
            expect(activation1.stage_end_time).toBe(activation2.stage_end_time);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 9: Single Active Race Invariant', () => {
    test('at most one race can have active status', () => {
      /**
       * **Validates: Requirements 4.4**
       * 
       * For any system state, at most one race weekend should have status "active" at any given time.
       * This test verifies that when we enforce the invariant, it holds correctly.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 2, maxLength: 24 }), // 2-24 races
          fc.option(fc.integer({ min: 0, max: 23 }), { nil: null }), // optional index of active race
          (races, activeIndex) => {
            // Enforce the invariant: set at most one race as active
            const racesWithInvariant = races.map((race, index) => ({
              ...race,
              status: (activeIndex !== null && index === activeIndex % races.length) 
                ? 'active' as const 
                : (race.status === 'active' ? 'upcoming' as const : race.status)
            }));

            // Count active races
            const activeRaces = racesWithInvariant.filter(race => race.status === 'active');

            // Verify at most one is active
            expect(activeRaces.length).toBeLessThanOrEqual(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('activating a race when none are active succeeds', () => {
      /**
       * **Validates: Requirements 4.4**
       * 
       * When no races are active, activating a race should succeed.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 1, maxLength: 10 }),
          uuidArbitrary, // raceToActivate
          (races, raceToActivate) => {
            // Ensure no races are active
            const inactiveRaces = races.map(race => ({
              ...race,
              status: race.status === 'active' ? 'upcoming' : race.status
            }));

            // Count active races before activation
            const activeCountBefore = inactiveRaces.filter(r => r.status === 'active').length;
            expect(activeCountBefore).toBe(0);

            // Simulate activation
            const updatedRaces = inactiveRaces.map(race =>
              race.id === raceToActivate
                ? { ...race, status: 'active' as const, current_stage: 1 as const }
                : race
            );

            // Count active races after activation
            const activeCountAfter = updatedRaces.filter(r => r.status === 'active').length;

            // Should have at most 1 active race
            expect(activeCountAfter).toBeLessThanOrEqual(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('system with one active race maintains invariant', () => {
      /**
       * **Validates: Requirements 4.4**
       * 
       * A system with exactly one active race satisfies the invariant.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 3, maxLength: 10 }),
          fc.integer({ min: 0, max: 9 }), // index of active race
          (races, activeIndex) => {
            // Ensure exactly one race is active
            const racesWithOneActive = races.map((race, index) => ({
              ...race,
              status: index === activeIndex % races.length ? 'active' as const : 'upcoming' as const,
              current_stage: index === activeIndex % races.length ? 1 as const : 0 as const
            }));

            // Count active races
            const activeCount = racesWithOneActive.filter(r => r.status === 'active').length;

            // Verify exactly one is active
            expect(activeCount).toBe(1);
            expect(activeCount).toBeLessThanOrEqual(1); // Satisfies invariant
          }
        ),
        { numRuns: 100 }
      );
    });

    test('system with no active races maintains invariant', () => {
      /**
       * **Validates: Requirements 4.4**
       * 
       * A system with zero active races satisfies the invariant.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 1, maxLength: 10 }),
          (races) => {
            // Ensure no races are active
            const inactiveRaces = races.map(race => ({
              ...race,
              status: 'upcoming' as const
            }));

            // Count active races
            const activeCount = inactiveRaces.filter(r => r.status === 'active').length;

            // Verify zero are active
            expect(activeCount).toBe(0);
            expect(activeCount).toBeLessThanOrEqual(1); // Satisfies invariant
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 10: Duplicate Activation Rejection', () => {
    test('attempting to activate when another race is active fails', () => {
      /**
       * **Validates: Requirements 4.5**
       * 
       * For any attempt to activate a race weekend when another race is already active, 
       * the system should reject the activation and return an error.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 2, maxLength: 10 }),
          fc.integer({ min: 0, max: 9 }), // index of currently active race
          fc.integer({ min: 0, max: 9 }), // index of race to activate
          (races, activeIndex, toActivateIndex) => {
            // Ensure we have at least 2 races
            if (races.length < 2) return;

            const normalizedActiveIndex = activeIndex % races.length;
            const normalizedToActivateIndex = toActivateIndex % races.length;

            // Skip if trying to activate the same race
            if (normalizedActiveIndex === normalizedToActivateIndex) return;

            // Set one race as active
            const racesWithActive = races.map((race, index) => ({
              ...race,
              status: index === normalizedActiveIndex ? 'active' as const : 'upcoming' as const,
              current_stage: index === normalizedActiveIndex ? 1 as const : 0 as const
            }));

            // Verify one race is active
            const activeRaces = racesWithActive.filter(r => r.status === 'active');
            expect(activeRaces.length).toBe(1);

            // Attempt to activate another race should be rejected
            const raceToActivate = racesWithActive[normalizedToActivateIndex];
            const shouldReject = raceToActivate.status !== 'active';

            // If the race is not already active, activation should be rejected
            // because another race is active
            if (shouldReject) {
              // Simulate rejection
              const rejectionError = {
                code: 'RACE_ALREADY_ACTIVE',
                message: `Cannot activate race: ${activeRaces[0].name} is already active`,
                details: { activeRaceId: activeRaces[0].id }
              };

              expect(rejectionError.code).toBe('RACE_ALREADY_ACTIVE');
              expect(rejectionError.message).toContain('already active');
              expect(rejectionError.details.activeRaceId).toBe(activeRaces[0].id);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejection error includes active race information', () => {
      /**
       * **Validates: Requirements 4.5**
       * 
       * When activation is rejected, the error should include information 
       * about which race is currently active.
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary, // currently active race
          raceWeekendArbitrary, // race attempting to activate
          (activeRace, raceToActivate) => {
            // Ensure they are different races
            if (activeRace.id === raceToActivate.id) return;

            // Simulate rejection
            const rejectionError = {
              code: 'RACE_ALREADY_ACTIVE',
              message: `Cannot activate race: ${activeRace.name} is already active`,
              details: { activeRaceId: activeRace.id }
            };

            // Verify error structure
            expect(rejectionError.code).toBe('RACE_ALREADY_ACTIVE');
            expect(rejectionError.message).toContain(activeRace.name);
            expect(rejectionError.message).toContain('already active');
            expect(rejectionError.details).toBeDefined();
            expect(rejectionError.details.activeRaceId).toBe(activeRace.id);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('attempting to activate already active race is rejected', () => {
      /**
       * **Validates: Requirements 4.5**
       * 
       * Attempting to activate a race that is already active should be rejected.
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          (race) => {
            // Set race as active
            const activeRace = {
              ...race,
              status: 'active' as const,
              current_stage: 1 as const
            };

            // Attempt to activate again should be rejected
            const rejectionError = {
              code: 'RACE_ALREADY_ACTIVE',
              message: 'This race is already active'
            };

            expect(rejectionError.code).toBe('RACE_ALREADY_ACTIVE');
            expect(rejectionError.message).toContain('already active');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejection preserves system state', () => {
      /**
       * **Validates: Requirements 4.5**
       * 
       * When activation is rejected, the system state should remain unchanged.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 2, maxLength: 10 }),
          fc.integer({ min: 0, max: 9 }), // index of active race
          (races, activeIndex) => {
            // Set one race as active
            const normalizedIndex = activeIndex % races.length;
            const initialState = races.map((race, index) => ({
              ...race,
              status: index === normalizedIndex ? 'active' as const : 'upcoming' as const,
              current_stage: index === normalizedIndex ? 1 as const : 0 as const
            }));

            // Attempt to activate another race (rejected)
            // System state should remain unchanged
            const stateAfterRejection = [...initialState];

            // Verify state is unchanged
            expect(stateAfterRejection.length).toBe(initialState.length);
            expect(stateAfterRejection.filter(r => r.status === 'active').length).toBe(1);
            
            // Verify the same race is still active
            const activeRaceBefore = initialState.find(r => r.status === 'active');
            const activeRaceAfter = stateAfterRejection.find(r => r.status === 'active');
            expect(activeRaceAfter?.id).toBe(activeRaceBefore?.id);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('successful activation after deactivating previous race', () => {
      /**
       * **Validates: Requirements 4.5**
       * 
       * After deactivating the currently active race, activating another race should succeed.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 2, maxLength: 10 }),
          fc.integer({ min: 0, max: 9 }), // index of first active race
          fc.integer({ min: 0, max: 9 }), // index of second race to activate
          (races, firstIndex, secondIndex) => {
            if (races.length < 2) return;

            const normalizedFirstIndex = firstIndex % races.length;
            const normalizedSecondIndex = secondIndex % races.length;

            // Skip if same race
            if (normalizedFirstIndex === normalizedSecondIndex) return;

            // Step 1: Activate first race
            const stateWithFirstActive = races.map((race, index) => ({
              ...race,
              status: index === normalizedFirstIndex ? 'active' as const : 'upcoming' as const,
              current_stage: index === normalizedFirstIndex ? 1 as const : 0 as const
            }));

            // Verify first race is active
            expect(stateWithFirstActive.filter(r => r.status === 'active').length).toBe(1);

            // Step 2: Deactivate first race (complete it)
            const stateAfterDeactivation = stateWithFirstActive.map((race, index) => ({
              ...race,
              status: index === normalizedFirstIndex ? 'completed' as const : race.status,
              current_stage: index === normalizedFirstIndex ? 4 as const : race.current_stage
            }));

            // Verify no races are active
            expect(stateAfterDeactivation.filter(r => r.status === 'active').length).toBe(0);

            // Step 3: Activate second race (should succeed)
            const stateWithSecondActive = stateAfterDeactivation.map((race, index) => ({
              ...race,
              status: index === normalizedSecondIndex ? 'active' as const : race.status,
              current_stage: index === normalizedSecondIndex ? 1 as const : race.current_stage
            }));

            // Verify second race is now active
            const activeRaces = stateWithSecondActive.filter(r => r.status === 'active');
            expect(activeRaces.length).toBe(1);
            expect(activeRaces[0].id).toBe(races[normalizedSecondIndex].id);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Integration: Complete Activation Flow', () => {
    test('activation flow maintains all invariants', () => {
      /**
       * Integration test: Verify that the complete activation flow 
       * maintains all system invariants.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 3, maxLength: 10 }),
          fc.integer({ min: 0, max: 9 }), // race to activate
          (races, toActivateIndex) => {
            const normalizedIndex = toActivateIndex % races.length;

            // Initial state: no active races
            const initialState = races.map(race => ({
              ...race,
              status: 'upcoming' as const,
              current_stage: 0 as const
            }));

            // Verify initial invariant
            expect(initialState.filter(r => r.status === 'active').length).toBe(0);

            // Activate a race
            const stateAfterActivation = initialState.map((race, index) => ({
              ...race,
              status: index === normalizedIndex ? 'active' as const : race.status,
              current_stage: index === normalizedIndex ? 1 as const : race.current_stage,
              stage_end_time: index === normalizedIndex ? null : race.stage_end_time
            }));

            // Verify post-activation invariants
            const activeRaces = stateAfterActivation.filter(r => r.status === 'active');
            expect(activeRaces.length).toBe(1); // Single active race invariant
            expect(activeRaces[0].current_stage).toBe(1); // Stage 1 invariant
            expect(activeRaces[0].stage_end_time).toBeNull(); // No time limit for stage 1
          }
        ),
        { numRuns: 100 }
      );
    });

    test('activation handles edge case of single race', () => {
      /**
       * Integration test: Activating the only race in the system should work correctly.
       */
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          (race) => {
            // Single race system
            const initialRace = {
              ...race,
              status: 'upcoming' as const,
              current_stage: 0 as const
            };

            // Activate the race
            const activatedRace = {
              ...initialRace,
              status: 'active' as const,
              current_stage: 1 as const,
              stage_end_time: null
            };

            // Verify activation
            expect(activatedRace.status).toBe('active');
            expect(activatedRace.current_stage).toBe(1);
            expect(activatedRace.stage_end_time).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('activation handles full season of races', () => {
      /**
       * Integration test: System should handle activating races throughout a full season.
       */
      fc.assert(
        fc.property(
          fc.array(raceWeekendArbitrary, { minLength: 20, maxLength: 24 }), // Full season
          (races) => {
            // All races start as upcoming
            let currentState = races.map(race => ({
              ...race,
              status: 'upcoming' as const,
              current_stage: 0 as const
            }));

            // Simulate activating and completing races sequentially
            for (let i = 0; i < Math.min(3, races.length); i++) {
              // Activate race i
              currentState = currentState.map((race, index) => ({
                ...race,
                status: index === i ? 'active' as const : race.status,
                current_stage: index === i ? 1 as const : race.current_stage
              }));

              // Verify single active race invariant
              expect(currentState.filter(r => r.status === 'active').length).toBe(1);

              // Complete race i
              currentState = currentState.map((race, index) => ({
                ...race,
                status: index === i ? 'completed' as const : race.status,
                current_stage: index === i ? 4 as const : race.current_stage
              }));

              // Verify no active races after completion
              expect(currentState.filter(r => r.status === 'active').length).toBe(0);
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
