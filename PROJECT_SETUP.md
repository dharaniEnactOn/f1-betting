# F1 Betting Platform - Project Setup

## Completed Setup Tasks

### 1. Project Initialization ✅
- Vite + React + TypeScript project initialized
- Basic project structure created

### 2. Dependencies Installed ✅
- **Core Dependencies:**
  - `@supabase/supabase-js` - Supabase client for database and auth
  - `framer-motion` - Animation library for smooth transitions
  - `react-hot-toast` - Toast notifications for user feedback
  - `react` & `react-dom` - React framework

- **Dev Dependencies:**
  - `tailwindcss` v4 - Utility-first CSS framework
  - `@tailwindcss/postcss` - PostCSS plugin for TailwindCSS v4
  - `autoprefixer` - PostCSS plugin for vendor prefixes
  - `@vercel/node` - Vercel serverless function types
  - TypeScript and ESLint tooling

### 3. TailwindCSS Configuration ✅
- Configured TailwindCSS v4 with CSS-based theme
- Custom F1 theme colors:
  - `--color-f1-red: #e8002d` (F1 brand red)
  - `--color-f1-dark: #0a0a0a` (Dark background)
- Barlow Condensed font from Google Fonts
- PostCSS configuration with TailwindCSS and Autoprefixer

### 4. Supabase Client Setup ✅
- Created `src/lib/supabase.ts` with Supabase client initialization
- Environment variable validation
- TypeScript types for environment variables

### 5. Environment Variables ✅
- Created `.env.example` template with required variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (for serverless functions)
- Added `.env` to `.gitignore`

### 6. Vercel Deployment Configuration ✅
- Created `vercel.json` with:
  - Build configuration for Vite
  - Cron job setup for OpenF1 API polling (every 60 seconds)
  - Environment variable references
  - Output directory configuration

### 7. API Directory Structure ✅
- Created serverless function directories:
  - `api/auth/` - Authentication endpoints
  - `api/bets/` - Betting endpoints
  - `api/odds/` - Odds calculation endpoints
  - `api/admin/` - Admin panel endpoints
  - `api/cron/` - Scheduled jobs
- Created `api/health.ts` as example endpoint

### 8. TypeScript Types ✅
- Created `src/types/index.ts` with all core domain models:
  - Profile, Driver, RaceWeekend, Bet, Transaction
  - OddsCache, RaceResult, InviteCode
  - API response types
- Created `src/vite-env.d.ts` for environment variable types

### 9. Documentation ✅
- Updated `README.md` with project overview and setup instructions
- Created this `PROJECT_SETUP.md` file

## Build Verification ✅
- ✅ `npm run build` - Production build successful
- ✅ `npm run dev` - Development server starts correctly
- ✅ `npx tsc --noEmit` - TypeScript compilation successful

## Next Steps

The project is now ready for feature implementation. The next tasks are:

1. **Task 2: Database schema and seeding**
   - Create Supabase database schema
   - Implement Row Level Security policies
   - Create database seeding script
   - Write property tests for schema

2. **Task 3: Authentication system**
   - Implement registration/login API endpoints
   - Create authentication context and hooks
   - Write property tests for authentication

3. **Task 4+: Core features**
   - Betting system
   - Odds calculation
   - Real-time updates
   - Settlement logic
   - Frontend components

## Configuration Files

### TailwindCSS (v4)
- Configuration is in `src/index.css` using `@theme` directive
- No separate `tailwind.config.js` needed for v4

### PostCSS
- `postcss.config.js` - Configured with `@tailwindcss/postcss` and `autoprefixer`

### Vercel
- `vercel.json` - Deployment and cron job configuration

### TypeScript
- `tsconfig.json` - Main TypeScript configuration
- `tsconfig.app.json` - App-specific TypeScript configuration
- `tsconfig.node.json` - Node-specific TypeScript configuration

## Environment Setup for Development

1. Copy `.env.example` to `.env`
2. Create a Supabase project at https://supabase.com
3. Fill in the Supabase credentials in `.env`
4. Run `npm install` (already done)
5. Run `npm run dev` to start development server

## Deployment to Vercel

1. Push code to GitHub repository
2. Connect repository to Vercel
3. Configure environment variables in Vercel dashboard:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy!

The cron job will automatically be configured based on `vercel.json`.
