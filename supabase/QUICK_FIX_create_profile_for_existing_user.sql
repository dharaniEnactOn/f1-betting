-- QUICK FIX: Create profile for existing user
-- Use this if you already created a user in auth.users but the profile wasn't created

-- STEP 1: Replace 'admin@example.com' with YOUR actual email address
-- STEP 2: Copy this entire script
-- STEP 3: Paste into Supabase SQL Editor
-- STEP 4: Click "Run" (or press Ctrl+Enter)

DO $$
DECLARE
  user_id UUID;
  user_email TEXT := 'admin@example.com'; -- ⚠️ CHANGE THIS TO YOUR EMAIL
BEGIN
  -- Get the user ID from auth.users
  SELECT id INTO user_id
  FROM auth.users
  WHERE email = user_email
  LIMIT 1;
  
  -- Check if user exists
  IF user_id IS NULL THEN
    RAISE EXCEPTION 'User with email % not found in auth.users table', user_email;
  END IF;
  
  -- Check if profile already exists
  IF EXISTS (SELECT 1 FROM profiles WHERE id = user_id) THEN
    -- Profile exists, just make them admin
    UPDATE profiles SET is_admin = true WHERE id = user_id;
    RAISE NOTICE 'Profile already exists. User % set as admin', user_email;
  ELSE
    -- Create profile
    INSERT INTO profiles (id, email, gp_balance, is_admin)
    VALUES (user_id, user_email, 10000, true);
    
    RAISE NOTICE 'Profile created for user: %', user_email;
    
    -- Create initial balance transaction
    INSERT INTO transactions (user_id, transaction_type, amount, balance_after, notes)
    VALUES (user_id, 'initial_balance', 10000, 10000, 'Initial GP balance on registration');
    
    RAISE NOTICE 'Initial balance transaction created';
  END IF;
  
  RAISE NOTICE 'SUCCESS! User % is now set up as admin with 10,000 GP', user_email;
END $$;

-- Verify the profile was created
SELECT 
  p.id,
  p.email,
  p.gp_balance,
  p.is_admin,
  p.created_at
FROM profiles p
WHERE p.email = 'admin@example.com'; -- ⚠️ CHANGE THIS TO YOUR EMAIL
