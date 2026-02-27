# Shared Utilities

This directory contains shared utility modules used across the F1 Betting Platform API endpoints.

## Odds Calculation (`odds.ts`)

Provides reusable functions for calculating and updating odds across all betting markets using the parimutuel formula.

### Functions

#### `recalculateOdds(raceId: string, market: string): Promise<void>`

Calculates odds for all drivers in a specific market and updates the `odds_cache` table.

**Formula:** `odds = totalPool / totalOnDriver`

- If no bets are placed on a driver, odds are `null` (not 0 or infinity)
- Updates the `odds_cache` table with calculated values for all drivers
- Handles the case when no bets exist in the market (clears cache)

**Parameters:**
- `raceId` - The UUID of the race weekend
- `market` - The betting market (`'race_winner'`, `'podium'`, or `'fastest_lap'`)

**Example:**
```typescript
import { recalculateOdds } from '../lib/odds.js';

// After placing a bet, recalculate odds for the market
await recalculateOdds(raceId, 'race_winner');
```

**Used in:**
- `api/bets/place.ts` - After placing a new bet
- `api/bets/raise.ts` - After raising a bet amount
- `api/bets/fold.ts` - After folding a bet
- `api/bets/switch.ts` - After switching to a different driver

#### `calculateDriverOdds(totalPool: number, totalOnDriver: number): number | null`

Calculates odds for a single driver without updating the database.

Useful for previewing odds or testing calculations.

**Parameters:**
- `totalPool` - Total GP wagered in the market
- `totalOnDriver` - Total GP wagered on this specific driver

**Returns:**
- The calculated odds (decimal) or `null` if no bets on driver

**Example:**
```typescript
import { calculateDriverOdds } from '../lib/odds.js';

const odds = calculateDriverOdds(10000, 2500); // Returns 4.0
const noOdds = calculateDriverOdds(10000, 0);   // Returns null
```

### Implementation Details

- Uses lazy initialization for the Supabase admin client to avoid initialization errors during testing
- Handles both array and JSON-parsed driver IDs from the database
- Performs batch upsert operations for efficiency
- Logs errors but doesn't throw to prevent bet operations from failing due to odds calculation issues

### Database Schema

The `odds_cache` table stores calculated odds:

```sql
CREATE TABLE odds_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_weekend_id UUID NOT NULL REFERENCES race_weekends(id) ON DELETE CASCADE,
  market TEXT NOT NULL,
  driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  odds DECIMAL(10, 2),
  total_pool INTEGER NOT NULL,
  total_on_driver INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(race_weekend_id, market, driver_id)
);
```

### Testing

Unit tests are located in `tests/unit/odds-calculation.test.ts` and cover:
- Correct odds calculation with various pool sizes
- Division by zero handling (returns null)
- Edge cases (zero pool, negative values, fractional odds)
- High and low odds scenarios

Run tests with:
```bash
npm test -- tests/unit/odds-calculation.test.ts
```
