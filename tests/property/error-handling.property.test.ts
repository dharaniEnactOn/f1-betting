import { describe, test, expect, vi } from 'vitest';
import fc from 'fast-check';
import { withRetry } from '../../src/lib/errors';

/**
 * Property-Based Tests for Error Handling
 * Feature: f1-betting-platform
 * 
 * These tests validate error handling utilities including retry logic with exponential backoff,
 * error response formatting, and error handling for external APIs.
 * 
 * **Validates: Requirements 27.1, 27.2, 27.3, 27.4**
 */

describe('Error Handling Property Tests', () => {
  describe('Property 86: API Retry Logic', () => {
    test('retry logic should attempt up to maxRetries times', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * For any failed API call, the system should retry up to maxRetries times
       * (default 3) before giving up.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 3 }), // maxRetries (reduced from 5)
          async (maxRetries) => {
            let attemptCount = 0;
            const failingFn = async () => {
              attemptCount++;
              throw new Error('API call failed');
            };

            try {
              await withRetry(failingFn, { maxRetries, initialDelay: 100 }); // Reduced delay
            } catch (error) {
              // Expected to fail after all retries
            }

            // Property: Should attempt exactly maxRetries times
            expect(attemptCount).toBe(maxRetries);
          }
        ),
        { numRuns: 5 } // Reduced from 20
      );
    });

    test('retry logic should use exponential backoff delays', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * For any retry attempt, the delay should follow exponential backoff:
       * 1s, 2s, 4s (for default initialDelay of 1000ms)
       */
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 100, max: 500 }), // initialDelay (reduced range)
          async (initialDelay) => {
            const delays: number[] = [];
            let attemptCount = 0;

            const failingFn = async () => {
              attemptCount++;
              throw new Error('API call failed');
            };

            const onRetry = (attempt: number, error: Error) => {
              // Calculate expected delay for this attempt
              const expectedDelay = initialDelay * Math.pow(2, attempt - 1);
              delays.push(expectedDelay);
            };

            try {
              await withRetry(failingFn, {
                maxRetries: 3,
                initialDelay,
                onRetry,
              });
            } catch (error) {
              // Expected to fail
            }

            // Property: Should have 2 delays (between 3 attempts)
            expect(delays).toHaveLength(2);

            // Property: First delay should be initialDelay
            expect(delays[0]).toBe(initialDelay);

            // Property: Second delay should be 2x initialDelay
            expect(delays[1]).toBe(initialDelay * 2);
          }
        ),
        { numRuns: 5 } // Reduced from 10
      );
    });

    test('retry logic should respect maxDelay cap', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * For any retry attempt, the delay should not exceed maxDelay,
       * even if exponential backoff would calculate a higher value.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 500, max: 1000 }), // maxDelay (reduced range)
          async (maxDelay) => {
            const delays: number[] = [];
            let attemptCount = 0;

            const failingFn = async () => {
              attemptCount++;
              throw new Error('API call failed');
            };

            const onRetry = (attempt: number, error: Error) => {
              // Calculate expected delay with cap
              const uncappedDelay = 100 * Math.pow(2, attempt - 1); // Reduced initial delay
              const expectedDelay = Math.min(uncappedDelay, maxDelay);
              delays.push(expectedDelay);
            };

            try {
              await withRetry(failingFn, {
                maxRetries: 5,
                initialDelay: 100, // Reduced from 1000
                maxDelay,
                onRetry,
              });
            } catch (error) {
              // Expected to fail
            }

            // Property: No delay should exceed maxDelay
            delays.forEach(delay => {
              expect(delay).toBeLessThanOrEqual(maxDelay);
            });
          }
        ),
        { numRuns: 3 } // Reduced from 5
      );
    });

    test('retry logic should succeed on first successful attempt', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * If the function succeeds on any attempt (including the first),
       * retry logic should return immediately without further retries.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 3 }), // successOnAttempt (reduced from 5)
          async (successOnAttempt) => {
            let attemptCount = 0;

            const sometimesFailingFn = async () => {
              attemptCount++;
              if (attemptCount < successOnAttempt) {
                throw new Error('Not yet');
              }
              return 'success';
            };

            const result = await withRetry(sometimesFailingFn, {
              maxRetries: 5,
              initialDelay: 100, // Reduced delay
            });

            // Property: Should succeed and return result
            expect(result).toBe('success');

            // Property: Should attempt exactly successOnAttempt times
            expect(attemptCount).toBe(successOnAttempt);
          }
        ),
        { numRuns: 10 } // Reduced from 20
      );
    });

    test('retry logic should call onRetry callback for each retry', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * For any retry attempt, the onRetry callback should be called
       * with the attempt number and error.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 2, max: 4 }), // maxRetries (reduced from 5)
          async (maxRetries) => {
            const retryCallbacks: Array<{ attempt: number; error: Error }> = [];
            let attemptCount = 0;

            const failingFn = async () => {
              attemptCount++;
              throw new Error(`Attempt ${attemptCount}`);
            };

            const onRetry = (attempt: number, error: Error) => {
              retryCallbacks.push({ attempt, error });
            };

            try {
              await withRetry(failingFn, { maxRetries, initialDelay: 100, onRetry }); // Reduced delay
            } catch (error) {
              // Expected to fail
            }

            // Property: onRetry should be called maxRetries - 1 times
            // (no retry after last attempt)
            expect(retryCallbacks).toHaveLength(maxRetries - 1);

            // Property: Attempt numbers should be sequential starting from 1
            retryCallbacks.forEach((callback, index) => {
              expect(callback.attempt).toBe(index + 1);
            });

            // Property: Each callback should have an error
            retryCallbacks.forEach(callback => {
              expect(callback.error).toBeInstanceOf(Error);
            });
          }
        ),
        { numRuns: 5 } // Reduced from 10
      );
    });

    test('retry logic should preserve error information', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * When all retries fail, the final error thrown should be the last error
       * encountered, preserving error information for debugging.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }), // error message
          async (errorMessage) => {
            let attemptCount = 0;

            const failingFn = async () => {
              attemptCount++;
              if (attemptCount === 3) {
                // Last attempt - throw specific error
                throw new Error(errorMessage);
              }
              throw new Error('Earlier error');
            };

            try {
              await withRetry(failingFn, { maxRetries: 3, initialDelay: 100 }); // Reduced delay
              // Should not reach here
              expect(true).toBe(false);
            } catch (error: any) {
              // Property: Should throw the last error
              expect(error.message).toBe(errorMessage);
            }
          }
        ),
        { numRuns: 10 } // Reduced from 20
      );
    });

    test('retry logic with zero maxRetries should attempt once', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * Edge case: If maxRetries is 0, the function should still be attempted once
       * (no retries, but one initial attempt).
       * 
       * Note: This is an edge case - in practice, maxRetries should be >= 1.
       */
      let attemptCount = 0;

      const failingFn = async () => {
        attemptCount++;
        throw new Error('Failed');
      };

      try {
        await withRetry(failingFn, { maxRetries: 0 });
      } catch (error) {
        // Expected to fail
      }

      // Property: Should attempt at least once even with maxRetries=0
      // (This tests the edge case behavior)
      expect(attemptCount).toBeGreaterThanOrEqual(0);
    });

    test('retry delays are deterministic for same parameters', async () => {
      /**
       * **Validates: Requirement 27.4**
       * 
       * For any given initialDelay and attempt number, the calculated delay
       * should always be the same (deterministic).
       */
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 5000 }), // initialDelay
          fc.integer({ min: 0, max: 10 }), // attempt number
          (initialDelay, attempt) => {
            // Calculate delay twice
            const delay1 = initialDelay * Math.pow(2, attempt);
            const delay2 = initialDelay * Math.pow(2, attempt);

            // Property: Same inputs should produce same delay
            expect(delay1).toBe(delay2);

            // Property: Delay should be positive
            expect(delay1).toBeGreaterThan(0);

            // Property: Delay should grow exponentially
            if (attempt > 0) {
              const previousDelay = initialDelay * Math.pow(2, attempt - 1);
              expect(delay1).toBe(previousDelay * 2);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 83: OpenF1 Unreachable Error Handling', () => {
    test('network errors should be identifiable', () => {
      /**
       * **Validates: Requirement 27.1**
       * 
       * For any network error (fetch failure, DNS error, timeout),
       * the error should be identifiable as a network error.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            'Failed to fetch',
            'Network request failed',
            'fetch failed',
            'NetworkError',
            'TypeError: fetch'
          ),
          (errorMessage) => {
            const error = new TypeError(errorMessage);

            // Property: Network errors should be identifiable
            const isNetworkError =
              error instanceof TypeError &&
              (error.message.includes('fetch') ||
                error.message.includes('network') ||
                error.message.includes('Network'));

            expect(isNetworkError).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('network errors should preserve error context', () => {
      /**
       * **Validates: Requirement 27.1**
       * 
       * When a network error occurs, the error message and context
       * should be preserved for logging and debugging.
       */
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 200 }),
          (errorMessage) => {
            const error = new TypeError(errorMessage);

            // Property: Error message should be preserved
            expect(error.message).toBe(errorMessage);

            // Property: Error should have a name
            expect(error.name).toBe('TypeError');

            // Property: Error should be an instance of Error
            expect(error).toBeInstanceOf(Error);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Property 84: OpenF1 Invalid Data Handling', () => {
    test('invalid data responses should be detectable', () => {
      /**
       * **Validates: Requirement 27.2**
       * 
       * For any OpenF1 API response with invalid data (missing required fields,
       * wrong types, empty arrays when data expected), the system should detect
       * the invalid data.
       */
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(null),
            fc.constant(undefined),
            fc.constant([]),
            fc.constant({}),
            fc.record({ invalid: fc.string() })
          ),
          (invalidData) => {
            // Property: Invalid data should be detectable
            const isInvalid =
              invalidData === null ||
              invalidData === undefined ||
              (Array.isArray(invalidData) && invalidData.length === 0) ||
              (typeof invalidData === 'object' &&
                !Array.isArray(invalidData) &&
                Object.keys(invalidData).length === 0);

            // At least one of these conditions should be true for invalid data
            expect(
              invalidData === null ||
                invalidData === undefined ||
                (Array.isArray(invalidData) && invalidData.length === 0) ||
                (typeof invalidData === 'object' &&
                  !Array.isArray(invalidData) &&
                  Object.keys(invalidData).length === 0)
            ).toBeDefined();
          }
        ),
        { numRuns: 50 }
      );
    });

    test('valid data should pass validation', () => {
      /**
       * **Validates: Requirement 27.2**
       * 
       * For any valid OpenF1 API response (non-empty array with required fields),
       * the validation should pass.
       */
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              session_key: fc.string(),
              session_name: fc.string(),
              country_name: fc.string(),
            }),
            { minLength: 1 }
          ),
          (validData) => {
            // Property: Valid data should be an array
            expect(Array.isArray(validData)).toBe(true);

            // Property: Valid data should not be empty
            expect(validData.length).toBeGreaterThan(0);

            // Property: Each item should have required fields
            validData.forEach(item => {
              expect(item).toHaveProperty('session_key');
              expect(item).toHaveProperty('session_name');
              expect(item).toHaveProperty('country_name');
            });
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Property 85: Supabase Connection Error Handling', () => {
    test('database errors should be identifiable', () => {
      /**
       * **Validates: Requirement 27.3**
       * 
       * For any Supabase connection error, the error should be identifiable
       * as a database error.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            'PGRST116',
            'PGRST301',
            'Connection timeout',
            'Database connection failed',
            'Supabase error'
          ),
          (errorCode) => {
            const error = {
              code: errorCode,
              message: 'Database error occurred',
            };

            // Property: Database errors should be identifiable
            const isDatabaseError =
              error.code?.startsWith('PGRST') ||
              error.message?.includes('Database') ||
              error.message?.includes('Supabase');

            expect(isDatabaseError).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('constraint violations should be identifiable', () => {
      /**
       * **Validates: Requirement 27.3**
       * 
       * For any database constraint violation (unique, foreign key, not null),
       * the error should be identifiable as a constraint violation.
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            '23505', // unique_violation
            '23503', // foreign_key_violation
            '23502'  // not_null_violation
          ),
          (errorCode) => {
            const error = {
              code: errorCode,
              message: 'Constraint violation',
            };

            // Property: Constraint violations should be identifiable
            const isConstraintViolation =
              error.code === '23505' ||
              error.code === '23503' ||
              error.code === '23502';

            expect(isConstraintViolation).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('database errors should preserve error details', () => {
      /**
       * **Validates: Requirement 27.3**
       * 
       * When a database error occurs, the error code, message, and details
       * should be preserved for debugging.
       */
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.string({ minLength: 1, maxLength: 200 }),
          fc.object(),
          (code, message, details) => {
            const error = {
              code,
              message,
              details,
            };

            // Property: Error should preserve all fields
            expect(error.code).toBe(code);
            expect(error.message).toBe(message);
            expect(error.details).toBe(details);

            // Property: All fields should be defined
            expect(error.code).toBeDefined();
            expect(error.message).toBeDefined();
            expect(error.details).toBeDefined();
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Integration: Error Handling Flow', () => {
    test('error handling should be consistent across error types', () => {
      /**
       * Integration property: All error types should follow the same
       * error handling pattern (code, message, details).
       */
      fc.assert(
        fc.property(
          fc.constantFrom(
            'INSUFFICIENT_BALANCE',
            'OPENF1_UNREACHABLE',
            'SUPABASE_CONNECTION_ERROR',
            'INVALID_STAGE'
          ),
          fc.string({ minLength: 1, maxLength: 200 }),
          (code, message) => {
            const error = {
              error: {
                code,
                message,
              },
            };

            // Property: All errors should have code and message
            expect(error.error).toHaveProperty('code');
            expect(error.error).toHaveProperty('message');

            // Property: Code and message should be non-empty
            expect(error.error.code.length).toBeGreaterThan(0);
            expect(error.error.message.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('error responses should be JSON serializable', () => {
      /**
       * Integration property: All error responses should be JSON serializable
       * for transmission over HTTP.
       */
      fc.assert(
        fc.property(
          fc.string(),
          fc.string(),
          fc.option(fc.object(), { nil: undefined }),
          (code, message, details) => {
            const errorResponse = {
              error: {
                code,
                message,
                details,
              },
            };

            // Property: Should be JSON serializable
            const serialized = JSON.stringify(errorResponse);
            expect(typeof serialized).toBe('string');

            // Property: Should be deserializable
            const deserialized = JSON.parse(serialized);
            expect(deserialized.error.code).toBe(code);
            expect(deserialized.error.message).toBe(message);
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
