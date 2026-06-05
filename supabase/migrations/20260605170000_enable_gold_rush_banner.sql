-- Migration: Enable Gold Rush Event Banner Support in draw_card_pack RPC
-- Purpose:
--   1. Handle p_banner = 'gold_rush' with 300 credit cost deduction.
--   2. Draw only Gold, Black, and Legend cards for gold_rush banner pulls.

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

  IF p_banner = 'gold_rush' THEN
    v_cost_credits := 300;
    IF COALESCE(v_user_credits, 0) < v_cost_credits THEN
      RAISE EXCEPTION 'Insufficient draw credits. You need %, but only have %.', v_cost_credits, COALESCE(v_user_credits, 0);
    END IF;
    v_updated_credits := v_user_credits - v_cost_credits;
    v_updated_tickets := v_user_tickets;
  ELSIF p_banner = 'legend' THEN
    IF COALESCE(v_user_tickets, 0) < v_cost_tickets THEN
      RAISE EXCEPTION 'Insufficient recruit tickets. You need %, but only have %.', v_cost_tickets, COALESCE(v_user_tickets, 0);
    END IF;
    v_updated_tickets := v_user_tickets - v_cost_tickets;
    v_updated_credits := v_user_credits;
  ELSE
    v_cost_credits := 100;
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
  
  IF p_banner = 'gold_rush' THEN
    -- Gold and higher: Gold (70%), Black (25%), Legend (5%)
    IF v_roll < 0.70 THEN
      v_selected_rarity := 'gold'::public.rarity_type;
    ELSIF v_roll < 0.95 THEN
      v_selected_rarity := 'black'::public.rarity_type;
    ELSE
      v_selected_rarity := 'legend'::public.rarity_type;
    END IF;
  ELSIF p_banner = 'legend' THEN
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

  -- Select card matching the rarity
  IF p_banner = 'gold_rush' THEN
    SELECT id INTO v_card_id 
    FROM public.cards 
    WHERE rarity = v_selected_rarity
      AND is_active = TRUE
      AND hidden_from_recruit = FALSE
    ORDER BY random() 
    LIMIT 1;
  ELSE
    SELECT id INTO v_card_id 
    FROM public.cards 
    WHERE rarity = v_selected_rarity
      AND is_active = TRUE
      AND hidden_from_recruit = FALSE
      AND available_in_standard_pool = TRUE
      AND event_only = FALSE
    ORDER BY random() 
    LIMIT 1;
  END IF;

  IF v_card_id IS NULL THEN
    -- Fallback
    SELECT id INTO v_card_id 
    FROM public.cards 
    WHERE rarity IN ('gold', 'black', 'legend')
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

GRANT EXECUTE ON FUNCTION public.draw_card_pack(UUID, TEXT) TO authenticated;
