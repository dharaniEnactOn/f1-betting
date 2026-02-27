import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

interface LoginRequest {
  email: string;
  password: string;
}

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST requests are allowed'
      }
    } as ErrorResponse);
  }

  try {
    const { email, password } = req.body as LoginRequest;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Email and password are required'
        }
      } as ErrorResponse);
    }

    // Authenticate via Supabase Auth
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data.user || !data.session) {
      return res.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password'
        }
      } as ErrorResponse);
    }

    // Fetch user profile to get GP balance and admin status
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('gp_balance, is_admin, username')
      .eq('id', data.user.id)
      .single();

    if (profileError) {
      console.error('Failed to fetch user profile:', profileError);
      // Continue without profile data - user can still login
    }

    // Return success response with user and session
    return res.status(200).json({
      user: {
        id: data.user.id,
        email: data.user.email,
        gpBalance: profile?.gp_balance ?? 0,
        isAdmin: profile?.is_admin ?? false,
        username: profile?.username ?? null
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred during login'
      }
    } as ErrorResponse);
  }
}
