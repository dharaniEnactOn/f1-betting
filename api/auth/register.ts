import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';

// Initialize Supabase client with service role key for admin operations
const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables');
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface RegisterRequest {
  email: string;
  password: string;
  inviteCode: string;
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
    const { email, password, inviteCode } = req.body as RegisterRequest;

    // Validate input
    if (!email || !password || !inviteCode) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Email, password, and invite code are required'
        }
      } as ErrorResponse);
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_EMAIL',
          message: 'Invalid email format'
        }
      } as ErrorResponse);
    }

    // Validate password length
    if (password.length < 6) {
      return res.status(400).json({
        error: {
          code: 'WEAK_PASSWORD',
          message: 'Password must be at least 6 characters long'
        }
      } as ErrorResponse);
    }

    // Step 1: Validate invite code (exists and unused)
    const { data: inviteCodeData, error: inviteCodeError } = await supabaseAdmin
      .from('invite_codes')
      .select('id, code, used, used_by')
      .eq('code', inviteCode)
      .single();

    if (inviteCodeError || !inviteCodeData) {
      return res.status(400).json({
        error: {
          code: 'INVALID_INVITE_CODE',
          message: 'Invalid invite code'
        }
      } as ErrorResponse);
    }

    if (inviteCodeData.used) {
      return res.status(400).json({
        error: {
          code: 'INVITE_CODE_USED',
          message: 'This invite code has already been used'
        }
      } as ErrorResponse);
    }

    // Step 2: Create user via Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true // Auto-confirm email for simplicity
    });

    if (authError || !authData.user) {
      // Check if user already exists
      if (authError?.message?.includes('already registered')) {
        return res.status(409).json({
          error: {
            code: 'USER_EXISTS',
            message: 'A user with this email already exists'
          }
        } as ErrorResponse);
      }

      return res.status(500).json({
        error: {
          code: 'AUTH_ERROR',
          message: 'Failed to create user account',
          details: authError?.message
        }
      } as ErrorResponse);
    }

    const userId = authData.user.id;

    // Step 3: Initialize profile with 10,000 GP
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userId,
        email,
        gp_balance: 10000,
        is_admin: false
      });

    if (profileError) {
      // Rollback: Delete the auth user if profile creation fails
      await supabaseAdmin.auth.admin.deleteUser(userId);

      return res.status(500).json({
        error: {
          code: 'PROFILE_ERROR',
          message: 'Failed to create user profile',
          details: profileError.message
        }
      } as ErrorResponse);
    }

    // Step 4: Create initial balance transaction
    const { error: transactionError } = await supabaseAdmin
      .from('transactions')
      .insert({
        user_id: userId,
        transaction_type: 'initial_balance',
        amount: 10000,
        balance_after: 10000,
        notes: 'Initial GP balance on registration'
      });

    if (transactionError) {
      // Log error but don't fail registration
      console.error('Failed to create initial transaction:', transactionError);
    }

    // Step 5: Mark invite code as used
    const { error: updateInviteError } = await supabaseAdmin
      .from('invite_codes')
      .update({
        used: true,
        used_by: userId,
        used_at: new Date().toISOString()
      })
      .eq('id', inviteCodeData.id);

    if (updateInviteError) {
      // Log error but don't fail registration
      console.error('Failed to mark invite code as used:', updateInviteError);
    }

    // Step 6: Create session for the user
    const { data: sessionData, error: sessionError } = await supabaseAdmin.auth.admin.createSession({
      user_id: userId
    });

    if (sessionError || !sessionData) {
      // User is created but session failed - they can still login
      return res.status(201).json({
        user: {
          id: userId,
          email: authData.user.email,
          gpBalance: 10000
        },
        message: 'Registration successful. Please login to continue.'
      });
    }

    // Return success response with user and session
    return res.status(201).json({
      user: {
        id: userId,
        email: authData.user.email,
        gpBalance: 10000
      },
      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
        expires_at: sessionData.session.expires_at
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred during registration'
      }
    } as ErrorResponse);
  }
}
