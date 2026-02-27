# React Hooks

This directory contains custom React hooks for the F1 Betting Platform.

## useOddsSubscription

A React hook that subscribes to real-time odds updates for a specific race weekend using Supabase Realtime.

### Features

- **Real-time Updates**: Automatically receives odds updates when any user places, raises, folds, or switches bets
- **Initial Data Fetch**: Fetches current odds on mount before establishing subscription
- **Connection Management**: Tracks connection status and handles reconnection automatically
- **Automatic Cleanup**: Unsubscribes when component unmounts or raceId changes
- **Error Handling**: Provides error state for failed fetches or subscription issues

### Usage

```tsx
import { useOddsSubscription } from '../hooks/useOddsSubscription';

function BettingPage({ raceId }: { raceId: string }) {
  const { odds, loading, error, connected } = useOddsSubscription(raceId);

  if (loading) {
    return <div>Loading odds...</div>;
  }

  if (error) {
    return <div>Error loading odds: {error.message}</div>;
  }

  return (
    <div>
      {!connected && <div className="warning">Reconnecting...</div>}
      
      <h2>Race Winner Odds</h2>
      {Object.entries(odds.race_winner).map(([driverId, oddsValue]) => (
        <div key={driverId}>
          Driver {driverId}: {oddsValue ? `${oddsValue}x` : 'N/A'}
        </div>
      ))}
    </div>
  );
}
```

### Parameters

- `raceId` (string | null): The UUID of the race weekend to subscribe to. Pass `null` to disable subscription.

### Return Value

Returns an object with the following properties:

- `odds` (OddsState): Current odds for all three markets
  - `race_winner`: Record<driverId, odds>
  - `podium`: Record<driverId, odds>
  - `fastest_lap`: Record<driverId, odds>
- `loading` (boolean): True while fetching initial odds
- `error` (Error | null): Error object if fetch or subscription fails
- `connected` (boolean): True when Realtime subscription is active

### Implementation Details

#### Initial Data Fetch

On mount (or when raceId changes), the hook:
1. Fetches all odds_cache entries for the specified race
2. Transforms the data into a structured format by market
3. Updates the odds state

#### Realtime Subscription

After initial fetch, the hook:
1. Creates a Supabase Realtime channel for the race
2. Subscribes to all changes on the odds_cache table filtered by race_weekend_id
3. Handles INSERT, UPDATE, and DELETE events
4. Updates odds state in real-time as changes occur

#### Cleanup

When the component unmounts or raceId changes:
1. Removes the Realtime channel subscription
2. Resets connection status
3. Prevents memory leaks

### Performance Considerations

- **Filtered Subscription**: Only subscribes to odds for the specified race, not all races
- **Optimistic Updates**: Updates state immediately when receiving Realtime events
- **Minimal Re-renders**: Uses functional state updates to avoid unnecessary re-renders

### Error Scenarios

The hook handles the following error scenarios:

1. **Database Fetch Errors**: Sets error state if initial odds fetch fails
2. **Connection Errors**: Sets connected to false if subscription fails
3. **Invalid Race ID**: Gracefully handles null or invalid raceId

### Requirements Validated

This hook validates the following requirements:

- **Requirement 7.1**: Establishes Supabase Realtime subscriptions for odds data
- **Requirement 7.2**: Pushes updates to all connected clients via Realtime
- **Requirement 7.3**: Updates displayed odds within 2 seconds of database changes
- **Requirement 7.6**: Closes Realtime subscriptions when users navigate away

### Testing

See `tests/property/odds-subscription.property.test.ts` for property-based tests validating:
- Property 19: Odds Broadcast on Change
- Property 20: Subscription Cleanup
