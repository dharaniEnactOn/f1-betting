# Running F1 Betting Platform with API Support

## The Problem

The Admin page (and other features) need API endpoints to work. These are serverless functions in the `/api` directory that need to be running during development.

## Solution: Run with Vercel CLI

### Step 1: Install Dependencies

```bash
npm install
```

This will install:
- `vercel` - Vercel CLI to run serverless functions locally
- `concurrently` - Tool to run multiple commands at once

### Step 2: Choose Your Development Mode

You have two options:

#### Option A: Run Everything Together (Recommended)

This runs both the frontend AND the API in one command:

```bash
npm run dev:full
```

This will:
- Start Vercel dev server on `http://localhost:3000` (API endpoints)
- Start Vite dev server on `http://localhost:5173` (Frontend)
- Proxy API requests from frontend to backend

**Open your browser to:** `http://localhost:5173`

#### Option B: Run Separately (For Debugging)

**Terminal 1 - API Server:**
```bash
npm run dev:api
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

**Open your browser to:** `http://localhost:5173`

### Step 3: Verify It's Working

1. Go to `http://localhost:5173/admin`
2. You should see the Admin page load (not stuck on "Loading...")
3. You should see tabs: Race Weekends, Invite Codes, User Management, etc.

## What Each Command Does

### `npm run dev` (Frontend Only)
- Runs Vite development server
- Frontend only, no API
- Good for UI development that doesn't need API

### `npm run dev:api` (API Only)
- Runs Vercel dev server
- Serves serverless functions from `/api` directory
- Runs on port 3000

### `npm run dev:full` (Everything)
- Runs both frontend and API together
- Uses `concurrently` to run multiple processes
- Best for full-stack development

## Troubleshooting

### Issue: "Port 3000 already in use"

**Solution:** Kill the process using port 3000

```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux
lsof -ti:3000 | xargs kill -9
```

### Issue: "vercel: command not found"

**Solution:** Install Vercel CLI globally

```bash
npm install -g vercel
```

Or use npx:
```bash
npx vercel dev --listen 3000
```

### Issue: Admin page still shows "Loading..."

**Checklist:**
1. ✅ Is `npm run dev:api` or `npm run dev:full` running?
2. ✅ Can you access `http://localhost:3000/api/health`? (should return JSON)
3. ✅ Check browser console for errors (F12 → Console tab)
4. ✅ Check terminal for API errors

### Issue: "Failed to fetch" errors in console

**Solution:** Make sure the API server is running on port 3000

```bash
# Check if port 3000 is listening
# Windows
netstat -ano | findstr :3000

# Mac/Linux
lsof -i:3000
```

### Issue: Vercel asks to login

When you first run `vercel dev`, it might ask you to login. You have two options:

**Option 1: Login to Vercel (Recommended)**
```bash
vercel login
```

**Option 2: Run without login**
```bash
vercel dev --listen 3000 --yes
```

## API Endpoints Available

Once the API server is running, these endpoints are available:

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user

### Betting
- `POST /api/bets/place` - Place a bet
- `POST /api/bets/raise` - Raise bet amount
- `POST /api/bets/fold` - Fold a bet
- `POST /api/bets/switch` - Switch bet to different driver
- `GET /api/bets/my-bets` - Get user's bets

### Odds
- `GET /api/odds/[raceId]` - Get odds for a race

### Admin
- `POST /api/admin/activate-weekend` - Activate a race weekend
- `POST /api/admin/invite-codes` - Generate invite codes
- `GET /api/admin/invite-codes` - List invite codes
- `GET /api/admin/users` - List all users
- `POST /api/admin/adjust-balance` - Adjust user GP balance
- `POST /api/admin/settle` - Manually settle a race
- `GET /api/admin/logs` - View cron logs

### General
- `GET /api/health` - Health check
- `GET /api/leaderboard` - Get leaderboard
- `GET /api/race-weekend` - Get active race weekend
- `GET /api/transactions` - Get user transactions

### Cron
- `GET /api/cron/poll-openf1` - Poll OpenF1 API (triggered by Vercel Cron in production)

## Testing the API

### Test Health Endpoint

```bash
curl http://localhost:3000/api/health
```

Should return:
```json
{
  "status": "ok",
  "timestamp": "2024-..."
}
```

### Test with Browser

Open these URLs in your browser:
- `http://localhost:3000/api/health` - Should show JSON
- `http://localhost:5173` - Your app (frontend)

## Production vs Development

### Development (Local)
- Frontend: `http://localhost:5173` (Vite)
- API: `http://localhost:3000` (Vercel Dev)
- Vite proxies `/api/*` requests to port 3000

### Production (Vercel)
- Frontend: `https://your-app.vercel.app`
- API: `https://your-app.vercel.app/api/*`
- Everything served from same domain

## Quick Reference

```bash
# Install dependencies
npm install

# Run everything (recommended)
npm run dev:full

# Run frontend only
npm run dev

# Run API only
npm run dev:api

# Build for production
npm run build

# Run tests
npm test
```

## Next Steps

Once you have the API running:

1. ✅ Admin page should load properly
2. ✅ You can generate invite codes
3. ✅ You can activate race weekends
4. ✅ Users can place bets
5. ✅ Real-time odds updates work

Happy betting! 🏎️💨
