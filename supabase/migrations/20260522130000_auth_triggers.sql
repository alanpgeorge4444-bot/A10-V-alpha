-- 20260522130000_auth_triggers.sql
-- Database triggers and functions to automate profile creation and support username login

-- 1. Create a function to handle automatic profile creation on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  new_username TEXT;
  new_referral_code TEXT;
  referrer_id UUID;
  referred_by_code TEXT;
BEGIN
  -- Extract username from raw_user_meta_data or fallback to a default based on uuid
  new_username := COALESCE(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8));
  
  -- Clean and normalize username to lowercase
  new_username := lower(trim(new_username));

  -- Generate a unique referral code (Format: A10-XXXXXX)
  new_referral_code := 'A10-' || upper(substr(md5(random()::text), 1, 6));
  
  -- Prevent collisions in case the random MD5 substring conflicts
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = new_referral_code) LOOP
    new_referral_code := 'A10-' || upper(substr(md5(random()::text), 1, 6));
  END LOOP;

  -- Check if a referee/inviter code was provided and resolve their profile ID
  referred_by_code := new.raw_user_meta_data->>'referred_by';
  IF referred_by_code IS NOT NULL THEN
    SELECT id INTO referrer_id FROM public.profiles WHERE referral_code = referred_by_code;
  END IF;

  -- Insert profile row
  INSERT INTO public.profiles (id, username, draw_credits, referral_code, referred_by_id, created_at, updated_at)
  VALUES (
    new.id,
    new_username,
    500, -- default start credits (Stage 1 / 2 standard)
    new_referral_code,
    referrer_id,
    COALESCE(new.created_at, NOW()),
    NOW()
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Drop trigger if exists and recreate it on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Create helper RPC to resolve a username to an email address securely
CREATE OR REPLACE FUNCTION public.resolve_username_to_email(p_username TEXT)
RETURNS TEXT AS $$
DECLARE
  v_email TEXT;
BEGIN
  -- Clean input
  p_username := lower(trim(p_username));
  
  -- Query email from auth.users (restricted schema) by joining with profiles
  SELECT u.email INTO v_email
  FROM auth.users u
  JOIN public.profiles p ON u.id = p.id
  WHERE p.username = p_username;
  
  RETURN v_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution permissions
GRANT EXECUTE ON FUNCTION public.resolve_username_to_email(TEXT) TO anon, authenticated;
