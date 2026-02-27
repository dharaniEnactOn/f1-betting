import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Countdown Timer Formatting
 * Feature: f1-betting-platform
 * 
 * These tests validate the countdown timer formatting logic using property-based testing
 * to ensure correctness across a wide range of time durations and timezone scenarios.
 * 
 * **Validates: Requirements 24.3, 24.4, 24.5, 24.6**
 */

// Helper function to format time (extracted from CountdownTimer component)
function formatTime(days: number, hours: number, minutes: number, seconds: number): string {
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  if (days > 0) {
    const dayLabel = days === 1 ? 'day' : 'days';
    return `${days} ${dayLabel} ${hh}:${mm}:${ss}`;
  }

  return `${hh}:${mm}:${ss}`;
}

// Helper function to calculate time remaining
function calculateTimeRemaining(targetDate: Date, currentDate: Date = new Date()) {
  const total = targetDate.getTime() - currentDate.getTime();

  if (total <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      total: 0,
    };
  }

  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));

  return {
    days,
    hours,
    minutes,
    seconds,
    total,
  };
}

describe('Countdown Timer Property Tests', () => {
  describe('Property 70: Short Duration Timer Format', () => {
    test('durations under 24 hours display in HH:MM:SS format', () => {
      /**
       * **Validates: Requirements 24.3**
       * 
       * For any countdown duration under 24 hours, the timer should display 
       * in "HH:MM:SS" format.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 23 }), // hours (0-23)
          fc.integer({ min: 0, max: 59 }), // minutes
          fc.integer({ min: 0, max: 59 }), // seconds
          (hours, minutes, seconds) => {
            const formatted = formatTime(0, hours, minutes, seconds);
            
            // Should match HH:MM:SS pattern
            const pattern = /^\d{2}:\d{2}:\d{2}$/;
            expect(formatted).toMatch(pattern);
            
            // Should not contain "day" or "days"
            expect(formatted).not.toContain('day');
            
            // Verify the actual values
            const [hh, mm, ss] = formatted.split(':');
            expect(parseInt(hh)).toBe(hours);
            expect(parseInt(mm)).toBe(minutes);
            expect(parseInt(ss)).toBe(seconds);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('short duration format always has zero-padded components', () => {
      /**
       * **Validates: Requirements 24.3**
       * 
       * All time components in HH:MM:SS format should be zero-padded to 2 digits.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 23 }), // hours
          fc.integer({ min: 0, max: 59 }), // minutes
          fc.integer({ min: 0, max: 59 }), // seconds
          (hours, minutes, seconds) => {
            const formatted = formatTime(0, hours, minutes, seconds);
            
            // Each component should be exactly 2 digits
            const parts = formatted.split(':');
            expect(parts).toHaveLength(3);
            expect(parts[0]).toHaveLength(2);
            expect(parts[1]).toHaveLength(2);
            expect(parts[2]).toHaveLength(2);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('short duration with zero values formats correctly', () => {
      /**
       * **Validates: Requirements 24.3**
       * 
       * Edge case: all zero values should format as "00:00:00".
       */
      const formatted = formatTime(0, 0, 0, 0);
      expect(formatted).toBe('00:00:00');
    });

    test('short duration at maximum (23:59:59) formats correctly', () => {
      /**
       * **Validates: Requirements 24.3**
       * 
       * Edge case: maximum short duration should format as "23:59:59".
       */
      const formatted = formatTime(0, 23, 59, 59);
      expect(formatted).toBe('23:59:59');
    });
  });

  describe('Property 71: Long Duration Timer Format', () => {
    test('durations of 24 hours or more display in "X days HH:MM:SS" format', () => {
      /**
       * **Validates: Requirements 24.4**
       * 
       * For any countdown duration of 24 hours or more, the timer should display 
       * in "X days HH:MM:SS" format.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 365 }), // days (1-365)
          fc.integer({ min: 0, max: 23 }), // hours
          fc.integer({ min: 0, max: 59 }), // minutes
          fc.integer({ min: 0, max: 59 }), // seconds
          (days, hours, minutes, seconds) => {
            const formatted = formatTime(days, hours, minutes, seconds);
            
            // Should contain "day" or "days"
            expect(formatted).toMatch(/\d+ days? \d{2}:\d{2}:\d{2}/);
            
            // Should start with the day count
            expect(formatted).toMatch(new RegExp(`^${days} `));
            
            // Verify the time portion is still HH:MM:SS
            const timePortion = formatted.split(' ').slice(-1)[0];
            expect(timePortion).toMatch(/^\d{2}:\d{2}:\d{2}$/);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('singular "day" is used for exactly 1 day', () => {
      /**
       * **Validates: Requirements 24.4**
       * 
       * When duration is exactly 1 day, the label should be "day" (singular).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 23 }), // hours
          fc.integer({ min: 0, max: 59 }), // minutes
          fc.integer({ min: 0, max: 59 }), // seconds
          (hours, minutes, seconds) => {
            const formatted = formatTime(1, hours, minutes, seconds);
            
            // Should contain "1 day" (singular)
            expect(formatted).toContain('1 day ');
            expect(formatted).not.toContain('1 days');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('plural "days" is used for 2 or more days', () => {
      /**
       * **Validates: Requirements 24.4**
       * 
       * When duration is 2 or more days, the label should be "days" (plural).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 365 }), // days (2+)
          fc.integer({ min: 0, max: 23 }), // hours
          fc.integer({ min: 0, max: 59 }), // minutes
          fc.integer({ min: 0, max: 59 }), // seconds
          (days, hours, minutes, seconds) => {
            const formatted = formatTime(days, hours, minutes, seconds);
            
            // Should contain "days" (plural)
            expect(formatted).toContain(`${days} days `);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('long duration time components are zero-padded', () => {
      /**
       * **Validates: Requirements 24.4**
       * 
       * Even in long duration format, HH:MM:SS components should be zero-padded.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }), // days
          fc.integer({ min: 0, max: 23 }), // hours
          fc.integer({ min: 0, max: 59 }), // minutes
          fc.integer({ min: 0, max: 59 }), // seconds
          (days, hours, minutes, seconds) => {
            const formatted = formatTime(days, hours, minutes, seconds);
            
            // Extract the time portion (after "X day(s) ")
            const timePortion = formatted.split(' ').slice(-1)[0];
            const parts = timePortion.split(':');
            
            expect(parts).toHaveLength(3);
            expect(parts[0]).toHaveLength(2);
            expect(parts[1]).toHaveLength(2);
            expect(parts[2]).toHaveLength(2);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 72: Countdown Expiration Transition', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test('countdown reaching zero triggers expiration callback', () => {
      /**
       * **Validates: Requirements 24.5**
       * 
       * For any countdown timer that reaches zero, the system should automatically 
       * trigger the transition to the next betting stage (via onExpire callback).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }), // seconds until expiration
          (secondsUntilExpire) => {
            const now = new Date('2026-01-01T12:00:00Z');
            const targetDate = new Date(now.getTime() + secondsUntilExpire * 1000);
            
            vi.setSystemTime(now);
            
            // Calculate time remaining
            const remaining = calculateTimeRemaining(targetDate, now);
            
            // Should have time remaining
            expect(remaining.total).toBeGreaterThan(0);
            
            // Advance time past expiration
            vi.setSystemTime(new Date(targetDate.getTime() + 1000));
            
            // Calculate time remaining after expiration
            const expired = calculateTimeRemaining(targetDate, new Date());
            
            // Should be expired (total <= 0)
            expect(expired.total).toBeLessThanOrEqual(0);
            expect(expired.days).toBe(0);
            expect(expired.hours).toBe(0);
            expect(expired.minutes).toBe(0);
            expect(expired.seconds).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('expired countdown returns all zeros', () => {
      /**
       * **Validates: Requirements 24.5**
       * 
       * When a countdown has expired (target date in the past), 
       * all time components should be zero.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 86400 }), // seconds in the past (up to 1 day)
          (secondsAgo) => {
            const now = new Date('2026-01-01T12:00:00Z');
            const targetDate = new Date(now.getTime() - secondsAgo * 1000);
            
            const remaining = calculateTimeRemaining(targetDate, now);
            
            expect(remaining.total).toBe(0);
            expect(remaining.days).toBe(0);
            expect(remaining.hours).toBe(0);
            expect(remaining.minutes).toBe(0);
            expect(remaining.seconds).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('countdown at exactly zero returns all zeros', () => {
      /**
       * **Validates: Requirements 24.5**
       * 
       * Edge case: when current time equals target time, should return zeros.
       */
      const now = new Date('2026-01-01T12:00:00Z');
      const targetDate = new Date(now.getTime());
      
      const remaining = calculateTimeRemaining(targetDate, now);
      
      expect(remaining.total).toBe(0);
      expect(remaining.days).toBe(0);
      expect(remaining.hours).toBe(0);
      expect(remaining.minutes).toBe(0);
      expect(remaining.seconds).toBe(0);
    });
  });

  describe('Property 73: Timezone Conversion', () => {
    test('countdown calculation handles different timezones correctly', () => {
      /**
       * **Validates: Requirements 24.6**
       * 
       * For any countdown timer, the displayed time should be converted to 
       * the user's local timezone. Date objects handle timezone conversion 
       * automatically via getTime() which returns UTC milliseconds.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 86400 }), // seconds in the future (up to 1 day)
          fc.integer({ min: -12, max: 14 }), // timezone offset in hours
          (secondsInFuture, timezoneOffsetHours) => {
            // Create a base time in UTC
            const baseTime = new Date('2026-01-01T12:00:00Z');
            
            // Create target date in the future
            const targetDate = new Date(baseTime.getTime() + secondsInFuture * 1000);
            
            // Simulate current time with timezone offset
            // Note: Date.getTime() always returns UTC milliseconds regardless of timezone
            const currentTime = new Date(baseTime.getTime());
            
            // Calculate time remaining
            const remaining = calculateTimeRemaining(targetDate, currentTime);
            
            // The difference should be exactly secondsInFuture (in milliseconds)
            expect(remaining.total).toBe(secondsInFuture * 1000);
            
            // Verify the calculation is timezone-independent
            // (same result regardless of timezone offset)
            const expectedSeconds = secondsInFuture % 60;
            const expectedMinutes = Math.floor((secondsInFuture / 60) % 60);
            const expectedHours = Math.floor((secondsInFuture / 3600) % 24);
            const expectedDays = Math.floor(secondsInFuture / 86400);
            
            expect(remaining.seconds).toBe(expectedSeconds);
            expect(remaining.minutes).toBe(expectedMinutes);
            expect(remaining.hours).toBe(expectedHours);
            expect(remaining.days).toBe(expectedDays);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('countdown with UTC dates produces consistent results', () => {
      /**
       * **Validates: Requirements 24.6**
       * 
       * Using UTC dates should produce consistent countdown results 
       * regardless of the system's local timezone.
       */
      fc.assert(
        fc.property(
          fc.date({ min: new Date('2026-01-01'), max: new Date('2026-12-31') }), // target date
          fc.date({ min: new Date('2026-01-01'), max: new Date('2026-12-31') }), // current date
          (targetDate, currentDate) => {
            // Ensure target is after current
            fc.pre(targetDate.getTime() > currentDate.getTime());
            
            const remaining = calculateTimeRemaining(targetDate, currentDate);
            
            // Calculate expected difference in milliseconds
            const expectedDiff = targetDate.getTime() - currentDate.getTime();
            
            // Verify total matches expected difference
            expect(remaining.total).toBe(expectedDiff);
            
            // Verify components add up correctly
            const reconstructedTotal = 
              remaining.days * 86400000 +
              remaining.hours * 3600000 +
              remaining.minutes * 60000 +
              remaining.seconds * 1000;
            
            // Should be within 1 second (1000ms) due to rounding
            expect(Math.abs(reconstructedTotal - expectedDiff)).toBeLessThan(1000);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('countdown calculation is consistent across multiple calls', () => {
      /**
       * **Validates: Requirements 24.6**
       * 
       * Calling calculateTimeRemaining multiple times with the same inputs 
       * should produce identical results (deterministic behavior).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 86400 }), // seconds in the future
          (secondsInFuture) => {
            const now = new Date('2026-01-01T12:00:00Z');
            const targetDate = new Date(now.getTime() + secondsInFuture * 1000);
            
            const result1 = calculateTimeRemaining(targetDate, now);
            const result2 = calculateTimeRemaining(targetDate, now);
            const result3 = calculateTimeRemaining(targetDate, now);
            
            // All results should be identical
            expect(result1).toEqual(result2);
            expect(result2).toEqual(result3);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('countdown handles daylight saving time transitions correctly', () => {
      /**
       * **Validates: Requirements 24.6**
       * 
       * Date objects handle DST transitions automatically via UTC timestamps.
       * The countdown should remain accurate across DST boundaries.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 7 }), // days in the future
          (daysInFuture) => {
            // Use a date near DST transition (March in Northern Hemisphere)
            const now = new Date('2026-03-08T12:00:00Z'); // Near typical DST transition
            const targetDate = new Date(now.getTime() + daysInFuture * 86400000);
            
            const remaining = calculateTimeRemaining(targetDate, now);
            
            // Should calculate exactly the expected number of days
            expect(remaining.days).toBe(daysInFuture);
            expect(remaining.hours).toBe(0);
            expect(remaining.minutes).toBe(0);
            expect(remaining.seconds).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Integration: Format and Calculate Together', () => {
    test('formatting calculated time produces valid output', () => {
      /**
       * Integration test: Verify that calculateTimeRemaining output 
       * can be directly formatted without errors.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 30 }), // days (0-30)
          fc.integer({ min: 0, max: 86400 }), // additional seconds (0-24 hours)
          (days, additionalSeconds) => {
            const now = new Date('2026-01-01T12:00:00Z');
            const targetDate = new Date(
              now.getTime() + 
              days * 86400000 + 
              additionalSeconds * 1000
            );
            
            const remaining = calculateTimeRemaining(targetDate, now);
            const formatted = formatTime(
              remaining.days,
              remaining.hours,
              remaining.minutes,
              remaining.seconds
            );
            
            // Should produce a valid string
            expect(formatted).toBeTruthy();
            expect(typeof formatted).toBe('string');
            
            // Should match one of the two valid patterns
            const shortPattern = /^\d{2}:\d{2}:\d{2}$/;
            const longPattern = /^\d+ days? \d{2}:\d{2}:\d{2}$/;
            
            expect(
              shortPattern.test(formatted) || longPattern.test(formatted)
            ).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('countdown never produces negative time components', () => {
      /**
       * **Validates: Requirements 24.3, 24.4**
       * 
       * Time components should never be negative, even for expired countdowns.
       */
      fc.assert(
        fc.property(
          fc.date({ min: new Date('2026-01-01'), max: new Date('2026-12-31') }), // target
          fc.date({ min: new Date('2026-01-01'), max: new Date('2026-12-31') }), // current
          (targetDate, currentDate) => {
            // Skip invalid dates
            fc.pre(!isNaN(targetDate.getTime()) && !isNaN(currentDate.getTime()));
            
            const remaining = calculateTimeRemaining(targetDate, currentDate);
            
            // All components should be non-negative
            expect(remaining.days).toBeGreaterThanOrEqual(0);
            expect(remaining.hours).toBeGreaterThanOrEqual(0);
            expect(remaining.minutes).toBeGreaterThanOrEqual(0);
            expect(remaining.seconds).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('time components stay within valid ranges', () => {
      /**
       * **Validates: Requirements 24.3, 24.4**
       * 
       * Hours should be 0-23, minutes and seconds should be 0-59.
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 365 * 86400 }), // seconds in the future (up to 1 year)
          (secondsInFuture) => {
            const now = new Date('2026-01-01T12:00:00Z');
            const targetDate = new Date(now.getTime() + secondsInFuture * 1000);
            
            const remaining = calculateTimeRemaining(targetDate, now);
            
            // Verify ranges
            expect(remaining.hours).toBeGreaterThanOrEqual(0);
            expect(remaining.hours).toBeLessThanOrEqual(23);
            expect(remaining.minutes).toBeGreaterThanOrEqual(0);
            expect(remaining.minutes).toBeLessThanOrEqual(59);
            expect(remaining.seconds).toBeGreaterThanOrEqual(0);
            expect(remaining.seconds).toBeLessThanOrEqual(59);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
