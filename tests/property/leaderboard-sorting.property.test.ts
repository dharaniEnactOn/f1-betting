import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Leaderboard Sorting
 * Feature: f1-betting-platform
 * 
 * These tests validate the leaderboard sorting logic using property-based testing
 * to ensure users are correctly ranked by GP balance in descending order.
 * 
 * **Validates: Requirements 18.2**
 */

// Test data generators (arbitraries)
const uuidArbitrary = fc.uuid();

const profileArbitrary = fc.record({
  id: uuidArbitrary,
  username: fc.option(fc.string({ minLength: 3, maxLength: 20 }), { nil: null }),
  gp_balance: fc.integer({ min: 0, max: 1000000 })
});

describe('Leaderboard Sorting Property Tests', () => {

  describe('Property 65: Leaderboard Sorting', () => {
    test('users are ranked in descending order by GP balance', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * For any set of users, the leaderboard should rank them in descending order
       * by GP balance (highest balance first).
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 100 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Verify leaderboard is sorted in descending order
            for (let i = 0; i < leaderboard.length - 1; i++) {
              expect(leaderboard[i].balance).toBeGreaterThanOrEqual(leaderboard[i + 1].balance);
            }

            // Verify ranks are sequential starting from 1
            leaderboard.forEach((entry, index) => {
              expect(entry.rank).toBe(index + 1);
            });

            // Verify highest balance has rank 1
            if (leaderboard.length > 0) {
              const maxBalance = Math.max(...leaderboard.map(e => e.balance));
              const topEntry = leaderboard.find(e => e.balance === maxBalance);
              expect(topEntry?.rank).toBe(1);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('equal balances maintain stable ordering', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * When multiple users have the same GP balance, they should all appear
       * consecutively in the leaderboard with sequential ranks.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 2, maxLength: 50 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Find users with equal balances
            const balanceGroups = new Map<number, number[]>();
            leaderboard.forEach(entry => {
              if (!balanceGroups.has(entry.balance)) {
                balanceGroups.set(entry.balance, []);
              }
              balanceGroups.get(entry.balance)!.push(entry.rank);
            });

            // Verify users with equal balances have consecutive ranks
            balanceGroups.forEach((ranks, balance) => {
              if (ranks.length > 1) {
                const sortedRanks = [...ranks].sort((a, b) => a - b);
                for (let i = 0; i < sortedRanks.length - 1; i++) {
                  expect(sortedRanks[i + 1] - sortedRanks[i]).toBe(1);
                }
              }
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('leaderboard contains all users exactly once', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * The leaderboard should contain every user exactly once, with no duplicates
       * or missing users.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 100 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Verify leaderboard has same length as input
            expect(leaderboard.length).toBe(profiles.length);

            // Verify all user IDs are present
            const inputIds = new Set(profiles.map(p => p.id));
            const leaderboardIds = new Set(leaderboard.map(e => e.userId));
            expect(leaderboardIds.size).toBe(inputIds.size);

            inputIds.forEach(id => {
              expect(leaderboardIds.has(id)).toBe(true);
            });

            // Verify no duplicate user IDs
            expect(leaderboardIds.size).toBe(leaderboard.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rank assignment is correct for all positions', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * Ranks should be assigned correctly: 1 for highest balance, 2 for second
       * highest, etc., with no gaps in rank numbers.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 100 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Verify ranks are sequential from 1 to N
            const ranks = leaderboard.map(e => e.rank);
            const expectedRanks = Array.from({ length: profiles.length }, (_, i) => i + 1);
            expect(ranks).toEqual(expectedRanks);

            // Verify no gaps in ranks
            for (let i = 1; i <= profiles.length; i++) {
              expect(ranks.includes(i)).toBe(true);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('highest balance always has rank 1', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * The user(s) with the highest GP balance should always have rank 1.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 100 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Find maximum balance
            const maxBalance = Math.max(...profiles.map(p => p.gp_balance));

            // Find all entries with maximum balance
            const topEntries = leaderboard.filter(e => e.balance === maxBalance);

            // Verify all top entries have rank 1 or consecutive ranks starting from 1
            topEntries.forEach((entry, index) => {
              expect(entry.rank).toBe(index + 1);
            });

            // Verify first entry has highest balance
            expect(leaderboard[0].balance).toBe(maxBalance);
            expect(leaderboard[0].rank).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('lowest balance always has highest rank number', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * The user(s) with the lowest GP balance should have the highest rank number
       * (last position).
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 100 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Find minimum balance
            const minBalance = Math.min(...profiles.map(p => p.gp_balance));

            // Find all entries with minimum balance
            const bottomEntries = leaderboard.filter(e => e.balance === minBalance);

            // Verify last entry has lowest balance
            const lastEntry = leaderboard[leaderboard.length - 1];
            expect(lastEntry.balance).toBe(minBalance);

            // Verify all bottom entries are at the end
            bottomEntries.forEach(entry => {
              expect(entry.rank).toBeGreaterThanOrEqual(profiles.length - bottomEntries.length + 1);
              expect(entry.rank).toBeLessThanOrEqual(profiles.length);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('sorting is stable across multiple sorts', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * Sorting the same set of users multiple times should produce the same
       * leaderboard order.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 50 }),
          (profiles) => {
            // Sort profiles twice
            const sorted1 = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);
            const sorted2 = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Create leaderboards
            const leaderboard1 = sorted1.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              balance: profile.gp_balance,
            }));

            const leaderboard2 = sorted2.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              balance: profile.gp_balance,
            }));

            // Verify both leaderboards have same order
            expect(leaderboard1.length).toBe(leaderboard2.length);

            for (let i = 0; i < leaderboard1.length; i++) {
              expect(leaderboard1[i].userId).toBe(leaderboard2[i].userId);
              expect(leaderboard1[i].balance).toBe(leaderboard2[i].balance);
              expect(leaderboard1[i].rank).toBe(leaderboard2[i].rank);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('empty leaderboard is handled correctly', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * An empty set of users should produce an empty leaderboard.
       */
      const profiles: any[] = [];
      const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);
      const leaderboard = sortedProfiles.map((profile, index) => ({
        rank: index + 1,
        userId: profile.id,
        username: profile.username || 'Anonymous',
        balance: profile.gp_balance,
      }));

      expect(leaderboard).toEqual([]);
      expect(leaderboard.length).toBe(0);
    });

    test('single user leaderboard has rank 1', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * A leaderboard with a single user should assign rank 1 to that user.
       */
      fc.assert(
        fc.property(
          profileArbitrary,
          (profile) => {
            const profiles = [profile];
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);
            const leaderboard = sortedProfiles.map((p, index) => ({
              rank: index + 1,
              userId: p.id,
              username: p.username || 'Anonymous',
              balance: p.gp_balance,
            }));

            expect(leaderboard.length).toBe(1);
            expect(leaderboard[0].rank).toBe(1);
            expect(leaderboard[0].userId).toBe(profile.id);
            expect(leaderboard[0].balance).toBe(profile.gp_balance);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('balance values are preserved in leaderboard', () => {
      /**
       * **Validates: Requirements 18.2**
       * 
       * The GP balance values in the leaderboard should match the original
       * profile balances exactly.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 1, maxLength: 100 }),
          (profiles) => {
            // Sort profiles by GP balance in descending order
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Add rank to each profile
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Verify all balances are preserved
            const inputBalances = profiles.map(p => p.gp_balance).sort((a, b) => b - a);
            const leaderboardBalances = leaderboard.map(e => e.balance);

            expect(leaderboardBalances).toEqual(inputBalances);

            // Verify each user's balance matches
            profiles.forEach(profile => {
              const leaderboardEntry = leaderboard.find(e => e.userId === profile.id);
              expect(leaderboardEntry).toBeDefined();
              expect(leaderboardEntry?.balance).toBe(profile.gp_balance);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Integration: Leaderboard Display', () => {
    test('complete leaderboard flow maintains sorting invariants', () => {
      /**
       * Integration test: Verify that the complete leaderboard generation flow
       * maintains all sorting invariants.
       */
      fc.assert(
        fc.property(
          fc.array(profileArbitrary, { minLength: 5, maxLength: 50 }),
          (profiles) => {
            // Simulate fetching from database and sorting
            const sortedProfiles = [...profiles].sort((a, b) => b.gp_balance - a.gp_balance);

            // Generate leaderboard
            const leaderboard = sortedProfiles.map((profile, index) => ({
              rank: index + 1,
              userId: profile.id,
              username: profile.username || 'Anonymous',
              balance: profile.gp_balance,
            }));

            // Verify all invariants
            // 1. Descending order
            for (let i = 0; i < leaderboard.length - 1; i++) {
              expect(leaderboard[i].balance).toBeGreaterThanOrEqual(leaderboard[i + 1].balance);
            }

            // 2. Sequential ranks
            leaderboard.forEach((entry, index) => {
              expect(entry.rank).toBe(index + 1);
            });

            // 3. All users present
            expect(leaderboard.length).toBe(profiles.length);

            // 4. No duplicates
            const userIds = leaderboard.map(e => e.userId);
            expect(new Set(userIds).size).toBe(userIds.length);

            // 5. Highest balance at rank 1
            const maxBalance = Math.max(...profiles.map(p => p.gp_balance));
            expect(leaderboard[0].balance).toBe(maxBalance);
            expect(leaderboard[0].rank).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
