/**
 * POST /api/admin/invite-codes - Generate invite codes
 * GET /api/admin/invite-codes - List all invite codes
 * 
 * Requirements:
 * - 2.1: Admin privileges required
 * - 2.2: Generate unique alphanumeric codes
 * - 2.3: Display all codes with usage status
 */

import { createClient } from '@supabase/supabase-js';

export const config = {
  runtime: 'edge',
};

interface GenerateCodesRequest {
  count: number;
}

/**
 * Generate a unique alphanumeric invite code
 * Format: 8 characters, uppercase letters and numbers
 */
function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export default async function handler(req: Request) {
  try {
    // Get authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Missing authorization header',
          },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client with user's token
    const supabaseUrl = process.env.VITE_SUPABASE_URL!;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY!;

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          authorization: authHeader,
        },
      },
    });

    // Verify user is authenticated
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid or expired token',
          },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Requirement 2.1: Validate user is admin
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (profileError || !profile || !profile.is_admin) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'FORBIDDEN',
            message: 'Admin privileges required',
          },
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Use service role key for admin operations
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Handle GET request - List all invite codes
    if (req.method === 'GET') {
      // Requirement 2.3: Display all codes with usage status
      const { data: codes, error: codesError } = await supabaseAdmin
        .from('invite_codes')
        .select('*')
        .order('created_at', { ascending: false });

      if (codesError) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'DATABASE_ERROR',
              message: 'Failed to fetch invite codes',
              details: codesError.message,
            },
          }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          codes: codes || [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Handle POST request - Generate new invite codes
    if (req.method === 'POST') {
      const body: GenerateCodesRequest = await req.json();
      const { count } = body;

      if (!count || count < 1 || count > 100) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'INVALID_REQUEST',
              message: 'count must be between 1 and 100',
            },
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Requirement 2.2: Generate unique alphanumeric codes
      const generatedCodes: string[] = [];
      const maxAttempts = count * 10; // Allow retries for uniqueness
      let attempts = 0;

      while (generatedCodes.length < count && attempts < maxAttempts) {
        attempts++;
        const code = generateInviteCode();

        // Check if code already exists
        const { data: existing } = await supabaseAdmin
          .from('invite_codes')
          .select('id')
          .eq('code', code)
          .single();

        if (!existing && !generatedCodes.includes(code)) {
          generatedCodes.push(code);
        }
      }

      if (generatedCodes.length < count) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'GENERATION_FAILED',
              message: `Could only generate ${generatedCodes.length} unique codes out of ${count} requested`,
            },
          }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Insert codes into database
      const codesToInsert = generatedCodes.map(code => ({
        code,
        used: false,
        created_by: user.id,
      }));

      const { data: insertedCodes, error: insertError } = await supabaseAdmin
        .from('invite_codes')
        .insert(codesToInsert)
        .select();

      if (insertError) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'DATABASE_ERROR',
              message: 'Failed to insert invite codes',
              details: insertError.message,
            },
          }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          codes: insertedCodes || [],
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Method not allowed
    return new Response(
      JSON.stringify({
        error: {
          code: 'METHOD_NOT_ALLOWED',
          message: 'Only GET and POST requests are allowed',
        },
      }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error managing invite codes:', error);
    return new Response(
      JSON.stringify({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: error instanceof Error ? error.message : 'Unknown error',
        },
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
