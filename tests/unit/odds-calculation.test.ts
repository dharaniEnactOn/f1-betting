/**
 * Unit tests for odds calculation utility
 * 
 * Tests the core odds calculation logic to ensure it correctly implements
 * the parimutuel formula: odds = totalPool / totalOnDriver
 */

import { describe, it, expect } from 'vitest';
import { calculateDriverOdds } from '../../api/lib/odds.js';

describe('Odds Calculation Utility', () => {
  describe('calculateDriverOdds', () => {
    it('should calculate correct odds when bets are placed on driver', () => {
      // Total pool: 10000 GP, Total on driver: 2500 GP
      // Expected odds: 10000 / 2500 = 4.0
      const odds = calculateDriverOdds(10000, 2500);
      expect(odds).toBe(4.0);
    });

    it('should return null when no bets are placed on driver', () => {
      // Total pool: 10000 GP, Total on driver: 0 GP
      // Expected odds: null (not infinity or 0)
      const odds = calculateDriverOdds(10000, 0);
      expect(odds).toBeNull();
    });

    it('should return null when total on driver is negative', () => {
      // Edge case: negative value should return null
      const odds = calculateDriverOdds(10000, -100);
      expect(odds).toBeNull();
    });

    it('should calculate odds correctly with small amounts', () => {
      // Total pool: 100 GP, Total on driver: 50 GP
      // Expected odds: 100 / 50 = 2.0
      const odds = calculateDriverOdds(100, 50);
      expect(odds).toBe(2.0);
    });

    it('should calculate odds correctly with large amounts', () => {
      // Total pool: 1000000 GP, Total on driver: 250000 GP
      // Expected odds: 1000000 / 250000 = 4.0
      const odds = calculateDriverOdds(1000000, 250000);
      expect(odds).toBe(4.0);
    });

    it('should calculate odds correctly when all bets are on one driver', () => {
      // Total pool: 10000 GP, Total on driver: 10000 GP
      // Expected odds: 10000 / 10000 = 1.0
      const odds = calculateDriverOdds(10000, 10000);
      expect(odds).toBe(1.0);
    });

    it('should calculate fractional odds correctly', () => {
      // Total pool: 10000 GP, Total on driver: 3333 GP
      // Expected odds: 10000 / 3333 ≈ 3.0003
      const odds = calculateDriverOdds(10000, 3333);
      expect(odds).toBeCloseTo(3.0003, 4);
    });

    it('should handle zero total pool', () => {
      // Total pool: 0 GP, Total on driver: 0 GP
      // Expected odds: null (division by zero)
      const odds = calculateDriverOdds(0, 0);
      expect(odds).toBeNull();
    });

    it('should calculate high odds when few bets on driver', () => {
      // Total pool: 10000 GP, Total on driver: 100 GP
      // Expected odds: 10000 / 100 = 100.0
      const odds = calculateDriverOdds(10000, 100);
      expect(odds).toBe(100.0);
    });

    it('should calculate low odds when many bets on driver', () => {
      // Total pool: 10000 GP, Total on driver: 9000 GP
      // Expected odds: 10000 / 9000 ≈ 1.111
      const odds = calculateDriverOdds(10000, 9000);
      expect(odds).toBeCloseTo(1.111, 3);
    });
  });
});
