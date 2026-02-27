# Betting API Endpoints

This directory contains serverless functions for managing bets in the F1 Betting Platform.

## POST /api/bets/place

Places a new bet for the authenticated user.

### Authentication

Requires a valid JWT token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

### Request Body

```typescript
{
  raceId: string;        // UUID of the race weekend
  market: string;        // 'race_winner' | 'podium' | 'fastest_lap'
  driverIds: string[];   // Array of driver UUIDs (1 for winner/fastest, 3 for podium)
  amount: number;        // Bet amount in GP (positive integer)
}
```

### Response

**Success (201 Created)**
```typescript
{
  bet: {
    id: string;
    raceId: string;
    market: string;
    driverIds: string[];
    amount: number;
    placedAtStage: number;
    status: string;
    createdAt: string;
  };
  newBalance: number;
}
```

**Error Responses**

- `400 Bad Request` - Invalid input or insufficient balance
  - `MISSING_FIELDS` - Required fields are missing
  - `INVALID_MARKET` - Market must be race_winner, podium, or fastest_lap
  - `INVALID_DRIVER_IDS` - Driver IDs must be a non-empty array
  - `INVALID_DRIVER_COUNT` - Wrong number of drivers for the market
  - `INVALID_AMOUNT` - Amount must be a positive integer
  - `INSUFFICIENT_BALANCE` - User doesn't have enough GP
  - `INVALID_DRIVERS` - One or more driver IDs are invalid
  - `RACE_NOT_ACTIVE` - Race weekend is not currently active
  - `INVALID_BETTING_STAGE` - Betting is not allowed in current stage

- `401 Unauthorized` - Missing or invalid authentication token
  - `UNAUTHORIZED` - Missing or invalid authorization header

- `404 Not Found` - Race weekend not found
  - `RACE_NOT_FOUND` - Race weekend not found

- `409 Conflict` - Duplicate bet in Stage 1
  - `DUPLICATE_BET` - User already has an active bet in this market

- `500 Internal Server Error` - Server error
  - `PROFILE_ERROR` - Failed to fetch user profile
  - `DATABASE_ERROR` - Failed to check existing bets
  - `BALANCE_UPDATE_ERROR` - Failed to update GP balance
  - `BET_CREATION_ERROR` - Failed to create bet
  - `INTERNAL_ERROR` - Unexpected error occurred

### Validation Rules

1. **Authentication**: User must be authenticated with a valid JWT token
2. **GP Balance**: User must have sufficient GP balance to place the bet
3. **Betting Stage**: Race must be in Stage 1, 2, or 3 (not Stage 0 or 4)
4. **Race Status**: Race weekend must have status 'active'
5. **Driver Count**: 
   - Race Winner: exactly 1 driver
   - Fastest Lap: exactly 1 driver
   - Podium: exactly 3 drivers
6. **Driver Validation**: All driver IDs must exist in the database
7. **One Bet Per Market (Stage 1)**: In Stage 1, users can only place one bet per market
8. **Amount**: Must be a positive integer (no decimals, no negative values)

### Side Effects

1. **GP Balance**: Deducts the bet amount from user's GP balance
2. **Bet Record**: Creates a new bet record in the database
3. **Transaction**: Records a transaction of type 'bet_placed'
4. **Odds Recalculation**: Triggers odds recalculation for the market
5. **Odds Cache**: Updates the odds_cache table with new odds

### Example Usage

```javascript
const response = await fetch('http://localhost:3000/api/bets/place', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    raceId: '123e4567-e89b-12d3-a456-426614174000',
    market: 'race_winner',
    driverIds: ['987fcdeb-51a2-43d7-9876-543210fedcba'],
    amount: 1000
  })
});

const data = await response.json();

if (response.ok) {
  console.log('Bet placed:', data.bet);
  console.log('New balance:', data.newBalance);
} else {
  console.error('Error:', data.error);
}
```

### Testing

Run the manual test script:
```bash
# Start Vercel dev server
vercel dev

# In another terminal, run the test
node tests/manual/test-bet-placement.js
```

Or run the integration tests:
```bash
# Start Vercel dev server
vercel dev

# In another terminal, run the tests
npm test tests/api/bets-place.test.ts
```

## Implementation Details

### Odds Recalculation

After a bet is placed, the system automatically recalculates odds for all drivers in the affected market using the formula:

```
odds = total_pool_for_market / total_gp_on_driver
```

Where:
- `total_pool_for_market` = sum of all active bets in the market
- `total_gp_on_driver` = sum of all active bets on a specific driver

If no bets are placed on a driver, odds are set to `null`.

The recalculated odds are stored in the `odds_cache` table and broadcast to all connected clients via Supabase Realtime.

### Transaction Atomicity

The bet placement operation is designed to be atomic:
1. If bet creation fails, the GP balance is rolled back
2. If transaction recording fails, it's logged but doesn't fail the bet placement
3. If odds recalculation fails, it's logged but doesn't fail the bet placement

### Stage-Specific Rules

- **Stage 1 (Blind Bet)**: Users can place only one bet per market. Odds are hidden ("?").
- **Stage 2 (Post-Practice)**: Users can place additional bets or modify existing ones. Odds are visible.
- **Stage 3 (Post-Qualifying)**: Same as Stage 2 but with higher modification fees.
- **Stage 4 (Race)**: Betting is closed. No new bets or modifications allowed.

## POST /api/bets/raise

Increases the bet amount on an existing active bet.

### Authentication

Requires a valid JWT token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

### Request Body

```typescript
{
  betId: string;           // UUID of the bet to raise
  additionalAmount: number; // Additional GP to add to bet (positive integer)
}
```

### Response

**Success (200 OK)**
```typescript
{
  bet: {
    id: string;
    raceId: string;
    market: string;
    driverIds: string[];
    amount: number;          // Updated total amount
    placedAtStage: number;
    status: string;
    createdAt: string;
    updatedAt: string;
  };
  newBalance: number;        // User's new GP balance
  raiseAmount: number;       // Amount raised
}
```

**Error Responses**

- `400 Bad Request` - Invalid input or insufficient balance
  - `MISSING_FIELDS` - Bet ID and additional amount are required
  - `INVALID_AMOUNT` - Additional amount must be a positive integer
  - `BET_NOT_ACTIVE` - Can only raise active bets
  - `MINIMUM_RAISE_NOT_MET` - Minimum raise is 100 GP (Stage 2) or 200 GP (Stage 3)
  - `INSUFFICIENT_BALANCE` - User doesn't have enough GP
  - `RACE_NOT_ACTIVE` - Race weekend is not currently active
  - `INVALID_BETTING_STAGE` - Raises only allowed in Stage 2 and 3

- `401 Unauthorized` - Missing or invalid authentication token
  - `UNAUTHORIZED` - Missing or invalid authorization header

- `403 Forbidden` - User doesn't own the bet
  - `FORBIDDEN` - You can only raise your own bets

- `404 Not Found` - Bet or race not found
  - `BET_NOT_FOUND` - Bet not found
  - `RACE_NOT_FOUND` - Race weekend not found

- `500 Internal Server Error` - Server error
  - `PROFILE_ERROR` - Failed to fetch user profile
  - `BALANCE_UPDATE_ERROR` - Failed to update GP balance
  - `BET_UPDATE_ERROR` - Failed to update bet amount
  - `INTERNAL_ERROR` - Unexpected error occurred

### Validation Rules

1. **Authentication**: User must be authenticated with a valid JWT token
2. **Bet Ownership**: User can only raise their own bets
3. **Bet Status**: Bet must be active (not folded or settled)
4. **Betting Stage**: Race must be in Stage 2 (Post-Practice) or Stage 3 (Post-Qualifying)
5. **Race Status**: Race weekend must have status 'active'
6. **Minimum Raise**: 
   - Stage 2: 100 GP minimum
   - Stage 3: 200 GP minimum
7. **GP Balance**: User must have sufficient GP balance for the raise
8. **Amount**: Must be a positive integer (no decimals, no negative values)

### Side Effects

1. **GP Balance**: Deducts the additional amount from user's GP balance
2. **Bet Amount**: Increases the bet amount by the additional amount (no fee)
3. **Transaction**: Records a transaction of type 'raise'
4. **Odds Recalculation**: Triggers odds recalculation for the market
5. **Odds Cache**: Updates the odds_cache table with new odds

### Example Usage

```javascript
const response = await fetch('http://localhost:3000/api/bets/raise', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    betId: '123e4567-e89b-12d3-a456-426614174000',
    additionalAmount: 500
  })
});

const data = await response.json();

if (response.ok) {
  console.log('Bet raised:', data.bet);
  console.log('New balance:', data.newBalance);
  console.log('Raise amount:', data.raiseAmount);
} else {
  console.error('Error:', data.error);
}
```

### Key Features

- **No Fee**: Raising a bet has no fee - the full additional amount is added to the bet
- **Stage-Specific Minimums**: Higher minimum raise in Stage 3 (200 GP) vs Stage 2 (100 GP)
- **Atomic Operation**: If bet update fails, GP balance is rolled back
- **Real-time Updates**: Odds are recalculated and broadcast to all connected clients

## POST /api/bets/fold

Withdraws from an existing active bet and recovers a partial refund.

### Authentication

Requires a valid JWT token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

### Request Body

```typescript
{
  betId: string;  // UUID of the bet to fold
}
```

### Response

**Success (200 OK)**
```typescript
{
  refundAmount: number;      // GP refunded to user (90% Stage 2, 80% Stage 3)
  newBalance: number;        // User's new GP balance
  feePercentage: number;     // Fee percentage (10% Stage 2, 20% Stage 3)
  originalAmount: number;    // Original bet amount
}
```

**Error Responses**

- `400 Bad Request` - Invalid input or bet state
  - `MISSING_FIELDS` - Bet ID is required
  - `BET_NOT_ACTIVE` - Can only fold active bets
  - `RACE_NOT_ACTIVE` - Race weekend is not currently active
  - `INVALID_BETTING_STAGE` - Folds only allowed in Stage 2 and 3

- `401 Unauthorized` - Missing or invalid authentication token
  - `UNAUTHORIZED` - Missing or invalid authorization header

- `403 Forbidden` - User doesn't own the bet
  - `FORBIDDEN` - You can only fold your own bets

- `404 Not Found` - Bet or race not found
  - `BET_NOT_FOUND` - Bet not found
  - `RACE_NOT_FOUND` - Race weekend not found

- `500 Internal Server Error` - Server error
  - `PROFILE_ERROR` - Failed to fetch user profile
  - `BALANCE_UPDATE_ERROR` - Failed to update GP balance
  - `BET_UPDATE_ERROR` - Failed to fold bet
  - `INTERNAL_ERROR` - Unexpected error occurred

### Validation Rules

1. **Authentication**: User must be authenticated with a valid JWT token
2. **Bet Ownership**: User can only fold their own bets
3. **Bet Status**: Bet must be active (not already folded or settled)
4. **Betting Stage**: Race must be in Stage 2 (Post-Practice) or Stage 3 (Post-Qualifying)
5. **Race Status**: Race weekend must have status 'active'

### Refund Calculation

The refund amount is calculated based on the current betting stage:

- **Stage 2 (Post-Practice)**: 90% refund (10% fee)
  - Formula: `Math.floor(bet_amount * 0.9)`
  - Example: 1000 GP bet → 900 GP refund

- **Stage 3 (Post-Qualifying)**: 80% refund (20% fee)
  - Formula: `Math.floor(bet_amount * 0.8)`
  - Example: 1000 GP bet → 800 GP refund

All refund amounts are rounded down to the nearest integer.

### Side Effects

1. **GP Balance**: Adds the refund amount to user's GP balance
2. **Bet Status**: Marks the bet as 'folded'
3. **Transaction**: Records a transaction of type 'fold' with refund details
4. **Odds Recalculation**: Triggers odds recalculation for the market
5. **Odds Cache**: Updates the odds_cache table with new odds

### Example Usage

```javascript
const response = await fetch('http://localhost:3000/api/bets/fold', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  },
  body: JSON.stringify({
    betId: '123e4567-e89b-12d3-a456-426614174000'
  })
});

const data = await response.json();

if (response.ok) {
  console.log('Bet folded successfully');
  console.log('Original amount:', data.originalAmount);
  console.log('Refund amount:', data.refundAmount);
  console.log('Fee percentage:', data.feePercentage + '%');
  console.log('New balance:', data.newBalance);
} else {
  console.error('Error:', data.error);
}
```

### Testing

Run the manual test script:
```bash
# Start Vercel dev server
vercel dev

# In another terminal, run the test
node tests/manual/test-fold-bet.js
```

Or run the integration tests:
```bash
# Start Vercel dev server
vercel dev

# In another terminal, run the tests
npm test tests/api/bets-fold.test.ts
```

### Key Features

- **Stage-Specific Fees**: Higher fee in Stage 3 (20%) vs Stage 2 (10%)
- **Atomic Operation**: If bet update fails, GP balance is rolled back
- **Real-time Updates**: Odds are recalculated and broadcast to all connected clients
- **Transaction Recording**: All folds are recorded in transaction history
- **Irreversible**: Once folded, a bet cannot be un-folded

### Strategic Considerations

Folding allows users to cut losses on poor predictions:
- Use in Stage 2 if practice sessions reveal your driver is underperforming
- Use in Stage 3 if qualifying results are unfavorable
- Consider the fee: losing 10-20% is better than losing 100% on a bad bet
- Folding affects odds for remaining bettors on that driver

## GET /api/bets/my-bets

Retrieves all bets for the authenticated user for a specific race weekend.

### Authentication

Requires a valid JWT token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

### Query Parameters

```typescript
{
  race_weekend_id: string;  // UUID of the race weekend (required)
}
```

### Response

**Success (200 OK)**
```typescript
{
  bets: Array<{
    id: string;
    market: string;           // 'race_winner' | 'podium' | 'fastest_lap'
    driverIds: string[];      // Array of driver UUIDs
    amount: number;           // Bet amount in GP
    status: string;           // 'active' | 'folded' | 'settled'
    placedAtStage: number;    // Stage when bet was placed (1, 2, or 3)
    createdAt: string;        // ISO timestamp
    updatedAt: string;        // ISO timestamp
  }>;
  raceWeekendId: string;      // Race weekend ID from query
  currentStage: number;       // Current betting stage (0-4)
}
```

**Error Responses**

- `400 Bad Request` - Missing or invalid parameters
  - `MISSING_RACE_ID` - race_weekend_id query parameter is required

- `401 Unauthorized` - Missing or invalid authentication token
  - `UNAUTHORIZED` - Missing or invalid authorization header

- `404 Not Found` - Race weekend not found
  - `RACE_NOT_FOUND` - Race weekend not found

- `500 Internal Server Error` - Server error
  - `DATABASE_ERROR` - Failed to fetch bets
  - `INTERNAL_ERROR` - Unexpected error occurred

### Validation Rules

1. **Authentication**: User must be authenticated with a valid JWT token
2. **Race Weekend ID**: Must be provided as a query parameter
3. **Race Weekend Existence**: Race weekend must exist in the database

### Behavior

- Returns all bets (active, folded, and settled) for the user and specified race
- Bets are ordered by creation date (newest first)
- Returns empty array if user has no bets for the race
- Includes current betting stage for visibility rule application on frontend

### Example Usage

```javascript
const raceWeekendId = '123e4567-e89b-12d3-a456-426614174000';

const response = await fetch(`http://localhost:3000/api/bets/my-bets?race_weekend_id=${raceWeekendId}`, {
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${accessToken}`
  }
});

const data = await response.json();

if (response.ok) {
  console.log('User bets:', data.bets);
  console.log('Current stage:', data.currentStage);
  
  // Filter by status
  const activeBets = data.bets.filter(b => b.status === 'active');
  const foldedBets = data.bets.filter(b => b.status === 'folded');
  const settledBets = data.bets.filter(b => b.status === 'settled');
} else {
  console.error('Error:', data.error);
}
```

### Testing

Run the integration tests:
```bash
# Start Vercel dev server
vercel dev

# In another terminal, run the tests
npm test tests/api/bets-my-bets.test.ts
```

### Key Features

- **Privacy**: Users can only view their own bets (enforced by authentication)
- **Complete History**: Returns all bet statuses (active, folded, settled)
- **Chronological Order**: Newest bets first for easy viewing
- **Stage Context**: Includes current stage for frontend visibility logic
- **Empty State Handling**: Returns empty array instead of error when no bets exist

### Use Cases

1. **Betting Dashboard**: Display user's current bets for active race
2. **Bet Management**: Show which markets user has bet on
3. **History View**: Display folded and settled bets
4. **Modification UI**: Determine which bets can be raised, folded, or switched
5. **Settlement Review**: Show bet outcomes after race completion

## Related Endpoints

- `POST /api/bets/place` - Place a new bet
- `POST /api/bets/raise` - Increase bet amount on same driver
- `POST /api/bets/switch` - Change bet to different driver
- `POST /api/bets/fold` - Withdraw from a bet with partial refund
- `GET /api/odds/[raceId]` - Get current odds for all drivers
