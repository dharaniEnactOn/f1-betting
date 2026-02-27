# OpenF1 API Client

Client for interacting with the OpenF1 API (https://api.openf1.org/v1) with built-in retry logic and error handling.

## Features

- ✅ GET /sessions endpoint support
- ✅ GET /session_result endpoint support
- ✅ Automatic retry with exponential backoff (3 attempts: 1s, 2s, 4s delays)
- ✅ TypeScript types for all API responses
- ✅ Helper functions for extracting race data
- ✅ Comprehensive error handling

## Requirements Validated

- **13.1**: Poll OpenF1 API every 60 seconds during active race weekends
- **13.2**: Detect race completion via session status
- **27.4**: Retry failed API calls 3 times with exponential backoff

## Usage

### Fetching Sessions

```typescript
import { getSessions } from './api/lib/openf1-client';

// Find a specific race session
const sessions = await getSessions({
  country_name: 'Belgium',
  session_name: 'Race',
  year: 2026
});

// Get session by key
const session = await getSessions({
  session_key: '7782'
});
```

### Fetching Session Results

```typescript
import { getSessionResult } from './api/lib/openf1-client';

// Get all results for a session
const results = await getSessionResult('7782');

// Get only podium finishers
const podium = await getSessionResult('7782', { position: '<=3' });
```

### Checking Session Completion

```typescript
import { isSessionComplete } from './api/lib/openf1-client';

const session = await getSessions({ session_key: '7782' });
if (isSessionComplete(session[0])) {
  console.log('Session has completed!');
}
```

### Extracting Race Data

```typescript
import {
  extractRaceWinner,
  extractPodium,
  extractFastestLap
} from './api/lib/openf1-client';

const results = await getSessionResult('7782');

// Get race winner (driver number)
const winner = extractRaceWinner(results); // e.g., 1

// Get podium finishers (array of 3 driver numbers)
const podium = extractPodium(results); // e.g., [1, 81, 3]

// Get fastest lap driver (driver number)
const fastestLap = extractFastestLap(results); // e.g., 81
```

## Error Handling

The client automatically retries failed requests up to 3 times with exponential backoff:
- 1st retry: after 1 second
- 2nd retry: after 2 seconds
- 3rd retry: after 4 seconds

All errors are wrapped in `OpenF1Error` with additional context:

```typescript
import { OpenF1Error } from './api/lib/openf1-client';

try {
  const sessions = await getSessions({ country_name: 'Belgium', year: 2026 });
} catch (error) {
  if (error instanceof OpenF1Error) {
    console.error('OpenF1 API error:', error.message);
    console.error('Status code:', error.statusCode);
    console.error('Response:', error.response);
  }
}
```

## TypeScript Types

### OpenF1Session

```typescript
interface OpenF1Session {
  session_key: string;
  session_name: string;
  session_type: string;
  date_start: string; // ISO 8601 datetime
  date_end: string; // ISO 8601 datetime
  circuit_short_name: string;
  country_name: string;
  year: number;
  gmt_offset?: string;
  location?: string;
  meeting_key?: string;
}
```

### OpenF1SessionResult

```typescript
interface OpenF1SessionResult {
  driver_number: number;
  position: number;
  gap_to_leader?: string;
  duration?: number | number[]; // Single value for race, array [Q1, Q2, Q3] for qualifying
  dnf?: boolean;
  dns?: boolean;
  dsq?: boolean;
  number_of_laps?: number;
  session_key: string;
}
```

## Integration with Cron Job

The client is designed to be used by the Vercel Cron job (`/api/cron/poll-openf1`) to:

1. Poll for active race sessions every 60 seconds
2. Check if sessions have completed using `isSessionComplete()`
3. Fetch race results when complete using `getSessionResult()`
4. Extract winner, podium, and fastest lap data for settlement

Example cron job implementation:

```typescript
import {
  getSessions,
  getSessionResult,
  isSessionComplete,
  extractRaceWinner,
  extractPodium,
  extractFastestLap
} from '../lib/openf1-client';

export default async function handler(req, res) {
  // Get active race weekend from database
  const activeRace = await getActiveRaceWeekend();
  
  if (!activeRace) {
    return res.json({ polled: false, settled: false });
  }
  
  // Poll OpenF1 API for race session
  const sessions = await getSessions({
    country_name: activeRace.country,
    session_name: 'Race',
    year: 2026
  });
  
  if (sessions.length === 0) {
    return res.json({ polled: true, settled: false });
  }
  
  const raceSession = sessions[0];
  
  // Check if race has completed
  if (!isSessionComplete(raceSession)) {
    return res.json({ polled: true, settled: false });
  }
  
  // Fetch race results
  const results = await getSessionResult(raceSession.session_key);
  
  // Extract race data
  const winner = extractRaceWinner(results);
  const podium = extractPodium(results);
  const fastestLap = extractFastestLap(results);
  
  // Trigger settlement
  await settleRace(activeRace.id, winner, podium, fastestLap);
  
  return res.json({ polled: true, settled: true });
}
```

## Testing

Comprehensive unit tests are available in `tests/unit/openf1-client.test.ts`:

```bash
npm run test -- tests/unit/openf1-client.test.ts
```

Tests cover:
- ✅ Fetching sessions with various filters
- ✅ Fetching session results
- ✅ Retry logic with exponential backoff
- ✅ Error handling for network failures and API errors
- ✅ Session completion detection
- ✅ Race data extraction (winner, podium, fastest lap)
- ✅ Edge cases (DNF, DNS, DSQ drivers)

## API Reference

### Functions

#### `getSessions(filters)`

Fetch sessions from OpenF1 API.

**Parameters:**
- `filters.country_name` (string, optional): Country name (e.g., "Belgium")
- `filters.session_name` (string, optional): Session name (e.g., "Race", "Qualifying")
- `filters.year` (number, optional): Year (e.g., 2026)
- `filters.session_key` (string, optional): Session key (e.g., "7782")

**Returns:** `Promise<OpenF1Session[]>`

#### `getSessionResult(sessionKey, filters?)`

Fetch session results from OpenF1 API.

**Parameters:**
- `sessionKey` (string, required): Session key
- `filters` (object, optional): Additional filters (e.g., `{ position: '<=3' }`)

**Returns:** `Promise<OpenF1SessionResult[]>`

#### `isSessionComplete(session)`

Check if a session has completed.

**Parameters:**
- `session` (OpenF1Session): Session object

**Returns:** `boolean`

#### `extractRaceWinner(results)`

Extract race winner from session results.

**Parameters:**
- `results` (OpenF1SessionResult[]): Session results

**Returns:** `number | null` - Driver number or null if not found

#### `extractPodium(results)`

Extract podium finishers from session results.

**Parameters:**
- `results` (OpenF1SessionResult[]): Session results

**Returns:** `number[]` - Array of 3 driver numbers, or empty array if incomplete

#### `extractFastestLap(results)`

Extract fastest lap driver from session results.

**Parameters:**
- `results` (OpenF1SessionResult[]): Session results

**Returns:** `number | null` - Driver number or null if not found

## Notes

- The client uses the native `fetch` API (available in Node.js 18+)
- All API calls are automatically retried on failure
- Session completion is determined by comparing `date_end` with current time
- Fastest lap extraction excludes DNF, DNS, and DSQ drivers
- For qualifying sessions, the Q3 time is used for fastest lap determination
