# Manual Test: Odds Subscription Hook

This document describes how to manually test the `useOddsSubscription` hook.

## Prerequisites

1. Supabase project is set up and running
2. Database schema is applied (including odds_cache table)
3. Realtime is enabled on the odds_cache table (migration 003)
4. At least one race weekend exists in the database
5. At least one driver exists in the database

## Test Setup

### 1. Enable Realtime on Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to Database → Replication
3. Find the `odds_cache` table
4. Enable replication for the table
5. Verify that the table appears in the "Realtime" section

Alternatively, run the migration:

```bash
# Apply the Realtime migration
node supabase/apply-schema.js
```

### 2. Create Test Component

Create a test component in `src/components/TestOddsSubscription.tsx`:

```tsx
import { useOddsSubscription } from '../hooks/useOddsSubscription';

export function TestOddsSubscription({ raceId }: { raceId: string }) {
  const { odds, loading, error, connected } = useOddsSubscription(raceId);

  if (loading) {
    return <div>Loading odds...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">Odds Subscription Test</h2>
      
      <div className="mb-4">
        <span className={`px-2 py-1 rounded ${connected ? 'bg-green-500' : 'bg-red-500'} text-white`}>
          {connected ? 'Connected' : 'Disconnected'}
        </span>
      </div>

      <div className="space-y-4">
        <div>
          <h3 className="font-bold">Race Winner Odds</h3>
          <pre className="bg-gray-100 p-2 rounded">
            {JSON.stringify(odds.race_winner, null, 2)}
          </pre>
        </div>

        <div>
          <h3 className="font-bold">Podium Odds</h3>
          <pre className="bg-gray-100 p-2 rounded">
            {JSON.stringify(odds.podium, null, 2)}
          </pre>
        </div>

        <div>
          <h3 className="font-bold">Fastest Lap Odds</h3>
          <pre className="bg-gray-100 p-2 rounded">
            {JSON.stringify(odds.fastest_lap, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}
```

### 3. Add Test Route

Add the test component to your app (e.g., in `App.tsx`):

```tsx
import { TestOddsSubscription } from './components/TestOddsSubscription';

// In your router or component:
<TestOddsSubscription raceId="your-race-id-here" />
```

## Test Scenarios

### Test 1: Initial Odds Load

**Steps:**
1. Open the test component in your browser
2. Observe the loading state
3. Verify that odds are loaded and displayed

**Expected Result:**
- Loading indicator appears briefly
- Odds are fetched and displayed
- Connection status shows "Connected"
- All three markets (race_winner, podium, fastest_lap) are shown

### Test 2: Real-time Updates on Bet Placement

**Steps:**
1. Keep the test component open in one browser tab
2. In another tab or using the API, place a bet on the same race
3. Observe the odds in the test component

**Expected Result:**
- Odds update automatically within 2 seconds
- No page refresh required
- Updated odds are highlighted or animated (if Framer Motion is added)

**API Call Example:**
```bash
curl -X POST http://localhost:5173/api/bets/place \
  -H "Content-Type: application/json" \
  -d '{
    "raceId": "your-race-id",
    "market": "race_winner",
    "driverIds": ["driver-id"],
    "amount": 100
  }'
```

### Test 3: Real-time Updates on Raise

**Steps:**
1. Keep the test component open
2. Raise an existing bet using the API or another tab
3. Observe the odds update

**Expected Result:**
- Odds recalculate and update in real-time
- Connection remains stable

### Test 4: Real-time Updates on Fold

**Steps:**
1. Keep the test component open
2. Fold a bet using the API or another tab
3. Observe the odds update

**Expected Result:**
- Odds recalculate to reflect the removed bet
- Updates appear within 2 seconds

### Test 5: Real-time Updates on Switch

**Steps:**
1. Keep the test component open
2. Switch a bet from one driver to another
3. Observe both drivers' odds update

**Expected Result:**
- Original driver's odds increase (less money on them)
- New driver's odds decrease (more money on them)
- Both updates appear simultaneously

### Test 6: Connection Handling

**Steps:**
1. Open the test component
2. Disconnect from the internet
3. Reconnect to the internet
4. Observe the connection status

**Expected Result:**
- Connection status changes to "Disconnected" when offline
- Connection status changes back to "Connected" when online
- Supabase client automatically reconnects
- Odds are re-fetched after reconnection

### Test 7: Multiple Clients

**Steps:**
1. Open the test component in two different browser windows
2. Place a bet in one window
3. Observe both windows

**Expected Result:**
- Both windows receive the same odds updates
- Updates appear simultaneously in both windows
- No conflicts or race conditions

### Test 8: Cleanup on Unmount

**Steps:**
1. Open the test component
2. Verify connection status is "Connected"
3. Navigate away from the component
4. Check browser console for any errors

**Expected Result:**
- No errors in console
- Subscription is properly cleaned up
- No memory leaks

### Test 9: Null Race ID

**Steps:**
1. Render the test component with `raceId={null}`
2. Observe the behavior

**Expected Result:**
- No loading state
- No subscription is established
- Connection status is "Disconnected"
- No errors

### Test 10: Invalid Race ID

**Steps:**
1. Render the test component with an invalid race ID
2. Observe the behavior

**Expected Result:**
- Loading completes
- Empty odds objects are displayed
- Connection is established but no data is received
- No errors

## Verification Checklist

- [ ] Initial odds load correctly
- [ ] Real-time updates work for INSERT events
- [ ] Real-time updates work for UPDATE events
- [ ] Real-time updates work for DELETE events
- [ ] Connection status is accurate
- [ ] Subscription cleans up on unmount
- [ ] Multiple clients receive updates simultaneously
- [ ] Updates appear within 2 seconds
- [ ] No console errors
- [ ] No memory leaks

## Troubleshooting

### Odds don't update in real-time

1. Check that Realtime is enabled on the odds_cache table in Supabase dashboard
2. Verify the migration 003 was applied successfully
3. Check browser console for WebSocket connection errors
4. Verify the race ID is correct

### Connection status shows "Disconnected"

1. Check Supabase URL and anon key in .env file
2. Verify internet connection
3. Check Supabase project status
4. Look for CORS errors in browser console

### Odds are empty

1. Verify the race ID exists in the database
2. Check that odds_cache has entries for the race
3. Verify RLS policies allow reading from odds_cache
4. Check browser console for permission errors

## Performance Notes

- Initial load should complete in < 1 second
- Real-time updates should appear in < 2 seconds
- Memory usage should remain stable over time
- No performance degradation with multiple subscriptions
