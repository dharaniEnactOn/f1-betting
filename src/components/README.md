# Frontend Shared Components

This directory contains reusable UI components for the F1 Betting Platform.

## Components

### Navbar
Main navigation bar with logo, GP balance display, navigation links, and mobile hamburger menu.

**Features:**
- Displays user's GP balance prominently
- Navigation links: Home, Leaderboard, Wallet, How It Works
- Admin link (visible only to admins)
- Logout button
- Mobile-responsive with hamburger menu
- F1 dark theme styling

**Requirements:** 21.1, 21.2, 21.3

**Note:** Requires `react-router-dom` to be installed for routing functionality.

### DriverCard
Displays driver information for betting selection with team colors and odds.

**Features:**
- Driver name, team, and team color stripe
- Shows odds or "?" for blind bets
- Animated selection state with Framer Motion
- Touch-friendly (44px minimum tap target)
- Responsive design

**Requirements:** 22.1, 22.2, 22.3

### BetActionModal
Modal for bet modification actions (raise, fold, switch).

**Features:**
- Supports raise, fold, and switch actions
- Shows fee calculation preview
- Handles API calls and error states
- Stage-specific fee calculations
- Responsive design with backdrop

**Fee Structure:**
- **Raise:** No fee (Stage 2: min 100 GP, Stage 3: min 200 GP)
- **Fold:** Stage 2: 10% fee (90% refund), Stage 3: 20% fee (80% refund)
- **Switch:** Stage 2: 15% fee (85% transfer), Stage 3: 25% fee (75% transfer)

**Requirements:** 9.1, 10.1, 11.1

### TransactionRow
Displays a single transaction in the wallet history.

**Features:**
- Transaction type icon
- Amount with + or - prefix
- Timestamp in readable format
- Running balance after transaction
- Color-coded by transaction type
- Associated race name display

**Transaction Types:**
- `initial_balance`: Starting GP allocation
- `bet_placed`: GP deducted for new bet
- `raise`: GP deducted for bet increase
- `fold`: GP refunded from folded bet
- `switch`: GP fee for switching drivers
- `payout`: GP won from settled bet
- `manual_adjustment`: Admin-initiated balance change

**Requirements:** 19.6

### WelcomeModal
First-time user onboarding modal explaining core concepts.

**Features:**
- Displays on first login
- Explains GP coins, betting stages, and markets
- "Don't show again" checkbox with localStorage persistence
- Dismissible with close button or backdrop click
- F1 dark theme styling with animations

**Core Concepts Explained:**
- GP Coins: Virtual currency (no real money)
- Four-Stage Betting: Blind → Post-Practice → Post-Qualifying → Race
- Three Markets: Race Winner, Podium Top 3, Fastest Lap
- Bet Modifications: Raise, Fold, Switch

**Requirements:** 23.1, 23.2

**Hook:** `useShouldShowWelcome()` - Returns true if user hasn't dismissed the modal before

### CountdownTimer
Displays remaining time for betting stages with automatic updates.

**Features:**
- Updates every second
- Formats as "HH:MM:SS" for durations < 24 hours
- Formats as "X days HH:MM:SS" for durations >= 24 hours
- Calls onExpire callback when countdown reaches zero
- Handles timezone conversions

**Requirements:** 24.1, 24.2, 24.3, 24.4, 24.5, 24.6

### OddsDisplay
Displays betting odds with animations and color coding.

**Features:**
- Shows "?" for blind bets
- Displays decimal odds (e.g., "2.5x")
- Framer Motion animation on change
- Color-coded: green for favorable, red for unfavorable

## Dependencies

All components require:
- React 18+
- TypeScript
- TailwindCSS
- Framer Motion
- react-hot-toast (for BetActionModal)

**Additional dependency needed:**
- `react-router-dom` - Required for Navbar component routing

To install:
```bash
npm install react-router-dom
```

## Usage Examples

### Navbar
```tsx
import { Navbar } from './components/Navbar';

function App() {
  return (
    <div>
      <Navbar />
      {/* Page content */}
    </div>
  );
}
```

### DriverCard
```tsx
import { DriverCard } from './components/DriverCard';

function BettingPage() {
  const [selectedDriver, setSelectedDriver] = useState<string | null>(null);

  return (
    <DriverCard
      driver={driver}
      odds={2.5}
      selected={selectedDriver === driver.id}
      isBlindBet={false}
      onClick={() => setSelectedDriver(driver.id)}
    />
  );
}
```

### BetActionModal
```tsx
import { BetActionModal } from './components/BetActionModal';

function BettingPage() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <BetActionModal
      isOpen={modalOpen}
      onClose={() => setModalOpen(false)}
      action="raise"
      currentBet={bet}
      stage={2}
      onSuccess={() => {
        // Refresh data
      }}
    />
  );
}
```

### TransactionRow
```tsx
import { TransactionRow } from './components/TransactionRow';

function WalletPage() {
  return (
    <div>
      {transactions.map((tx) => (
        <TransactionRow
          key={tx.id}
          transaction={tx}
          raceName={raceNames[tx.race_weekend_id]}
        />
      ))}
    </div>
  );
}
```

### WelcomeModal
```tsx
import { WelcomeModal, useShouldShowWelcome } from './components/WelcomeModal';

function App() {
  const [showWelcome, setShowWelcome] = useState(useShouldShowWelcome());

  return (
    <WelcomeModal
      isOpen={showWelcome}
      onClose={() => setShowWelcome(false)}
    />
  );
}
```

## Styling

All components use the F1 dark theme:
- Background: `#0a0a0a`
- Accent: `#e8002d` (F1 red)
- Font: Barlow Condensed (Google Fonts)
- Mobile-first responsive design (min 375px width)

## Testing

Components should be tested with:
- Unit tests for specific examples
- Property-based tests for universal correctness
- Accessibility testing (WCAG compliance)
- Mobile responsiveness testing (375px - 1920px)
