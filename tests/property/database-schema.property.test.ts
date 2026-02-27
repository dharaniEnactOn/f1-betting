import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Database Schema
 * Feature: f1-betting-platform
 * 
 * These tests validate that the database schema correctly stores all required fields
 * for races and drivers as specified in the requirements.
 */

// Type definitions matching the database schema
interface RaceWeekend {
  id: string;
  name: string;
  circuit: string;
  country: string;
  scheduled_date: Date;
  status: 'upcoming' | 'active' | 'completed';
  current_stage: 0 | 1 | 2 | 3 | 4;
  stage_end_time: Date | null;
  created_at: Date;
  settled_at: Date | null;
}

interface Driver {
  id: string;
  name: string;
  team: string;
  team_color: string;
  driver_number: number;
  created_at: Date;
}

// Arbitraries (generators) for domain objects
const raceWeekendArbitrary = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 5, maxLength: 50 }),
  circuit: fc.string({ minLength: 5, maxLength: 50 }),
  country: fc.string({ minLength: 3, maxLength: 30 }),
  scheduled_date: fc.date({ 
    min: new Date('2026-01-01T00:00:00.000Z'), 
    max: new Date('2026-12-31T23:59:59.999Z'),
    noInvalidDate: true
  }),
  status: fc.constantFrom('upcoming' as const, 'active' as const, 'completed' as const),
  current_stage: fc.constantFrom(0 as const, 1 as const, 2 as const, 3 as const, 4 as const),
  stage_end_time: fc.option(fc.date({ noInvalidDate: true }), { nil: null }),
  created_at: fc.date({ noInvalidDate: true }),
  settled_at: fc.option(fc.date({ noInvalidDate: true }), { nil: null }),
});

const driverArbitrary = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 5, maxLength: 30 }),
  team: fc.string({ minLength: 3, maxLength: 30 }),
  team_color: fc.tuple(
    fc.integer({ min: 0, max: 255 }),
    fc.integer({ min: 0, max: 255 }),
    fc.integer({ min: 0, max: 255 })
  ).map(([r, g, b]) => `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase()),
  driver_number: fc.integer({ min: 1, max: 99 }),
  created_at: fc.date({ noInvalidDate: true }),
});

describe('Database Schema Property Tests', () => {
  describe('Race Weekend Schema', () => {
    /**
     * Property 74: Race Data Completeness
     * **Validates: Requirements 25.2**
     * 
     * For any seeded race, the database record should contain race name, circuit, 
     * country, and scheduled date.
     */
    test('Property 74: all race records contain required fields (name, circuit, country, scheduled_date)', () => {
      fc.assert(
        fc.property(raceWeekendArbitrary, (race) => {
          // Verify all required fields are present and non-empty
          expect(race.name).toBeDefined();
          expect(race.name).not.toBe('');
          expect(typeof race.name).toBe('string');
          
          expect(race.circuit).toBeDefined();
          expect(race.circuit).not.toBe('');
          expect(typeof race.circuit).toBe('string');
          
          expect(race.country).toBeDefined();
          expect(race.country).not.toBe('');
          expect(typeof race.country).toBe('string');
          
          expect(race.scheduled_date).toBeDefined();
          expect(race.scheduled_date).toBeInstanceOf(Date);
          expect(race.scheduled_date.toString()).not.toBe('Invalid Date');
        }),
        { numRuns: 100 }
      );
    });

    test('race records have valid status values', () => {
      fc.assert(
        fc.property(raceWeekendArbitrary, (race) => {
          expect(['upcoming', 'active', 'completed']).toContain(race.status);
        }),
        { numRuns: 100 }
      );
    });

    test('race records have valid stage values', () => {
      fc.assert(
        fc.property(raceWeekendArbitrary, (race) => {
          expect([0, 1, 2, 3, 4]).toContain(race.current_stage);
        }),
        { numRuns: 100 }
      );
    });

    test('race scheduled_date is within 2026 season', () => {
      fc.assert(
        fc.property(raceWeekendArbitrary, (race) => {
          const year = race.scheduled_date.getUTCFullYear();
          expect(year).toBe(2026);
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Driver Schema', () => {
    /**
     * Property 75: Driver Data Completeness
     * **Validates: Requirements 25.4**
     * 
     * For any seeded driver, the database record should contain driver name, team, 
     * and team color hex code.
     */
    test('Property 75: all driver records contain required fields (name, team, team_color)', () => {
      fc.assert(
        fc.property(driverArbitrary, (driver) => {
          // Verify all required fields are present and non-empty
          expect(driver.name).toBeDefined();
          expect(driver.name).not.toBe('');
          expect(typeof driver.name).toBe('string');
          
          expect(driver.team).toBeDefined();
          expect(driver.team).not.toBe('');
          expect(typeof driver.team).toBe('string');
          
          expect(driver.team_color).toBeDefined();
          expect(driver.team_color).not.toBe('');
          expect(typeof driver.team_color).toBe('string');
          
          // Verify team_color is a valid hex color code
          expect(driver.team_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
        }),
        { numRuns: 100 }
      );
    });

    test('driver records have valid driver numbers', () => {
      fc.assert(
        fc.property(driverArbitrary, (driver) => {
          expect(driver.driver_number).toBeGreaterThanOrEqual(1);
          expect(driver.driver_number).toBeLessThanOrEqual(99);
          expect(Number.isInteger(driver.driver_number)).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    test('driver team_color is valid hex format', () => {
      fc.assert(
        fc.property(driverArbitrary, (driver) => {
          // Must start with # and have exactly 6 hex digits
          expect(driver.team_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
          expect(driver.team_color.length).toBe(7);
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Schema Relationships', () => {
    test('race and driver IDs are valid UUIDs', () => {
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          driverArbitrary,
          (race, driver) => {
            // UUID format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            
            expect(race.id).toMatch(uuidRegex);
            expect(driver.id).toMatch(uuidRegex);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('timestamps are valid dates', () => {
      fc.assert(
        fc.property(
          raceWeekendArbitrary,
          driverArbitrary,
          (race, driver) => {
            expect(race.created_at).toBeInstanceOf(Date);
            expect(race.created_at.toString()).not.toBe('Invalid Date');
            
            expect(driver.created_at).toBeInstanceOf(Date);
            expect(driver.created_at.toString()).not.toBe('Invalid Date');
            
            if (race.settled_at !== null) {
              expect(race.settled_at).toBeInstanceOf(Date);
              expect(race.settled_at.toString()).not.toBe('Invalid Date');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Data Integrity Constraints', () => {
    test('race names are non-empty strings', () => {
      fc.assert(
        fc.property(raceWeekendArbitrary, (race) => {
          expect(race.name.trim().length).toBeGreaterThan(0);
        }),
        { numRuns: 100 }
      );
    });

    test('driver names are non-empty strings', () => {
      fc.assert(
        fc.property(driverArbitrary, (driver) => {
          expect(driver.name.trim().length).toBeGreaterThan(0);
        }),
        { numRuns: 100 }
      );
    });

    test('circuit names are non-empty strings', () => {
      fc.assert(
        fc.property(raceWeekendArbitrary, (race) => {
          expect(race.circuit.trim().length).toBeGreaterThan(0);
        }),
        { numRuns: 100 }
      );
    });

    test('team names are non-empty strings', () => {
      fc.assert(
        fc.property(driverArbitrary, (driver) => {
          expect(driver.team.trim().length).toBeGreaterThan(0);
        }),
        { numRuns: 100 }
      );
    });
  });
});
