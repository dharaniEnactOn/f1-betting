# Odds API Endpoints

This directory contains serverless functions for retrieving betting odds in the F1 Betting Platform.

## GET /api/odds/[raceId]

Retrieves current odds for all drivers in all betting markets for a specific race weekend.

### Authentication

No authentication required - odds are public information (except in Stage 1 blind betting).

### URL Parameters

```typescript
{
  raceId: string;  // UUID of the race weekend
}
```

### Response

**Success (200 OK)**
```typescript
{
  raceWinner: {
    [driverId: string]: number | null;  // Odds for each driver (null if no bets)
  };
  podium: {
    [driverId: string]: number | null;  // Odds for each driver (null if no bets)
  };
  fastestLap: {
    [driverId: string]: number | null;  // Odds for each driver (null if no bets)
  };
  stage: number;           // Current betting stage (0-4)
  isBlindBet: boolean;     // True if Stage 1 (blind betting)
}
```

**Error Responses**

- `400 Bad Request` - Missing or invalid parameters
  - `MISSING_RACE_ID` - Race ID is required

- `404 Not Found` - Race weekend not found
  - `RACE_NOT_FOUND` - Race weekend not found

- `405 Method Not Allowed` - Invalid HTTP method
  - `METHOD_NOT_ALLOWED` - Only GET requests are allowed

- `500 Internal Server Error` - Server error
  - `DATABASE_ERROR` - Failed to fetch odds
  - `INTERNAL_ERROR` - Unexpected error occurred

### Behavior

#### Stage 1 (Blind Betting)
During Stage 1, odds are hidden from users to maintain the blind betting mechanic:
- Returns empty objects for all three markets
- `isBlindBet` is set to `true`
- Frontend should display "?" instead of odds values

#### Stages 2-4 (Odds Visible)
After Stage 1, odds are visible to all users:
- Returns calculated odds from the `odds_cache` table
- Odds are calculated using the parimutuel formula: `odds = totalPool / totalOnDriver`
- If no bets are placed on a driver, odds are `null`
- `isBlindBet` is set to `false`

### Odds Calculation

Odds are calculated using the parimutuel betting formula:

```
odds = total_pool_for_market / total_gp_on_driver
```

Where:
- `total_pool_for_market` = sum of all active bets in the market
- `total_gp_on_driver` = sum of all active bets on a specific driver

**Special Cases:**
- If no bets are placed on a driver: `odds = null`
- If no bets exist in the market: empty object `{}`

**Example:**
- Total pool: 10,000 GP
- Bets on Driver A: 2,500 GP
- Odds for Driver A: 10,000 / 2,500 = 4.0x

If you bet 1,000 GP on Driver A and they win, you receive 4,000 GP payout.

### Example Usage

```javascript
const raceId = '123e4567-e89b-12d3-a456-426614174000';

const response = await fetch(`http://localhost:3000/api/odds/${raceId}`);
const data = await response.json();

if (response.ok) {
  console.log('Current stage:', data.stage);
  console.log('Is blind bet:', data.isBlindBet);
  
  if (!data.isBlindBet) {
    // Display odds for race winner market
    Object.entries(data.raceWinner).forEach(([driverId, odds]) => {
      if (odds !== null) {
        console.log(`Driver ${driverId}: ${odds.toFixed(2)}x`);
      } else {
        console.log(`Driver ${driverId}: N/A (no bets)`);
      }
    });
  } else {
    console.log('Odds hidden during blind betting phase');
  }
} else {
  console.error('Error:', data.error);
}
```

### Real-time Updates

Odds are automatically recalculated whenever:
- A new bet is placed
- A bet is raised
- A bet is folded
- A bet is switched

To receive real-time odds updates, subscribe to the `odds_cache` table using Supabase Realtime:

```javascript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Subscribe to odds changes for a specific race
const subscription = supabase
  .channel('odds-updates')
  .on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'odds_cache',
      filter: `race_weekend_id=eq.${raceId}`
    },
    (payload) => {
      console.log('Odds updated:', payload);
      // Refresh odds display
      fetchOdds(raceId);
    }
  )
  .subscribe();

// Clean up subscription when component unmounts
return () => {
  subscription.unsubscribe();
};
```

### Testing

Run the integration tests:
```bash
# Start Vercel dev server
vercel dev

# In another terminal, run the tests
npm test tests/api/odds-retrieval.test.ts
```

### Key Features

- **Public Access**: No authentication required (odds are public information)
- **Stage-Aware**: Automatically handles blind betting in Stage 1
- **Three Markets**: Returns odds for all three betting markets
- **Null Handling**: Gracefully handles drivers with no bets (returns null)
- **Performance**: Reads from pre-calculated `odds_cache` table for fast response
- **Real-time Ready**: Works seamlessly with Supabase Realtime subscriptions

### Use Cases

1. **Betting Dashboard**: Display current odds to help users make informed bets
2. **Odds Comparison**: Compare odds across different drivers
3. **Market Analysis**: Analyze betting patterns and pool distribution
4. **Real-time Updates**: Show live odds changes as other users place bets
5. **Historical Data**: Retrieve odds at different stages of the race weekend

### Related Endpoints

- `POST /api/bets/place` - Place a new bet (triggers odds recalculation)
- `POST /api/bets/raise` - Increase bet amount (triggers odds recalculation)
- `POST /api/bets/fold` - Withdraw from bet (triggers odds recalculation)
- `POST /api/bets/switch` - Change bet to different driver (triggers odds recalculation)
- `GET /api/bets/my-bets` - Get user's bets for a race

### Implementation Details

#### Odds Cache Table

The `odds_cache` table stores pre-calculated odds for performance:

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

#### Odds Recalculation

Odds are recalculated by the `recalculateOdds()` function in `api/lib/odds.ts`:
- Called automatically after any bet modification
- Updates all drivers in the affected market
- Uses upsert to insert or update odds_cache entries
- Broadcasts changes via Supabase Realtime

#### Stage 1 Blind Betting

During Stage 1:
- Odds are calculated and stored in the database
- But the API returns empty objects to hide them from users
- This maintains the "blind bet" mechanic where users bet without knowing odds
- After Stage 1 ends, odds become visible to all users
