# Requirements Document

## Introduction

This document specifies the requirements for a private, invite-only virtual F1 betting web application. The system enables a small friend group (5-20 people) to place virtual bets on Formula 1 race outcomes using "GP coins" with no real money involved. The platform features a four-stage betting flow per race weekend, dynamic odds calculation, real-time updates, and automatic settlement using live F1 data from the OpenF1 API. The platform supports the 2026 F1 season with 22 drivers.

## Glossary

- **Platform**: The complete F1 betting web application system
- **User**: A registered member of the friend group who can place bets
- **Admin**: A user with elevated privileges to manage race weekends, invite codes, and system settings
- **GP_Coin**: Virtual currency unit used for betting (no real monetary value)
- **Race_Weekend**: A single F1 race event including practice, qualifying, and race sessions
- **Betting_Market**: A specific type of bet (Race Winner, Podium Top 3, or Fastest Lap)
- **Blind_Bet**: Initial mandatory bet placed before practice sessions with hidden odds
- **Betting_Window**: Time period during which users can place or modify bets
- **Odds**: Calculated payout ratio based on total GP pool distribution
- **Raise**: Action to increase bet amount on the same driver/selection
- **Fold**: Action to withdraw from a bet and recover partial GP
- **Switch**: Action to change bet from one driver/selection to another
- **Settlement**: Process of determining winners and distributing GP payouts
- **Supabase**: PostgreSQL database and authentication service
- **OpenF1_API**: External API providing live F1 session data and race results
- **Vercel_Cron**: Scheduled serverless function execution system
- **Realtime_Subscription**: Supabase feature for pushing live data updates to clients
- **Invite_Code**: Unique alphanumeric string required for new user registration
- **Season**: Complete F1 racing calendar year (24 races in 2026)
- **Leaderboard**: Ranked list of users by total GP balance
- **Transaction_History**: Record of all GP movements for a user
- **Serverless_Function**: Backend API endpoint running on Vercel without persistent server

## Requirements

### Requirement 1: User Authentication and Registration

**User Story:** As a new user, I want to register with an invite code and email/password, so that I can join the private betting platform.

#### Acceptance Criteria

1. THE Platform SHALL provide a registration form accepting email, password, and invite code
2. WHEN a user submits valid credentials with a valid unused invite code, THE Platform SHALL create a new user account via Supabase Auth
3. WHEN a user submits an invalid or used invite code, THE Platform SHALL reject registration and display an error message
4. THE Platform SHALL provide a login form accepting email and password
5. WHEN a user submits valid login credentials, THE Platform SHALL authenticate via Supabase Auth and grant access
6. WHEN a user submits invalid login credentials, THE Platform SHALL reject authentication and display an error message
7. THE Platform SHALL maintain user session state across page refreshes
8. THE Platform SHALL provide a logout function that terminates the user session

### Requirement 2: Invite Code Management

**User Story:** As an admin, I want to generate and manage invite codes, so that I can control who joins the platform.

#### Acceptance Criteria

1. WHERE a user has admin privileges, THE Platform SHALL display an invite code management interface
2. WHEN an admin requests a new invite code, THE Platform SHALL generate a unique alphanumeric code and store it in Supabase
3. THE Platform SHALL display all generated invite codes with their usage status (unused/used)
4. WHEN an invite code is used for registration, THE Platform SHALL mark it as used and record the associated user
5. WHERE a user does not have admin privileges, THE Platform SHALL hide invite code management features

### Requirement 3: GP Coin Wallet Initialization

**User Story:** As a new user, I want to receive 10,000 GP coins when I register, so that I can start betting.

#### Acceptance Criteria

1. WHEN a new user account is created, THE Platform SHALL initialize the user's GP balance to 10,000
2. THE Platform SHALL store the GP balance as an integer in Supabase
3. THE Platform SHALL display the current GP balance on all pages after user login
4. THE Platform SHALL persist GP balance across the entire season

### Requirement 4: Race Weekend Activation

**User Story:** As an admin, I want to activate race weekends, so that users can place bets on upcoming races.

#### Acceptance Criteria

1. WHERE a user has admin privileges, THE Platform SHALL display a race weekend activation interface
2. THE Platform SHALL display all upcoming races from the 2026 F1 calendar with activation status
3. WHEN an admin activates a race weekend, THE Platform SHALL set the race status to "active" and open Stage 1 (Blind Bet)
4. THE Platform SHALL enforce that only one race weekend can be active at any time
5. WHEN an admin attempts to activate a second race weekend while one is active, THE Platform SHALL reject the action and display an error message

### Requirement 5: Blind Bet Placement (Stage 1)

**User Story:** As a user, I want to place blind bets before practice sessions, so that I can participate in the race weekend betting.

#### Acceptance Criteria

1. WHEN a race weekend enters Stage 1, THE Platform SHALL display betting interfaces for all three markets (Race Winner, Podium Top 3, Fastest Lap)
2. THE Platform SHALL display all 22 drivers from the 2026 roster as betting options
3. THE Platform SHALL display odds as "?" for all drivers during Stage 1
4. WHEN a user selects a driver and bet amount, THE Platform SHALL validate the user has sufficient GP balance
5. WHEN a user submits a valid blind bet, THE Platform SHALL deduct GP from user balance and record the bet in Supabase
6. THE Platform SHALL enforce that users can place only one bet per market during Stage 1
7. WHEN a user attempts to place a second bet in the same market, THE Platform SHALL reject the action and display an error message
8. THE Platform SHALL hide all user bet selections from other users during Stage 1
9. THE Platform SHALL enforce that blind bet placement is mandatory to participate in subsequent stages

### Requirement 6: Dynamic Odds Calculation

**User Story:** As a user, I want to see odds that reflect the total GP pool distribution, so that I understand potential payouts.

#### Acceptance Criteria

1. WHEN Stage 2 begins, THE Platform SHALL calculate odds for each driver based on total GP wagered
2. THE Platform SHALL use the formula: odds = (total_pool_for_market / total_gp_on_driver) for each driver
3. THE Platform SHALL recalculate odds whenever any user places, raises, folds, or switches a bet
4. THE Platform SHALL store calculated odds as decimal values in Supabase
5. THE Platform SHALL display odds in decimal format (e.g., 2.5x) to users
6. WHEN total GP on a driver is zero, THE Platform SHALL display odds as "N/A"

### Requirement 7: Real-time Odds Updates

**User Story:** As a user, I want to see odds update instantly when other users place bets, so that I have current information.

#### Acceptance Criteria

1. THE Platform SHALL establish Supabase Realtime subscriptions for odds data when users view betting interfaces
2. WHEN odds are recalculated in the database, THE Platform SHALL push updates to all connected clients via Realtime
3. THE Platform SHALL update displayed odds within 2 seconds of database changes
4. THE Platform SHALL animate odds transitions using Framer Motion
5. THE Platform SHALL maintain Realtime subscriptions while users remain on betting pages
6. WHEN a user navigates away from betting pages, THE Platform SHALL close Realtime subscriptions

### Requirement 8: Post-Practice Betting Window (Stage 2)

**User Story:** As a user, I want to modify my bets after practice sessions, so that I can adjust my strategy based on performance.

#### Acceptance Criteria

1. WHEN practice sessions complete, THE Platform SHALL transition the race weekend to Stage 2
2. THE Platform SHALL display a 24-hour countdown timer for Stage 2 duration
3. THE Platform SHALL reveal all odds to all users during Stage 2
4. THE Platform SHALL enable Raise, Fold, and Switch actions during Stage 2
5. WHEN Stage 2 expires, THE Platform SHALL disable all bet modifications and transition to Stage 3
6. THE Platform SHALL display all user bet selections (but not amounts) to other users during Stage 2

### Requirement 9: Raise Bet Action

**User Story:** As a user, I want to increase my bet amount on the same driver, so that I can increase potential winnings.

#### Acceptance Criteria

1. WHEN a user has an existing bet in a market, THE Platform SHALL display a Raise button
2. WHEN a user clicks Raise, THE Platform SHALL display a form to enter additional GP amount
3. THE Platform SHALL enforce a minimum raise of 100 GP during Stage 2
4. THE Platform SHALL enforce a minimum raise of 200 GP during Stage 3
5. WHEN a user submits a valid raise, THE Platform SHALL deduct GP from user balance and add to existing bet amount
6. THE Platform SHALL apply no fee to raise actions
7. WHEN a user has insufficient GP for the raise amount, THE Platform SHALL reject the action and display an error message

### Requirement 10: Fold Bet Action

**User Story:** As a user, I want to withdraw from a bet and recover some GP, so that I can cut losses on poor predictions.

#### Acceptance Criteria

1. WHEN a user has an existing bet in a market, THE Platform SHALL display a Fold button
2. WHEN a user clicks Fold during Stage 2, THE Platform SHALL calculate refund as 90% of bet amount (10% fee)
3. WHEN a user clicks Fold during Stage 3, THE Platform SHALL calculate refund as 80% of bet amount (20% fee)
4. WHEN a user confirms fold action, THE Platform SHALL return calculated refund to user GP balance
5. THE Platform SHALL remove the bet record from active bets
6. THE Platform SHALL record the fold transaction in Transaction_History
7. THE Platform SHALL round all refund amounts down to nearest integer

### Requirement 11: Switch Bet Action

**User Story:** As a user, I want to change my bet to a different driver, so that I can adapt to new information.

#### Acceptance Criteria

1. WHEN a user has an existing bet in a market, THE Platform SHALL display a Switch button
2. WHEN a user clicks Switch, THE Platform SHALL display all alternative drivers for selection
3. WHEN a user clicks Switch during Stage 2, THE Platform SHALL calculate new bet amount as 85% of original (15% fee)
4. WHEN a user clicks Switch during Stage 3, THE Platform SHALL calculate new bet amount as 75% of original (25% fee)
5. WHEN a user confirms switch action, THE Platform SHALL remove original bet and create new bet with calculated amount
6. THE Platform SHALL record the switch transaction in Transaction_History
7. THE Platform SHALL round all switched bet amounts down to nearest integer

### Requirement 12: Post-Qualifying Betting Window (Stage 3)

**User Story:** As a user, I want to make final bet adjustments after qualifying, so that I can respond to grid positions.

#### Acceptance Criteria

1. WHEN qualifying session completes, THE Platform SHALL transition the race weekend to Stage 3
2. THE Platform SHALL display a countdown timer until race start for Stage 3 duration
3. THE Platform SHALL enable Raise, Fold, and Switch actions during Stage 3 with higher fees
4. WHEN race start time is reached, THE Platform SHALL disable all bet modifications and transition to Stage 4
5. THE Platform SHALL display all user bet selections and amounts to other users during Stage 3

### Requirement 13: OpenF1 API Data Polling

**User Story:** As the system, I want to poll OpenF1 API during race weekends, so that I can obtain live race data for settlement.

#### Acceptance Criteria

1. WHEN a race weekend is active, THE Vercel_Cron SHALL execute a polling function every 60 seconds
2. THE Platform SHALL call OpenF1_API endpoints for session status, race results, and fastest lap data
3. WHEN race session status changes to "completed", THE Platform SHALL retrieve final race results
4. THE Platform SHALL store retrieved race data in Supabase for settlement processing
5. WHEN a race weekend is not active, THE Vercel_Cron SHALL skip polling execution
6. IF OpenF1_API returns an error, THEN THE Platform SHALL log the error and retry on next scheduled execution

### Requirement 14: Race Winner Market Settlement

**User Story:** As a user, I want my Race Winner bets settled automatically after the race, so that I receive GP payouts for correct predictions.

#### Acceptance Criteria

1. WHEN race results are retrieved from OpenF1_API, THE Platform SHALL identify the race winner
2. THE Platform SHALL identify all bets placed on the winning driver in the Race Winner market
3. FOR ALL winning bets, THE Platform SHALL calculate payout as (bet_amount * odds) rounded down to nearest integer
4. THE Platform SHALL add calculated payouts to respective user GP balances
5. THE Platform SHALL mark all Race Winner bets as settled
6. THE Platform SHALL record settlement transactions in Transaction_History
7. FOR ALL losing bets, THE Platform SHALL mark as settled with zero payout

### Requirement 15: Podium Top 3 Market Settlement

**User Story:** As a user, I want my Podium bets settled with partial payouts, so that I receive rewards for partially correct predictions.

#### Acceptance Criteria

1. WHEN race results are retrieved from OpenF1_API, THE Platform SHALL identify the top 3 finishing drivers
2. THE Platform SHALL identify all Podium Top 3 bets (users select 3 drivers)
3. FOR ALL Podium bets, THE Platform SHALL count how many selected drivers finished in top 3
4. WHEN all 3 selected drivers are correct, THE Platform SHALL calculate payout as (bet_amount * odds)
5. WHEN exactly 2 selected drivers are correct, THE Platform SHALL calculate payout as (bet_amount * odds * 0.4)
6. WHEN 1 or 0 selected drivers are correct, THE Platform SHALL calculate payout as 0
7. THE Platform SHALL add calculated payouts to respective user GP balances
8. THE Platform SHALL mark all Podium bets as settled
9. THE Platform SHALL round all payout amounts down to nearest integer

### Requirement 16: Fastest Lap Market Settlement

**User Story:** As a user, I want my Fastest Lap bets settled automatically, so that I receive GP payouts for correct predictions.

#### Acceptance Criteria

1. WHEN race results are retrieved from OpenF1_API, THE Platform SHALL identify the driver with fastest lap
2. THE Platform SHALL identify all bets placed on the fastest lap driver in the Fastest Lap market
3. FOR ALL winning bets, THE Platform SHALL calculate payout as (bet_amount * odds) rounded down to nearest integer
4. THE Platform SHALL add calculated payouts to respective user GP balances
5. THE Platform SHALL mark all Fastest Lap bets as settled
6. THE Platform SHALL record settlement transactions in Transaction_History
7. FOR ALL losing bets, THE Platform SHALL mark as settled with zero payout

### Requirement 17: Manual Settlement Override

**User Story:** As an admin, I want to manually settle bets if automatic settlement fails, so that users receive correct payouts.

#### Acceptance Criteria

1. WHERE a user has admin privileges, THE Platform SHALL display a manual settlement interface
2. THE Platform SHALL display all unsettled bets for the active race weekend
3. WHEN an admin enters race results manually, THE Platform SHALL validate driver selections against 2026 roster
4. WHEN an admin confirms manual settlement, THE Platform SHALL execute settlement logic identical to automatic settlement
5. THE Platform SHALL record manual settlement transactions with admin identifier in Transaction_History

### Requirement 18: Season Leaderboard

**User Story:** As a user, I want to view a leaderboard of all users ranked by GP balance, so that I can track my standing.

#### Acceptance Criteria

1. THE Platform SHALL display a leaderboard page accessible to all authenticated users
2. THE Platform SHALL rank all users by current GP balance in descending order
3. THE Platform SHALL display rank position, username, and GP balance for each user
4. THE Platform SHALL highlight the current user's position on the leaderboard
5. THE Platform SHALL update leaderboard data after each race settlement
6. THE Platform SHALL display total number of users on the platform

### Requirement 19: Transaction History

**User Story:** As a user, I want to view my complete transaction history, so that I can track all GP movements.

#### Acceptance Criteria

1. THE Platform SHALL display a transaction history page for each authenticated user
2. THE Platform SHALL list all transactions in reverse chronological order (newest first)
3. FOR ALL transactions, THE Platform SHALL display transaction type, amount, timestamp, and associated race weekend
4. THE Platform SHALL categorize transactions as: Initial Balance, Bet Placed, Raise, Fold, Switch, Payout, or Manual Adjustment
5. THE Platform SHALL display running GP balance after each transaction
6. THE Platform SHALL paginate transaction history with 20 transactions per page

### Requirement 20: Settlement Breakdown Display

**User Story:** As a user, I want to see detailed settlement breakdowns after each race, so that I understand how payouts were calculated.

#### Acceptance Criteria

1. WHEN a race weekend is settled, THE Platform SHALL display a settlement breakdown page
2. THE Platform SHALL display race results (winner, podium, fastest lap) from OpenF1_API
3. FOR ALL markets, THE Platform SHALL display final odds for each driver
4. THE Platform SHALL display the user's bets, outcomes, and payout calculations for each market
5. THE Platform SHALL display total GP won or lost for the race weekend
6. THE Platform SHALL provide a shareable link to the settlement breakdown

### Requirement 21: User Education System

**User Story:** As a new user, I want to understand how the betting system works, so that I can participate effectively.

#### Acceptance Criteria

1. WHEN a user logs in for the first time, THE Platform SHALL display a welcome modal explaining core concepts
2. THE Platform SHALL provide a "How It Works" page accessible from main navigation
3. THE Platform SHALL display tooltips on hover for betting actions (Raise, Fold, Switch)
4. THE Platform SHALL display contextual banners explaining current betting stage and available actions
5. THE Platform SHALL provide examples of odds calculation and payout formulas
6. THE Platform SHALL allow users to dismiss the welcome modal and not show it again

### Requirement 22: Mobile-First Responsive Design

**User Story:** As a user on mobile, I want the platform to work smoothly on my phone, so that I can bet from anywhere.

#### Acceptance Criteria

1. THE Platform SHALL render correctly at minimum width of 375px
2. THE Platform SHALL use responsive TailwindCSS classes for all layouts
3. THE Platform SHALL display touch-friendly buttons with minimum 44px tap targets
4. THE Platform SHALL use mobile-optimized navigation (hamburger menu on small screens)
5. THE Platform SHALL test all features on viewport widths from 375px to 1920px

### Requirement 23: Visual Design and Theming

**User Story:** As a user, I want an F1-inspired dark theme, so that the platform feels authentic and immersive.

#### Acceptance Criteria

1. THE Platform SHALL use #0a0a0a as primary background color
2. THE Platform SHALL use #e8002d (F1 red) as primary accent color
3. THE Platform SHALL load "Barlow Condensed" font from Google Fonts for all text
4. THE Platform SHALL display team colors for each driver from the 2026 roster
5. THE Platform SHALL use Framer Motion for animated transitions on odds updates and page navigation
6. THE Platform SHALL display toast notifications for user actions (bet placed, fold confirmed, etc.)

### Requirement 24: Countdown Timers

**User Story:** As a user, I want to see countdown timers for betting windows, so that I know how much time remains.

#### Acceptance Criteria

1. WHEN a betting window is active, THE Platform SHALL display a countdown timer showing time remaining
2. THE Platform SHALL update countdown timers every second
3. THE Platform SHALL display timers in format "HH:MM:SS" for durations under 24 hours
4. THE Platform SHALL display timers in format "X days HH:MM:SS" for durations over 24 hours
5. WHEN a countdown reaches zero, THE Platform SHALL automatically transition to the next stage
6. THE Platform SHALL display countdown timers in the user's local timezone

### Requirement 25: Data Seeding

**User Story:** As a developer, I want the database seeded with 2026 F1 data, so that the platform is ready for use.

#### Acceptance Criteria

1. THE Platform SHALL seed Supabase with all 24 races from the 2026 F1 calendar
2. FOR ALL races, THE Platform SHALL store race name, circuit, country, and scheduled date
3. THE Platform SHALL seed Supabase with all 22 drivers from the 2026 F1 roster
4. FOR ALL drivers, THE Platform SHALL store driver name, team, and team color hex code
5. THE Platform SHALL provide a database migration script to execute seeding
6. THE Platform SHALL prevent duplicate seeding if script is run multiple times

### Requirement 26: Configuration Parser and Validator

**User Story:** As a developer, I want to parse and validate configuration files for race schedules and driver rosters, so that data seeding is reliable.

#### Acceptance Criteria

1. WHEN a race schedule configuration file is provided, THE Configuration_Parser SHALL parse it into Race objects
2. WHEN an invalid race schedule file is provided, THE Configuration_Parser SHALL return descriptive validation errors
3. WHEN a driver roster configuration file is provided, THE Configuration_Parser SHALL parse it into Driver objects
4. WHEN an invalid driver roster file is provided, THE Configuration_Parser SHALL return descriptive validation errors
5. THE Configuration_Pretty_Printer SHALL format Race and Driver objects back into valid configuration files
6. FOR ALL valid configuration objects, parsing then printing then parsing SHALL produce equivalent objects (round-trip property)

### Requirement 27: API Error Handling

**User Story:** As a user, I want graceful error handling when external APIs fail, so that the platform remains usable.

#### Acceptance Criteria

1. IF OpenF1_API is unreachable, THEN THE Platform SHALL log the error and display a notification to admins
2. IF OpenF1_API returns invalid data, THEN THE Platform SHALL log the error and skip automatic settlement
3. IF Supabase connection fails, THEN THE Platform SHALL display an error message to users
4. THE Platform SHALL retry failed API calls up to 3 times with exponential backoff
5. THE Platform SHALL provide admin interface to view API error logs

### Requirement 28: User Management

**User Story:** As an admin, I want to manage user accounts, so that I can handle account issues.

#### Acceptance Criteria

1. WHERE a user has admin privileges, THE Platform SHALL display a user management interface
2. THE Platform SHALL list all registered users with their email, registration date, and GP balance
3. WHEN an admin selects a user, THE Platform SHALL display detailed user information and transaction history
4. WHERE necessary, THE Platform SHALL allow admins to manually adjust user GP balance with reason notes
5. THE Platform SHALL record all manual GP adjustments in Transaction_History with admin identifier

### Requirement 29: Shareable Race Result Cards

**User Story:** As a user, I want to share race results with friends, so that I can celebrate wins or discuss outcomes.

#### Acceptance Criteria

1. WHEN a race is settled, THE Platform SHALL generate a shareable race result card
2. THE Platform SHALL display race winner, podium finishers, fastest lap driver, and user's performance on the card
3. WHEN a user clicks share button, THE Platform SHALL copy a shareable URL to clipboard
4. WHEN a shareable URL is accessed, THE Platform SHALL display the race result card without requiring authentication
5. THE Platform SHALL render race result cards with F1-themed styling and team colors

### Requirement 30: Vercel Deployment Configuration

**User Story:** As a developer, I want proper Vercel configuration, so that the platform deploys correctly.

#### Acceptance Criteria

1. THE Platform SHALL include a vercel.json file defining cron job schedules
2. THE Platform SHALL configure the cron job to run every 60 seconds during active race weekends
3. THE Platform SHALL place all serverless functions in the /api directory
4. THE Platform SHALL configure environment variables for Supabase URL and API keys
5. THE Platform SHALL configure build settings for React + Vite frontend
6. THE Platform SHALL serve frontend and serverless functions from a single Vercel project
