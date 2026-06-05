-- Migration: Database Integrity & Security Fixes
-- Purpose: 
-- 1. Apply non-negative checks to user profile balances.
-- 2. Add performance indexes on referencing FK columns and lookups.
-- 3. Enforce user card ownership check trigger on squads.
-- 4. Enable triggers on user_cards delete and squads delete to synchronize squad power and ratings.
-- 5. Secure draw_card_pack RPC to perform credits/tickets deduction atomically on the server.
-- 6. Lock profile rows during draw_starter_card_transaction and claim_invite_milestone.
-- 7. Implement secure resolve_pvp_battle RPC to calculate clash outcomes, wins, losses, XP increments, and level-ups on the server.

-- ==========================================
-- 1. Sanitize Profile Values & Enforce Constraints
-- ==========================================
UPDATE public.profiles SET draw_credits = 0 WHERE draw_credits < 0;
UPDATE public.profiles SET reward_tickets = 0 WHERE reward_tickets < 0;
UPDATE public.profiles SET xp = 0 WHERE xp < 0;
UPDATE public.profiles SET level = 1 WHERE level < 1;
UPDATE public.profiles SET wins = 0 WHERE wins < 0;
UPDATE public.profiles SET losses = 0 WHERE losses < 0;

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
-- 2. Performance Indexes
-- ==========================================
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

CREATE INDEX IF NOT EXISTS idx_profiles_referred_by ON public.profiles(referred_by_id) WHERE referred_by_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_battle_logs_battle_id ON public.battle_logs(battle_id);

-- ==========================================
-- 3. Verification of Squad Card Ownership
-- ==========================================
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

-- ==========================================
-- 4. Triggers to Keep Squad Power Synchronized
-- ==========================================
CREATE OR REPLACE FUNCTION public.recalculate_squad_power_for_user(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
  v_ovr INTEGER := 0;
  v_squad RECORD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Redefine recalculation code safely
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

-- Redefine squad insert/update trigger to also calculate squads.total_power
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

-- Reset squad power when squad is deleted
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
-- 5. Secure Gacha Core drawing Transaction
-- ==========================================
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

-- ==========================================
-- 6. Lock Profile Row for Starter Draws & Milestones
-- ==========================================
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

-- ==========================================
-- 7. XP Management & Secure PvP Combat Resolution
-- ==========================================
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

GRANT EXECUTE ON FUNCTION public.resolve_pvp_battle(UUID) TO authenticated;
