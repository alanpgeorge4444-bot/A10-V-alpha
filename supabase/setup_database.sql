-- setup_database.sql
-- Unified schema initialization and migrations script for A10.
-- Run this script in the Supabase SQL Editor to initialize all tables, indexes, triggers, and RPCs.

-- ==========================================
-- 1. Enable Extensions & Enums
-- ==========================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
  CREATE TYPE public.rarity_type AS ENUM ('white', 'bronze', 'silver', 'gold', 'black', 'legend');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.position_type AS ENUM ('gk', 'lb', 'cb', 'rb', 'dmf', 'cmf', 'lwf', 'cf', 'rwf');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.release_type AS ENUM ('standard', 'promo', 'seasonal', 'limited');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ==========================================
-- 2. Master Catalog: cards table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rarity public.rarity_type NOT NULL,
  power INTEGER NOT NULL CHECK (power >= 0 AND power <= 150),
  position public.position_type NOT NULL,
  image_path TEXT NOT NULL,
  sound_path TEXT NOT NULL,
  collection TEXT NOT NULL,
  limited BOOLEAN DEFAULT FALSE NOT NULL,
  release_type public.release_type DEFAULT 'standard'::public.release_type NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  "attackingPower" INTEGER DEFAULT 0 NOT NULL CHECK ("attackingPower" >= 0 AND "attackingPower" <= 150),
  "defendingPower" INTEGER DEFAULT 0 NOT NULL CHECK ("defendingPower" >= 0 AND "defendingPower" <= 150),
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  available_in_standard_pool BOOLEAN DEFAULT TRUE NOT NULL,
  available_in_starter_pool BOOLEAN DEFAULT FALSE NOT NULL,
  hidden_from_recruit BOOLEAN DEFAULT FALSE NOT NULL,
  event_only BOOLEAN DEFAULT FALSE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_rarity ON public.cards(rarity);
CREATE INDEX IF NOT EXISTS idx_cards_slug ON public.cards(slug);

-- ==========================================
-- 3. Profiles: profiles table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  avatar_url TEXT,
  draw_credits INT DEFAULT 500 NOT NULL,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()),
  
  -- Expanded profile columns
  display_name TEXT,
  bio VARCHAR(160),
  favorite_card_id UUID REFERENCES public.cards(id) ON DELETE SET NULL,
  avatar_type TEXT DEFAULT 'avatar_1' NOT NULL,
  banner_type TEXT DEFAULT 'banner_default' NOT NULL,
  level INTEGER DEFAULT 1 NOT NULL,
  xp INTEGER DEFAULT 0 NOT NULL,
  wins INTEGER DEFAULT 0 NOT NULL,
  losses INTEGER DEFAULT 0 NOT NULL,
  collection_count INTEGER DEFAULT 0 NOT NULL,
  squad_power INTEGER DEFAULT 0 NOT NULL,
  last_active_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Referral & Milestone Columns
  claimed_invite_milestones INTEGER[] DEFAULT '{}'::INTEGER[] NOT NULL,
  reward_tickets INTEGER DEFAULT 0 NOT NULL,
  role TEXT DEFAULT 'player' NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);

-- ==========================================
-- 4. User Inventory: user_cards table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.user_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  obtained_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  equipped BOOLEAN DEFAULT FALSE NOT NULL,
  locked BOOLEAN DEFAULT FALSE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_cards_user_id ON public.user_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_card_id ON public.user_cards(card_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_user_card ON public.user_cards(user_id, card_id);

-- ==========================================
-- 5. Roster: squads table (433 Formation)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.squads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  formation TEXT DEFAULT '433' NOT NULL,
  gk UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  lb UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  cb1 UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  cb2 UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  rb UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  dmf UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  cmf1 UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  cmf2 UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  lwf UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  cf UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  rwf UUID REFERENCES public.user_cards(id) ON DELETE SET NULL,
  total_power INTEGER DEFAULT 0 NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_squads_user_id ON public.squads(user_id);

-- ==========================================
-- 6. Social: referrals table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  verified BOOLEAN DEFAULT FALSE NOT NULL,
  reward_claimed BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Anti-abuse & logs
  invited_ip TEXT,
  inviter_ip TEXT,
  anti_abuse_metadata JSONB DEFAULT '{}'::jsonb NOT NULL,
  
  CONSTRAINT self_referral_check CHECK (inviter_id <> invited_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_inviter_id ON public.referrals(inviter_id);
CREATE INDEX IF NOT EXISTS idx_referrals_invited_id ON public.referrals(invited_id);

-- ==========================================
-- 7. Combat: battle_records, battle_shields, battle_logs
-- ==========================================
CREATE TABLE IF NOT EXISTS public.battle_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attacker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  defender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attacker_username TEXT NOT NULL,
  defender_username TEXT NOT NULL,
  attacker_snapshot JSONB NOT NULL,
  defender_snapshot JSONB NOT NULL,
  attacker_score INTEGER DEFAULT 0 NOT NULL,
  defender_score INTEGER DEFAULT 0 NOT NULL,
  status TEXT DEFAULT 'completed' NOT NULL,
  result TEXT NOT NULL,
  slots JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_battle_records_attacker ON public.battle_records(attacker_id);
CREATE INDEX IF NOT EXISTS idx_battle_records_defender ON public.battle_records(defender_id);

CREATE TABLE IF NOT EXISTS public.battle_shields (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_battle_shields_expires_at ON public.battle_shields(expires_at);

CREATE TABLE IF NOT EXISTS public.battle_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  battle_id UUID NOT NULL REFERENCES public.battle_records(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==========================================
-- 8. Row Level Security Policies
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_shields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_logs ENABLE ROW LEVEL SECURITY;

-- Clean existing policies to prevent conflict on rerun
DROP POLICY IF EXISTS "Profiles are publicly readable" ON public.profiles;
DROP POLICY IF EXISTS "Managers can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow public read access to cards" ON public.cards;
DROP POLICY IF EXISTS "Allow users to read their own user cards" ON public.user_cards;
DROP POLICY IF EXISTS "Allow users to insert their own user cards" ON public.user_cards;
DROP POLICY IF EXISTS "Allow users to update their own user cards" ON public.user_cards;
DROP POLICY IF EXISTS "Allow users to read their own squad" ON public.squads;
DROP POLICY IF EXISTS "Allow users to insert their own squad" ON public.squads;
DROP POLICY IF EXISTS "Allow users to update their own squad" ON public.squads;
DROP POLICY IF EXISTS "Allow users to delete their own squad" ON public.squads;
DROP POLICY IF EXISTS "Allow users to read referrals they are involved in" ON public.referrals;
DROP POLICY IF EXISTS "Allow public read access to battle records" ON public.battle_records;
DROP POLICY IF EXISTS "Allow authenticated insert of battle records" ON public.battle_records;
DROP POLICY IF EXISTS "Allow public read access to battle shields" ON public.battle_shields;
DROP POLICY IF EXISTS "Allow authenticated modification of battle shields" ON public.battle_shields;
DROP POLICY IF EXISTS "Allow authenticated read of battle logs" ON public.battle_logs;
DROP POLICY IF EXISTS "Allow authenticated insert of battle logs" ON public.battle_logs;

-- Recreate policies
CREATE POLICY "Profiles are publicly readable" ON public.profiles
  FOR SELECT USING (true);

CREATE POLICY "Managers can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Allow public read access to cards" ON public.cards
  FOR SELECT TO public USING (true);

CREATE POLICY "Allow users to read their own user cards" ON public.user_cards
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Allow users to insert their own user cards" ON public.user_cards
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own user cards" ON public.user_cards
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to read their own squad" ON public.squads
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Allow users to insert their own squad" ON public.squads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own squad" ON public.squads
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to delete their own squad" ON public.squads
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Allow users to read referrals they are involved in" ON public.referrals
  FOR SELECT TO authenticated USING (auth.uid() = inviter_id OR auth.uid() = invited_id);

CREATE POLICY "Allow public read access to battle records" ON public.battle_records
  FOR SELECT TO authenticated USING (auth.uid() = attacker_id OR auth.uid() = defender_id);

CREATE POLICY "Allow authenticated insert of battle records" ON public.battle_records
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = attacker_id);

CREATE POLICY "Allow public read access to battle shields" ON public.battle_shields
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated modification of battle shields" ON public.battle_shields
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow authenticated read of battle logs" ON public.battle_logs
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated insert of battle logs" ON public.battle_logs
  FOR INSERT TO authenticated WITH CHECK (true);

-- ==========================================
-- 9. Trigger Functions & Database Triggers
-- ==========================================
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

-- Recreate trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==========================================
-- 10. Secure Username Resolution Helpers
-- ==========================================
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

GRANT EXECUTE ON FUNCTION public.resolve_username_to_email(TEXT) TO anon, authenticated;

-- ==========================================
-- 11. Core Gacha & Gamin RPC Functions
-- ==========================================
CREATE OR REPLACE FUNCTION public.update_squad_lineup(
  p_squad_id UUID,
  p_gk UUID DEFAULT NULL,
  p_lb UUID DEFAULT NULL,
  p_cb1 UUID DEFAULT NULL,
  p_cb2 UUID DEFAULT NULL,
  p_rb UUID DEFAULT NULL,
  p_dmf UUID DEFAULT NULL,
  p_cmf1 UUID DEFAULT NULL,
  p_cmf2 UUID DEFAULT NULL,
  p_lwf UUID DEFAULT NULL,
  p_cf UUID DEFAULT NULL,
  p_rwf UUID DEFAULT NULL,
  p_total_power INTEGER DEFAULT 0
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE public.squads
  SET 
    gk = p_gk,
    lb = p_lb,
    cb1 = p_cb1,
    cb2 = p_cb2,
    rb = p_rb,
    dmf = p_dmf,
    cmf1 = p_cmf1,
    cmf2 = p_cmf2,
    lwf = p_lwf,
    cf = p_cf,
    rwf = p_rwf,
    total_power = p_total_power,
    updated_at = NOW()
  WHERE id = p_squad_id AND user_id = auth.uid();
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.update_squad_lineup(UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, INTEGER) TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_referral_code(
  p_code TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_inviter_id UUID;
  v_result JSONB;
BEGIN
  SELECT id INTO v_inviter_id 
  FROM public.profiles 
  WHERE referral_code = p_code;

  IF v_inviter_id IS NULL THEN
    SELECT jsonb_build_object('valid', false, 'message', 'Referral code not found') INTO v_result;
  ELSIF v_inviter_id = auth.uid() THEN
    SELECT jsonb_build_object('valid', false, 'message', 'Cannot use your own referral code') INTO v_result;
  ELSE
    SELECT jsonb_build_object('valid', true, 'inviter_id', v_inviter_id) INTO v_result;
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.validate_referral_code(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_referral_code(
  p_referee_id UUID,
  p_code TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_inviter_id UUID;
  v_referral_id UUID;
  v_result JSONB;
  v_ip TEXT;
  v_headers JSONB;
  v_duplicate_count INTEGER;
  v_meta JSONB;
BEGIN
  -- Resolve inviter ID from referral code
  SELECT id INTO v_inviter_id FROM public.profiles WHERE referral_code = p_code;

  IF v_inviter_id IS NULL THEN
    RAISE EXCEPTION 'Invalid referral code.';
  END IF;

  IF v_inviter_id = p_referee_id THEN
    RAISE EXCEPTION 'Cannot refer yourself.';
  END IF;

  -- Extract client remote IP from PostgREST headers securely
  BEGIN
    v_headers := current_setting('request.headers', true)::jsonb;
    v_ip := v_headers->>'x-real-ip';
    IF v_ip IS NULL THEN
      v_ip := split_part(v_headers->>'x-forwarded-for', ',', 1);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_ip := '127.0.0.1';
  END;

  IF v_ip IS NULL OR v_ip = '' THEN
    v_ip := '127.0.0.1';
  END IF;

  -- Simple duplicate invite detection
  SELECT COUNT(*)::INTEGER INTO v_duplicate_count
  FROM public.referrals
  WHERE invited_ip = v_ip;

  IF v_duplicate_count > 0 THEN
    v_meta := jsonb_build_object('suspicious', true, 'duplicate_ip', true, 'duplicate_count', v_duplicate_count);
  ELSE
    v_meta := jsonb_build_object('suspicious', false, 'duplicate_ip', false);
  END IF;

  -- Insert referral as UNVERIFIED (verified = FALSE) by default
  INSERT INTO public.referrals (inviter_id, invited_id, verified, reward_claimed, invited_ip, anti_abuse_metadata)
  VALUES (v_inviter_id, p_referee_id, FALSE, FALSE, v_ip, v_meta)
  ON CONFLICT (invited_id) DO NOTHING
  RETURNING id INTO v_referral_id;

  SELECT jsonb_build_object(
    'referral_id', v_referral_id,
    'inviter_id', v_inviter_id,
    'invited_id', p_referee_id,
    'success', true
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.apply_referral_code(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_referral(
  p_referee_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_level INTEGER;
  v_cards_count INTEGER;
  v_result JSONB;
BEGIN
  -- Enforce that a user can only request verification for their own account
  IF auth.uid() <> p_referee_id THEN
    RAISE EXCEPTION 'Unauthorized verification request.';
  END IF;

  -- Fetch level
  SELECT level INTO v_level FROM public.profiles WHERE id = p_referee_id;
  
  -- Fetch card count
  SELECT COUNT(*)::INTEGER INTO v_cards_count FROM public.user_cards WHERE user_id = p_referee_id;

  -- Verify conditions: reach Level 2 and own at least 3 cards
  IF v_level >= 2 AND v_cards_count >= 3 THEN
    UPDATE public.referrals
    SET verified = TRUE
    WHERE invited_id = p_referee_id AND verified = FALSE;

    v_result := jsonb_build_object('success', true, 'message', 'Referral verified successfully.');
  ELSE
    v_result := jsonb_build_object(
      'success', false, 
      'message', 'Verification criteria not met. Level: ' || COALESCE(v_level, 0) || ' / 2, Cards: ' || COALESCE(v_cards_count, 0) || ' / 3'
    );
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.verify_referral(UUID) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_invite_milestone(
  p_milestone INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_verified_count INTEGER;
  v_claimed INTEGER[];
  v_reward_type TEXT;
  v_reward_amount INTEGER;
  v_card_id UUID;
  v_user_card_id UUID;
  v_card_name TEXT;
  v_card_rarity TEXT;
  v_result JSONB;
BEGIN
  v_user_id := auth.uid();
  
  -- Get user profile claimed milestones
  SELECT claimed_invite_milestones INTO v_claimed
  FROM public.profiles
  WHERE id = v_user_id;

  -- Check if already claimed
  IF p_milestone = ANY(v_claimed) THEN
    RAISE EXCEPTION 'Milestone already claimed.';
  END IF;

  -- Count verified invites for this user
  SELECT COUNT(*)::INTEGER INTO v_verified_count
  FROM public.referrals
  WHERE inviter_id = v_user_id AND verified = TRUE;

  -- Validate milestone eligibility
  IF v_verified_count < p_milestone THEN
    RAISE EXCEPTION 'Milestone requirements not met. You need % verified invites, but only have %.', p_milestone, v_verified_count;
  END IF;

  -- Determine reward
  IF p_milestone = 1 THEN
    -- Reward: +200 Credits
    UPDATE public.profiles
    SET 
      draw_credits = draw_credits + 200,
      claimed_invite_milestones = array_append(claimed_invite_milestones, 1)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'credits', 'amount', 200);
    
  ELSIF p_milestone = 3 THEN
    -- Reward: 1 Recruit Ticket
    UPDATE public.profiles
    SET 
      reward_tickets = COALESCE(reward_tickets, 0) + 1,
      claimed_invite_milestones = array_append(claimed_invite_milestones, 3)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'tickets', 'amount', 1);
    
  ELSIF p_milestone = 5 THEN
    -- Reward: Guaranteed Gold Card
    SELECT id, name, rarity::TEXT INTO v_card_id, v_card_name, v_card_rarity
    FROM public.cards
    WHERE rarity = 'gold'
    ORDER BY random()
    LIMIT 1;

    IF v_card_id IS NULL THEN
      RAISE EXCEPTION 'No Gold cards available in catalog.';
    END IF;

    -- user_cards table matches: user_id, card_id, equipped, locked
    INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
    VALUES (v_user_id, v_card_id, false, false)
    RETURNING id INTO v_user_card_id;

    UPDATE public.profiles
    SET claimed_invite_milestones = array_append(claimed_invite_milestones, 5)
    WHERE id = v_user_id;

    v_result := jsonb_build_object(
      'success', true, 
      'reward_type', 'gold_card', 
      'amount', 1, 
      'card_id', v_card_id,
      'user_card_id', v_user_card_id,
      'card_name', v_card_name,
      'card_rarity', v_card_rarity
    );
    
  ELSIF p_milestone >= 10 AND (p_milestone % 5 = 0) THEN
    -- Repeatable reward: +600 Credits
    UPDATE public.profiles
    SET 
      draw_credits = draw_credits + 600,
      claimed_invite_milestones = array_append(claimed_invite_milestones, p_milestone)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'credits', 'amount', 600);
  ELSE
    RAISE EXCEPTION 'Invalid milestone target.';
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.claim_invite_milestone(INTEGER) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.draw_card_pack(
  p_user_id UUID,
  p_banner TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_card_id UUID;
  v_user_card_id UUID;
  v_result JSONB;
  v_roll NUMERIC;
  v_selected_rarity public.rarity_type;
BEGIN
  -- Roll for rarity based on standard banner probabilities:
  -- Bronze: 40% (v_roll < 0.40)
  -- Silver: 40% (0.40 <= v_roll < 0.80)
  -- Gold:   18% (0.80 <= v_roll < 0.98)
  -- Black:  2%  (0.98 <= v_roll < 1.00)
  v_roll := random();
  
  IF v_roll < 0.40 THEN
    v_selected_rarity := 'bronze'::public.rarity_type;
  ELSIF v_roll < 0.80 THEN
    v_selected_rarity := 'silver'::public.rarity_type;
  ELSIF v_roll < 0.98 THEN
    v_selected_rarity := 'gold'::public.rarity_type;
  ELSE
    v_selected_rarity := 'black'::public.rarity_type;
  END IF;

  -- Select a random card of the rolled rarity
  SELECT id INTO v_card_id 
  FROM public.cards 
  WHERE rarity = v_selected_rarity
  ORDER BY random() 
  LIMIT 1;

  -- Fallback if no card of that specific rarity is present in database
  IF v_card_id IS NULL THEN
    SELECT id INTO v_card_id 
    FROM public.cards 
    WHERE rarity IN ('bronze', 'silver', 'gold', 'black')
    ORDER BY random() 
    LIMIT 1;
  END IF;

  IF v_card_id IS NULL THEN
    RAISE EXCEPTION 'No eligible cards found in database for drawing.';
  END IF;

  -- Insert user_card instance (ownership registry)
  INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
  VALUES (p_user_id, v_card_id, false, false)
  RETURNING id INTO v_user_card_id;

  -- Return JSON format matching fetched UserCard structure with nested card object
  SELECT jsonb_build_object(
    'id', v_user_card_id,
    'user_id', p_user_id,
    'card_id', v_card_id,
    'obtained_at', TIMEZONE('utc'::text, NOW()),
    'equipped', false,
    'locked', false,
    'card', (SELECT to_jsonb(c) FROM public.cards c WHERE c.id = v_card_id)
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.draw_card_pack(UUID, TEXT) TO authenticated;

-- ==========================================
-- 12. Seed Starter Cards
-- ==========================================
INSERT INTO public.cards (id, slug, name, rarity, power, position, image_path, sound_path, collection, limited, release_type, "attackingPower", "defendingPower")
VALUES
  (
    '00000000-0000-0000-0000-000000000001',
    'georgekutty_white',
    'Georgekutty',
    'white'::public.rarity_type,
    50,
    'cb'::public.position_type,
    '/assets/cards/georgekutty.webp',
    '',
    'Standard Collection',
    false,
    'standard'::public.release_type,
    47,
    55
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'chaandhupottu_white',
    'Chaandhupottu',
    'white'::public.rarity_type,
    38,
    'cf'::public.position_type,
    '/assets/cards/chaandhupottu.webp',
    '',
    'Standard Collection',
    false,
    'standard'::public.release_type,
    43,
    33
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'vasu_annan_gold',
    'Vasu annan',
    'gold'::public.rarity_type,
    75,
    'cmf'::public.position_type,
    '/assets/cards/vasu_annan.webp',
    '/assets/sounds/vasu_annan.mp3',
    'Standard Collection',
    false,
    'standard'::public.release_type,
    77,
    73
  ),
  (
    '00000000-0000-0000-0000-000000000004',
    'rajamanikyam_black',
    'Rajamanikyam',
    'black'::public.rarity_type,
    85,
    'cmf'::public.position_type,
    '/assets/cards/rajamanikyam.webp',
    '/assets/sounds/rajamanikyam.mp3',
    'Superstars',
    false,
    'standard'::public.release_type,
    86,
    83
  ),
  (
    '00000000-0000-0000-0000-000000000005',
    'aadu_thoma_legend',
    'Aadu thoma',
    'legend'::public.rarity_type,
    89,
    'cmf'::public.position_type,
    '/assets/cards/aadu_thoma.webp',
    '',
    'Superstars',
    true,
    'limited'::public.release_type,
    91,
    87
  ),
  (
    '00000000-0000-0000-0000-000000000006',
    'bilal_legend',
    'Bilal',
    'legend'::public.rarity_type,
    89,
    'cmf'::public.position_type,
    '/assets/cards/bilal.webp',
    '',
    'Superstars',
    true,
    'limited'::public.release_type,
    90,
    88
  )
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  rarity = EXCLUDED.rarity,
  power = EXCLUDED.power,
  position = EXCLUDED.position,
  image_path = EXCLUDED.image_path,
  sound_path = EXCLUDED.sound_path,
  collection = EXCLUDED.collection,
  limited = EXCLUDED.limited,
  release_type = EXCLUDED.release_type,
  "attackingPower" = EXCLUDED."attackingPower",
  "defendingPower" = EXCLUDED."defendingPower",
  is_active = EXCLUDED.is_active,
  available_in_standard_pool = EXCLUDED.available_in_standard_pool,
  available_in_starter_pool = EXCLUDED.available_in_starter_pool,
  hidden_from_recruit = EXCLUDED.hidden_from_recruit,
  event_only = EXCLUDED.event_only,
  updated_at = NOW();
