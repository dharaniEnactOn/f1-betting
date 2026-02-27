# Implementation Plan: F1 Betting Platform

## Overview

This implementation plan breaks down the F1 betting platform into discrete coding tasks. The platform is a private, invite-only web application for virtual F1 betting with a four-stage betting flow, real-time odds updates, and automatic settlement. The implementation follows a bottom-up approach: database → backend APIs → frontend components → integration.

## Tasks

- [x] 1. Project setup and configuration
  - Initialize Vite + React + TypeScript project
  - Install dependencies: TailwindCSS, Framer Motion, react-hot-toast, @supabase/supabase-js
  - Configure TailwindCSS with F1 dark theme colors
  - Set up Supabase client configuration
  - Create environment variable structure (.env.example)
  - Configure Vercel deployment settings (vercel.json)
  - _Requirements: 3.1, 3.2_

- [ ] 2. Database schema and seeding
  - [x] 2.1 Create Supabase database schema
    - Create all 10 tables (profiles, invite_codes, drivers, race_weekends, sessions, bets, transactions, odds_cache, cron_logs, race_results)
    - Define foreign key relationships and constraints
    - Set up indexes for performance (user_id, race_weekend_id, market)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10_
  
  - [x] 2.2 Write property test for database schema
    - **Property 74: Race Data Completeness**
    - **Property 75: Driver Data Completeness**
    - **Validates: Requirements 25.2, 25.4**
  




  - [x] 2.3 Implement Row Level Security (RLS) policies
    - Create RLS policies for all 10 tables
    - Implement user-specific access controls (users see only their own bets/transactions)
    - Implement admin-only access controls
    - _Requirements: 2.11, 2.12, 2.13_
  
  - [x] 2.4 Create database seeding script
    - Seed 2026 F1 race calendar (24 races)
    - Seed 2026 driver roster (22 drivers with teams and colors)
    - Create initial admin user
    - _Requirements: 25.1, 25.2, 25.3, 25.4, 25.5_
  
  - [x] 2.5 Write property test for seeding idempotence
    - **Property 76: Seeding Idempotence**
    - **Validates: Requirements 25.6**

- [ ] 3. Authentication system
  - [x] 3.1 Implement registration API endpoint
    - Create POST /api/auth/register serverless function
    - Validate invite code (exists and unused)
    - Create user via Supabase Auth
    - Initialize profile with 10,000 GP
    - Mark invite code as used
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  
  - [x] 3.2 Write property tests for registration
    - **Property 1: Valid Registration Creates Account**
    - **Property 2: Invalid Invite Code Rejects Registration**
    - **Validates: Requirements 1.2, 1.3, 2.4, 3.1**
  
  - [x] 3.3 Implement login/logout API endpoints
    - Create POST /api/auth/login serverless function
    - Create POST /api/auth/logout serverless function
    - Handle Supabase Auth session management
    - _Requirements: 1.5, 1.6, 1.7, 1.8_
  
  - [x] 3.4 Write property tests for authentication
    - **Property 3: Valid Login Grants Access**
    - **Property 4: Invalid Login Rejects Access**
    - **Property 5: Session Persistence**
    - **Property 6: Logout Terminates Session**
    - **Validates: Requirements 1.5, 1.6, 1.7, 1.8**
  
  - [x] 3.5 Create authentication context and hooks
    - Implement React context for auth state
    - Create useAuth hook for components
    - Handle session persistence and refresh
    - _Requirements: 1.7_

- [ ] 4. Betting system core logic
  - [x] 4.1 Implement bet placement API endpoint
    - Create POST /api/bets/place serverless function
    - Validate sufficient GP balance
    - Validate betting stage allows placement
    - Validate one bet per market in Stage 1
    - Deduct GP from user balance
    - Insert bet record
    - Trigger odds recalculation
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_
  
  - [x] 4.2 Write property tests for bet placement
    - **Property 11: Sufficient Balance Validation**
    - **Property 12: Valid Bet Placement**
    - **Property 13: One Bet Per Market in Stage 1**
    - **Property 14: Duplicate Bet Rejection in Stage 1**
    - **Validates: Requirements 5.4, 5.5, 5.6, 5.7**
  
  - [x] 4.3 Implement raise bet API endpoint
    - Create POST /api/bets/raise serverless function
    - Validate minimum raise amount (100 GP Stage 2, 200 GP Stage 3)
    - Validate sufficient GP balance
    - Validate betting stage allows raises
    - Update bet amount and user balance
    - Trigger odds recalculation
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_
  
  - [x] 4.4 Write property tests for raise operation
    - **Property 29: Minimum Raise Stage 2**
    - **Property 30: Minimum Raise Stage 3**
    - **Property 31: Raise Operation**
    - **Property 32: Insufficient Balance Raise Rejection**
    - **Validates: Requirements 9.3, 9.4, 9.5, 9.6, 9.7**
  
  - [x] 4.5 Implement fold bet API endpoint
    - Create POST /api/bets/fold serverless function
    - Calculate refund (90% Stage 2, 80% Stage 3)
    - Add refund to user balance
    - Mark bet as folded
    - Record transaction
    - Trigger odds recalculation
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_
  
  - [x] 4.6 Write property tests for fold operation
    - **Property 33: Fold Refund Stage 2**
    - **Property 34: Fold Refund Stage 3**
    - **Property 35: Fold Operation**
    - **Validates: Requirements 10.2, 10.3, 10.4, 10.5, 10.6, 10.7**
  
  - [x] 4.7 Implement switch bet API endpoint
    - Create POST /api/bets/switch serverless function
    - Calculate new bet amount (85% Stage 2, 75% Stage 3)
    - Remove old bet and create new bet
    - Record transaction
    - Trigger odds recalculation
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_
  
  - [x] 4.8 Write property tests for switch operation
    - **Property 36: Switch Fee Stage 2**
    - **Property 37: Switch Fee Stage 3**
    - **Property 38: Switch Operation**
    - **Validates: Requirements 11.3, 11.4, 11.5, 11.6, 11.7**
  
  - [x] 4.9 Implement get user bets API endpoint
    - Create GET /api/bets/my-bets serverless function
    - Return all user's bets for specified race
    - Apply visibility rules based on betting stage
    - _Requirements: 5.8, 8.6, 12.5_

- [ ] 5. Odds calculation and caching
  - [x] 5.1 Implement odds calculation logic
    - Create odds calculation function (totalPool / totalOnDriver)
    - Handle division by zero (return null)
    - Calculate for all three markets
    - _Requirements: 6.1, 6.2_
  
  - [x] 5.2 Write property test for odds calculation
    - **Property 17: Odds Formula Correctness**
    - **Validates: Requirements 6.1, 6.2**
  
  - [x] 5.3 Implement odds recalculation trigger
    - Create function to recalculate odds after bet modifications
    - Update odds_cache table
    - Batch update for all drivers in affected market
    - _Requirements: 6.3, 6.4_
  
  - [x] 5.4 Write property test for odds recalculation
    - **Property 18: Odds Recalculation Trigger**
    - **Validates: Requirements 6.3**
  
  - [x] 5.5 Implement odds retrieval API endpoint
    - Create GET /api/odds/[raceId] serverless function
    - Check odds_cache table first
    - Return odds for all drivers in all markets
    - Handle Stage 1 blind bet (return null odds)
    - _Requirements: 6.5, 6.6_

- [ ] 6. Real-time odds updates
  - [x] 6.1 Set up Supabase Realtime subscriptions
    - Configure Realtime on odds_cache table
    - Create React hook for odds subscription
    - Handle connection/disconnection
    - _Requirements: 7.1, 7.2, 7.3_
  
  - [x] 6.2 Write property test for real-time updates
    - **Property 19: Odds Broadcast on Change**
    - **Property 20: Subscription Cleanup**
    - **Validates: Requirements 7.2, 7.6**
  
  - [x] 6.3 Implement odds display with animations
    - Create OddsDisplay component with Framer Motion
    - Animate odds changes (color flash, number transition)
    - Handle blind bet state (show "?")
    - _Requirements: 7.4, 7.5_

- [ ] 7. Stage transition system
  - [x] 7.1 Implement stage transition logic
    - Create function to transition between stages
    - Update race_weekend current_stage and stage_end_time
    - Validate stage transition rules
    - _Requirements: 8.1, 8.2, 8.3, 12.1, 12.2, 12.4_
  
  - [x] 7.2 Write property tests for stage transitions
    - **Property 21: Practice Complete Transition**
    - **Property 25: Qualifying Complete Transition**
    - **Property 27: Race Start Transition**
    - **Validates: Requirements 8.1, 8.3, 12.1, 12.4**
  
  - [x] 7.3 Implement countdown timer component
    - Create CountdownTimer component
    - Update every second
    - Format as HH:MM:SS or "X days HH:MM:SS"
    - Call onExpire callback when reaching zero
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.6_
  
  - [x] 7.4 Write property tests for timer formatting
    - **Property 70: Short Duration Timer Format**
    - **Property 71: Long Duration Timer Format**
    - **Property 72: Countdown Expiration Transition**
    - **Property 73: Timezone Conversion**
    - **Validates: Requirements 24.3, 24.4, 24.5, 24.6**

- [ ] 8. OpenF1 API integration and settlement
  - [x] 8.1 Implement OpenF1 API client
    - Create client for OpenF1 API (https://api.openf1.org/v1)
    - Implement GET /sessions endpoint
    - Implement GET /session_result endpoint
    - Add retry logic (3 attempts with exponential backoff)
    - _Requirements: 13.1, 13.2, 27.4_
  
  - [x] 8.2 Implement cron polling endpoint
    - Create GET /api/cron/poll-openf1 serverless function
    - Check if race weekend is active
    - Poll OpenF1 API for session status
    - Detect race completion
    - Log execution to cron_logs table
    - _Requirements: 13.3, 13.4, 13.5, 13.6_
  
  - [x] 8.3 Write property tests for race completion detection
    - **Property 39: Race Completion Detection**
    - **Property 40: Race Data Persistence**
    - **Property 41: Inactive Race Polling Skip**
    - **Property 42: API Error Logging**
    - **Validates: Requirements 13.3, 13.4, 13.5, 13.6**
  
  - [x] 8.4 Configure Vercel Cron job
    - Add cron configuration to vercel.json
    - Schedule every 60 seconds
    - Point to /api/cron/poll-openf1 endpoint
    - _Requirements: 13.1_
  
  - [x] 8.5 Implement race winner settlement
    - Create settlement logic for race_winner market
    - Identify winning bets
    - Calculate payouts (bet_amount * odds)
    - Update user balances
    - Mark bets as settled
    - Record transactions
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7_
  
  - [x] 8.6 Write property tests for race winner settlement
    - **Property 43: Race Winner Identification**
    - **Property 44: Winning Bet Identification**
    - **Property 45: Race Winner Payout Calculation**
    - **Property 46: Winner Payout Distribution**
    - **Property 47: Settlement Transaction Recording**
    - **Property 48: Losing Bet Settlement**
    - **Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7**
  
  - [x] 8.7 Implement podium settlement
    - Create settlement logic for podium market
    - Count correct picks (0-3)
    - Calculate payouts (100% for 3 correct, 40% for 2 correct, 0% otherwise)
    - Update user balances and mark bets as settled
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9_
  
  - [x] 8.8 Write property tests for podium settlement
    - **Property 49: Podium Identification**
    - **Property 50: Podium Bet Identification**
    - **Property 51: Podium Correct Pick Counting**
    - **Property 52: Podium Perfect Prediction Payout**
    - **Property 53: Podium Partial Prediction Payout**
    - **Property 54: Podium Insufficient Prediction Payout**
    - **Property 55: Podium Payout Distribution**
    - **Validates: Requirements 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9**
  
  - [x] 8.9 Implement fastest lap settlement
    - Create settlement logic for fastest_lap market
    - Identify fastest lap driver from OpenF1 data
    - Calculate payouts for winning bets
    - Update user balances and mark bets as settled
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7_
  
  - [x] 8.10 Write property tests for fastest lap settlement
    - **Property 56: Fastest Lap Identification**
    - **Property 57: Fastest Lap Bet Identification**
    - **Property 58: Fastest Lap Payout Calculation**
    - **Property 59: Fastest Lap Payout Distribution**
    - **Property 60: Fastest Lap Transaction Recording**
    - **Property 61: Fastest Lap Losing Bet Settlement**
    - **Validates: Requirements 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7**

- [x] 9. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Admin panel functionality
  - [x] 10.1 Implement race activation API endpoint
    - Create POST /api/admin/activate-weekend serverless function
    - Validate user is admin
    - Validate no other race is active
    - Set race status to "active" and stage to 1
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  
  - [x] 10.2 Write property tests for race activation
    - **Property 8: Race Activation State Transition**
    - **Property 9: Single Active Race Invariant**
    - **Property 10: Duplicate Activation Rejection**
    - **Validates: Requirements 4.3, 4.4, 4.5**
  
  - [x] 10.3 Implement invite code management API endpoints
    - Create POST /api/admin/invite-codes (generate codes)
    - Create GET /api/admin/invite-codes (list codes)
    - Generate unique alphanumeric codes
    - _Requirements: 2.1, 2.2, 2.3_
  
  - [x] 10.4 Write property test for invite code uniqueness
    - **Property 7: Invite Code Uniqueness**
    - **Validates: Requirements 2.2**
  
  - [x] 10.5 Implement manual settlement API endpoint
    - Create POST /api/admin/settle serverless function
    - Accept manual race results input
    - Validate driver IDs exist
    - Execute settlement logic for all three markets
    - Record admin ID in transactions
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_
  
  - [x] 10.6 Write property tests for manual settlement
    - **Property 62: Manual Result Validation**
    - **Property 63: Manual Settlement Equivalence**
    - **Property 64: Manual Settlement Admin Tracking**
    - **Validates: Requirements 17.3, 17.4, 17.5**
  
  - [x] 10.7 Implement admin user management endpoints
    - Create GET /api/admin/users (list all users)
    - Create POST /api/admin/adjust-balance (adjust GP balance)
    - Create GET /api/admin/logs (view cron and error logs)
    - _Requirements: 28.1, 28.2, 28.3, 28.4, 28.5_
  
  - [x] 10.8 Write property test for manual GP adjustment
    - **Property 87: Manual GP Adjustment**
    - **Validates: Requirements 28.4, 28.5**

- [x] 11. General API endpoints
  - [x] 11.1 Implement leaderboard API endpoint
    - Create GET /api/leaderboard serverless function
    - Return all users ranked by GP balance (descending)
    - _Requirements: 18.1, 18.2_
  
  - [x] 11.2 Write property test for leaderboard sorting
    - **Property 65: Leaderboard Sorting**
    - **Validates: Requirements 18.2**
  
  - [x] 11.3 Implement race weekend API endpoint
    - Create GET /api/race-weekend serverless function
    - Return currently active race with stage and countdown info
    - _Requirements: 4.6_
  
  - [x] 11.4 Implement transactions API endpoint
    - Create GET /api/transactions serverless function
    - Return paginated transaction history for user
    - Sort in reverse chronological order
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5_
  
  - [x] 11.5 Write property tests for transactions
    - **Property 66: Transaction Chronological Ordering**
    - **Property 67: Transaction Categorization**
    - **Property 68: Running Balance Calculation**
    - **Validates: Requirements 19.2, 19.4, 19.5**

- [x] 12. Frontend shared components
  - [x] 12.1 Create Navbar component
    - Display logo, GP balance, navigation links
    - Show admin link if user is admin
    - Implement mobile hamburger menu
    - _Requirements: 21.1, 21.2, 21.3_
  
  - [x] 12.2 Create DriverCard component
    - Display driver name, team, team color stripe
    - Show odds or "?" for blind bets
    - Implement selection state with Framer Motion
    - Ensure 44px minimum tap target
    - _Requirements: 22.1, 22.2, 22.3_
  
  - [x] 12.3 Create BetActionModal component
    - Support raise, fold, and switch actions
    - Show fee calculation preview
    - Handle API calls and error states
    - _Requirements: 9.1, 10.1, 11.1_
  
  - [x] 12.4 Create TransactionRow component
    - Display transaction type icon, amount, timestamp
    - Show running balance
    - Color-code by transaction type
    - _Requirements: 19.6_
  
  - [x] 12.5 Create WelcomeModal component
    - Display on first login
    - Explain core concepts
    - "Don't show again" checkbox
    - _Requirements: 23.1, 23.2_

- [x] 13. Frontend page components
  - [x] 13.1 Create HomePage component
    - Display active race weekend dashboard
    - Show user's GP balance prominently
    - List upcoming races from 2026 calendar
    - Display current betting stage with countdown timer
    - Quick links to place/modify bets
    - _Requirements: 3.3, 3.4, 3.5, 3.6_
  
  - [x] 13.2 Create BettingPage component
    - Three-column layout for three markets
    - Driver selection grid with team colors
    - Real-time odds display (hidden in Stage 1)
    - Bet amount input with GP balance validation
    - Action buttons: Place Bet, Raise, Fold, Switch
    - Live countdown timer
    - Subscribe to Supabase Realtime for odds updates
    - _Requirements: 5.1, 5.2, 5.3, 6.5, 7.1, 7.3, 7.4, 7.5, 8.4, 8.5, 9.1, 10.1, 11.1, 12.3_
  
  - [x] 13.3 Create LeaderboardPage component
    - Ranked list of all users by GP balance
    - Display rank, username, GP balance
    - Highlight current user's position
    - _Requirements: 18.1, 18.2, 18.3_
  
  - [x] 13.4 Create WalletPage component
    - Transaction history table (paginated, 20 per page)
    - Columns: Type, Amount, Race Weekend, Timestamp, Running Balance
    - Filter by transaction type
    - Export to CSV functionality
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6_
  
  - [x] 13.5 Create AdminPage component
    - Race weekend activation interface
    - Invite code generation and management
    - Manual settlement controls
    - User management (view users, adjust GP balances)
    - API error logs viewer
    - Cron job execution logs
    - _Requirements: 2.1, 2.2, 2.3, 4.1, 4.2, 17.1, 17.2, 28.1, 28.2, 28.3, 28.4, 28.5_
  
  - [x] 13.6 Create HowItWorksPage component
    - Explain four-stage betting flow
    - Odds calculation examples
    - Bet modification fee tables
    - Settlement rules for each market
    - FAQ section
    - _Requirements: 23.3_
  
  - [x] 13.7 Create ResultsPage component
    - Display race results from OpenF1 API
    - Show final odds for all drivers in all markets
    - Display user's bets and outcomes
    - Payout calculations breakdown
    - Total GP won/lost for race weekend
    - Shareable race result card
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 29.1, 29.2, 29.3, 29.4_
  
  - [x] 13.8 Write property tests for race result card
    - **Property 88: Race Result Card Generation**
    - **Property 89: Race Result Card Content**
    - **Property 90: Public Race Result Access**
    - **Validates: Requirements 29.1, 29.2, 29.4**

- [x] 14. Routing and navigation
  - [x] 14.1 Set up React Router
    - Configure routes for all 7 pages
    - Implement protected routes (require authentication)
    - Implement admin-only routes
    - Handle 404 page
    - _Requirements: 3.7_
  
  - [x] 14.2 Implement navigation guards
    - Redirect unauthenticated users to login
    - Redirect non-admin users from admin pages
    - Persist intended route after login
    - _Requirements: 1.9_

- [x] 15. Error handling and logging
  - [x] 15.1 Implement error handling utilities
    - Create error response format
    - Implement retry logic with exponential backoff
    - Create error toast notification system
    - _Requirements: 27.1, 27.2, 27.3, 27.4_
  
  - [x] 15.2 Write property test for API retry logic
    - **Property 86: API Retry Logic**
    - **Validates: Requirements 27.4**
  
  - [x] 15.3 Implement error logging
    - Log OpenF1 API errors to cron_logs table
    - Log client errors to browser console (development only)
    - Create admin error dashboard
    - _Requirements: 27.5, 27.6_
  
  - [x] 15.4 Write property tests for error handling
    - **Property 83: OpenF1 Unreachable Error Handling**
    - **Property 84: OpenF1 Invalid Data Handling**
    - **Property 85: Supabase Connection Error Handling**
    - **Validates: Requirements 27.1, 27.2, 27.3**

- [x] 16. Styling and responsive design
  - [x] 16.1 Implement F1 dark theme
    - Configure TailwindCSS with F1 brand colors
    - Create color palette (dark background, F1 red accent)
    - Set up Barlow Condensed font from Google Fonts
    - _Requirements: 21.4, 21.5_
  
  - [x] 16.2 Implement mobile-first responsive design
    - Ensure all pages work at 375px viewport width
    - Implement responsive breakpoints (sm, md, lg, xl)
    - Test touch targets (minimum 44px)
    - _Requirements: 21.6, 22.3_
  
  - [x] 16.3 Add Framer Motion animations
    - Animate odds changes (color flash, number transition)
    - Animate driver card selection
    - Animate page transitions
    - Animate modal open/close
    - _Requirements: 7.4, 22.2_

- [x] 17. Final integration and wiring
  - [x] 17.1 Wire all components together
    - Connect all pages to API endpoints
    - Integrate authentication flow
    - Connect real-time subscriptions
    - Test end-to-end betting flow
    - _Requirements: All_
  
  - [x] 17.2 Implement transaction recording
    - Ensure all GP balance changes record transactions
    - Validate running balance calculations
    - Test transaction history display
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5_
  
  - [x] 17.3 Write property test for race weekend GP total
    - **Property 69: Race Weekend GP Total**
    - **Validates: Requirements 20.5**

- [x] 18. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- Implementation uses TypeScript throughout
- All serverless functions are deployed to Vercel
- Database operations use Supabase client with RLS
- Real-time updates use Supabase Realtime subscriptions
