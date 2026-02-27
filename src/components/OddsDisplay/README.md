# OddsDisplay Component

A React component that displays betting odds with smooth Framer Motion animations.

## Features

- **Blind Bet State**: Shows "?" when odds are hidden (Stage 1)
- **N/A State**: Shows "N/A" when no bets have been placed on a driver
- **Animated Odds**: Displays decimal odds (e.g., "2.50x") with smooth animations
- **Flash Animation**: Color flash (F1 red) when odds change
- **Number Transition**: Smooth transition between odds values
- **Scale Animation**: Emphasis animation when odds update

## Props

```typescript
interface OddsDisplayProps {
  odds: number | null;        // Current odds value (null if no bets placed)
  isBlind: boolean;           // Whether this is a blind bet (Stage 1)
  driverId?: string;          // Optional driver ID for tracking
  market?: string;            // Optional market type for tracking
}
```

## Usage

### Basic Usage

```tsx
import { OddsDisplay } from './components/OddsDisplay';

// Display odds
<OddsDisplay odds={2.5} isBlind={false} />

// Blind bet (Stage 1)
<OddsDisplay odds={null} isBlind={true} />

// No bets placed
<OddsDisplay odds={null} isBlind={false} />
```

### With Real-time Updates

```tsx
import { useOddsSubscription } from './hooks/useOddsSubscription';
import { OddsDisplay } from './components/OddsDisplay';

function BettingInterface({ raceId, driverId, market }) {
  const { odds, loading } = useOddsSubscription(raceId);
  const currentStage = 1; // Get from race weekend state
  
  if (loading) return <div>Loading...</div>;
  
  const driverOdds = odds[market][driverId];
  const isBlind = currentStage === 1;
  
  return (
    <OddsDisplay 
      odds={driverOdds} 
      isBlind={isBlind}
      driverId={driverId}
      market={market}
    />
  );
}
```

### Complete Example with Driver Card

```tsx
import { OddsDisplay } from './components/OddsDisplay';

function DriverCard({ driver, odds, isBlind, onSelect }) {
  return (
    <div className="p-4 bg-gray-900 rounded-lg">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-white font-bold">{driver.name}</h3>
          <p className="text-gray-400 text-sm">{driver.team}</p>
        </div>
        <OddsDisplay 
          odds={odds} 
          isBlind={isBlind}
          driverId={driver.id}
          market="race_winner"
        />
      </div>
      <button 
        onClick={onSelect}
        className="mt-2 w-full bg-[#e8002d] text-white py-2 rounded"
      >
        Place Bet
      </button>
    </div>
  );
}
```

## Animations

The component uses Framer Motion for smooth animations:

1. **Initial Render**: Fade in with scale animation
2. **Odds Change**: 
   - Flash F1 red background (#e8002d) for 600ms
   - Scale pulse animation (1 → 1.1 → 1)
   - Number slides in from top
3. **State Transitions**: Smooth fade between blind/N/A/odds states

## Styling

The component uses Tailwind CSS classes and can be customized:

- **Blind/N/A**: Gray background (`bg-gray-800`)
- **Normal Odds**: Dark gray background (`bg-gray-800`)
- **Flash State**: F1 red background (`bg-[#e8002d]`)
- **Text**: White text with semibold weight
- **Size**: Minimum width of 60px, responsive padding

## Requirements Validated

- **Requirement 7.4**: Animate odds transitions using Framer Motion
- **Requirement 7.5**: Maintain Realtime subscriptions while users remain on betting pages

## Testing

The component includes comprehensive unit tests covering:
- Blind bet state display
- N/A state display
- Odds formatting (2 decimal places)
- State transitions
- Edge cases (zero odds, very large/small odds)

Run tests:
```bash
npm test -- tests/unit/OddsDisplay.test.tsx
```
