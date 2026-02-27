# Design Document: F1 Betting Platform

## Overview

The F1 Betting Platform is a private, invite-only web application that enables a small friend group (5-20 users) to place virtual bets on Formula 1 race outcomes using "GP coins" with no real money involved. The platform features a sophisticated four-stage betting flow per race weekend, dynamic odds calculation based on pool distribution, real-time updates via Supabase Realtime, and automatic settlement using live F1 data from the OpenF1 API.

### Core Value Proposition

- **Social Competition**: Friends compete throughout the 2026 F1 season (24 races) with persistent GP balances
- **Strategic Depth**: Four-stage betting flow (Blind Bet → Post-Practice → Post-Qualifying → Race) with evolving odds and bet modification options
- **Real-time Engagement**: Live odds updates as users place bets, creating dynamic market conditions
- **Automatic Settlement**: Zero manual work for race results using OpenF1 API integration
- **Mobile-First Experience**: Optimized for betting on-the-go with F1-inspired dark theme

### Technology Stack

- **Frontend**: React 18 + Vite + TypeScript + TailwindCSS + Framer Motion
- **Backend**: Vercel Serverless Functions (no Express, no persistent server)
- **Database**: Supabase PostgreSQL with Row Level Security (RLS)
- **Authentication**: Supabase Auth (email/password with invite codes)
- **Real-time**: Supabase Realtime subscriptions for live odds broadcasting
- **External API**: OpenF1 API for race data and results
- **Scheduling**: Vercel Cron for periodic OpenF1 API polling
- **Deployment**: Vercel (single project for frontend + serverless functions)
- **Fonts**: Barlow Condensed (Google Fonts)
- **Notifications**: react-hot-toast

## Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph "Client Layer"
        Browser[React 18 + Vite SPA]
        Mobile[Mobile Browser]
    end
    
    subgraph "Vercel Platform"
        Frontend[Static Frontend Assets]
        API[Serverless Functions /api/*]
        Cron[Vercel Cron Job]
    end
    
    subgraph "Supabase Platform"
        Auth[Supabase Auth]
        DB[(PostgreSQL Database)]
        Realtime[Realtime Subscriptions]
        RLS[Row Level Security]
    end
    
    subgraph "External Services"
        OpenF1[OpenF1 API]
    end
    
    Browser --> Frontend
    Mobile --> Frontend
    Browser --> API
    Mobile --> API
    Browser -.WebSocket.-> Realtime
    Mobile -.WebSocket.-> Realtime
    
    API --> Auth
    API --> DB
    API --> OpenF1
    Cron --> OpenF1
    Cron --> DB
    
    DB --> RLS
    Realtime --> DB
    Auth --> DB
```


### Architecture Principles

1. **Serverless-First**: No persistent backend server; all API logic runs as Vercel Serverless Functions
2. **Database-Centric**: Supabase PostgreSQL serves as single source of truth with RLS for security
3. **Real-time by Default**: Odds updates pushed to clients via Supabase Realtime, not polling
4. **Stateless Functions**: Each API call is independent; no in-memory state between requests
5. **Cron-Driven Settlement**: Vercel Cron polls OpenF1 API every 60 seconds during active race weekends
6. **Mobile-First UI**: Responsive design starting at 375px viewport width
7. **Optimistic Updates**: UI updates immediately with rollback on server errors

### Data Flow Patterns

#### Bet Placement Flow
```
User Action → Frontend Validation → API Call → Supabase Insert → 
Odds Recalculation → Database Update → Realtime Broadcast → 
All Connected Clients Update UI
```

#### Settlement Flow
```
Vercel Cron (60s) → OpenF1 API Poll → Race Complete? → 
Fetch Results → Settlement Logic → Batch DB Updates → 
Transaction Records → User Balance Updates → Frontend Refresh
```

#### Real-time Odds Flow
```
Any Bet Modification → Trigger Recalculation → Update odds_cache Table → 
Supabase Realtime Detects Change → Push to Subscribed Clients → 
Framer Motion Animated Update
```

## Components and Interfaces

### Frontend Components

#### Page Components

1. **HomePage** (`/`)
   - Displays current active race weekend dashboard
   - Shows user's GP balance prominently
   - Lists upcoming races from 2026 calendar
   - Displays current betting stage with countdown timer
   - Quick links to place/modify bets for active race

2. **BettingPage** (`/bet/[raceId]`)
   - Three-column layout for three betting markets (Race Winner, Podium Top 3, Fastest Lap)
   - Driver selection grid with team colors
   - Real-time odds display (hidden in Stage 1, visible in Stages 2-4)
   - Bet amount input with GP balance validation
   - Action buttons: Place Bet, Raise, Fold, Switch (stage-dependent)
   - Live countdown timer for current betting window
   - Real-time odds updates via Supabase Realtime subscription

3. **LeaderboardPage** (`/leaderboard`)
   - Ranked list of all users by GP balance
   - Displays rank, username, GP balance
   - Highlights current user's position
   - Shows total number of users

4. **WalletPage** (`/wallet`)
   - Transaction history table (paginated, 20 per page)
   - Columns: Type, Amount, Race Weekend, Timestamp, Running Balance
   - Filter by transaction type
   - Export to CSV functionality

5. **AdminPage** (`/admin`)
   - Race weekend activation interface
   - Invite code generation and management
   - Manual settlement controls
   - User management (view users, adjust GP balances)
   - API error logs viewer
   - Cron job execution logs

6. **HowItWorksPage** (`/how-it-works`)
   - Explains four-stage betting flow
   - Odds calculation examples
   - Bet modification fee tables
   - Settlement rules for each market
   - FAQ section

7. **ResultsPage** (`/results/[raceId]`)
   - Race results from OpenF1 API (winner, podium, fastest lap)
   - Final odds for all drivers in all markets
   - User's bets and outcomes
   - Payout calculations breakdown
   - Total GP won/lost for race weekend
   - Shareable race result card


#### Shared Components

1. **Navbar**
   - Logo and platform name
   - GP balance display (always visible)
   - Navigation links: Home, Leaderboard, Wallet, How It Works, Admin (if admin)
   - Logout button
   - Mobile: Hamburger menu

2. **CountdownTimer**
   - Props: `targetDate: Date, onExpire: () => void`
   - Displays time remaining in HH:MM:SS or "X days HH:MM:SS"
   - Updates every second
   - Calls `onExpire` callback when countdown reaches zero
   - Styled with F1 red accent

3. **DriverCard**
   - Props: `driver: Driver, odds: number | null, selected: boolean, teamColor: string`
   - Displays driver name, team, and team color stripe
   - Shows odds (or "?" in Stage 1)
   - Animated selection state with Framer Motion
   - Touch-friendly (min 44px tap target)

4. **BetActionModal**
   - Props: `action: 'raise' | 'fold' | 'switch', currentBet: Bet, stage: number`
   - Displays action-specific form (amount input for raise, driver selector for switch)
   - Shows fee calculation preview
   - Confirms action with user
   - Handles API call and error states

5. **OddsDisplay**
   - Props: `odds: number | null, isBlind: boolean`
   - Displays "?" for blind bets
   - Displays decimal odds (e.g., "2.5x") with Framer Motion animation on change
   - Color-coded: green for favorable, red for unfavorable

6. **TransactionRow**
   - Props: `transaction: Transaction`
   - Displays transaction type icon, amount (+ or -), timestamp, race name
   - Shows running balance after transaction
   - Color-coded by transaction type

7. **WelcomeModal**
   - Displays on first login
   - Explains core concepts: GP coins, betting stages, markets
   - "Don't show again" checkbox
   - Dismissible

### API Endpoints (Vercel Serverless Functions)

All endpoints located in `/api` directory. Each endpoint is a separate serverless function.

#### Authentication Endpoints

1. **POST /api/auth/register**
   - Body: `{ email, password, inviteCode }`
   - Validates invite code (unused, exists in DB)
   - Creates user via Supabase Auth
   - Initializes profile with 10,000 GP
   - Marks invite code as used
   - Returns: `{ user, session }`

2. **POST /api/auth/login**
   - Body: `{ email, password }`
   - Authenticates via Supabase Auth
   - Returns: `{ user, session }`

3. **POST /api/auth/logout**
   - Terminates Supabase session
   - Returns: `{ success: true }`

#### Betting Endpoints

1. **POST /api/bets/place**
   - Body: `{ raceId, market, driverIds, amount }`
   - Validates user has sufficient GP
   - Validates betting stage allows placement
   - Validates user hasn't already bet in this market (Stage 1 only)
   - Deducts GP from user balance
   - Inserts bet record
   - Triggers odds recalculation
   - Returns: `{ bet, newBalance }`

2. **POST /api/bets/raise**
   - Body: `{ betId, additionalAmount }`
   - Validates minimum raise amount (100 GP Stage 2, 200 GP Stage 3)
   - Validates user has sufficient GP
   - Validates betting stage allows raises
   - Deducts GP from user balance
   - Updates bet amount
   - Triggers odds recalculation
   - Returns: `{ bet, newBalance }`

3. **POST /api/bets/fold**
   - Body: `{ betId }`
   - Validates betting stage allows folds
   - Calculates refund (90% Stage 2, 80% Stage 3)
   - Adds refund to user balance
   - Marks bet as folded
   - Records transaction
   - Triggers odds recalculation
   - Returns: `{ refundAmount, newBalance }`

4. **POST /api/bets/switch**
   - Body: `{ betId, newDriverIds }`
   - Validates betting stage allows switches
   - Calculates new bet amount (85% Stage 2, 75% Stage 3)
   - Removes old bet
   - Creates new bet with reduced amount
   - Records transaction
   - Triggers odds recalculation
   - Returns: `{ newBet, newBalance }`

5. **GET /api/bets/my-bets**
   - Query: `{ raceId }`
   - Returns all user's bets for specified race
   - Returns: `{ bets: Bet[] }`


#### Odds Endpoints

1. **GET /api/odds/[raceId]**
   - Returns current odds for all drivers in all markets for specified race
   - Checks odds_cache table first (performance optimization)
   - Returns: `{ raceWinner: { [driverId]: odds }, podium: { [driverId]: odds }, fastestLap: { [driverId]: odds } }`

#### Admin Endpoints

1. **POST /api/admin/activate-weekend**
   - Body: `{ raceId }`
   - Validates user is admin
   - Validates no other race is currently active
   - Sets race status to "active"
   - Sets stage to 1 (Blind Bet)
   - Returns: `{ race }`

2. **POST /api/admin/invite-codes**
   - Body: `{ count }`
   - Validates user is admin
   - Generates `count` unique alphanumeric invite codes
   - Inserts into database
   - Returns: `{ codes: string[] }`

3. **GET /api/admin/invite-codes**
   - Validates user is admin
   - Returns all invite codes with usage status
   - Returns: `{ codes: InviteCode[] }`

4. **POST /api/admin/settle**
   - Body: `{ raceId, winner, podium, fastestLap }`
   - Validates user is admin
   - Executes settlement logic for all three markets
   - Updates user balances
   - Records transactions
   - Marks race as settled
   - Returns: `{ settledBets: number, totalPayout: number }`

5. **GET /api/admin/logs**
   - Query: `{ type: 'cron' | 'api-error', limit, offset }`
   - Validates user is admin
   - Returns paginated logs
   - Returns: `{ logs: Log[], total: number }`

6. **POST /api/admin/adjust-balance**
   - Body: `{ userId, amount, reason }`
   - Validates user is admin
   - Adjusts user GP balance
   - Records transaction with admin identifier
   - Returns: `{ newBalance }`

7. **GET /api/admin/users**
   - Validates user is admin
   - Returns all users with email, registration date, GP balance
   - Returns: `{ users: User[] }`

#### General Endpoints

1. **GET /api/leaderboard**
   - Returns all users ranked by GP balance (descending)
   - Returns: `{ leaderboard: { rank, userId, username, balance }[] }`

2. **GET /api/race-weekend**
   - Returns currently active race weekend with stage and countdown info
   - Returns: `{ race: Race | null, stage: number, stageEndTime: Date }`

3. **GET /api/transactions**
   - Query: `{ userId, limit, offset }`
   - Returns paginated transaction history for user
   - Returns: `{ transactions: Transaction[], total: number }`

#### Cron Endpoint

1. **GET /api/cron/poll-openf1**
   - Triggered by Vercel Cron every 60 seconds
   - Checks if any race weekend is active
   - If active, polls OpenF1 API for session status
   - If race completed, fetches results and triggers settlement
   - Logs execution to cron_logs table
   - Returns: `{ polled: boolean, settled: boolean }`

### Database Schema

#### Tables

1. **profiles** (extends Supabase auth.users)
```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  username TEXT,
  gp_balance INTEGER NOT NULL DEFAULT 10000,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

2. **invite_codes**
```sql
CREATE TABLE invite_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  used BOOLEAN NOT NULL DEFAULT false,
  used_by UUID REFERENCES profiles(id),
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ
);
```

3. **drivers**
```sql
CREATE TABLE drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  team TEXT NOT NULL,
  team_color TEXT NOT NULL, -- hex color code
  driver_number INTEGER NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

4. **race_weekends**
```sql
CREATE TABLE race_weekends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL, -- e.g., "Australian Grand Prix"
  circuit TEXT NOT NULL,
  country TEXT NOT NULL,
  scheduled_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming', -- upcoming, active, completed
  current_stage INTEGER DEFAULT 0, -- 0=inactive, 1=blind, 2=post-practice, 3=post-qualifying, 4=race
  stage_end_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);
```

5. **sessions**
```sql
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_weekend_id UUID NOT NULL REFERENCES race_weekends(id) ON DELETE CASCADE,
  session_type TEXT NOT NULL, -- practice, qualifying, race
  scheduled_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled, in_progress, completed
  openf1_session_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```


6. **bets**
```sql
CREATE TABLE bets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  race_weekend_id UUID NOT NULL REFERENCES race_weekends(id) ON DELETE CASCADE,
  market TEXT NOT NULL, -- race_winner, podium, fastest_lap
  driver_ids JSONB NOT NULL, -- array of driver UUIDs (1 for winner/fastest, 3 for podium)
  amount INTEGER NOT NULL,
  placed_at_stage INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', -- active, folded, settled
  payout INTEGER DEFAULT 0,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, race_weekend_id, market, status) WHERE status = 'active'
);
```

7. **transactions**
```sql
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL, -- initial_balance, bet_placed, raise, fold, switch, payout, manual_adjustment
  amount INTEGER NOT NULL, -- positive for credits, negative for debits
  balance_after INTEGER NOT NULL,
  race_weekend_id UUID REFERENCES race_weekends(id),
  bet_id UUID REFERENCES bets(id),
  admin_id UUID REFERENCES profiles(id), -- for manual adjustments
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

8. **odds_cache**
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

9. **cron_logs**
```sql
CREATE TABLE cron_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  race_weekend_id UUID REFERENCES race_weekends(id),
  openf1_response JSONB,
  error TEXT,
  settled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

10. **race_results**
```sql
CREATE TABLE race_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_weekend_id UUID NOT NULL UNIQUE REFERENCES race_weekends(id) ON DELETE CASCADE,
  winner_driver_id UUID NOT NULL REFERENCES drivers(id),
  podium_driver_ids JSONB NOT NULL, -- array of 3 driver UUIDs
  fastest_lap_driver_id UUID NOT NULL REFERENCES drivers(id),
  openf1_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### Row Level Security (RLS) Policies

1. **profiles**
   - Users can read all profiles (for leaderboard)
   - Users can update only their own profile
   - Only admins can update `is_admin` and `gp_balance` fields

2. **invite_codes**
   - Anyone can read unused codes (for registration validation)
   - Only admins can insert and read all codes

3. **drivers**
   - All users can read (public data)
   - Only admins can insert/update

4. **race_weekends**
   - All users can read
   - Only admins can insert/update

5. **sessions**
   - All users can read
   - Only admins can insert/update

6. **bets**
   - Users can read only their own bets
   - Users can insert their own bets
   - Users can update only their own active bets
   - Admins can read all bets

7. **transactions**
   - Users can read only their own transactions
   - System can insert (via service role key)
   - Admins can read all transactions

8. **odds_cache**
   - All users can read
   - System can insert/update (via service role key)

9. **cron_logs**
   - Only admins can read
   - System can insert (via service role key)

10. **race_results**
    - All users can read
    - System can insert (via service role key)

### External API Integration

#### OpenF1 API

Base URL: `https://api.openf1.org/v1`

**Endpoints Used:**

1. **GET /sessions**
   - Query: `{ country_name, session_name, year }` or `{ session_key }`
   - Returns session metadata including status, start/end times
   - Response includes: `session_key`, `session_name`, `session_type`, `date_start`, `date_end`, `circuit_short_name`, `country_name`, `year`
   - Used to find session keys and detect when sessions complete
   - Example: `/sessions?country_name=Belgium&session_name=Race&year=2026`

2. **GET /session_result**
   - Query: `{ session_key }` with optional filters like `position<=3`
   - Returns final standings after a session
   - Response includes: `driver_number`, `position`, `gap_to_leader`, `duration`, `dnf`, `dns`, `dsq`, `number_of_laps`
   - Used to determine race winner, podium finishers, and fastest lap
   - For qualifying: `duration` is an array of three values [Q1, Q2, Q3]
   - For races: `duration` is total race time in seconds
   - Example: `/session_result?session_key=7782&position<=3`

**Polling Strategy:**
- Vercel Cron executes `/api/cron/poll-openf1` every 60 seconds
- Function checks if race weekend is active
- Polls OpenF1 `/sessions` endpoint with race weekend details to get session_key and check date_end
- If current time > date_end (session completed), fetches `/session_result` with session_key
- Parses session_result to extract:
  - Race winner: driver with position = 1
  - Podium: drivers with position <= 3
  - Fastest lap: driver with minimum duration value
- Triggers settlement logic with extracted results
- Logs all executions to `cron_logs` table

**Error Handling:**
- Retry failed requests up to 3 times with exponential backoff (1s, 2s, 4s)
- Handle 404 responses (session not found yet) gracefully - log and retry next cycle
- Log all errors to `cron_logs` table with full error details and API response
- If session_result returns empty array, log "no results yet" and retry next cycle
- Send notification to admins via email (future enhancement)
- Provide admin interface to manually trigger settlement if automatic fails

**Data Mapping:**
- OpenF1 `driver_number` maps to our `drivers.driver_number` field
- OpenF1 `session_key` stored in our `sessions.openf1_session_key` field
- OpenF1 `position` field determines race winner (position=1) and podium (position<=3)
- OpenF1 `duration` field (minimum value) determines fastest lap driver
- OpenF1`dnf`, `dns`, `dsq` flags used to validate results


## Data Models

### Core Domain Models

#### User Profile
```typescript
interface Profile {
  id: string; // UUID
  email: string;
  username: string | null;
  gpBalance: number; // integer, no decimals
  isAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Driver
```typescript
interface Driver {
  id: string; // UUID
  name: string;
  team: string;
  teamColor: string; // hex color code (e.g., "#e8002d")
  driverNumber: number; // 1-99
  createdAt: Date;
}
```

#### Race Weekend
```typescript
interface RaceWeekend {
  id: string; // UUID
  name: string; // e.g., "Australian Grand Prix"
  circuit: string;
  country: string;
  scheduledDate: Date;
  status: 'upcoming' | 'active' | 'completed';
  currentStage: 0 | 1 | 2 | 3 | 4; // 0=inactive, 1=blind, 2=post-practice, 3=post-qualifying, 4=race
  stageEndTime: Date | null;
  createdAt: Date;
  settledAt: Date | null;
}
```

#### Bet
```typescript
interface Bet {
  id: string; // UUID
  userId: string;
  raceWeekendId: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driverIds: string[]; // 1 driver for winner/fastest, 3 for podium
  amount: number; // integer GP amount
  placedAtStage: 1 | 2 | 3;
  status: 'active' | 'folded' | 'settled';
  payout: number; // 0 until settled
  settledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Transaction
```typescript
interface Transaction {
  id: string; // UUID
  userId: string;
  transactionType: 
    | 'initial_balance'
    | 'bet_placed'
    | 'raise'
    | 'fold'
    | 'switch'
    | 'payout'
    | 'manual_adjustment';
  amount: number; // positive for credits, negative for debits
  balanceAfter: number;
  raceWeekendId: string | null;
  betId: string | null;
  adminId: string | null; // for manual adjustments
  notes: string | null;
  createdAt: Date;
}
```

#### Odds Cache Entry
```typescript
interface OddsCache {
  id: string; // UUID
  raceWeekendId: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driverId: string;
  odds: number | null; // decimal (e.g., 2.5)
  totalPool: number; // total GP in this market
  totalOnDriver: number; // total GP on this specific driver
  updatedAt: Date;
}
```

#### Race Result
```typescript
interface RaceResult {
  id: string; // UUID
  raceWeekendId: string;
  winnerDriverId: string;
  podiumDriverIds: string[]; // array of 3 driver UUIDs
  fastestLapDriverId: string;
  openf1Data: any; // raw OpenF1 API response
  createdAt: Date;
}
```

#### Invite Code
```typescript
interface InviteCode {
  id: string; // UUID
  code: string; // unique alphanumeric
  used: boolean;
  usedBy: string | null; // user UUID
  createdBy: string; // admin UUID
  createdAt: Date;
  usedAt: Date | null;
}
```

### Business Logic Models

#### Betting Stage State Machine
```typescript
enum BettingStage {
  INACTIVE = 0,
  BLIND_BET = 1,
  POST_PRACTICE = 2,
  POST_QUALIFYING = 3,
  RACE = 4
}

interface StageTransition {
  from: BettingStage;
  to: BettingStage;
  trigger: 'admin_activate' | 'practice_complete' | 'qualifying_complete' | 'race_start';
  duration: number | null; // milliseconds, null for indefinite
}

const STAGE_TRANSITIONS: StageTransition[] = [
  { from: INACTIVE, to: BLIND_BET, trigger: 'admin_activate', duration: null },
  { from: BLIND_BET, to: POST_PRACTICE, trigger: 'practice_complete', duration: 24 * 60 * 60 * 1000 }, // 24 hours
  { from: POST_PRACTICE, to: POST_QUALIFYING, trigger: 'qualifying_complete', duration: null }, // until race start
  { from: POST_QUALIFYING, to: RACE, trigger: 'race_start', duration: null }
];
```

#### Bet Modification Fees
```typescript
interface BetModificationFees {
  stage: 2 | 3;
  fold: number; // percentage kept (e.g., 0.9 = 90% refund, 10% fee)
  switch: number; // percentage transferred (e.g., 0.85 = 85% transferred, 15% fee)
  minRaise: number; // minimum GP amount for raise
}

const MODIFICATION_FEES: Record<2 | 3, BetModificationFees> = {
  2: { stage: 2, fold: 0.9, switch: 0.85, minRaise: 100 },
  3: { stage: 3, fold: 0.8, switch: 0.75, minRaise: 200 }
};
```

#### Odds Calculation
```typescript
interface OddsCalculation {
  market: string;
  driverId: string;
  totalPool: number; // sum of all bets in this market
  totalOnDriver: number; // sum of bets on this specific driver
  odds: number | null; // totalPool / totalOnDriver, null if totalOnDriver is 0
}

function calculateOdds(market: string, driverId: string, bets: Bet[]): OddsCalculation {
  const marketBets = bets.filter(b => b.market === market && b.status === 'active');
  const totalPool = marketBets.reduce((sum, b) => sum + b.amount, 0);
  const totalOnDriver = marketBets
    .filter(b => b.driverIds.includes(driverId))
    .reduce((sum, b) => sum + b.amount, 0);
  
  const odds = totalOnDriver > 0 ? totalPool / totalOnDriver : null;
  
  return { market, driverId, totalPool, totalOnDriver, odds };
}
```

#### Settlement Calculation
```typescript
interface SettlementResult {
  betId: string;
  userId: string;
  market: string;
  betAmount: number;
  odds: number;
  correctPicks: number; // for podium market
  payout: number;
}

function calculatePayout(bet: Bet, result: RaceResult, odds: number): number {
  if (bet.market === 'race_winner') {
    const isWinner = bet.driverIds[0] === result.winnerDriverId;
    return isWinner ? Math.floor(bet.amount * odds) : 0;
  }
  
  if (bet.market === 'fastest_lap') {
    const isWinner = bet.driverIds[0] === result.fastestLapDriverId;
    return isWinner ? Math.floor(bet.amount * odds) : 0;
  }
  
  if (bet.market === 'podium') {
    const correctPicks = bet.driverIds.filter(id => 
      result.podiumDriverIds.includes(id)
    ).length;
    
    if (correctPicks === 3) return Math.floor(bet.amount * odds);
    if (correctPicks === 2) return Math.floor(bet.amount * odds * 0.4);
    return 0;
  }
  
  return 0;
}
```

### 2026 F1 Season Data

#### Race Calendar (24 Races)
```typescript
const RACE_CALENDAR_2026: Omit<RaceWeekend, 'id' | 'status' | 'currentStage' | 'stageEndTime' | 'createdAt' | 'settledAt'>[] = [
  { name: "Australian Grand Prix", circuit: "Albert Park Circuit", country: "Australia", scheduledDate: new Date("2026-03-08") },
  { name: "Chinese Grand Prix", circuit: "Shanghai International Circuit", country: "China", scheduledDate: new Date("2026-03-15") },
  { name: "Japanese Grand Prix", circuit: "Suzuka Circuit", country: "Japan", scheduledDate: new Date("2026-03-29") },
  { name: "Bahrain Grand Prix", circuit: "Bahrain International Circuit", country: "Bahrain", scheduledDate: new Date("2026-04-12") },
  { name: "Saudi Arabian Grand Prix", circuit: "Jeddah Corniche Circuit", country: "Saudi Arabia", scheduledDate: new Date("2026-04-19") },
  { name: "Miami Grand Prix", circuit: "Miami International Autodrome", country: "USA", scheduledDate: new Date("2026-05-03") },
  { name: "Canadian Grand Prix", circuit: "Circuit Gilles Villeneuve", country: "Canada", scheduledDate: new Date("2026-05-24") },
  { name: "Monaco Grand Prix", circuit: "Circuit de Monaco", country: "Monaco", scheduledDate: new Date("2026-06-07") },
  { name: "Barcelona-Catalunya Grand Prix", circuit: "Circuit de Barcelona-Catalunya", country: "Spain", scheduledDate: new Date("2026-06-14") },
  { name: "Austrian Grand Prix", circuit: "Red Bull Ring", country: "Austria", scheduledDate: new Date("2026-06-28") },
  { name: "British Grand Prix", circuit: "Silverstone Circuit", country: "United Kingdom", scheduledDate: new Date("2026-07-05") },
  { name: "Belgian Grand Prix", circuit: "Circuit de Spa-Francorchamps", country: "Belgium", scheduledDate: new Date("2026-07-19") },
  { name: "Hungarian Grand Prix", circuit: "Hungaroring", country: "Hungary", scheduledDate: new Date("2026-07-26") },
  { name: "Dutch Grand Prix", circuit: "Circuit Zandvoort", country: "Netherlands", scheduledDate: new Date("2026-08-23") },
  { name: "Italian Grand Prix", circuit: "Autodromo Nazionale di Monza", country: "Italy", scheduledDate: new Date("2026-09-06") },
  { name: "Spanish Grand Prix", circuit: "IFEMA Madrid Street Circuit", country: "Spain", scheduledDate: new Date("2026-09-13") },
  { name: "Azerbaijan Grand Prix", circuit: "Baku City Circuit", country: "Azerbaijan", scheduledDate: new Date("2026-09-26") }, // Saturday Race
  { name: "Singapore Grand Prix", circuit: "Marina Bay Street Circuit", country: "Singapore", scheduledDate: new Date("2026-10-11") },
  { name: "United States Grand Prix", circuit: "Circuit of the Americas", country: "USA", scheduledDate: new Date("2026-10-25") },
  { name: "Mexico City Grand Prix", circuit: "Autódromo Hermanos Rodríguez", country: "Mexico", scheduledDate: new Date("2026-11-01") },
  { name: "São Paulo Grand Prix", circuit: "Autódromo José Carlos Pace", country: "Brazil", scheduledDate: new Date("2026-11-08") },
  { name: "Las Vegas Grand Prix", circuit: "Las Vegas Street Circuit", country: "USA", scheduledDate: new Date("2026-11-21") }, // Saturday Race
  { name: "Qatar Grand Prix", circuit: "Lusail International Circuit", country: "Qatar", scheduledDate: new Date("2026-11-29") },
  { name: "Abu Dhabi Grand Prix", circuit: "Yas Marina Circuit", country: "UAE", scheduledDate: new Date("2026-12-06") }
];
```


#### Driver Roster (22 Drivers)
```typescript
const DRIVER_ROSTER_2026: Omit<Driver, 'id' | 'createdAt'>[] = [
  { name: "Lando Norris", team: "McLaren", teamColor: "#FF8000", driverNumber: 1 },
  { name: "Oscar Piastri", team: "McLaren", teamColor: "#FF8000", driverNumber: 81 },
  { name: "Max Verstappen", team: "Red Bull Racing", teamColor: "#3671C6", driverNumber: 3 },
  { name: "Isack Hadjar", team: "Red Bull Racing", teamColor: "#3671C6", driverNumber: 6 },
  { name: "George Russell", team: "Mercedes", teamColor: "#27F4D2", driverNumber: 63 },
  { name: "Andrea Kimi Antonelli", team: "Mercedes", teamColor: "#27F4D2", driverNumber: 12 },
  { name: "Charles Leclerc", team: "Ferrari", teamColor: "#E8002D", driverNumber: 16 },
  { name: "Lewis Hamilton", team: "Ferrari", teamColor: "#E8002D", driverNumber: 44 },
  { name: "Fernando Alonso", team: "Aston Martin", teamColor: "#229971", driverNumber: 14 },
  { name: "Lance Stroll", team: "Aston Martin", teamColor: "#229971", driverNumber: 18 },
  { name: "Alex Albon", team: "Williams", teamColor: "#64C4FF", driverNumber: 23 },
  { name: "Carlos Sainz", team: "Williams", teamColor: "#64C4FF", driverNumber: 55 },
  { name: "Liam Lawson", team: "Racing Bulls", teamColor: "#6692FF", driverNumber: 30 },
  { name: "Arvid Lindblad", team: "Racing Bulls", teamColor: "#6692FF", driverNumber: 41 },
  { name: "Esteban Ocon", team: "Haas", teamColor: "#B6BABD", driverNumber: 31 },
  { name: "Oliver Bearman", team: "Haas", teamColor: "#B6BABD", driverNumber: 87 },
  { name: "Nico Hulkenberg", team: "Audi", teamColor: "#000000", driverNumber: 27 },
  { name: "Gabriel Bortoleto", team: "Audi", teamColor: "#000000", driverNumber: 5 },
  { name: "Pierre Gasly", team: "Alpine", teamColor: "#0093CC", driverNumber: 10 },
  { name: "Franco Colapinto", team: "Alpine", teamColor: "#0093CC", driverNumber: 43 },
  { name: "Sergio Perez", team: "Cadillac", teamColor: "#FFD700", driverNumber: 11 },
  { name: "Valtteri Bottas", team: "Cadillac", teamColor: "#FFD700", driverNumber: 77 }
];
```

### Configuration File Formats

#### Race Schedule Configuration (YAML)
```yaml
# races.yaml
races:
  - name: "Bahrain Grand Prix"
    circuit: "Bahrain International Circuit"
    country: "Bahrain"
    date: "2026-03-01"
  - name: "Saudi Arabian Grand Prix"
    circuit: "Jeddah Corniche Circuit"
    country: "Saudi Arabia"
    date: "2026-03-08"
  # ... remaining 22 races
```

#### Driver Roster Configuration (YAML)
```yaml
# drivers.yaml
drivers:
  - name: "Max Verstappen"
    team: "Red Bull Racing"
    team_color: "#3671C6"
    number: 1
  - name: "Sergio Perez"
    team: "Red Bull Racing"
    team_color: "#3671C6"
    number: 11
  # ... remaining 20 drivers
```

#### Configuration Parser Interface
```typescript
interface ConfigParser {
  parseRaces(yaml: string): RaceWeekend[];
  parseDrivers(yaml: string): Driver[];
  validateRaces(races: RaceWeekend[]): ValidationResult;
  validateDrivers(drivers: Driver[]): ValidationResult;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

interface ConfigPrettyPrinter {
  formatRaces(races: RaceWeekend[]): string; // YAML output
  formatDrivers(drivers: Driver[]): string; // YAML output
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Authentication and User Management Properties

#### Property 1: Valid Registration Creates Account

*For any* valid email, password, and unused invite code, submitting registration should create a new user account with 10,000 GP balance and mark the invite code as used.

**Validates: Requirements 1.2, 2.4, 3.1**

#### Property 2: Invalid Invite Code Rejects Registration

*For any* registration attempt with an invalid or already-used invite code, the system should reject the registration and return an error.

**Validates: Requirements 1.3**

#### Property 3: Valid Login Grants Access

*For any* registered user with correct credentials, login should authenticate successfully and establish a session.

**Validates: Requirements 1.5**

#### Property 4: Invalid Login Rejects Access

*For any* login attempt with incorrect credentials, the system should reject authentication and return an error.

**Validates: Requirements 1.6**

#### Property 5: Session Persistence

*For any* authenticated user session, refreshing the page should maintain the session without requiring re-authentication.

**Validates: Requirements 1.7**

#### Property 6: Logout Terminates Session

*For any* authenticated user, logging out should terminate the session and require re-authentication for subsequent access.

**Validates: Requirements 1.8**

#### Property 7: Invite Code Uniqueness

*For any* set of generated invite codes, all codes should be unique (no duplicates).

**Validates: Requirements 2.2**

### Race Weekend Management Properties

#### Property 8: Race Activation State Transition

*For any* inactive race weekend, when an admin activates it, the race status should change to "active" and current stage should be set to 1 (Blind Bet).

**Validates: Requirements 4.3**

#### Property 9: Single Active Race Invariant

*For any* system state, at most one race weekend should have status "active" at any given time.

**Validates: Requirements 4.4**

#### Property 10: Duplicate Activation Rejection

*For any* attempt to activate a race weekend when another race is already active, the system should reject the activation and return an error.

**Validates: Requirements 4.5**

### Betting Flow Properties

#### Property 11: Sufficient Balance Validation

*For any* bet placement attempt, if the user's GP balance is less than the bet amount, the system should reject the bet and return an error.

**Validates: Requirements 5.4**

#### Property 12: Valid Bet Placement

*For any* valid bet (sufficient balance, valid stage, valid market), placing the bet should deduct the bet amount from user balance and create a bet record.

**Validates: Requirements 5.5**

#### Property 13: One Bet Per Market in Stage 1

*For any* user in Stage 1, the user should have at most one active bet per market (race_winner, podium, fastest_lap).

**Validates: Requirements 5.6**

#### Property 14: Duplicate Bet Rejection in Stage 1

*For any* attempt to place a second bet in the same market during Stage 1, the system should reject the bet and return an error.

**Validates: Requirements 5.7**

#### Property 15: Stage 1 Bet Privacy

*For any* user's bet in Stage 1, other users should not be able to view the bet selections (driver choices).

**Validates: Requirements 5.8**

#### Property 16: Blind Bet Prerequisite

*For any* user attempting to modify bets in Stages 2 or 3, the user must have placed a blind bet in Stage 1 for that market.

**Validates: Requirements 5.9**

### Odds Calculation Properties

#### Property 17: Odds Formula Correctness

*For any* driver in any market, the calculated odds should equal (total_pool_for_market / total_gp_on_driver), or null if total_gp_on_driver is zero.

**Validates: Requirements 6.1, 6.2**

#### Property 18: Odds Recalculation Trigger

*For any* bet modification (place, raise, fold, switch), the system should recalculate odds for all drivers in the affected market.

**Validates: Requirements 6.3**

### Real-time Update Properties

#### Property 19: Odds Broadcast on Change

*For any* odds recalculation that changes values in the database, the system should broadcast the updated odds to all connected clients via Supabase Realtime.

**Validates: Requirements 7.2**

#### Property 20: Subscription Cleanup

*For any* user navigating away from betting pages, the system should close the Realtime subscription for that user.

**Validates: Requirements 7.6**

### Stage Transition Properties

#### Property 21: Practice Complete Transition

*For any* race weekend in Stage 1, when practice sessions complete, the system should transition to Stage 2 and reveal odds to all users.

**Validates: Requirements 8.1, 8.3**

#### Property 22: Stage 2 Actions Enabled

*For any* race weekend in Stage 2, users should be able to perform Raise, Fold, and Switch actions on their bets.

**Validates: Requirements 8.4**

#### Property 23: Stage 2 Expiration Transition

*For any* race weekend in Stage 2, when the 24-hour window expires, the system should disable bet modifications and transition to Stage 3.

**Validates: Requirements 8.5**

#### Property 24: Stage 2 Visibility Rules

*For any* bet in Stage 2, all users should be able to view the driver selections (but not amounts) of other users' bets.

**Validates: Requirements 8.6**

#### Property 25: Qualifying Complete Transition

*For any* race weekend in Stage 2, when qualifying completes, the system should transition to Stage 3.

**Validates: Requirements 12.1**

#### Property 26: Stage 3 Actions with Higher Fees

*For any* race weekend in Stage 3, users should be able to perform Raise, Fold, and Switch actions with higher fees than Stage 2.

**Validates: Requirements 12.3**

#### Property 27: Race Start Transition

*For any* race weekend in Stage 3, when race start time is reached, the system should disable all bet modifications and transition to Stage 4.

**Validates: Requirements 12.4**

#### Property 28: Stage 3 Full Visibility

*For any* bet in Stage 3, all users should be able to view both driver selections and bet amounts of other users' bets.

**Validates: Requirements 12.5**

### Bet Modification Properties

#### Property 29: Minimum Raise Stage 2

*For any* raise attempt in Stage 2, if the additional amount is less than 100 GP, the system should reject the raise and return an error.

**Validates: Requirements 9.3**

#### Property 30: Minimum Raise Stage 3

*For any* raise attempt in Stage 3, if the additional amount is less than 200 GP, the system should reject the raise and return an error.

**Validates: Requirements 9.4**

#### Property 31: Raise Operation

*For any* valid raise, the system should deduct the additional amount from user balance and add it to the existing bet amount, with no fee applied.

**Validates: Requirements 9.5, 9.6**

#### Property 32: Insufficient Balance Raise Rejection

*For any* raise attempt where user balance is less than the additional amount, the system should reject the raise and return an error.

**Validates: Requirements 9.7**

#### Property 33: Fold Refund Stage 2

*For any* fold action in Stage 2, the refund should equal 90% of the bet amount (rounded down to nearest integer).

**Validates: Requirements 10.2, 10.7**

#### Property 34: Fold Refund Stage 3

*For any* fold action in Stage 3, the refund should equal 80% of the bet amount (rounded down to nearest integer).

**Validates: Requirements 10.3, 10.7**

#### Property 35: Fold Operation

*For any* valid fold, the system should add the calculated refund to user balance, mark the bet as folded, and record a transaction.

**Validates: Requirements 10.4, 10.5, 10.6**

#### Property 36: Switch Fee Stage 2

*For any* switch action in Stage 2, the new bet amount should equal 85% of the original bet amount (rounded down to nearest integer).

**Validates: Requirements 11.3, 11.7**

#### Property 37: Switch Fee Stage 3

*For any* switch action in Stage 3, the new bet amount should equal 75% of the original bet amount (rounded down to nearest integer).

**Validates: Requirements 11.4, 11.7**

#### Property 38: Switch Operation

*For any* valid switch, the system should remove the original bet, create a new bet with the calculated reduced amount, and record a transaction.

**Validates: Requirements 11.5, 11.6**

### Settlement Properties

#### Property 39: Race Completion Detection

*For any* active race weekend in Stage 4, when OpenF1 API reports race session status as "completed", the system should retrieve final race results.

**Validates: Requirements 13.3**

#### Property 40: Race Data Persistence

*For any* retrieved race results from OpenF1 API, the system should store the data in Supabase for settlement processing.

**Validates: Requirements 13.4**

#### Property 41: Inactive Race Polling Skip

*For any* cron execution when no race weekend is active, the system should skip OpenF1 API polling.

**Validates: Requirements 13.5**

#### Property 42: API Error Logging

*For any* OpenF1 API error, the system should log the error to cron_logs table and retry on the next scheduled execution.

**Validates: Requirements 13.6**

#### Property 43: Race Winner Identification

*For any* race results from OpenF1 API, the system should correctly identify the race winner from the position data.

**Validates: Requirements 14.1**

#### Property 44: Winning Bet Identification

*For any* race winner, the system should identify all active bets in the race_winner market that selected that driver.

**Validates: Requirements 14.2**

#### Property 45: Race Winner Payout Calculation

*For any* winning bet in the race_winner market, the payout should equal (bet_amount * odds) rounded down to the nearest integer.

**Validates: Requirements 14.3**

#### Property 46: Winner Payout Distribution

*For any* winning bet, the system should add the calculated payout to the user's GP balance and mark the bet as settled.

**Validates: Requirements 14.4, 14.5**

#### Property 47: Settlement Transaction Recording

*For any* settled bet, the system should record a transaction in Transaction_History with the payout amount.

**Validates: Requirements 14.6**

#### Property 48: Losing Bet Settlement

*For any* losing bet in the race_winner market, the system should mark the bet as settled with zero payout.

**Validates: Requirements 14.7**

#### Property 49: Podium Identification

*For any* race results from OpenF1 API, the system should correctly identify the top 3 finishing drivers from the position data.

**Validates: Requirements 15.1**

#### Property 50: Podium Bet Identification

*For any* race results, the system should identify all active bets in the podium market.

**Validates: Requirements 15.2**

#### Property 51: Podium Correct Pick Counting

*For any* podium bet, the system should count how many of the user's 3 selected drivers finished in the actual top 3.

**Validates: Requirements 15.3**

#### Property 52: Podium Perfect Prediction Payout

*For any* podium bet where all 3 selected drivers are correct, the payout should equal (bet_amount * odds) rounded down to the nearest integer.

**Validates: Requirements 15.4, 15.9**

#### Property 53: Podium Partial Prediction Payout

*For any* podium bet where exactly 2 selected drivers are correct, the payout should equal (bet_amount * odds * 0.4) rounded down to the nearest integer.

**Validates: Requirements 15.5, 15.9**

#### Property 54: Podium Insufficient Prediction Payout

*For any* podium bet where 1 or 0 selected drivers are correct, the payout should equal 0.

**Validates: Requirements 15.6**

#### Property 55: Podium Payout Distribution

*For any* podium bet, the system should add the calculated payout to the user's GP balance and mark the bet as settled.

**Validates: Requirements 15.7, 15.8**

#### Property 56: Fastest Lap Identification

*For any* race results from OpenF1 API, the system should correctly identify the driver with the fastest lap from the lap data.

**Validates: Requirements 16.1**

#### Property 57: Fastest Lap Bet Identification

*For any* fastest lap driver, the system should identify all active bets in the fastest_lap market that selected that driver.

**Validates: Requirements 16.2**

#### Property 58: Fastest Lap Payout Calculation

*For any* winning bet in the fastest_lap market, the payout should equal (bet_amount * odds) rounded down to the nearest integer.

**Validates: Requirements 16.3**

#### Property 59: Fastest Lap Payout Distribution

*For any* winning fastest lap bet, the system should add the calculated payout to the user's GP balance and mark the bet as settled.

**Validates: Requirements 16.4, 16.5**

#### Property 60: Fastest Lap Transaction Recording

*For any* settled fastest lap bet, the system should record a transaction in Transaction_History with the payout amount.

**Validates: Requirements 16.6**

#### Property 61: Fastest Lap Losing Bet Settlement

*For any* losing bet in the fastest_lap market, the system should mark the bet as settled with zero payout.

**Validates: Requirements 16.7**

### Manual Settlement Properties

#### Property 62: Manual Result Validation

*For any* manually entered race results, the system should validate that all selected drivers exist in the 2026 roster.

**Validates: Requirements 17.3**

#### Property 63: Manual Settlement Equivalence

*For any* race results (manual or automatic), the settlement logic should produce identical payouts given the same inputs.

**Validates: Requirements 17.4**

#### Property 64: Manual Settlement Admin Tracking

*For any* manual settlement transaction, the system should record the admin's user ID in the transaction record.

**Validates: Requirements 17.5**

### Leaderboard and Transaction Properties

#### Property 65: Leaderboard Sorting

*For any* set of users, the leaderboard should rank them in descending order by GP balance (highest balance first).

**Validates: Requirements 18.2**

#### Property 66: Transaction Chronological Ordering

*For any* user's transaction history, transactions should be listed in reverse chronological order (newest first).

**Validates: Requirements 19.2**

#### Property 67: Transaction Categorization

*For any* transaction, it should be categorized as one of: initial_balance, bet_placed, raise, fold, switch, payout, or manual_adjustment.

**Validates: Requirements 19.4**

#### Property 68: Running Balance Calculation

*For any* transaction in a user's history, the running balance should equal the previous balance plus the transaction amount.

**Validates: Requirements 19.5**

#### Property 69: Race Weekend GP Total

*For any* settled race weekend, the total GP won or lost for a user should equal the sum of all payouts minus all bet amounts for that race.

**Validates: Requirements 20.5**

### Timer and Formatting Properties

#### Property 70: Short Duration Timer Format

*For any* countdown duration under 24 hours, the timer should display in "HH:MM:SS" format.

**Validates: Requirements 24.3**

#### Property 71: Long Duration Timer Format

*For any* countdown duration of 24 hours or more, the timer should display in "X days HH:MM:SS" format.

**Validates: Requirements 24.4**

#### Property 72: Countdown Expiration Transition

*For any* countdown timer that reaches zero, the system should automatically trigger the transition to the next betting stage.

**Validates: Requirements 24.5**

#### Property 73: Timezone Conversion

*For any* countdown timer, the displayed time should be converted to the user's local timezone.

**Validates: Requirements 24.6**

### Data Seeding Properties

#### Property 74: Race Data Completeness

*For any* seeded race, the database record should contain race name, circuit, country, and scheduled date.

**Validates: Requirements 25.2**

#### Property 75: Driver Data Completeness

*For any* seeded driver, the database record should contain driver name, team, and team color hex code.

**Validates: Requirements 25.4**

#### Property 76: Seeding Idempotence

*For any* database state, running the seeding script multiple times should not create duplicate races or drivers.

**Validates: Requirements 25.6**

### Configuration Parsing Properties

#### Property 77: Race Configuration Parsing

*For any* valid race schedule YAML file, the parser should successfully parse it into Race objects with all required fields.

**Validates: Requirements 26.1**

#### Property 78: Race Configuration Validation Errors

*For any* invalid race schedule YAML file, the parser should return descriptive validation errors indicating what is wrong.

**Validates: Requirements 26.2**

#### Property 79: Driver Configuration Parsing

*For any* valid driver roster YAML file, the parser should successfully parse it into Driver objects with all required fields.

**Validates: Requirements 26.3**

#### Property 80: Driver Configuration Validation Errors

*For any* invalid driver roster YAML file, the parser should return descriptive validation errors indicating what is wrong.

**Validates: Requirements 26.4**

#### Property 81: Configuration Formatting

*For any* valid Race or Driver object, the pretty printer should format it into valid YAML configuration.

**Validates: Requirements 26.5**

#### Property 82: Configuration Round-Trip

*For any* valid configuration file, parsing then printing then parsing should produce equivalent objects (parse(print(parse(yaml))) == parse(yaml)).

**Validates: Requirements 26.6**

### Error Handling Properties

#### Property 83: OpenF1 Unreachable Error Handling

*For any* OpenF1 API request that fails due to network unreachability, the system should log the error to cron_logs and notify admins.

**Validates: Requirements 27.1**

#### Property 84: OpenF1 Invalid Data Handling

*For any* OpenF1 API response with invalid data, the system should log the error and skip automatic settlement.

**Validates: Requirements 27.2**

#### Property 85: Supabase Connection Error Handling

*For any* Supabase connection failure, the system should display an error message to the user.

**Validates: Requirements 27.3**

#### Property 86: API Retry Logic

*For any* failed API call, the system should retry up to 3 times with exponential backoff (1s, 2s, 4s delays).

**Validates: Requirements 27.4**

### Admin Management Properties

#### Property 87: Manual GP Adjustment

*For any* admin-initiated GP balance adjustment, the system should update the user's balance and record a transaction with the admin's ID and reason notes.

**Validates: Requirements 28.4, 28.5**

### Shareable Content Properties

#### Property 88: Race Result Card Generation

*For any* settled race, the system should generate a shareable race result card containing race results and user performance.

**Validates: Requirements 29.1**

#### Property 89: Race Result Card Content

*For any* race result card, it should display race winner, podium finishers, fastest lap driver, and the user's performance.

**Validates: Requirements 29.2**

#### Property 90: Public Race Result Access

*For any* shareable race result URL, accessing it should display the race result card without requiring authentication.

**Validates: Requirements 29.4**


## Error Handling

### Error Categories

#### 1. User Input Errors (4xx)

**Validation Errors**
- Insufficient GP balance for bet/raise
- Invalid bet amount (negative, zero, or non-integer)
- Duplicate bet in same market (Stage 1)
- Invalid driver selection (driver not in 2026 roster)
- Invalid invite code (doesn't exist or already used)
- Minimum raise amount not met (100 GP Stage 2, 200 GP Stage 3)

**Authorization Errors**
- Non-admin attempting admin actions
- User attempting to modify another user's bet
- User attempting to bet without blind bet prerequisite

**State Errors**
- Betting in wrong stage (e.g., trying to fold in Stage 1)
- Activating race when another is already active
- Modifying bet after stage deadline

**Error Response Format:**
```typescript
interface ErrorResponse {
  error: {
    code: string; // e.g., "INSUFFICIENT_BALANCE"
    message: string; // Human-readable error message
    details?: any; // Additional context
  };
}
```

**Handling Strategy:**
- Return 400 Bad Request for validation errors
- Return 401 Unauthorized for authentication failures
- Return 403 Forbidden for authorization failures
- Return 409 Conflict for state constraint violations
- Display toast notification to user with error message
- Log error to browser console for debugging

#### 2. External API Errors (OpenF1)

**Network Errors**
- Connection timeout (30 second timeout)
- DNS resolution failure
- Network unreachable

**API Errors**
- 404 Not Found (session doesn't exist yet)
- 500 Internal Server Error
- Rate limiting (429 Too Many Requests)
- Invalid response format

**Handling Strategy:**
- Retry up to 3 times with exponential backoff (1s, 2s, 4s)
- Log all errors to `cron_logs` table with full error details
- If all retries fail, skip automatic settlement for this cycle
- Send email notification to admins (future enhancement)
- Provide admin interface to view error logs and manually trigger settlement
- Cache last successful response to display stale data if API is down

#### 3. Database Errors (Supabase)

**Connection Errors**
- Connection pool exhausted
- Network timeout
- Authentication failure (invalid API key)

**Query Errors**
- Constraint violation (e.g., unique constraint on invite code)
- Foreign key violation
- Row Level Security policy rejection

**Handling Strategy:**
- Display generic error message to user ("Something went wrong, please try again")
- Log full error details to server logs (not exposed to client)
- For RLS violations, return 403 Forbidden
- For constraint violations, return 409 Conflict with specific message
- Implement database connection retry logic (3 attempts)
- Monitor connection pool usage and alert if approaching limit

#### 4. Real-time Subscription Errors

**Connection Errors**
- WebSocket connection failure
- Subscription timeout
- Channel not found

**Handling Strategy:**
- Automatically reconnect on connection loss (Supabase client handles this)
- Fall back to polling if WebSocket unavailable (every 5 seconds)
- Display connection status indicator to user
- Log subscription errors to browser console
- Gracefully degrade: show last known odds if real-time updates fail

#### 5. Settlement Errors

**Data Inconsistency**
- Race results missing required data (no winner, no podium, no fastest lap)
- Bet references non-existent driver
- Odds cache out of sync with actual bets

**Calculation Errors**
- Division by zero in odds calculation (handled by returning null)
- Integer overflow (unlikely with GP amounts, but validate max bet)
- Negative payout calculation

**Handling Strategy:**
- Validate all race result data before settlement
- Skip settlement and log error if data is incomplete
- Provide admin interface to manually enter results
- Implement transaction rollback if settlement fails mid-process
- Record all settlement operations in audit log
- Send alert to admins if automatic settlement fails

### Error Monitoring and Logging

#### Log Levels

1. **ERROR**: Critical failures requiring immediate attention
   - Settlement failures
   - Database connection failures
   - OpenF1 API failures after all retries

2. **WARN**: Recoverable issues that may indicate problems
   - Single OpenF1 API retry
   - Real-time subscription reconnection
   - Stale odds cache

3. **INFO**: Normal operational events
   - Successful settlement
   - Race activation
   - User registration

4. **DEBUG**: Detailed information for troubleshooting
   - API request/response details
   - Odds calculation steps
   - State transitions

#### Logging Infrastructure

- **Server Logs**: Vercel function logs (accessible via Vercel dashboard)
- **Database Logs**: `cron_logs` table for scheduled job execution
- **Client Logs**: Browser console (development only)
- **Error Tracking**: Sentry integration (future enhancement)

#### Admin Error Dashboard

Display in `/admin` page:
- Recent errors (last 24 hours)
- Error frequency by type
- Failed settlement attempts
- OpenF1 API error rate
- Real-time subscription failures


## Testing Strategy

### Overview

The testing strategy employs a dual approach combining unit tests for specific examples and edge cases with property-based tests for universal correctness guarantees. This comprehensive approach ensures both concrete bug detection and general correctness verification across all inputs.

### Property-Based Testing

Property-based testing validates that universal properties hold across many randomly generated inputs. Each correctness property defined in this document will be implemented as a property-based test.

#### Library Selection

- **JavaScript/TypeScript**: `fast-check` (https://github.com/dubzzz/fast-check)
- Minimum 100 iterations per property test (due to randomization)
- Each test tagged with comment referencing design property

#### Property Test Structure

```typescript
import fc from 'fast-check';

// Feature: f1-betting-platform, Property 17: Odds Formula Correctness
test('odds calculation follows formula: total_pool / total_on_driver', () => {
  fc.assert(
    fc.property(
      fc.array(betArbitrary, { minLength: 1, maxLength: 100 }),
      fc.uuid(),
      (bets, driverId) => {
        const odds = calculateOdds('race_winner', driverId, bets);
        const totalPool = bets
          .filter(b => b.market === 'race_winner' && b.status === 'active')
          .reduce((sum, b) => sum + b.amount, 0);
        const totalOnDriver = bets
          .filter(b => b.market === 'race_winner' && b.status === 'active' && b.driverIds.includes(driverId))
          .reduce((sum, b) => sum + b.amount, 0);
        
        if (totalOnDriver === 0) {
          expect(odds.odds).toBeNull();
        } else {
          expect(odds.odds).toBeCloseTo(totalPool / totalOnDriver, 2);
        }
      }
    ),
    { numRuns: 100 }
  );
});
```

#### Arbitraries (Generators)

Define custom generators for domain objects:

```typescript
// Generate random valid bets
const betArbitrary = fc.record({
  id: fc.uuid(),
  userId: fc.uuid(),
  raceWeekendId: fc.uuid(),
  market: fc.constantFrom('race_winner', 'podium', 'fastest_lap'),
  driverIds: fc.array(fc.uuid(), { minLength: 1, maxLength: 3 }),
  amount: fc.integer({ min: 100, max: 10000 }),
  placedAtStage: fc.constantFrom(1, 2, 3),
  status: fc.constantFrom('active', 'folded', 'settled'),
  payout: fc.integer({ min: 0, max: 100000 }),
  settledAt: fc.option(fc.date(), { nil: null }),
  createdAt: fc.date(),
  updatedAt: fc.date()
});

// Generate random valid users
const userArbitrary = fc.record({
  id: fc.uuid(),
  email: fc.emailAddress(),
  username: fc.option(fc.string({ minLength: 3, maxLength: 20 }), { nil: null }),
  gpBalance: fc.integer({ min: 0, max: 1000000 }),
  isAdmin: fc.boolean(),
  createdAt: fc.date(),
  updatedAt: fc.date()
});

// Generate random race results
const raceResultArbitrary = fc.record({
  id: fc.uuid(),
  raceWeekendId: fc.uuid(),
  winnerDriverId: fc.uuid(),
  podiumDriverIds: fc.array(fc.uuid(), { minLength: 3, maxLength: 3 }),
  fastestLapDriverId: fc.uuid(),
  openf1Data: fc.anything(),
  createdAt: fc.date()
});
```

#### Property Test Coverage

All 90 correctness properties will be implemented as property-based tests, organized by category:

1. **Authentication Properties (1-7)**: 7 tests
2. **Race Management Properties (8-10)**: 3 tests
3. **Betting Flow Properties (11-16)**: 6 tests
4. **Odds Calculation Properties (17-18)**: 2 tests
5. **Real-time Properties (19-20)**: 2 tests
6. **Stage Transition Properties (21-28)**: 8 tests
7. **Bet Modification Properties (29-38)**: 10 tests
8. **Settlement Properties (39-61)**: 23 tests
9. **Manual Settlement Properties (62-64)**: 3 tests
10. **Leaderboard Properties (65-69)**: 5 tests
11. **Timer Properties (70-73)**: 4 tests
12. **Data Seeding Properties (74-76)**: 3 tests
13. **Configuration Properties (77-82)**: 6 tests
14. **Error Handling Properties (83-86)**: 4 tests
15. **Admin Properties (87)**: 1 test
16. **Shareable Content Properties (88-90)**: 3 tests

### Unit Testing

Unit tests validate specific examples, edge cases, and integration points. They complement property-based tests by testing concrete scenarios.

#### Testing Framework

- **Framework**: Vitest (https://vitest.dev/)
- **React Testing**: @testing-library/react
- **API Testing**: supertest (for serverless function testing)
- **Database Testing**: Supabase test client with isolated test database

#### Unit Test Categories

**1. Component Tests**

Test React components in isolation:

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { DriverCard } from './DriverCard';

test('DriverCard displays driver name and team color', () => {
  const driver = {
    id: '123',
    name: 'Max Verstappen',
    team: 'Red Bull Racing',
    teamColor: '#3671C6',
    driverNumber: 1
  };
  
  render(<DriverCard driver={driver} odds={2.5} selected={false} />);
  
  expect(screen.getByText('Max Verstappen')).toBeInTheDocument();
  expect(screen.getByText('2.5x')).toBeInTheDocument();
});

test('DriverCard shows "?" for blind bets', () => {
  const driver = { /* ... */ };
  
  render(<DriverCard driver={driver} odds={null} selected={false} />);
  
  expect(screen.getByText('?')).toBeInTheDocument();
});
```

**2. API Endpoint Tests**

Test serverless functions:

```typescript
import { POST as placeBet } from '@/api/bets/place';

test('place bet endpoint rejects insufficient balance', async () => {
  const request = new Request('http://localhost/api/bets/place', {
    method: 'POST',
    body: JSON.stringify({
      raceId: 'race-123',
      market: 'race_winner',
      driverIds: ['driver-456'],
      amount: 15000 // user only has 10000
    }),
    headers: { 'Authorization': 'Bearer test-token' }
  });
  
  const response = await placeBet(request);
  
  expect(response.status).toBe(400);
  const data = await response.json();
  expect(data.error.code).toBe('INSUFFICIENT_BALANCE');
});
```

**3. Business Logic Tests**

Test core calculation functions:

```typescript
import { calculatePayout } from '@/lib/settlement';

test('podium bet with 3 correct picks gets full payout', () => {
  const bet = {
    market: 'podium',
    driverIds: ['driver-1', 'driver-2', 'driver-3'],
    amount: 1000
  };
  const result = {
    podiumDriverIds: ['driver-1', 'driver-2', 'driver-3']
  };
  const odds = 3.5;
  
  const payout = calculatePayout(bet, result, odds);
  
  expect(payout).toBe(3500); // 1000 * 3.5
});

test('podium bet with 2 correct picks gets 40% payout', () => {
  const bet = {
    market: 'podium',
    driverIds: ['driver-1', 'driver-2', 'driver-4'],
    amount: 1000
  };
  const result = {
    podiumDriverIds: ['driver-1', 'driver-2', 'driver-3']
  };
  const odds = 3.5;
  
  const payout = calculatePayout(bet, result, odds);
  
  expect(payout).toBe(1400); // 1000 * 3.5 * 0.4
});

test('podium bet with 1 correct pick gets zero payout', () => {
  const bet = {
    market: 'podium',
    driverIds: ['driver-1', 'driver-4', 'driver-5'],
    amount: 1000
  };
  const result = {
    podiumDriverIds: ['driver-1', 'driver-2', 'driver-3']
  };
  const odds = 3.5;
  
  const payout = calculatePayout(bet, result, odds);
  
  expect(payout).toBe(0);
});
```

**4. Edge Case Tests**

Test boundary conditions:

```typescript
test('odds calculation handles zero bets on driver', () => {
  const bets = [
    { market: 'race_winner', driverIds: ['driver-1'], amount: 1000, status: 'active' },
    { market: 'race_winner', driverIds: ['driver-1'], amount: 500, status: 'active' }
  ];
  
  const odds = calculateOdds('race_winner', 'driver-2', bets);
  
  expect(odds.odds).toBeNull();
  expect(odds.totalOnDriver).toBe(0);
});

test('fold refund rounds down to integer', () => {
  const bet = { amount: 1005 }; // 90% = 904.5
  const stage = 2;
  
  const refund = calculateFoldRefund(bet, stage);
  
  expect(refund).toBe(904); // rounded down
});

test('switch fee rounds down to integer', () => {
  const bet = { amount: 1007 }; // 85% = 855.95
  const stage = 2;
  
  const newAmount = calculateSwitchAmount(bet, stage);
  
  expect(newAmount).toBe(855); // rounded down
});
```

**5. Integration Tests**

Test end-to-end flows:

```typescript
test('complete betting flow: place, raise, fold', async () => {
  // Setup: Create user with 10000 GP
  const user = await createTestUser({ gpBalance: 10000 });
  const race = await createTestRace({ status: 'active', currentStage: 1 });
  
  // Place blind bet
  const bet = await placeBet({
    userId: user.id,
    raceId: race.id,
    market: 'race_winner',
    driverIds: ['driver-1'],
    amount: 1000
  });
  
  expect(user.gpBalance).toBe(9000);
  expect(bet.amount).toBe(1000);
  
  // Transition to Stage 2
  await transitionRaceStage(race.id, 2);
  
  // Raise bet
  await raiseBet({
    betId: bet.id,
    additionalAmount: 500
  });
  
  expect(user.gpBalance).toBe(8500);
  expect(bet.amount).toBe(1500);
  
  // Fold bet
  await foldBet({ betId: bet.id });
  
  expect(user.gpBalance).toBe(9850); // 8500 + (1500 * 0.9)
  expect(bet.status).toBe('folded');
});
```

**6. Database Tests**

Test Row Level Security policies:

```typescript
test('user cannot view other users bets in Stage 1', async () => {
  const user1 = await createTestUser();
  const user2 = await createTestUser();
  const race = await createTestRace({ currentStage: 1 });
  
  const bet = await placeBet({
    userId: user1.id,
    raceId: race.id,
    market: 'race_winner',
    driverIds: ['driver-1'],
    amount: 1000
  });
  
  // Try to fetch as user2
  const { data, error } = await supabase
    .from('bets')
    .select('*')
    .eq('id', bet.id)
    .as(user2); // RLS context
  
  expect(data).toBeNull();
  expect(error).toBeTruthy();
});
```

### Test Organization

```
tests/
├── unit/
│   ├── components/
│   │   ├── DriverCard.test.tsx
│   │   ├── CountdownTimer.test.tsx
│   │   └── BetActionModal.test.tsx
│   ├── lib/
│   │   ├── odds.test.ts
│   │   ├── settlement.test.ts
│   │   └── fees.test.ts
│   └── api/
│       ├── auth.test.ts
│       ├── bets.test.ts
│       └── admin.test.ts
├── property/
│   ├── authentication.property.test.ts
│   ├── betting.property.test.ts
│   ├── odds.property.test.ts
│   ├── settlement.property.test.ts
│   └── configuration.property.test.ts
├── integration/
│   ├── betting-flow.test.ts
│   ├── settlement-flow.test.ts
│   └── admin-flow.test.ts
└── e2e/
    ├── user-journey.test.ts
    └── admin-journey.test.ts
```

### Test Execution

**Development:**
```bash
npm run test          # Run all tests once
npm run test:watch    # Run tests in watch mode
npm run test:coverage # Generate coverage report
```

**CI/CD:**
- Run all tests on every pull request
- Require 80% code coverage for core business logic
- Run property tests with 1000 iterations in CI (vs 100 locally)
- Run E2E tests against staging environment before production deploy

### Mocking Strategy

**External APIs:**
- Mock OpenF1 API responses in unit tests
- Use real OpenF1 API in integration tests (with rate limiting)
- Provide fixture data for common race results

**Supabase:**
- Use isolated test database for integration tests
- Reset database state between tests
- Mock Supabase client in unit tests

**Time:**
- Mock `Date.now()` for countdown timer tests
- Use `vi.useFakeTimers()` in Vitest for time-dependent tests

### Performance Testing

While not part of initial implementation, consider:
- Load testing for concurrent bet placement (simulate 20 users betting simultaneously)
- Database query performance (ensure odds calculation completes in <500ms)
- Real-time subscription scalability (test with 20 concurrent connections)

### Accessibility Testing

- Use `@testing-library/jest-dom` matchers for accessibility assertions
- Test keyboard navigation for all interactive elements
- Verify ARIA labels and roles
- Test with screen reader simulation (future enhancement)

Note: While we strive for accessibility compliance, we cannot claim full WCAG compliance without manual testing with assistive technologies and expert accessibility review.

