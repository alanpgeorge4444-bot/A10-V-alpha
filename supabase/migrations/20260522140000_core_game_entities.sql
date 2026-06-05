-- 20260522140000_core_game_entities.sql
-- Migration to create the cards, user_cards, squads, and referrals schemas.

-- 1. Create Enums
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

-- 2. Create cards table (Master Collectibles Catalog)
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
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 3. Create user_cards table (Inventory Ownership)
CREATE TABLE IF NOT EXISTS public.user_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  obtained_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  equipped BOOLEAN DEFAULT FALSE NOT NULL,
  locked BOOLEAN DEFAULT FALSE NOT NULL
);

-- 4. Create squads table (Tactical Roster 433 Formation)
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

-- 5. Create referrals table (Viral Invites & Milestone Tracking)
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  verified BOOLEAN DEFAULT FALSE NOT NULL,
  reward_claimed BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  CONSTRAINT self_referral_check CHECK (inviter_id <> invited_id)
);

-- 6. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_cards_rarity ON public.cards(rarity);
CREATE INDEX IF NOT EXISTS idx_cards_slug ON public.cards(slug);

CREATE INDEX IF NOT EXISTS idx_user_cards_user_id ON public.user_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_card_id ON public.user_cards(card_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_user_card ON public.user_cards(user_id, card_id);

CREATE INDEX IF NOT EXISTS idx_squads_user_id ON public.squads(user_id);

CREATE INDEX IF NOT EXISTS idx_referrals_inviter_id ON public.referrals(inviter_id);
CREATE INDEX IF NOT EXISTS idx_referrals_invited_id ON public.referrals(invited_id);

-- 7. Row Level Security Policies
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

-- Cards RLS Policies
DROP POLICY IF EXISTS "Allow public read access to cards" ON public.cards;
CREATE POLICY "Allow public read access to cards" ON public.cards
  FOR SELECT TO public USING (true);

-- User Cards RLS Policies
DROP POLICY IF EXISTS "Allow users to read their own user cards" ON public.user_cards;
CREATE POLICY "Allow users to read their own user cards" ON public.user_cards
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to update their own user cards" ON public.user_cards;
CREATE POLICY "Allow users to update their own user cards" ON public.user_cards
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Squads RLS Policies
DROP POLICY IF EXISTS "Allow users to read their own squad" ON public.squads;
CREATE POLICY "Allow users to read their own squad" ON public.squads
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to insert their own squad" ON public.squads;
CREATE POLICY "Allow users to insert their own squad" ON public.squads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to update their own squad" ON public.squads;
CREATE POLICY "Allow users to update their own squad" ON public.squads
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to delete their own squad" ON public.squads;
CREATE POLICY "Allow users to delete their own squad" ON public.squads
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Referrals RLS Policies
DROP POLICY IF EXISTS "Allow users to read referrals they are involved in" ON public.referrals;
CREATE POLICY "Allow users to read referrals they are involved in" ON public.referrals
  FOR SELECT TO authenticated USING (auth.uid() = inviter_id OR auth.uid() = invited_id);

-- 8. Placeholder RPC Functions
CREATE OR REPLACE FUNCTION public.draw_card_pack(
  p_user_id UUID,
  p_banner TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_card_id UUID;
  v_user_card_id UUID;
  v_result JSONB;
BEGIN
  -- Retrieve a random card from public.cards
  SELECT id INTO v_card_id FROM public.cards ORDER BY random() LIMIT 1;
  
  IF v_card_id IS NULL THEN
    RAISE EXCEPTION 'No master cards found to draw.';
  END IF;

  -- Insert user_card instance (economy verification bypasses RLS in SECURITY DEFINER context)
  INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
  VALUES (p_user_id, v_card_id, false, false)
  RETURNING id INTO v_user_card_id;

  SELECT jsonb_build_object(
    'user_card_id', v_user_card_id,
    'card_id', v_card_id,
    'user_id', p_user_id,
    'banner', p_banner,
    'success', true
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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

CREATE OR REPLACE FUNCTION public.apply_referral_code(
  p_referee_id UUID,
  p_code TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_inviter_id UUID;
  v_referral_id UUID;
  v_result JSONB;
BEGIN
  SELECT id INTO v_inviter_id FROM public.profiles WHERE referral_code = p_code;

  IF v_inviter_id IS NULL THEN
    RAISE EXCEPTION 'Invalid referral code.';
  END IF;

  IF v_inviter_id = p_referee_id THEN
    RAISE EXCEPTION 'Cannot refer yourself.';
  END IF;

  INSERT INTO public.referrals (inviter_id, invited_id, verified, reward_claimed)
  VALUES (v_inviter_id, p_referee_id, true, false)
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

-- Grant Execution permissions on RPC wrappers
GRANT EXECUTE ON FUNCTION public.draw_card_pack(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_squad_lineup(UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_referral_code(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_referral_code(UUID, TEXT) TO authenticated;
