#!/usr/bin/env node

/**
 * Create an invite code for testing
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Error: Missing required environment variables');
  console.error('   Required: SUPABASE_URL (or VITE_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function createInviteCode() {
  // Generate a random alphanumeric code
  const code = Math.random().toString(36).substring(2, 10).toUpperCase();
  
  const { data, error } = await supabase
    .from('invite_codes')
    .insert({
      code: code,
      used: false
    })
    .select()
    .single();
  
  if (error) {
    console.error('❌ Error creating invite code:', error.message);
    process.exit(1);
  }
  
  console.log('✅ Invite code created:', code);
  return code;
}

createInviteCode();
