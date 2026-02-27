# F1 Betting Platform

A private, invite-only virtual F1 betting web application for friends to compete throughout the 2026 F1 season using "GP coins" with no real money involved.

## Features

- **Four-Stage Betting Flow**: Blind Bet → Post-Practice → Post-Qualifying → Race
- **Three Betting Markets**: Race Winner, Podium Top 3, Fastest Lap
- **Dynamic Odds**: Real-time odds calculation based on pool distribution
- **Real-time Updates**: Live odds updates via Supabase Realtime
- **Automatic Settlement**: Zero manual work using OpenF1 API integration
- **Mobile-First Design**: Optimized for betting on-the-go with F1-inspired dark theme

## Tech Stack

- **Frontend**: React 18 + Vite + TypeScript + TailwindCSS + Framer Motion
- **Backend**: Vercel Serverless Functions
- **Database**: Supabase PostgreSQL with Row Level Security
- **Authentication**: Supabase Auth (email/password with invite codes)
- **Real-time**: Supabase Realtime subscriptions
- **External API**: OpenF1 API for race data
- **Deployment**: Vercel

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Supabase account and project
- Vercel account (for deployment)

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```bash
   cp .env.example .env
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

### Environment Variables

Create a `.env` file with the following variables:

```
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

## Project Structure

```
f1-betting-platform/
├── api/                    # Vercel serverless functions
│   ├── auth/              # Authentication endpoints
│   ├── bets/              # Betting endpoints
│   ├── odds/              # Odds calculation endpoints
│   ├── admin/             # Admin panel endpoints
│   └── cron/              # Scheduled jobs
├── src/
│   ├── components/        # React components
│   ├── lib/               # Utilities and configurations
│   ├── pages/             # Page components
│   └── types/             # TypeScript type definitions
├── .env.example           # Environment variables template
├── vercel.json            # Vercel deployment configuration
└── tailwind.config.js     # TailwindCSS configuration
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Deployment

The application is configured for deployment on Vercel:

1. Connect your repository to Vercel
2. Configure environment variables in Vercel dashboard
3. Deploy!

The `vercel.json` file includes:
- Build configuration for Vite
- Cron job setup for OpenF1 API polling (every 60 seconds)
- Environment variable configuration

## License

Private project - All rights reserved

update prod
