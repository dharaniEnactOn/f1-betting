import { describe, test, expect } from 'vitest';
import fc from 'fast-check';
import {
  isValidTransition,
  getNextStage,
  getStageDuration,
  getTransitionByTrigger,
  BettingStage,
  type StageTransitionTrigger
} from '../../api/lib/stage-transitions.js';

/**
 * Property-Based Tests for Stage Transitions
 * Feature: f1-betting-platform
 * 
 * These tests validate the stage transition logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 8.1, 8.3, 12.1, 12.4**
 */

describe('Stage Transitions Property Tests', () => {
  describe('Property 21: Practice Complete Transition', () => {
    test('practice_complete trigger always transitions from Stage 1 to Stage 2', () => {
      /**
       * **Validates: Requirements 8.1, 8.3**
       * 
       * For any race weekend in Stage 1, when practice sessions complete,
       * the system should transition to Stage 2 and reveal odds to all users.
       */
      fc.assert(
        fc.property(
          fc.constant('practice_complete' as StageTransitionTrigger),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            // Verify transition exists
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify it transitions from Stage 1 to Stage 2
              expect(transition.from).toBe(BettingStage.BLIND_BET);
              expect(transition.to).toBe(BettingStage.POST_PRACTICE);
              expect(transition.trigger).toBe('practice_complete');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('practice_complete transition sets 24-hour duration', () => {
      /**
       * **Validates: Requirements 8.1**
       * 
       * When transitioning to Stage 2 (POST_PRACTICE), the system should
       * set a 24-hour countdown timer for the stage duration.
       */
      fc.assert(
        fc.property(
          fc.constant('practice_complete' as StageTransitionTrigger),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify 24-hour duration (in milliseconds)
              const expectedDuration = 24 * 60 * 60 * 1000; // 86400000 ms
              expect(transition.duration).toBe(expectedDuration);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 1 to Stage 2 is the only valid transition from Stage 1', () => {
      /**
       * **Validates: Requirements 8.1**
       * 
       * Stage 1 (BLIND_BET) should only be able to transition to Stage 2 (POST_PRACTICE).
       * No other transitions from Stage 1 should be valid.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (targetStage) => {
            const isValid = isValidTransition(BettingStage.BLIND_BET, targetStage);
            
            // Only Stage 2 (POST_PRACTICE) should be valid
            if (targetStage === BettingStage.POST_PRACTICE) {
              expect(isValid).toBe(true);
            } else {
              expect(isValid).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('practice_complete is the only trigger for Stage 1 to Stage 2 transition', () => {
      /**
       * **Validates: Requirements 8.1**
       * 
       * The transition from Stage 1 to Stage 2 should only be triggered by
       * the 'practice_complete' event, not by any other trigger.
       */
      fc.assert(
        fc.property(
          fc.constantFrom<StageTransitionTrigger>(
            'admin_activate',
            'practice_complete',
            'qualifying_complete',
            'race_start'
          ),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            if (transition && 
                transition.from === BettingStage.BLIND_BET && 
                transition.to === BettingStage.POST_PRACTICE) {
              // Only practice_complete should match this transition
              expect(trigger).toBe('practice_complete');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('POST_PRACTICE stage duration is always 24 hours', () => {
      /**
       * **Validates: Requirements 8.1**
       * 
       * The POST_PRACTICE stage should always have a fixed duration of 24 hours,
       * regardless of when it's queried.
       */
      fc.assert(
        fc.property(
          fc.constant(BettingStage.POST_PRACTICE),
          (stage) => {
            const duration = getStageDuration(stage);
            
            // Verify 24-hour duration
            expect(duration).toBe(24 * 60 * 60 * 1000);
            expect(duration).toBe(86400000);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 1 cannot transition backwards or skip stages', () => {
      /**
       * **Validates: Requirements 8.1**
       * 
       * Stage 1 should not be able to transition backwards to Stage 0,
       * or skip ahead to Stage 3 or Stage 4.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (invalidTarget) => {
            const isValid = isValidTransition(BettingStage.BLIND_BET, invalidTarget);
            
            // All these transitions should be invalid
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 25: Qualifying Complete Transition', () => {
    test('qualifying_complete trigger always transitions from Stage 2 to Stage 3', () => {
      /**
       * **Validates: Requirements 12.1**
       * 
       * For any race weekend in Stage 2, when qualifying completes,
       * the system should transition to Stage 3.
       */
      fc.assert(
        fc.property(
          fc.constant('qualifying_complete' as StageTransitionTrigger),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            // Verify transition exists
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify it transitions from Stage 2 to Stage 3
              expect(transition.from).toBe(BettingStage.POST_PRACTICE);
              expect(transition.to).toBe(BettingStage.POST_QUALIFYING);
              expect(transition.trigger).toBe('qualifying_complete');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('qualifying_complete transition has indefinite duration', () => {
      /**
       * **Validates: Requirements 12.1**
       * 
       * When transitioning to Stage 3 (POST_QUALIFYING), the duration should
       * be indefinite (undefined) as it lasts until race start time.
       */
      fc.assert(
        fc.property(
          fc.constant('qualifying_complete' as StageTransitionTrigger),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify duration is undefined (indefinite)
              expect(transition.duration).toBeUndefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 2 to Stage 3 is the only valid transition from Stage 2', () => {
      /**
       * **Validates: Requirements 12.1**
       * 
       * Stage 2 (POST_PRACTICE) should only be able to transition to Stage 3 (POST_QUALIFYING).
       * No other transitions from Stage 2 should be valid.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (targetStage) => {
            const isValid = isValidTransition(BettingStage.POST_PRACTICE, targetStage);
            
            // Only Stage 3 (POST_QUALIFYING) should be valid
            if (targetStage === BettingStage.POST_QUALIFYING) {
              expect(isValid).toBe(true);
            } else {
              expect(isValid).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('qualifying_complete is the only trigger for Stage 2 to Stage 3 transition', () => {
      /**
       * **Validates: Requirements 12.1**
       * 
       * The transition from Stage 2 to Stage 3 should only be triggered by
       * the 'qualifying_complete' event, not by any other trigger.
       */
      fc.assert(
        fc.property(
          fc.constantFrom<StageTransitionTrigger>(
            'admin_activate',
            'practice_complete',
            'qualifying_complete',
            'race_start'
          ),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            if (transition && 
                transition.from === BettingStage.POST_PRACTICE && 
                transition.to === BettingStage.POST_QUALIFYING) {
              // Only qualifying_complete should match this transition
              expect(trigger).toBe('qualifying_complete');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('POST_QUALIFYING stage has no fixed duration', () => {
      /**
       * **Validates: Requirements 12.1**
       * 
       * The POST_QUALIFYING stage should have an indefinite duration
       * (undefined) as it lasts until the race start time.
       */
      fc.assert(
        fc.property(
          fc.constant(BettingStage.POST_QUALIFYING),
          (stage) => {
            const duration = getStageDuration(stage);
            
            // Verify duration is undefined
            expect(duration).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 2 cannot transition backwards or skip stages', () => {
      /**
       * **Validates: Requirements 12.1**
       * 
       * Stage 2 should not be able to transition backwards to Stage 0 or Stage 1,
       * or skip ahead to Stage 4.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.RACE_COMPLETE
          ),
          (invalidTarget) => {
            const isValid = isValidTransition(BettingStage.POST_PRACTICE, invalidTarget);
            
            // All these transitions should be invalid
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 27: Race Start Transition', () => {
    test('race_start trigger always transitions from Stage 3 to Stage 4', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * For any race weekend in Stage 3, when race start time is reached,
       * the system should disable all bet modifications and transition to Stage 4.
       */
      fc.assert(
        fc.property(
          fc.constant('race_start' as StageTransitionTrigger),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            // Verify transition exists
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify it transitions from Stage 3 to Stage 4
              expect(transition.from).toBe(BettingStage.POST_QUALIFYING);
              expect(transition.to).toBe(BettingStage.RACE_COMPLETE);
              expect(transition.trigger).toBe('race_start');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('race_start transition has indefinite duration', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * When transitioning to Stage 4 (RACE_COMPLETE), the duration should
       * be indefinite (undefined) as it lasts until settlement completes.
       */
      fc.assert(
        fc.property(
          fc.constant('race_start' as StageTransitionTrigger),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify duration is undefined (indefinite)
              expect(transition.duration).toBeUndefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 3 to Stage 4 is the only valid transition from Stage 3', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * Stage 3 (POST_QUALIFYING) should only be able to transition to Stage 4 (RACE_COMPLETE).
       * No other transitions from Stage 3 should be valid.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (targetStage) => {
            const isValid = isValidTransition(BettingStage.POST_QUALIFYING, targetStage);
            
            // Only Stage 4 (RACE_COMPLETE) should be valid
            if (targetStage === BettingStage.RACE_COMPLETE) {
              expect(isValid).toBe(true);
            } else {
              expect(isValid).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('race_start is the only trigger for Stage 3 to Stage 4 transition', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * The transition from Stage 3 to Stage 4 should only be triggered by
       * the 'race_start' event, not by any other trigger.
       */
      fc.assert(
        fc.property(
          fc.constantFrom<StageTransitionTrigger>(
            'admin_activate',
            'practice_complete',
            'qualifying_complete',
            'race_start'
          ),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            if (transition && 
                transition.from === BettingStage.POST_QUALIFYING && 
                transition.to === BettingStage.RACE_COMPLETE) {
              // Only race_start should match this transition
              expect(trigger).toBe('race_start');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('RACE_COMPLETE stage has no fixed duration', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * The RACE_COMPLETE stage should have an indefinite duration
       * (undefined) as it lasts until settlement is complete.
       */
      fc.assert(
        fc.property(
          fc.constant(BettingStage.RACE_COMPLETE),
          (stage) => {
            const duration = getStageDuration(stage);
            
            // Verify duration is undefined
            expect(duration).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 3 cannot transition backwards or skip stages', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * Stage 3 should not be able to transition backwards to any previous stage.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE
          ),
          (invalidTarget) => {
            const isValid = isValidTransition(BettingStage.POST_QUALIFYING, invalidTarget);
            
            // All these transitions should be invalid
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Stage 4 has no valid outgoing transitions', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * Stage 4 (RACE_COMPLETE) is the final stage and should have no
       * valid transitions to any other stage.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (targetStage) => {
            const isValid = isValidTransition(BettingStage.RACE_COMPLETE, targetStage);
            
            // No transitions from Stage 4 should be valid
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('getNextStage returns null for RACE_COMPLETE stage', () => {
      /**
       * **Validates: Requirements 12.4**
       * 
       * The RACE_COMPLETE stage is the final stage, so getNextStage
       * should return null indicating no further progression.
       */
      fc.assert(
        fc.property(
          fc.constant(BettingStage.RACE_COMPLETE),
          (stage) => {
            const nextStage = getNextStage(stage);
            
            // Verify no next stage exists
            expect(nextStage).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('General Stage Transition Properties', () => {
    test('stage transitions form a strict sequential progression', () => {
      /**
       * **Validates: Requirements 8.1, 12.1, 12.4**
       * 
       * The stage progression should be strictly sequential: 0 -> 1 -> 2 -> 3 -> 4.
       * No stage should be skippable.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING
          ),
          (currentStage) => {
            const nextStage = getNextStage(currentStage);
            
            // Verify next stage is exactly one more than current
            expect(nextStage).not.toBeNull();
            if (nextStage !== null) {
              expect(nextStage).toBe(currentStage + 1);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('each stage has exactly one valid outgoing transition (except final stage)', () => {
      /**
       * **Validates: Requirements 8.1, 12.1, 12.4**
       * 
       * Each stage (except RACE_COMPLETE) should have exactly one valid
       * outgoing transition to the next stage.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING
          ),
          (currentStage) => {
            const allStages = [
              BettingStage.INACTIVE,
              BettingStage.BLIND_BET,
              BettingStage.POST_PRACTICE,
              BettingStage.POST_QUALIFYING,
              BettingStage.RACE_COMPLETE
            ];
            
            // Count valid transitions
            const validTransitions = allStages.filter(targetStage =>
              isValidTransition(currentStage, targetStage)
            );
            
            // Should have exactly one valid transition
            expect(validTransitions.length).toBe(1);
            
            // The valid transition should be to the next stage
            const nextStage = getNextStage(currentStage);
            expect(validTransitions[0]).toBe(nextStage);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('no stage can transition to itself', () => {
      /**
       * **Validates: Requirements 8.1, 12.1, 12.4**
       * 
       * Same-stage transitions should not be allowed for any stage.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (stage) => {
            const isValid = isValidTransition(stage, stage);
            
            // Same-stage transition should always be invalid
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('no backwards transitions are allowed', () => {
      /**
       * **Validates: Requirements 8.1, 12.1, 12.4**
       * 
       * Once a stage is passed, the system should not allow transitioning
       * back to any previous stage.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING
          ),
          (currentStage, targetStage) => {
            // Only test backwards transitions
            fc.pre(targetStage < currentStage);
            
            const isValid = isValidTransition(currentStage, targetStage);
            
            // Backwards transition should always be invalid
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('each trigger corresponds to exactly one transition', () => {
      /**
       * **Validates: Requirements 8.1, 12.1, 12.4**
       * 
       * Each trigger should map to exactly one stage transition configuration.
       */
      fc.assert(
        fc.property(
          fc.constantFrom<StageTransitionTrigger>(
            'admin_activate',
            'practice_complete',
            'qualifying_complete',
            'race_start'
          ),
          (trigger) => {
            const transition = getTransitionByTrigger(trigger);
            
            // Every trigger should have a transition
            expect(transition).toBeDefined();
            
            if (transition) {
              // Verify the trigger matches
              expect(transition.trigger).toBe(trigger);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('only POST_PRACTICE stage has a fixed duration', () => {
      /**
       * **Validates: Requirements 8.1, 12.1, 12.4**
       * 
       * Among all stages, only POST_PRACTICE should have a fixed duration (24 hours).
       * All other stages should have indefinite duration.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            BettingStage.INACTIVE,
            BettingStage.BLIND_BET,
            BettingStage.POST_PRACTICE,
            BettingStage.POST_QUALIFYING,
            BettingStage.RACE_COMPLETE
          ),
          (stage) => {
            const duration = getStageDuration(stage);
            
            if (stage === BettingStage.POST_PRACTICE) {
              // POST_PRACTICE should have 24-hour duration
              expect(duration).toBe(24 * 60 * 60 * 1000);
            } else {
              // All other stages should have undefined duration
              expect(duration).toBeUndefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
