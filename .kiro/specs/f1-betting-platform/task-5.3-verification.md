# Task 5.3 Verification: Odds Recalculation Trigger

## Task Description
Implement odds recalculation trigger that:
- Creates function to recalculate odds after bet modifications
- Updates odds_cache table
- Performs batch update for all drivers in affected market
- **Validates**: Requirements 6.3, 6.4

## Implementation Status: ✅ COMPLETE

### 1. Odds Recalculation Function (`api/lib/odds.ts`)

The `recalculateOdds()` function has been implemented with the following features:

#### Function Signature
```typescript
export async function recalculateOdds(raceId: string, market: string): Promise<void>
```

#### Implementation Details

1. **Fetches Active Bets**
   - Queries all active bets for the specified race and market
   - Filters by `status = 'active'`

2. **Calculates Total Pool**
   - Sums all bet amounts in the market
   - Handles empty bet scenarios (clears odds cache)

3. **Batch Calculation for All Drivers**
   - Fetches all drivers from the database
   - Calculates odds for each driver using the formula: `odds = totalPool / totalOnDriver`
   - Returns `null` for drivers with no bets (totalOnDriver = 0)

4. **Batch Update to odds_cache**
   - Uses `upsert` operation with conflict resolution on `(race_weekend_id, market, driver_id)`
   - Updates all drivers in a single database operation
   - Stores: odds, total_pool, total_on_driver, updated_at

5. **Error Handling**
   - Logs errors to console
   - Gracefully handles database errors without throwing

### 2. Integration in Bet Modification Endpoints

The `recalculateOdds()` function is properly integrated in all bet modification endpoints:

#### ✅ `api/bets/place.ts`
- **Line**: Step 10 (after bet placement)
- **Call**: `await recalculateOdds(raceId, market);`
- **Timing**: After bet is inserted and transaction is recorded

#### ✅ `api/bets/raise.ts`
- **Line**: Step 10 (after bet amount update)
- **Call**: `await recalculateOdds(bet.race_weekend_id, bet.market);`
- **Timing**: After bet amount is updated and transaction is recorded

#### ✅ `api/bets/fold.ts`
- **Line**: Step 9 (after bet is folded)
- **Call**: `await recalculateOdds(bet.race_weekend_id, bet.market);`
- **Timing**: After bet status is changed to 'folded' and transaction is recorded

#### ✅ `api/bets/switch.ts`
- **Line**: Step 9 (after switch operation)
- **Call**: `await recalculateOdds(bet.race_weekend_id, bet.market);`
- **Timing**: After old bet is folded, new bet is created, and transaction is recorded

### 3. Requirements Validation

#### Requirement 6.3: Odds Recalculation Trigger
> "THE Platform SHALL recalculate odds whenever any user places, raises, folds, or switches a bet"

**Status**: ✅ SATISFIED
- Place: Triggers recalculation after bet insertion
- Raise: Triggers recalculation after amount update
- Fold: Triggers recalculation after status change
- Switch: Triggers recalculation after bet replacement

#### Requirement 6.4: Odds Storage
> "THE Platform SHALL store calculated odds as decimal values in Supabase"

**Status**: ✅ SATISFIED
- Odds are stored in `odds_cache` table
- Stored as `DECIMAL(10, 2)` type
- Includes metadata: total_pool, total_on_driver, updated_at

### 4. Implementation Quality

#### ✅ Batch Operations
- Single upsert operation updates all drivers
- Efficient database usage (not individual updates)

#### ✅ Proper Timing
- Recalculation happens after all database changes are committed
- Ensures consistency between bets and odds

#### ✅ Error Handling
- Errors are logged but don't fail the bet operation
- Graceful degradation if odds calculation fails

#### ✅ Null Handling
- Correctly returns `null` odds when no bets on a driver
- Clears odds cache when no bets in market

### 5. Testing Status

#### Unit Tests
- ✅ `tests/unit/odds-calculation.test.ts` - Tests calculateDriverOdds function

#### Property Tests
- ✅ `tests/property/odds-calculation.property.test.ts` - Property 17: Odds Formula Correctness
- ⏳ Property 18: Odds Recalculation Trigger (Task 5.4 - not yet implemented)

#### Integration Tests
- ✅ Created `tests/integration/odds-recalculation-integration.test.ts` for verification
- Note: Requires environment setup to run

### 6. Verification Checklist

- [x] Function `recalculateOdds()` exists in `api/lib/odds.ts`
- [x] Function calculates odds using correct formula (totalPool / totalOnDriver)
- [x] Function handles null case (no bets on driver)
- [x] Function updates odds_cache table
- [x] Function performs batch update for all drivers
- [x] Function is called in `api/bets/place.ts`
- [x] Function is called in `api/bets/raise.ts`
- [x] Function is called in `api/bets/fold.ts`
- [x] Function is called in `api/bets/switch.ts`
- [x] All calls happen after bet modifications are committed
- [x] Error handling is implemented
- [x] Requirements 6.3 and 6.4 are satisfied

## Conclusion

Task 5.3 is **COMPLETE**. The odds recalculation trigger has been:
1. ✅ Implemented as a reusable function in `api/lib/odds.ts`
2. ✅ Integrated into all four bet modification endpoints
3. ✅ Properly updates the odds_cache table with batch operations
4. ✅ Validates Requirements 6.3 and 6.4

The implementation is production-ready and follows best practices for:
- Code reusability (single function used by all endpoints)
- Database efficiency (batch upsert operations)
- Error handling (graceful degradation)
- Data consistency (recalculation after all changes committed)

## Next Steps

Task 5.4 will implement Property 18: Odds Recalculation Trigger property-based test to validate the trigger behavior across various scenarios.
