// Core Domain Models

export interface Profile {
  id: string;
  email: string;
  username: string | null;
  gp_balance: number;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface Driver {
  id: string;
  name: string;
  team: string;
  team_color: string;
  driver_number: number;
  created_at: string;
}

export interface RaceWeekend {
  id: string;
  name: string;
  circuit: string;
  country: string;
  scheduled_date: string;
  status: 'upcoming' | 'active' | 'completed';
  current_stage: 0 | 1 | 2 | 3 | 4;
  stage_end_time: string | null;
  created_at: string;
  settled_at: string | null;
}

export interface Bet {
  id: string;
  user_id: string;
  race_weekend_id: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driver_ids: string[];
  amount: number;
  placed_at_stage: 1 | 2 | 3;
  status: 'active' | 'folded' | 'settled';
  payout: number;
  settled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  transaction_type:
    | 'initial_balance'
    | 'bet_placed'
    | 'raise'
    | 'fold'
    | 'switch'
    | 'payout'
    | 'manual_adjustment';
  amount: number;
  balance_after: number;
  race_weekend_id: string | null;
  bet_id: string | null;
  admin_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface OddsCache {
  id: string;
  race_weekend_id: string;
  market: 'race_winner' | 'podium' | 'fastest_lap';
  driver_id: string;
  odds: number | null;
  total_pool: number;
  total_on_driver: number;
  updated_at: string;
}

export interface RaceResult {
  id: string;
  race_weekend_id: string;
  winner_driver_id: string;
  podium_driver_ids: string[];
  fastest_lap_driver_id: string;
  openf1_data: any;
  created_at: string;
}

export interface InviteCode {
  id: string;
  code: string;
  used: boolean;
  used_by: string | null;
  created_by: string;
  created_at: string;
  used_at: string | null;
}

// API Response Types

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface ApiResponse<T> {
  data?: T;
  error?: ApiError['error'];
}
