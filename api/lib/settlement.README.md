# Settlement Module

This module provides settlement logic for the F1 Betting Platform. It handles the automatic settlement of bets after race completion, including payout calculations, balance updates, and transaction recording.

## Overview

The settlement module is called by the cron polling endpoint (`api/cron/poll-openf1.ts`) after race results are retrieved from the OpenF1 API. It processes all active bets for a completed race and distributes payouts to winning users.

## Functions

### `settleRaceWinnerMarket(raceWeekendId: string): Promise<SettlementResult>`

Settles all bets in the `race_winner` market for a completed race.

**Process:**
1. Identifies the race winner from the `race_results` table (Requirement 14.1)
2. Fetches all active bets in the `race_winner` market (Requirement 14.2)
3. Retrieves odds for the winning driver from `odds_cache`
4. For each bet:
   - Calculates payout: `Math.floor(bet_amount * odds)` (Requirement 14.3)
   - Updates user GP balance if bet is winning (Requirement 14.4)
   - Marks bet as settled with payout amount (Requirement 14.5)
   - Records payout transaction (Requirement 14.6)
   - Marks losing bets as settled with 0 payout (Requirement 14.7)

**Parameters:**
- `raceWeekendId` (string): UUID of the race weekend to settle

**Returns:**
```typescript
{
  settledBets: number;      // Total number of bets settled
  totalPayout: number;      // Total GP paid out to winners
  errors: string[];         // Array of error messages (if any)
}
```

**Example:**
```typescript
import { settleRaceWinnerMarket } from './api/lib/settlement';

const result = await settleRaceWinnerMarket('race-uuid-here');
console.log(`Settled ${result.settledBets} bets with ${result.totalPayout} GP total payout`);

if (result.errors.length > 0) {
  console.error('Settlement errors:', result.errors);
}
```

## Database Operations

The settlement function performs the following database operations:

1. **Read Operations:**
   - Fetches race results from `race_results` table
   - Fetches active bets from `bets` table
   - Fetches odds from `odds_cache` table
   - Fetches user profiles from `profiles` table

2. **Write Operations:**
   - Updates user GP balances in `profiles` table
   - Updates bet status and payout in `bets` table
   - Inserts payout transactions in `transactions` table

## Error Handling

The settlement function is designed to be fault-tolerant:

- If fetching race results fails, returns immediately with error
- If fetching bets fails, returns immediately with error
- If fetching odds fails, returns immediately with error
- For individual bet processing errors:
  - Logs error to `errors` array
  - Continues processing remaining bets
  - Does not fail entire settlement

All errors are returned in the `errors` array of the result object.

## Integration

The settlement function is automatically called by the cron polling endpoint after race results are stored:

```typescript
// In api/cron/poll-openf1.ts
import { settleRaceWinnerMarket } from '../lib/settlement.js';

// After storing race results...
const settlementResult = await settleRaceWinnerMarket(raceWeekendId);

if (settlementResult.errors.length > 0) {
  console.error('Settlement errors:', settlementResult.errors);
}
```

## Future Enhancements

The following settlement functions may be added in future enhancements:

- `settleAllMarkets(raceWeekendId)` - Convenience function to settle all three markets

## Podium Market Settlement

### `settlePodiumMarket(raceWeekendId: string): Promise<SettlementResult>`

Settles all bets in the `podium` market for a completed race.

**Process:**
1. Identifies the top 3 finishers from the `race_results` table (Requirement 15.1)
2. Fetches all active bets in the `podium` market (Requirement 15.2)
3. For each bet:
   - Counts correct picks (0-3) by comparing bet selections with actual podium (Requirement 15.3)
   - Calculates payout based on correct picks: (Requirements 15.4, 15.5, 15.6)
     - 3 correct: `Math.floor(bet_amount * odds)` (100% payout)
     - 2 correct: `Math.floor(bet_amount * odds * 0.4)` (40% payout)
     - 0-1 correct: 0 (no payout)
   - Updates user GP balance if payout > 0 (Requirement 15.5)
   - Marks bet as settled with payout amount (Requirement 15.6)
   - Records payout transaction if payout > 0 (Requirement 15.7)
   - Stores correct_picks count in bet record (Requirement 15.9)

**Parameters:**
- `raceWeekendId` (string): UUID of the race weekend to settle

**Returns:**
```typescript
{
  settledBets: number;      // Total number of bets settled
  totalPayout: number;      // Total GP paid out to winners
  errors: string[];         // Array of error messages (if any)
}
```

**Example:**
```typescript
import { settlePodiumMarket } from './api/lib/settlement';

const result = await settlePodiumMarket('race-uuid-here');
console.log(`Settled ${result.settledBets} podium bets with ${result.totalPayout} GP total payout`);

if (result.errors.length > 0) {
  console.error('Settlement errors:', result.errors);
}
```

## Requirements Validation

### Race Winner Market

This module validates the following requirements:

- **Requirement 14.1**: Identify race winner from race_results table
- **Requirement 14.2**: Identify all bets on race_winner market for that driver
- **Requirement 14.3**: Calculate payout as bet_amount * odds
- **Requirement 14.4**: Add payout to user GP balance
- **Requirement 14.5**: Mark bet as settled with payout amount
- **Requirement 14.6**: Record transaction with type 'payout'
- **Requirement 14.7**: Mark losing bets as settled with 0 payout

### Podium Market

This module validates the following requirements:

- **Requirement 15.1**: Identify podium finishers (top 3) from race_results table
- **Requirement 15.2**: Identify all bets on podium market
- **Requirement 15.3**: Count correct picks for each bet (0-3)
- **Requirement 15.4**: Calculate payout: 3 correct = bet_amount * odds
- **Requirement 15.5**: Calculate payout: 2 correct = bet_amount * odds * 0.4
- **Requirement 15.6**: Calculate payout: 0-1 correct = 0
- **Requirement 15.7**: Record transaction with type 'payout'
- **Requirement 15.8**: Mark bets with 0-1 correct picks as settled with 0 payout
- **Requirement 15.9**: Store correct_picks count in bet record

## Fastest Lap Market Settlement

### `settleFastestLapMarket(raceWeekendId: string): Promise<SettlementResult>`

Settles all bets in the `fastest_lap` market for a completed race.

**Process:**
1. Identifies the fastest lap driver from the `race_results` table (Requirement 16.1)
2. Fetches all active bets in the `fastest_lap` market (Requirement 16.2)
3. Retrieves odds for the fastest lap driver from `odds_cache`
4. For each bet:
   - Calculates payout: `Math.floor(bet_amount * odds)` (Requirement 16.3)
   - Updates user GP balance if bet is winning (Requirement 16.4)
   - Marks bet as settled with payout amount (Requirement 16.5)
   - Records payout transaction (Requirement 16.6)
   - Marks losing bets as settled with 0 payout (Requirement 16.7)

**Parameters:**
- `raceWeekendId` (string): UUID of the race weekend to settle

**Returns:**
```typescript
{
  settledBets: number;      // Total number of bets settled
  totalPayout: number;      // Total GP paid out to winners
  errors: string[];         // Array of error messages (if any)
}
```

**Example:**
```typescript
import { settleFastestLapMarket } from './api/lib/settlement';

const result = await settleFastestLapMarket('race-uuid-here');
console.log(`Settled ${result.settledBets} fastest lap bets with ${result.totalPayout} GP total payout`);

if (result.errors.length > 0) {
  console.error('Settlement errors:', result.errors);
}
```

### Fastest Lap Market Requirements

This module validates the following requirements:

- **Requirement 16.1**: Identify fastest lap driver from race_results table
- **Requirement 16.2**: Identify all bets on fastest_lap market for that driver
- **Requirement 16.3**: Calculate payout as bet_amount * odds
- **Requirement 16.4**: Add payout to user GP balance
- **Requirement 16.5**: Mark bet as settled with payout amount
- **Requirement 16.6**: Record transaction with type 'payout'
- **Requirement 16.7**: Mark losing bets as settled with 0 payout
