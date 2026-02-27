# Cron Endpoints

This directory contains serverless functions that are triggered by Vercel Cron jobs.

## poll-openf1.ts

**Endpoint:** `GET /api/cron/poll-openf1`

**Purpose:** Polls the OpenF1 API every 60 seconds during active race weekends to detect race completion and store race results.

**Validates:** Requirements 13.3, 13.4, 13.5, 13.6

### Workflow

1. **Check for Active Race Weekend** (Requirement 13.5)
   - Queries `race_weekends` table for races with `status = 'active'`
   - If no active race, skips polling and logs execution

2. **Verify Race Stage**
   - Only polls when race is in Stage 4 (race in progress or completed)
   - Skips polling for earlier stages

3. **Check for Existing Results**
   - Queries `race_results` table to avoid duplicate processing
   - If results already exist, skips polling

4. **Poll OpenF1 API** (Requirement 13.2)
   - Calls `getSessions()` to find the race session
   - Uses country name and year to identify the correct race
   - Retrieves session metadata including `session_key` and `date_end`

5. **Detect Race Completion** (Requirement 13.3)
   - Uses `isSessionComplete()` to check if current time > `date_end`
   - If race not complete, logs and waits for next cycle

6. **Fetch Race Results**
   - Calls `getSessionResult()` with the session key
   - Retrieves final standings with positions, driver numbers, and lap times

7. **Extract Race Data**
   - Uses `extractRaceWinner()` to get position 1 driver
   - Uses `extractPodium()` to get positions 1-3 drivers
   - Uses `extractFastestLap()` to get driver with minimum lap time

8. **Map Driver Numbers to UUIDs**
   - Queries `drivers` table to convert OpenF1 driver numbers to database UUIDs
   - Validates all required drivers are found

9. **Store Race Results** (Requirement 13.3)
   - Inserts into `race_results` table:
     - `race_weekend_id`: Active race UUID
     - `winner_driver_id`: Winner's UUID
     - `podium_driver_ids`: JSON array of 3 UUIDs
     - `fastest_lap_driver_id`: Fastest lap holder's UUID
     - `openf1_data`: Full OpenF1 API response for audit trail

10. **Log Execution** (Requirement 13.6)
    - Inserts into `cron_logs` table:
      - `execution_time`: Timestamp of execution
      - `race_weekend_id`: Race being processed (or null)
      - `openf1_response`: API response data
      - `error`: Error message if any
      - `settled`: Boolean indicating if results were stored

### Response Format

```typescript
interface CronResponse {
  polled: boolean;        // Whether OpenF1 API was called
  settled: boolean;       // Whether race results were stored
  message: string;        // Human-readable status message
  raceWeekendId?: string; // UUID of race weekend (if applicable)
}
```

### Error Handling

- **No Active Race:** Returns 200 with `polled: false`
- **Race Not Complete:** Returns 200 with `polled: true, settled: false`
- **OpenF1 API Error:** Logs error to `cron_logs`, returns 500
- **Database Error:** Logs error to `cron_logs`, returns 500
- **Incomplete Results:** Logs error and waits for next cycle

All errors are logged to the `cron_logs` table for admin review.

### Retry Logic

The OpenF1 client (`api/lib/openf1-client.ts`) implements automatic retry with exponential backoff:
- 3 retry attempts
- Delays: 1s, 2s, 4s
- Validates: Requirement 27.4

### Vercel Cron Configuration

Add to `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/poll-openf1",
      "schedule": "*/1 * * * *"
    }
  ]
}
```

This runs the endpoint every 60 seconds (every minute).

### Testing

To manually trigger the cron job:

```bash
curl http://localhost:3000/api/cron/poll-openf1
```

Or in production:

```bash
curl https://your-app.vercel.app/api/cron/poll-openf1
```

### Future Enhancements

- **Settlement Trigger** (Requirement 13.4): Currently stores results only. Settlement logic will be implemented in Task 8.5-8.10 to:
  - Calculate payouts for all three markets
  - Update user GP balances
  - Mark bets as settled
  - Record payout transactions

- **Admin Notifications:** Send email/webhook to admins when:
  - Race results are stored
  - OpenF1 API errors occur
  - Settlement completes

### Related Files

- `api/lib/openf1-client.ts` - OpenF1 API client with retry logic
- `supabase/schema.sql` - Database schema for `cron_logs` and `race_results`
- `.kiro/specs/f1-betting-platform/design.md` - Full system design
