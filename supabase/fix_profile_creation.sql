-- Fix: Create trigger to automatically create profile when user signs up
-- This should be run in Supabase SQL Editor

-- Step 1: Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, gp_balance, is_admin)
  VALUES (
    NEW.id,
    NEW.email,
    10000, -- Initial GP balance
    false  -- Not admin by default
  );
  
  -- Create initial balance transaction
  INSERT INTO public.transactions (user_id, transaction_type, amount, balance_after, notes)
  VALUES (
    NEW.id,
    'initial_balance',
    10000,
    10000,
    'Initial GP balance on registration'
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 2: Create trigger on auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Step 3: Manually create profile for existing user (if needed)
-- Replace 'admin@example.com' with your actual email
DO $$
DECLARE
  user_id UUID;
  user_email TEXT;
BEGIN
  -- Get the user ID from auth.users
  SELECT id, email INTO user_id, user_email
  FROM auth.users
  WHERE email = 'admin@example.com' -- CHANGE THIS TO YOUR EMAIL
  LIMIT 1;
  
  -- Check if user exists
  IF user_id IS NOT NULL THEN
    -- Check if profile already exists
    IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = user_id) THEN
      -- Create profile
      INSERT INTO profiles (id, email, gp_balance, is_admin)
      VALUES (user_id, user_email, 10000, true); -- Set as admin
      
      -- Create initial balance transaction
      INSERT INTO transactions (user_id, transaction_type, amount, balance_after, notes)
      VALUES (user_id, 'initial_balance', 10000, 10000, 'Initial GP balance on registration');
      
      RAISE NOTICE 'Profile created for user: %', user_email;
    ELSE
      -- Profile exists, just make them admin
      UPDATE profiles SET is_admin = true WHERE id = user_id;
      RAISE NOTICE 'User % set as admin', user_email;
    END IF;
  ELSE
    RAISE NOTICE 'User with email admin@example.com not found';
  END IF;
END $$;
