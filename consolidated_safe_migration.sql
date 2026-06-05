-- consolidated_safe_migration.sql
-- Unified production-safe database migration script for A10.
-- Safe to execute against a live database with active player data.
-- Does not contain DROP TABLE, TRUNCATE, or unconstrained DELETE statements.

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
-- 2. Create Base Tables (If Not Exists)
-- ==========================================

-- Master Catalog: cards table
CREATE TABLE IF NOT EXISTS public.cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rarity public.rarity_type NOT NULL,
  power INTEGER NOT NULL CHECK (power >= 0 AND power <= 150),
  overall INTEGER DEFAULT 0 NOT NULL,
  position public.position_type NOT NULL,
  image_path TEXT NOT NULL,
  image_url TEXT DEFAULT NULL,
  sound_path TEXT NOT NULL,
  audio_url TEXT DEFAULT NULL,
  collection TEXT NOT NULL,
  limited BOOLEAN DEFAULT FALSE NOT NULL,
  release_type public.release_type DEFAULT 'standard'::public.release_type NOT NULL,
  details TEXT DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Profiles: profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  avatar_url TEXT,
  draw_credits INT DEFAULT 500 NOT NULL,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- User Inventory: user_cards table
CREATE TABLE IF NOT EXISTS public.user_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  obtained_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  equipped BOOLEAN DEFAULT FALSE NOT NULL,
  locked BOOLEAN DEFAULT FALSE NOT NULL
);

-- Roster: squads table (433 Formation)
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

-- Social: referrals table
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  verified BOOLEAN DEFAULT FALSE NOT NULL,
  reward_claimed BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  CONSTRAINT self_referral_check CHECK (inviter_id <> invited_id)
);

-- Combat: battle_records table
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

-- Combat: battle_shields table
CREATE TABLE IF NOT EXISTS public.battle_shields (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Combat: battle_logs table
CREATE TABLE IF NOT EXISTS public.battle_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  battle_id UUID NOT NULL REFERENCES public.battle_records(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==========================================
-- 3. Add Missing Columns (If Not Exists)
-- ==========================================

-- Expand public.cards table
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS "attackingPower" INTEGER DEFAULT 0 NOT NULL CHECK ("attackingPower" >= 0 AND "attackingPower" <= 150);
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS "defendingPower" INTEGER DEFAULT 0 NOT NULL CHECK ("defendingPower" >= 0 AND "defendingPower" <= 150);
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS available_in_standard_pool BOOLEAN DEFAULT TRUE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS available_in_starter_pool BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS hidden_from_recruit BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS event_only BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS audio_url TEXT DEFAULT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS overall INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS details TEXT DEFAULT NULL;

-- Expand public.profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio VARCHAR(160);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS favorite_card_id UUID REFERENCES public.cards(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_type TEXT DEFAULT 'avatar_1' NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_type TEXT DEFAULT 'banner_default' NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS level INTEGER DEFAULT 1 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS xp INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS wins INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS losses INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS collection_count INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS squad_power INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS claimed_invite_milestones INTEGER[] DEFAULT '{}'::INTEGER[] NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS reward_tickets INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'player' NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS daily_streak INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_claimed_date TEXT DEFAULT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS missions JSONB DEFAULT '[]'::jsonb NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_claimed BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_draws_remaining INTEGER DEFAULT 15 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_completed BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_show_onboarding BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_pack_completed BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_draws_used INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_pack_completed_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Expand public.referrals table
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS invited_ip TEXT;
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS inviter_ip TEXT;
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS anti_abuse_metadata JSONB DEFAULT '{}'::jsonb NOT NULL;

-- ==========================================
-- 4. Apply Constraints Idempotently
-- ==========================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_draw_credits_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT check_draw_credits_non_negative CHECK (draw_credits >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_reward_tickets_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT check_reward_tickets_non_negative CHECK (reward_tickets >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_xp_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT check_xp_non_negative CHECK (xp >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_level_positive') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT check_level_positive CHECK (level >= 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_wins_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT check_wins_non_negative CHECK (wins >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_losses_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT check_losses_non_negative CHECK (losses >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_no_self_combat') THEN
    ALTER TABLE public.battle_records ADD CONSTRAINT check_no_self_combat CHECK (attacker_id <> defender_id);
  END IF;
END $$;

-- ==========================================
-- 5. Create Performance & FK Indexes
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_cards_rarity ON public.cards(rarity);
CREATE INDEX IF NOT EXISTS idx_cards_slug ON public.cards(slug);

CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_referred_by ON public.profiles(referred_by_id) WHERE referred_by_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_cards_user_id ON public.user_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_card_id ON public.user_cards(card_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_user_card ON public.user_cards(user_id, card_id);

CREATE INDEX IF NOT EXISTS idx_squads_user_id ON public.squads(user_id);
CREATE INDEX IF NOT EXISTS idx_squads_gk ON public.squads(gk) WHERE gk IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_lb ON public.squads(lb) WHERE lb IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_cb1 ON public.squads(cb1) WHERE cb1 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_cb2 ON public.squads(cb2) WHERE cb2 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_rb ON public.squads(rb) WHERE rb IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_dmf ON public.squads(dmf) WHERE dmf IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_cmf1 ON public.squads(cmf1) WHERE cmf1 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_cmf2 ON public.squads(cmf2) WHERE cmf2 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_lwf ON public.squads(lwf) WHERE lwf IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_cf ON public.squads(cf) WHERE cf IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_rwf ON public.squads(rwf) WHERE rwf IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_referrals_inviter_id ON public.referrals(inviter_id);
CREATE INDEX IF NOT EXISTS idx_referrals_invited_id ON public.referrals(invited_id);

CREATE INDEX IF NOT EXISTS idx_battle_records_attacker ON public.battle_records(attacker_id);
CREATE INDEX IF NOT EXISTS idx_battle_records_defender ON public.battle_records(defender_id);

CREATE INDEX IF NOT EXISTS idx_battle_shields_expires_at ON public.battle_shields(expires_at);

CREATE INDEX IF NOT EXISTS idx_battle_logs_battle_id ON public.battle_logs(battle_id);

-- ==========================================
-- 6. Configure Row Level Security (RLS)
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_shields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Profiles are publicly readable" ON public.profiles;
CREATE POLICY "Profiles are publicly readable" ON public.profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Managers can update their own profile" ON public.profiles;
CREATE POLICY "Managers can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Cards Policies
DROP POLICY IF EXISTS "Allow public read access to cards" ON public.cards;
CREATE POLICY "Allow public read access to cards" ON public.cards
  FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Allow admin insert access to cards" ON public.cards;
CREATE POLICY "Allow admin insert access to cards" ON public.cards
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Allow admin update access to cards" ON public.cards;
CREATE POLICY "Allow admin update access to cards" ON public.cards
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Allow admin delete access to cards" ON public.cards;
CREATE POLICY "Allow admin delete access to cards" ON public.cards
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- User Cards Policies
DROP POLICY IF EXISTS "Allow users to read their own user cards" ON public.user_cards;
CREATE POLICY "Allow users to read their own user cards" ON public.user_cards
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to update their own user cards" ON public.user_cards;
CREATE POLICY "Allow users to update their own user cards" ON public.user_cards
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Note: Client-side INSERT policy on user_cards is explicitly EXCLUDED to protect economy authority.

-- Squads Policies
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

-- Referrals Policies
DROP POLICY IF EXISTS "Allow users to read referrals they are involved in" ON public.referrals;
CREATE POLICY "Allow users to read referrals they are involved in" ON public.referrals
  FOR SELECT TO authenticated USING (auth.uid() = inviter_id OR auth.uid() = invited_id);

-- Battle Records Policies
DROP POLICY IF EXISTS "Allow public read access to battle records" ON public.battle_records;
CREATE POLICY "Allow public read access to battle records" ON public.battle_records
  FOR SELECT TO authenticated USING (auth.uid() = attacker_id OR auth.uid() = defender_id);

-- Note: Client-side INSERT policy on battle_records is explicitly EXCLUDED to ensure authoritative simulations.

-- Battle Shields Policies
DROP POLICY IF EXISTS "Allow public read access to battle shields" ON public.battle_shields;
CREATE POLICY "Allow public read access to battle shields" ON public.battle_shields
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated modification of battle shields" ON public.battle_shields;
CREATE POLICY "Allow authenticated modification of battle shields" ON public.battle_shields
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Battle Logs Policies
DROP POLICY IF EXISTS "Allow authenticated read of battle logs" ON public.battle_logs;
CREATE POLICY "Allow authenticated read of battle logs" ON public.battle_logs
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated insert of battle logs" ON public.battle_logs;
CREATE POLICY "Allow authenticated insert of battle logs" ON public.battle_logs
  FOR INSERT TO authenticated WITH CHECK (true);

-- ==========================================
-- 7. Define Trigger Functions & Triggers
-- ==========================================

-- Auth User Sync Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  new_username TEXT;
  new_referral_code TEXT;
  referrer_id UUID;
  referred_by_code TEXT;
BEGIN
  new_username := COALESCE(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8));
  new_username := lower(trim(new_username));

  new_referral_code := 'A10-' || upper(substr(md5(random()::text), 1, 6));
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = new_referral_code) LOOP
    new_referral_code := 'A10-' || upper(substr(md5(random()::text), 1, 6));
  END LOOP;

  referred_by_code := new.raw_user_meta_data->>'referred_by';
  IF referred_by_code IS NOT NULL THEN
    SELECT id INTO referrer_id FROM public.profiles WHERE referral_code = referred_by_code;
  END IF;

  INSERT INTO public.profiles (id, username, draw_credits, referral_code, referred_by_id, created_at, updated_at)
  VALUES (
    new.id,
    new_username,
    500, 
    new_referral_code,
    referrer_id,
    COALESCE(new.created_at, NOW()),
    NOW()
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Profiles Write Protection Trigger
CREATE OR REPLACE FUNCTION public.check_profile_column_privileges()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) IN ('authenticated', 'anon') THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR
       NEW.draw_credits IS DISTINCT FROM OLD.draw_credits OR
       NEW.reward_tickets IS DISTINCT FROM OLD.reward_tickets OR
       NEW.xp IS DISTINCT FROM OLD.xp OR
       NEW.level IS DISTINCT FROM OLD.level OR
       NEW.wins IS DISTINCT FROM OLD.wins OR
       NEW.losses IS DISTINCT FROM OLD.losses OR
       NEW.squad_power IS DISTINCT FROM OLD.squad_power THEN
      RAISE EXCEPTION 'Direct client modifications of sensitive profile columns are forbidden.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_check_profile_column_privileges ON public.profiles;
CREATE TRIGGER trigger_check_profile_column_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.check_profile_column_privileges();

-- Squad Card Ownership Verification Trigger
CREATE OR REPLACE FUNCTION public.verify_squad_card_ownership()
RETURNS trigger AS $$
BEGIN
  IF NEW.gk IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.gk AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in GK position does not belong to this user.';
  END IF;
  IF NEW.lb IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.lb AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in LB position does not belong to this user.';
  END IF;
  IF NEW.cb1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.cb1 AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in CB1 position does not belong to this user.';
  END IF;
  IF NEW.cb2 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.cb2 AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in CB2 position does not belong to this user.';
  END IF;
  IF NEW.rb IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.rb AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in RB position does not belong to this user.';
  END IF;
  IF NEW.dmf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.dmf AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in DMF position does not belong to this user.';
  END IF;
  IF NEW.cmf1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.cmf1 AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in CMF1 position does not belong to this user.';
  END IF;
  IF NEW.cmf2 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.cmf2 AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in CMF2 position does not belong to this user.';
  END IF;
  IF NEW.lwf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.lwf AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in LWF position does not belong to this user.';
  END IF;
  IF NEW.cf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.cf AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in CF position does not belong to this user.';
  END IF;
  IF NEW.rwf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_cards WHERE id = NEW.rwf AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Card in RWF position does not belong to this user.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_verify_squad_card_ownership ON public.squads;
CREATE TRIGGER trigger_verify_squad_card_ownership
  BEFORE INSERT OR UPDATE OF gk, lb, cb1, cb2, rb, dmf, cmf1, cmf2, lwf, cf, rwf ON public.squads
  FOR EACH ROW EXECUTE FUNCTION public.verify_squad_card_ownership();

-- Squad Power Recalculation Trigger Function (BEFORE INSERT/UPDATE)
CREATE OR REPLACE FUNCTION public.sync_profile_squad_power()
RETURNS trigger AS $$
DECLARE
  v_ovr INTEGER := 0;
BEGIN
  SELECT COALESCE(round(avg(c.power)), 0) INTO v_ovr
  FROM public.user_cards uc
  JOIN public.cards c ON uc.card_id = c.id
  WHERE uc.id IN (
    NEW.gk, NEW.lb, NEW.cb1, NEW.cb2, NEW.rb, NEW.dmf, NEW.cmf1, NEW.cmf2, NEW.lwf, NEW.cf, NEW.rwf
  );

  NEW.total_power := v_ovr;

  UPDATE public.profiles
  SET squad_power = v_ovr
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_sync_squad_power ON public.squads;
CREATE TRIGGER trigger_sync_squad_power
  BEFORE INSERT OR UPDATE OF gk, lb, cb1, cb2, rb, dmf, cmf1, cmf2, lwf, cf, rwf ON public.squads
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_squad_power();

-- User Card Deletion Recalculation Helper
CREATE OR REPLACE FUNCTION public.recalculate_squad_power_for_user(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
  v_ovr INTEGER := 0;
  v_squad RECORD;
BEGIN
  SELECT * INTO v_squad FROM public.squads WHERE user_id = p_user_id;
  IF FOUND THEN
    SELECT COALESCE(round(avg(c.power)), 0) INTO v_ovr
    FROM public.user_cards uc
    JOIN public.cards c ON uc.card_id = c.id
    WHERE uc.id IN (
      v_squad.gk, v_squad.lb, v_squad.cb1, v_squad.cb2, v_squad.rb, v_squad.dmf, v_squad.cmf1, v_squad.cmf2, v_squad.lwf, v_squad.cf, v_squad.rwf
    );

    UPDATE public.squads
    SET total_power = v_ovr
    WHERE user_id = p_user_id;

    UPDATE public.profiles
    SET squad_power = v_ovr
    WHERE id = p_user_id;
  ELSE
    UPDATE public.profiles
    SET squad_power = 0
    WHERE id = p_user_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.handle_user_card_deletion()
RETURNS trigger AS $$
BEGIN
  PERFORM public.recalculate_squad_power_for_user(OLD.user_id);
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_user_card_deleted ON public.user_cards;
CREATE TRIGGER trigger_user_card_deleted
  AFTER DELETE ON public.user_cards
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_card_deletion();

-- Squad Deletion Reset Trigger
CREATE OR REPLACE FUNCTION public.handle_squad_deletion()
RETURNS trigger AS $$
BEGIN
  UPDATE public.profiles
  SET squad_power = 0
  WHERE id = OLD.user_id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_squad_deleted ON public.squads;
CREATE TRIGGER trigger_squad_deleted
  AFTER DELETE ON public.squads
  FOR EACH ROW EXECUTE FUNCTION public.handle_squad_deletion();

-- ==========================================
-- 8. Define Secure Database RPC Functions
-- ==========================================

-- Helper to Resolve Username to Email address securely
CREATE OR REPLACE FUNCTION public.resolve_username_to_email(p_username TEXT)
RETURNS TEXT AS $$
DECLARE
  v_email TEXT;
BEGIN
  p_username := lower(trim(p_username));
  SELECT u.email INTO v_email
  FROM auth.users u
  JOIN public.profiles p ON u.id = p.id
  WHERE p.username = p_username;
  RETURN v_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to update squad lineup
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

-- RPC to validate referral codes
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

-- RPC to apply a referral code (with IP tracking)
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
  SELECT id INTO v_inviter_id FROM public.profiles WHERE referral_code = p_code;

  IF v_inviter_id IS NULL THEN
    RAISE EXCEPTION 'Invalid referral code.';
  END IF;

  IF v_inviter_id = p_referee_id THEN
    RAISE EXCEPTION 'Cannot refer yourself.';
  END IF;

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

  SELECT COUNT(*)::INTEGER INTO v_duplicate_count
  FROM public.referrals
  WHERE invited_ip = v_ip;

  IF v_duplicate_count > 0 THEN
    v_meta := jsonb_build_object('suspicious', true, 'duplicate_ip', true, 'duplicate_count', v_duplicate_count);
  ELSE
    v_meta := jsonb_build_object('suspicious', false, 'duplicate_ip', false);
  END IF;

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

-- RPC to verify a referral status
CREATE OR REPLACE FUNCTION public.verify_referral(
  p_referee_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_level INTEGER;
  v_cards_count INTEGER;
  v_result JSONB;
BEGIN
  IF auth.uid() <> p_referee_id THEN
    RAISE EXCEPTION 'Unauthorized verification request.';
  END IF;

  SELECT level INTO v_level FROM public.profiles WHERE id = p_referee_id;
  SELECT COUNT(*)::INTEGER INTO v_cards_count FROM public.user_cards WHERE user_id = p_referee_id;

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

-- RPC to claim referral milestone rewards
CREATE OR REPLACE FUNCTION public.claim_invite_milestone(
  p_milestone INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_verified_count INTEGER;
  v_claimed INTEGER[];
  v_card_id UUID;
  v_user_card_id UUID;
  v_card_name TEXT;
  v_card_rarity TEXT;
  v_result JSONB;
BEGIN
  v_user_id := auth.uid();
  
  SELECT claimed_invite_milestones INTO v_claimed
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF p_milestone = ANY(v_claimed) THEN
    RAISE EXCEPTION 'Milestone already claimed.';
  END IF;

  SELECT COUNT(*)::INTEGER INTO v_verified_count
  FROM public.referrals
  WHERE inviter_id = v_user_id AND verified = TRUE;

  IF v_verified_count < p_milestone THEN
    RAISE EXCEPTION 'Milestone requirements not met. You need % verified invites, but only have %.', p_milestone, v_verified_count;
  END IF;

  IF p_milestone = 1 THEN
    UPDATE public.profiles
    SET draw_credits = draw_credits + 200,
        claimed_invite_milestones = array_append(claimed_invite_milestones, 1)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'credits', 'amount', 200);
    
  ELSIF p_milestone = 3 THEN
    UPDATE public.profiles
    SET reward_tickets = COALESCE(reward_tickets, 0) + 1,
        claimed_invite_milestones = array_append(claimed_invite_milestones, 3)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'tickets', 'amount', 1);
    
  ELSIF p_milestone = 5 THEN
    SELECT id, name, rarity::TEXT INTO v_card_id, v_card_name, v_card_rarity
    FROM public.cards
    WHERE rarity = 'gold' AND is_active = TRUE AND event_only = FALSE AND hidden_from_recruit = FALSE
    ORDER BY random()
    LIMIT 1;

    IF v_card_id IS NULL THEN
      RAISE EXCEPTION 'No Gold cards available in catalog.';
    END IF;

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
    UPDATE public.profiles
    SET draw_credits = draw_credits + 600,
        claimed_invite_milestones = array_append(claimed_invite_milestones, p_milestone)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'credits', 'amount', 600);
  ELSE
    RAISE EXCEPTION 'Invalid milestone target.';
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to draw cards from recruit pack (atomically deducting currency)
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
  v_cost_credits INTEGER := 100;
  v_cost_tickets INTEGER := 1;
  v_user_credits INTEGER;
  v_user_tickets INTEGER;
  v_updated_credits INTEGER;
  v_updated_tickets INTEGER;
BEGIN
  SELECT draw_credits, reward_tickets
  INTO v_user_credits, v_user_tickets
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF p_banner = 'legend' THEN
    IF COALESCE(v_user_tickets, 0) < v_cost_tickets THEN
      RAISE EXCEPTION 'Insufficient recruit tickets. You need %, but only have %.', v_cost_tickets, COALESCE(v_user_tickets, 0);
    END IF;
    v_updated_tickets := v_user_tickets - v_cost_tickets;
    v_updated_credits := v_user_credits;
  ELSE
    IF COALESCE(v_user_credits, 0) < v_cost_credits THEN
      RAISE EXCEPTION 'Insufficient draw credits. You need %, but only have %.', v_cost_credits, COALESCE(v_user_credits, 0);
    END IF;
    v_updated_credits := v_user_credits - v_cost_credits;
    v_updated_tickets := v_user_tickets;
  END IF;

  UPDATE public.profiles
  SET draw_credits = v_updated_credits,
      reward_tickets = v_updated_tickets
  WHERE id = p_user_id;

  v_roll := random();
  
  IF p_banner = 'legend' THEN
    IF v_roll < 0.60 THEN
      v_selected_rarity := 'gold'::public.rarity_type;
    ELSIF v_roll < 0.90 THEN
      v_selected_rarity := 'black'::public.rarity_type;
    ELSE
      v_selected_rarity := 'legend'::public.rarity_type;
    END IF;
  ELSE
    IF v_roll < 0.40 THEN
      v_selected_rarity := 'bronze'::public.rarity_type;
    ELSIF v_roll < 0.80 THEN
      v_selected_rarity := 'silver'::public.rarity_type;
    ELSIF v_roll < 0.98 THEN
      v_selected_rarity := 'gold'::public.rarity_type;
    ELSE
      v_selected_rarity := 'black'::public.rarity_type;
    END IF;
  END IF;

  SELECT id INTO v_card_id 
  FROM public.cards 
  WHERE rarity = v_selected_rarity
    AND is_active = TRUE
    AND hidden_from_recruit = FALSE
    AND available_in_standard_pool = TRUE
    AND event_only = FALSE
  ORDER BY random() 
  LIMIT 1;

  IF v_card_id IS NULL THEN
    SELECT id INTO v_card_id 
    FROM public.cards 
    WHERE rarity IN ('bronze', 'silver', 'gold', 'black')
      AND is_active = TRUE
      AND hidden_from_recruit = FALSE
    ORDER BY random() 
    LIMIT 1;
  END IF;

  IF v_card_id IS NULL THEN
    RAISE EXCEPTION 'No eligible active cards found in database for drawing.';
  END IF;

  INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
  VALUES (p_user_id, v_card_id, false, false)
  RETURNING id INTO v_user_card_id;

  SELECT jsonb_build_object(
    'user_card', jsonb_build_object(
      'id', v_user_card_id,
      'user_id', p_user_id,
      'card_id', v_card_id,
      'obtained_at', TIMEZONE('utc'::text, NOW()),
      'equipped', false,
      'locked', false,
      'card', (SELECT to_jsonb(c) FROM public.cards c WHERE c.id = v_card_id)
    ),
    'profile', jsonb_build_object(
      'draw_credits', v_updated_credits,
      'reward_tickets', v_updated_tickets
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to draw from starter pack
CREATE OR REPLACE FUNCTION public.draw_starter_card_transaction()
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_card_id UUID;
  v_user_card_id UUID;
  v_result JSONB;
  v_remaining INTEGER;
  v_completed BOOLEAN;
  v_used INTEGER;
  v_claimed BOOLEAN;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  SELECT starter_draws_remaining, starter_claimed, starter_pack_completed, starter_draws_used
  INTO v_remaining, v_claimed, v_completed, v_used
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF NOT v_claimed THEN
    RAISE EXCEPTION 'Starter pack has not been claimed yet.';
  END IF;

  IF v_completed OR v_remaining <= 0 THEN
    RAISE EXCEPTION 'No starter draws remaining.';
  END IF;

  SELECT id INTO v_card_id
  FROM public.cards
  WHERE rarity = 'white'::public.rarity_type
    AND is_active = TRUE
    AND hidden_from_recruit = FALSE
    AND available_in_starter_pool = TRUE
  ORDER BY random()
  LIMIT 1;

  IF v_card_id IS NULL THEN
    SELECT id INTO v_card_id
    FROM public.cards
    WHERE rarity <> 'legend'::public.rarity_type
      AND is_active = TRUE
    ORDER BY random()
    LIMIT 1;
  END IF;

  IF v_card_id IS NULL THEN
    RAISE EXCEPTION 'No eligible cards found for starter gacha draw.';
  END IF;

  INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
  VALUES (v_user_id, v_card_id, false, false)
  RETURNING id INTO v_user_card_id;

  v_remaining := v_remaining - 1;
  v_used := v_used + 1;
  v_completed := (v_remaining = 0);

  IF v_completed THEN
    UPDATE public.profiles
    SET starter_draws_remaining = v_remaining,
        starter_draws_used = v_used,
        starter_pack_completed = v_completed,
        starter_completed = v_completed,
        starter_pack_completed_at = TIMEZONE('utc'::text, NOW())
    WHERE id = v_user_id;
  ELSE
    UPDATE public.profiles
    SET starter_draws_remaining = v_remaining,
        starter_draws_used = v_used
    WHERE id = v_user_id;
  END IF;

  SELECT jsonb_build_object(
    'starter_draws_remaining', v_remaining,
    'starter_pack_completed', v_completed,
    'user_card', jsonb_build_object(
      'id', v_user_card_id,
      'user_id', v_user_id,
      'card_id', v_card_id,
      'obtained_at', TIMEZONE('utc'::text, NOW()),
      'equipped', false,
      'locked', false,
      'card', (SELECT to_jsonb(c) FROM public.cards c WHERE c.id = v_card_id)
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to get matchmaking opponents
CREATE OR REPLACE FUNCTION public.get_matchmaking_opponents(
  p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(opp), '[]'::jsonb) INTO v_result
  FROM (
    SELECT 
      p.id AS user_id,
      p.username,
      COALESCE(p.avatar_type, 'avatar_1') AS avatar_type,
      COALESCE(p.level, 1) AS level,
      p.squad_power,
      jsonb_build_object(
        'gk', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.gk),
        'lb', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.lb),
        'cb1', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cb1),
        'cb2', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cb2),
        'rb', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.rb),
        'dmf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.dmf),
        'cmf1', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cmf1),
        'cmf2', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cmf2),
        'lwf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.lwf),
        'cf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cf),
        'rwf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.rwf)
      ) AS lineup
    FROM public.profiles p
    JOIN public.squads s ON p.id = s.user_id
    WHERE p.id <> p_user_id
      AND p.squad_power > 0
  ) opp;

  RETURN v_result;
END;
$$;

-- RPC to create a PvP battle
CREATE OR REPLACE FUNCTION public.create_pvp_battle()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_attacker_id UUID;
  v_attacker_username TEXT;
  v_attacker_avatar TEXT;
  v_attacker_level INTEGER;
  v_attacker_ovr INTEGER;
  v_attacker_lineup JSONB;
  v_attacker_snapshot JSONB;

  v_defender_id UUID;
  v_defender_username TEXT;
  v_defender_avatar TEXT;
  v_defender_level INTEGER;
  v_defender_ovr INTEGER;
  v_defender_lineup JSONB;
  v_defender_snapshot JSONB;

  v_battle_id UUID := gen_random_uuid();
BEGIN
  v_attacker_id := auth.uid();
  IF v_attacker_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT username, COALESCE(avatar_type, 'avatar_1'), COALESCE(level, 1), COALESCE(squad_power, 0)
  INTO v_attacker_username, v_attacker_avatar, v_attacker_level, v_attacker_ovr
  FROM public.profiles
  WHERE id = v_attacker_id;

  SELECT jsonb_build_object(
    'gk', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.gk),
    'lb', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.lb),
    'cb1', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cb1),
    'cb2', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cb2),
    'rb', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.rb),
    'dmf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.dmf),
    'cmf1', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cmf1),
    'cmf2', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cmf2),
    'lwf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.lwf),
    'cf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cf),
    'rwf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.rwf)
  ) INTO v_attacker_lineup
  FROM public.squads s
  WHERE s.user_id = v_attacker_id;

  v_attacker_snapshot := jsonb_build_object(
    'user_id', v_attacker_id,
    'username', v_attacker_username,
    'avatar_type', v_attacker_avatar,
    'level', v_attacker_level,
    'squad_power', v_attacker_ovr,
    'lineup', v_attacker_lineup
  );

  SELECT 
    p.id, p.username, COALESCE(p.avatar_type, 'avatar_1'), COALESCE(p.level, 1), p.squad_power,
    jsonb_build_object(
      'gk', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.gk),
      'lb', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.lb),
      'cb1', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cb1),
      'cb2', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cb2),
      'rb', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.rb),
      'dmf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.dmf),
      'cmf1', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cmf1),
      'cmf2', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cmf2),
      'lwf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.lwf),
      'cf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.cf),
      'rwf', (SELECT to_jsonb(c) FROM public.user_cards uc JOIN public.cards c ON uc.card_id = c.id WHERE uc.id = s.rwf)
    )
  INTO 
    v_defender_id, v_defender_username, v_defender_avatar, v_defender_level, v_defender_ovr, v_defender_lineup
  FROM public.profiles p
  JOIN public.squads s ON p.id = s.user_id
  WHERE p.id <> v_attacker_id
    AND p.squad_power > 0
    AND s.gk IS NOT NULL AND s.lb IS NOT NULL AND s.cb1 IS NOT NULL AND s.cb2 IS NOT NULL AND s.rb IS NOT NULL 
    AND s.dmf IS NOT NULL AND s.cmf1 IS NOT NULL AND s.cmf2 IS NOT NULL AND s.lwf IS NOT NULL AND s.cf IS NOT NULL AND s.rwf IS NOT NULL
  ORDER BY RANDOM()
  LIMIT 1;

  IF v_defender_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'No real eligible opponents found'
    );
  END IF;

  v_defender_snapshot := jsonb_build_object(
    'user_id', v_defender_id,
    'username', v_defender_username,
    'avatar_type', v_defender_avatar,
    'level', v_defender_level,
    'squad_power', v_defender_ovr,
    'lineup', v_defender_lineup
  );

  INSERT INTO public.battle_records (
    id, attacker_id, defender_id, attacker_username, defender_username,
    attacker_snapshot, defender_snapshot, attacker_score, defender_score,
    status, result, slots
  ) VALUES (
    v_battle_id, v_attacker_id, v_defender_id, v_attacker_username, v_defender_username,
    v_attacker_snapshot, v_defender_snapshot, 0, 0,
    'matched', 'draw', '[]'::jsonb
  );

  RETURN jsonb_build_object(
    'success', true,
    'battle_id', v_battle_id,
    'attacker_id', v_attacker_id,
    'defender_id', v_defender_id,
    'attacker_username', v_attacker_username,
    'defender_username', v_defender_username,
    'attacker_snapshot', v_attacker_snapshot,
    'defender_snapshot', v_defender_snapshot
  );
END;
$$;

-- Internal helper function to manage XP increments and levels
CREATE OR REPLACE FUNCTION public.add_profile_xp(
  p_user_id UUID,
  p_xp_to_add INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_current_xp INTEGER;
  v_current_level INTEGER;
  v_xp_needed INTEGER;
  v_leveled_up BOOLEAN := FALSE;
  v_rewards TEXT[] := '{}'::TEXT[];
  v_reward_credits INTEGER;
  v_reward_tickets INTEGER;
  v_reward_card_id UUID;
  v_reward_user_card_id UUID;
  v_reward_card_name TEXT;
  v_reward_card_rarity TEXT;
  v_result JSONB;
BEGIN
  SELECT xp, level, draw_credits, reward_tickets
  INTO v_current_xp, v_current_level, v_reward_credits, v_reward_tickets
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  v_current_xp := v_current_xp + p_xp_to_add;

  LOOP
    IF v_current_level = 1 THEN
      v_xp_needed := 50;
    ELSIF v_current_level = 2 THEN
      v_xp_needed := 100;
    ELSIF v_current_level = 3 THEN
      v_xp_needed := 150;
    ELSIF v_current_level = 4 THEN
      v_xp_needed := 250;
    ELSE
      v_xp_needed := 250 + (v_current_level - 4) * 150;
    END IF;

    EXIT WHEN v_current_xp < v_xp_needed;

    v_current_xp := v_current_xp - v_xp_needed;
    v_current_level := v_current_level + 1;
    v_leveled_up := TRUE;

    IF v_current_level = 2 THEN
      v_reward_credits := v_reward_credits + 100;
      v_rewards := array_append(v_rewards, '+100 Credits');
    ELSIF v_current_level = 3 THEN
      v_reward_tickets := v_reward_tickets + 1;
      v_rewards := array_append(v_rewards, '1 Recruit Ticket');
    ELSIF v_current_level = 5 THEN
      SELECT id, name, rarity::TEXT INTO v_reward_card_id, v_reward_card_name, v_reward_card_rarity
      FROM public.cards
      WHERE rarity = 'gold' AND is_active = TRUE AND event_only = FALSE AND hidden_from_recruit = FALSE
      ORDER BY random()
      LIMIT 1;

      IF v_reward_card_id IS NOT NULL THEN
        INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
        VALUES (p_user_id, v_reward_card_id, false, false)
        RETURNING id INTO v_reward_user_card_id;
        
        v_rewards := array_append(v_rewards, 'Guaranteed Gold Ball: ' || v_reward_card_name);
      END IF;
    END IF;
  END LOOP;

  UPDATE public.profiles
  SET xp = v_current_xp,
      level = v_current_level,
      draw_credits = v_reward_credits,
      reward_tickets = v_reward_tickets
  WHERE id = p_user_id;

  SELECT jsonb_build_object(
    'leveled_up', v_leveled_up,
    'level', v_current_level,
    'xp', v_current_xp,
    'rewards', to_jsonb(v_rewards),
    'reward_card', CASE WHEN v_reward_card_id IS NOT NULL THEN jsonb_build_object(
      'id', v_reward_user_card_id,
      'user_id', p_user_id,
      'card_id', v_reward_card_id,
      'obtained_at', NOW(),
      'equipped', false,
      'locked', false,
      'card', (SELECT to_jsonb(c) FROM public.cards c WHERE c.id = v_reward_card_id)
    ) ELSE NULL END
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to resolve PvP battles server-side
CREATE OR REPLACE FUNCTION public.resolve_pvp_battle(
  p_battle_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_battle RECORD;
  v_attacker_lineup JSONB;
  v_defender_lineup JSONB;
  v_slots TEXT[] := ARRAY['gk', 'cb1', 'cb2', 'lb', 'rb', 'cmf1', 'cmf2', 'dmf', 'lwf', 'rwf', 'cf'];
  v_slot TEXT;
  v_att_card JSONB;
  v_def_card JSONB;
  v_att_power INTEGER;
  v_def_power INTEGER;
  v_att_wins INTEGER := 0;
  v_def_wins INTEGER := 0;
  v_draws INTEGER := 0;
  v_outcome TEXT;
  v_slot_result JSONB;
  v_slot_results_jsonb JSONB := '[]'::jsonb;
  v_logs TEXT[] := '{}'::TEXT[];
  v_final_result TEXT;
  v_xp_to_add INTEGER := 0;
  v_xp_result JSONB;
  v_updated_attacker_profile JSONB;
  v_result JSONB;
BEGIN
  SELECT * INTO v_battle
  FROM public.battle_records
  WHERE id = p_battle_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Battle record not found.';
  END IF;

  IF v_battle.status <> 'matched' THEN
    RAISE EXCEPTION 'Battle is already resolved.';
  END IF;

  v_attacker_lineup := v_battle.attacker_snapshot->'lineup';
  v_defender_lineup := v_battle.defender_snapshot->'lineup';

  FOREACH v_slot IN ARRAY v_slots LOOP
    v_att_card := v_attacker_lineup->v_slot;
    v_def_card := v_defender_lineup->v_slot;

    IF v_att_card IS NOT NULL AND v_att_card <> 'null'::jsonb THEN
      v_att_power := COALESCE((v_att_card->>'attackingPower')::INTEGER, (v_att_card->>'power')::INTEGER, 50);
    ELSE
      v_att_power := 0;
    END IF;

    IF v_def_card IS NOT NULL AND v_def_card <> 'null'::jsonb THEN
      v_def_power := COALESCE((v_def_card->>'defendingPower')::INTEGER, (v_def_card->>'power')::INTEGER, 50);
    ELSE
      v_def_power := 0;
    END IF;

    IF v_att_power > v_def_power THEN
      v_outcome := 'attacker_win';
      v_att_wins := v_att_wins + 1;
      v_logs := array_append(v_logs, '[' || upper(v_slot) || '] Attacking ' || COALESCE(v_att_card->>'name', 'Attacker') || ' defeats defending ' || COALESCE(v_def_card->>'name', 'Defender') || ' (' || v_att_power || ' vs ' || v_def_power || ')');
    ELSIF v_def_power > v_att_power THEN
      v_outcome := 'defender_win';
      v_def_wins := v_def_wins + 1;
      v_logs := array_append(v_logs, '[' || upper(v_slot) || '] Defending ' || COALESCE(v_def_card->>'name', 'Defender') || ' blocks attacking ' || COALESCE(v_att_card->>'name', 'Attacker') || ' (' || v_def_power || ' vs ' || v_att_power || ')');
    ELSE
      v_outcome := 'draw';
      v_draws := v_draws + 1;
      v_logs := array_append(v_logs, '[' || upper(v_slot) || '] Clashing cards draw at position (' || v_att_power || ' vs ' || v_def_power || ')');
    END IF;

    v_slot_result := jsonb_build_object(
      'slot', v_slot,
      'attacker_card', v_att_card,
      'defender_card', v_def_card,
      'attacker_score', v_att_power,
      'defender_score', v_def_power,
      'outcome', v_outcome
    );

    v_slot_results_jsonb := v_slot_results_jsonb || v_slot_result;
  END LOOP;

  IF v_att_wins > v_def_wins THEN
    v_final_result := 'attacker_win';
    v_xp_to_add := 30;
    
    UPDATE public.profiles
    SET wins = COALESCE(wins, 0) + 1
    WHERE id = v_battle.attacker_id;
  ELSIF v_def_wins > v_att_wins THEN
    v_final_result := 'defender_win';
    v_xp_to_add := 10;

    UPDATE public.profiles
    SET losses = COALESCE(losses, 0) + 1
    WHERE id = v_battle.attacker_id;
  ELSE
    v_final_result := 'draw';
    v_xp_to_add := 15;
  END IF;

  v_xp_result := public.add_profile_xp(v_battle.attacker_id, v_xp_to_add);

  UPDATE public.battle_records
  SET status = 'completed',
      attacker_score = v_att_wins,
      defender_score = v_def_wins,
      result = v_final_result,
      slots = v_slot_results_jsonb
  WHERE id = p_battle_id;

  FOR i IN 1 .. array_length(v_logs, 1) LOOP
    INSERT INTO public.battle_logs (battle_id, message)
    VALUES (p_battle_id, v_logs[i]);
  END LOOP;

  INSERT INTO public.battle_shields (user_id, expires_at)
  VALUES (v_battle.defender_id, NOW() + INTERVAL '1 hour')
  ON CONFLICT (user_id) DO UPDATE
  SET expires_at = NOW() + INTERVAL '1 hour';

  SELECT to_jsonb(p) INTO v_updated_attacker_profile
  FROM public.profiles p
  WHERE id = v_battle.attacker_id;

  SELECT jsonb_build_object(
    'battle_record', jsonb_build_object(
      'id', p_battle_id,
      'attacker_id', v_battle.attacker_id,
      'defender_id', v_battle.defender_id,
      'attacker_username', v_battle.attacker_username,
      'defender_username', v_battle.defender_username,
      'attacker_snapshot', v_battle.attacker_snapshot,
      'defender_snapshot', v_battle.defender_snapshot,
      'attacker_score', v_att_wins,
      'defender_score', v_def_wins,
      'status', 'completed',
      'result', v_final_result,
      'slots', v_slot_results_jsonb,
      'created_at', v_battle.created_at
    ),
    'xp_gained', v_xp_to_add,
    'xp_result', v_xp_result,
    'attacker_profile', v_updated_attacker_profile
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to claim daily rewards
CREATE OR REPLACE FUNCTION public.claim_daily_reward_transaction()
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_last_claimed TEXT;
  v_streak INTEGER;
  v_credits INTEGER;
  v_tickets INTEGER;
  
  v_today TEXT;
  v_yesterday TEXT;
  v_next_streak INTEGER;
  
  v_reward_type TEXT;
  v_reward_amount INTEGER;
  v_reward_card_id UUID;
  v_reward_user_card_id UUID;
  v_reward_card_name TEXT;
  v_xp_result JSONB;
  
  v_result JSONB;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  v_today := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');
  v_yesterday := to_char((NOW() - INTERVAL '1 day') AT TIME ZONE 'UTC', 'YYYY-MM-DD');

  SELECT last_claimed_date, daily_streak, draw_credits, reward_tickets
  INTO v_last_claimed, v_streak, v_credits, v_tickets
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF v_last_claimed IS NOT NULL AND v_last_claimed = v_today THEN
    RAISE EXCEPTION 'Already claimed today.';
  END IF;

  IF v_last_claimed IS NULL THEN
    v_next_streak := 1;
  ELSIF v_last_claimed = v_yesterday THEN
    IF v_streak >= 7 THEN
      v_next_streak := 1;
    ELSE
      v_next_streak := v_streak + 1;
    END IF;
  ELSE
    v_next_streak := 1;
  END IF;

  IF v_next_streak = 1 THEN
    v_reward_type := 'credits';
    v_reward_amount := 100;
    v_credits := v_credits + 100;
  ELSIF v_next_streak = 2 THEN
    v_reward_type := 'credits';
    v_reward_amount := 150;
    v_credits := v_credits + 150;
  ELSIF v_next_streak = 3 THEN
    v_reward_type := 'tickets';
    v_reward_amount := 1;
    v_tickets := v_tickets + 1;
  ELSIF v_next_streak = 4 THEN
    v_reward_type := 'credits';
    v_reward_amount := 200;
    v_credits := v_credits + 200;
  ELSIF v_next_streak = 5 THEN
    v_reward_type := 'tickets';
    v_reward_amount := 1;
    v_tickets := v_tickets + 1;
  ELSIF v_next_streak = 6 THEN
    v_reward_type := 'credits';
    v_reward_amount := 250;
    v_credits := v_credits + 250;
  ELSIF v_next_streak = 7 THEN
    v_reward_type := 'gold_card';
    v_reward_amount := 1;
    
    SELECT id, name INTO v_reward_card_id, v_reward_card_name
    FROM public.cards
    WHERE rarity = 'gold' AND is_active = TRUE AND event_only = FALSE AND hidden_from_recruit = FALSE
    ORDER BY random()
    LIMIT 1;

    IF v_reward_card_id IS NULL THEN
      RAISE EXCEPTION 'No Gold cards available in catalog.';
    END IF;

    INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
    VALUES (v_user_id, v_reward_card_id, false, false)
    RETURNING id INTO v_reward_user_card_id;
  END IF;

  UPDATE public.profiles
  SET daily_streak = v_next_streak,
      last_claimed_date = v_today,
      draw_credits = v_credits,
      reward_tickets = v_tickets
  WHERE id = v_user_id;

  v_xp_result := public.add_profile_xp(v_user_id, 10);

  SELECT jsonb_build_object(
    'success', true,
    'streak', v_next_streak,
    'last_claimed_date', v_today,
    'reward_type', v_reward_type,
    'reward_amount', v_reward_amount,
    'draw_credits', v_credits,
    'reward_tickets', v_tickets,
    'xp_result', v_xp_result,
    'user_card', CASE WHEN v_reward_card_id IS NOT NULL THEN jsonb_build_object(
      'id', v_reward_user_card_id,
      'user_id', v_user_id,
      'card_id', v_reward_card_id,
      'obtained_at', NOW(),
      'equipped', false,
      'locked', false,
      'card', (SELECT to_jsonb(c) FROM public.cards c WHERE c.id = v_reward_card_id)
    ) ELSE NULL END
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 9. Storage Buckets Initialization
-- ==========================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('card-assets', 'card-assets', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('sound-assets', 'sound-assets', true)
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 10. Grant Execution Permissions
-- ==========================================
GRANT EXECUTE ON FUNCTION public.resolve_username_to_email(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_squad_lineup(UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_referral_code(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_referral_code(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_referral(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_invite_milestone(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.draw_card_pack(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.draw_starter_card_transaction() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_matchmaking_opponents(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_pvp_battle() TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_pvp_battle(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_reward_transaction() TO authenticated;
