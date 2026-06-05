-- Migration: Secure RLS policies, trigger safeguards, and daily rewards RPC
-- Path: supabase/migrations/20260603010000_security_fixes.sql

-- ==========================================================
-- 1. Safeguard profiles table: Prevent client-side updates to sensitive columns
-- ==========================================================
CREATE OR REPLACE FUNCTION public.check_profile_column_privileges()
RETURNS trigger AS $$
BEGIN
  -- Restrict client-side updates (authenticated or anon roles) on critical profile columns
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

-- ==========================================================
-- 2. Revoke client-side INSERT on user_cards
-- ==========================================================
DROP POLICY IF EXISTS "Allow users to insert their own user cards" ON public.user_cards;

-- ==========================================================
-- 3. Revoke client-side INSERT on battle_records
-- ==========================================================
DROP POLICY IF EXISTS "Allow authenticated insert of battle records" ON public.battle_records;

-- ==========================================================
-- 4. Secure Daily Check-in Rewards Transaction (Server-Side RPC)
-- ==========================================================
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

  -- Get current dates in UTC (standardized format YYYY-MM-DD)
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

  -- Cooldown validation
  IF v_last_claimed IS NOT NULL AND v_last_claimed = v_today THEN
    RAISE EXCEPTION 'Already claimed today.';
  END IF;

  -- Determine streak and check missed days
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

  -- Allocate rewards configuration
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
    
    -- Select random active gold card
    SELECT id, name INTO v_reward_card_id, v_reward_card_name
    FROM public.cards
    WHERE rarity = 'gold' AND is_active = TRUE AND event_only = FALSE AND hidden_from_recruit = FALSE
    ORDER BY random()
    LIMIT 1;

    IF v_reward_card_id IS NULL THEN
      RAISE EXCEPTION 'No Gold cards available in catalog.';
    END IF;

    -- Insert user card ownership securely server-side
    INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
    VALUES (v_user_id, v_reward_card_id, false, false)
    RETURNING id INTO v_reward_user_card_id;
  END IF;

  -- Update user profile
  UPDATE public.profiles
  SET daily_streak = v_next_streak,
      last_claimed_date = v_today,
      draw_credits = v_credits,
      reward_tickets = v_tickets
  WHERE id = v_user_id;

  -- Award 10 XP for daily reward claim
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

GRANT EXECUTE ON FUNCTION public.claim_daily_reward_transaction() TO authenticated;
