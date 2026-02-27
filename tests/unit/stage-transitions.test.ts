/**
 * Unit tests for stage transition utilities
 * 
 * These tests focus on the pure functions that don't require database access.
 * Integration tests with database are in tests/api/ directory.
 */

import { describe, it, expect } from 'vitest';
import {
  isValidTransition,
  getNextStage,
  getStageDuration,
  getTransitionByTrigger,
  BettingStage
} from '../../api/lib/stage-transitions';

describe('Stage Transitions - Pure Functions', () => {
  describe('isValidTransition', () => {
    it('should allow valid stage transitions', () => {
      expect(isValidTransition(BettingStage.INACTIVE, BettingStage.BLIND_BET)).toBe(true);
      expect(isValidTransition(BettingStage.BLIND_BET, BettingStage.POST_PRACTICE)).toBe(true);
      expect(isValidTransition(BettingStage.POST_PRACTICE, BettingStage.POST_QUALIFYING)).toBe(true);
      expect(isValidTransition(BettingStage.POST_QUALIFYING, BettingStage.RACE_COMPLETE)).toBe(true);
    });

    it('should reject invalid stage transitions (skipping stages)', () => {
      // Can't skip stages
      expect(isValidTransition(BettingStage.INACTIVE, BettingStage.POST_PRACTICE)).toBe(false);
      expect(isValidTransition(BettingStage.BLIND_BET, BettingStage.POST_QUALIFYING)).toBe(false);
      expect(isValidTransition(BettingStage.INACTIVE, BettingStage.RACE_COMPLETE)).toBe(false);
    });

    it('should reject backwards stage transitions', () => {
      // Can't go backwards
      expect(isValidTransition(BettingStage.POST_PRACTICE, BettingStage.BLIND_BET)).toBe(false);
      expect(isValidTransition(BettingStage.RACE_COMPLETE, BettingStage.POST_QUALIFYING)).toBe(false);
      expect(isValidTransition(BettingStage.POST_QUALIFYING, BettingStage.INACTIVE)).toBe(false);
    });

    it('should reject same-stage transitions', () => {
      expect(isValidTransition(BettingStage.INACTIVE, BettingStage.INACTIVE)).toBe(false);
      expect(isValidTransition(BettingStage.BLIND_BET, BettingStage.BLIND_BET)).toBe(false);
      expect(isValidTransition(BettingStage.POST_PRACTICE, BettingStage.POST_PRACTICE)).toBe(false);
    });
  });

  describe('getNextStage', () => {
    it('should return the next stage in sequence', () => {
      expect(getNextStage(BettingStage.INACTIVE)).toBe(BettingStage.BLIND_BET);
      expect(getNextStage(BettingStage.BLIND_BET)).toBe(BettingStage.POST_PRACTICE);
      expect(getNextStage(BettingStage.POST_PRACTICE)).toBe(BettingStage.POST_QUALIFYING);
      expect(getNextStage(BettingStage.POST_QUALIFYING)).toBe(BettingStage.RACE_COMPLETE);
    });

    it('should return null for final stage', () => {
      expect(getNextStage(BettingStage.RACE_COMPLETE)).toBe(null);
    });
  });

  describe('getStageDuration', () => {
    it('should return 24 hours (in milliseconds) for POST_PRACTICE stage', () => {
      const duration = getStageDuration(BettingStage.POST_PRACTICE);
      expect(duration).toBe(24 * 60 * 60 * 1000); // 24 hours in milliseconds
      expect(duration).toBe(86400000);
    });

    it('should return undefined for BLIND_BET stage (indefinite)', () => {
      expect(getStageDuration(BettingStage.BLIND_BET)).toBeUndefined();
    });

    it('should return undefined for POST_QUALIFYING stage (indefinite)', () => {
      expect(getStageDuration(BettingStage.POST_QUALIFYING)).toBeUndefined();
    });

    it('should return undefined for RACE_COMPLETE stage (indefinite)', () => {
      expect(getStageDuration(BettingStage.RACE_COMPLETE)).toBeUndefined();
    });

    it('should return undefined for INACTIVE stage (no duration)', () => {
      expect(getStageDuration(BettingStage.INACTIVE)).toBeUndefined();
    });
  });

  describe('getTransitionByTrigger', () => {
    it('should return correct transition for admin_activate trigger', () => {
      const transition = getTransitionByTrigger('admin_activate');
      expect(transition).toBeDefined();
      expect(transition?.from).toBe(BettingStage.INACTIVE);
      expect(transition?.to).toBe(BettingStage.BLIND_BET);
      expect(transition?.duration).toBeUndefined();
    });

    it('should return correct transition for practice_complete trigger', () => {
      const transition = getTransitionByTrigger('practice_complete');
      expect(transition).toBeDefined();
      expect(transition?.from).toBe(BettingStage.BLIND_BET);
      expect(transition?.to).toBe(BettingStage.POST_PRACTICE);
      expect(transition?.duration).toBe(24 * 60 * 60 * 1000);
    });

    it('should return correct transition for qualifying_complete trigger', () => {
      const transition = getTransitionByTrigger('qualifying_complete');
      expect(transition).toBeDefined();
      expect(transition?.from).toBe(BettingStage.POST_PRACTICE);
      expect(transition?.to).toBe(BettingStage.POST_QUALIFYING);
      expect(transition?.duration).toBeUndefined();
    });

    it('should return correct transition for race_start trigger', () => {
      const transition = getTransitionByTrigger('race_start');
      expect(transition).toBeDefined();
      expect(transition?.from).toBe(BettingStage.POST_QUALIFYING);
      expect(transition?.to).toBe(BettingStage.RACE_COMPLETE);
      expect(transition?.duration).toBeUndefined();
    });

    it('should return undefined for invalid trigger', () => {
      const transition = getTransitionByTrigger('invalid_trigger' as any);
      expect(transition).toBeUndefined();
    });
  });

  describe('BettingStage enum', () => {
    it('should have correct numeric values', () => {
      expect(BettingStage.INACTIVE).toBe(0);
      expect(BettingStage.BLIND_BET).toBe(1);
      expect(BettingStage.POST_PRACTICE).toBe(2);
      expect(BettingStage.POST_QUALIFYING).toBe(3);
      expect(BettingStage.RACE_COMPLETE).toBe(4);
    });
  });

  describe('Stage transition sequence validation', () => {
    it('should enforce strict sequential progression', () => {
      // Valid sequence: 0 -> 1 -> 2 -> 3 -> 4
      const stages = [
        BettingStage.INACTIVE,
        BettingStage.BLIND_BET,
        BettingStage.POST_PRACTICE,
        BettingStage.POST_QUALIFYING,
        BettingStage.RACE_COMPLETE
      ];

      // Test each valid transition in sequence
      for (let i = 0; i < stages.length - 1; i++) {
        expect(isValidTransition(stages[i], stages[i + 1])).toBe(true);
      }

      // Test that skipping any stage is invalid
      for (let i = 0; i < stages.length - 2; i++) {
        for (let j = i + 2; j < stages.length; j++) {
          expect(isValidTransition(stages[i], stages[j])).toBe(false);
        }
      }
    });
  });
});
