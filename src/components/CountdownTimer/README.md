# CountdownTimer Component

## Overview

The `CountdownTimer` component displays a countdown timer for betting stage windows in the F1 Betting Platform. It updates every second and automatically triggers a callback when the countdown reaches zero.

## Features

- **Real-time Updates**: Updates every second using `setInterval`
- **Smart Formatting**: 
  - Durations < 24 hours: `HH:MM:SS`
  - Durations >= 24 hours: `X days HH:MM:SS`
- **Expiration Callback**: Calls `onExpire` when countdown reaches zero
- **Timezone Handling**: Properly handles timezone conversions using Date objects
- **Cleanup**: Automatically clears interval on component unmount
- **F1 Styling**: Dark theme with F1 red accent color

## Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `targetDate` | `Date` | Yes | The target date/time to count down to |
| `onExpire` | `() => void` | No | Callback function called when countdown reaches zero |

## Usage

### Basic Usage

```tsx
import { CountdownTimer } from '@/components/CountdownTimer';

function BettingPage() {
  const stageEndTime = new Date('2026-03-08T15:00:00Z');

  return (
    <div>
      <h2>Time Remaining</h2>
      <CountdownTimer targetDate={stageEndTime} />
    </div>
  );
}
```

### With Expiration Callback

```tsx
import { CountdownTimer } from '@/components/CountdownTimer';

function BettingPage() {
  const stageEndTime = new Date('2026-03-08T15:00:00Z');

  const handleExpire = () => {
    console.log('Betting window closed!');
    // Trigger stage transition
    transitionToNextStage();
  };

  return (
    <CountdownTimer 
      targetDate={stageEndTime} 
      onExpire={handleExpire} 
    />
  );
}
```

### Stage 2 Example (24-hour window)

```tsx
const practiceEndTime = new Date('2026-03-07T18:00:00Z');
const stage2EndTime = new Date(practiceEndTime.getTime() + 24 * 60 * 60 * 1000);

<CountdownTimer 
  targetDate={stage2EndTime}
  onExpire={() => transitionToStage3()}
/>
// Displays: "23 hours 59:59" initially
```

### Stage 3 Example (until race start)

```tsx
const raceStartTime = new Date('2026-03-08T15:00:00Z');

<CountdownTimer 
  targetDate={raceStartTime}
  onExpire={() => transitionToStage4()}
/>
// Displays: "2 days 14:30:00" if 2.5 days remaining
```

## Formatting Examples

| Time Remaining | Display Format |
|----------------|----------------|
| 2 hours 30 minutes | `02:30:00` |
| 23 hours 59 minutes | `23:59:00` |
| 1 day 5 hours | `1 day 05:00:00` |
| 3 days 12 hours | `3 days 12:00:00` |
| Expired | `Expired` |

## Timezone Handling

The component uses JavaScript `Date` objects which automatically handle timezone conversions. The `targetDate` prop should be a valid Date object:

```tsx
// From ISO string (recommended)
const targetDate = new Date('2026-03-08T15:00:00Z');

// From timestamp
const targetDate = new Date(1709913600000);

// From database (Supabase returns ISO strings)
const { stage_end_time } = raceWeekend;
const targetDate = new Date(stage_end_time);
```

The countdown will display in the user's local timezone automatically.

## Implementation Details

### State Management

- Uses `useState` to track time remaining
- Updates state every second via `setInterval`
- Cleans up interval on unmount to prevent memory leaks

### Time Calculation

```typescript
interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number; // milliseconds
}
```

The component calculates:
1. Total milliseconds remaining
2. Breaks down into days, hours, minutes, seconds
3. Formats according to duration (< 24 hours vs >= 24 hours)

### Expiration Handling

- Checks if countdown has reached zero on each interval tick
- Calls `onExpire` callback once when `total <= 0`
- Clears interval after expiration
- Displays "Expired" text after countdown reaches zero

## Styling

The component uses TailwindCSS classes with F1 theme colors:

- **Background**: `bg-gray-800` (dark theme)
- **Border**: `border-gray-700`
- **Text**: `text-white` with `font-mono` for numbers
- **Icon**: F1 red (`#e8002d`) clock icon
- **Padding**: `px-4 py-2` for comfortable spacing

## Testing

The component includes data-testid attributes for testing:

```tsx
// Component wrapper
data-testid="countdown-timer"

// Time display
data-testid="countdown-display"
```

### Test Examples

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { CountdownTimer } from './CountdownTimer';

test('displays time in HH:MM:SS format for short durations', () => {
  const targetDate = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
  render(<CountdownTimer targetDate={targetDate} />);
  
  const display = screen.getByTestId('countdown-display');
  expect(display.textContent).toMatch(/^\d{2}:\d{2}:\d{2}$/);
});

test('calls onExpire when countdown reaches zero', async () => {
  const onExpire = jest.fn();
  const targetDate = new Date(Date.now() + 1000); // 1 second
  
  render(<CountdownTimer targetDate={targetDate} onExpire={onExpire} />);
  
  await waitFor(() => expect(onExpire).toHaveBeenCalled(), { timeout: 2000 });
});
```

## Requirements Validation

This component validates the following requirements:

- **24.1**: Displays countdown timer when betting window is active
- **24.2**: Updates countdown timers every second
- **24.3**: Displays timers in "HH:MM:SS" format for durations under 24 hours
- **24.4**: Displays timers in "X days HH:MM:SS" format for durations over 24 hours
- **24.5**: Automatically transitions to next stage when countdown reaches zero (via `onExpire` callback)
- **24.6**: Displays countdown timers in user's local timezone

## Related Components

- **BettingPage**: Uses CountdownTimer to show betting window duration
- **HomePage**: Uses CountdownTimer to show time until next stage
- **AdminPage**: May use CountdownTimer to show race activation timing

## Future Enhancements

- Add warning colors when time is running out (e.g., red when < 5 minutes)
- Add sound notification when countdown expires
- Add pulse animation when time is critical
- Support for pause/resume functionality
- Display milliseconds for final 10 seconds
