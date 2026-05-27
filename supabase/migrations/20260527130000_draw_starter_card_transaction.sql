-- Migration: Add draw_starter_card_transaction RPC for account-based starter recruitment.
-- Ties starter gacha drawing and remaining attempts decrement to a single server-side transaction.

CREATE OR REPLACE FUNCTION public.draw_starter_card_transaction(
  p_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_card_id UUID;
  v_user_card_id UUID;
  v_result JSONB;
  v_remaining INTEGER;
  v_claimed BOOLEAN;
  v_completed BOOLEAN;
BEGIN
  -- Fetch current starter status for user
  SELECT starter_draws_remaining, starter_claimed, starter_completed
  INTO v_remaining, v_claimed, v_completed
  FROM public.profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF NOT v_claimed THEN
    RAISE EXCEPTION 'Starter pack has not been claimed yet.';
  END IF;

  IF v_completed OR v_remaining <= 0 THEN
    RAISE EXCEPTION 'No starter draws remaining.';
  END IF;

  -- Select random active white card in starter pool
  SELECT id INTO v_card_id
  FROM public.cards
  WHERE rarity = 'white'::public.rarity_type
    AND is_active = TRUE
    AND hidden_from_recruit = FALSE
    AND available_in_starter_pool = TRUE
  ORDER BY random()
  LIMIT 1;

  -- Fallback if no active white card found
  IF v_card_id IS NULL THEN
    SELECT id INTO v_card_id
    FROM public.cards
    WHERE rarity <> 'legend'::public.rarity_type
      AND is_active = TRUE
    ORDER BY random()
    LIMIT 1;
  END IF;

  IF v_card_id IS NULL THEN
    RAISE EXCEPTION 'No eligible cards found for starter draw.';
  END IF;

  -- Insert user_card instance (ownership registry)
  INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
  VALUES (p_user_id, v_card_id, false, false)
  RETURNING id INTO v_user_card_id;

  -- Decrement draws remaining
  v_remaining := v_remaining - 1;
  v_completed := (v_remaining = 0);

  -- Update user profile
  UPDATE public.profiles
  SET starter_draws_remaining = v_remaining,
      starter_completed = v_completed
  WHERE id = p_user_id;

  -- Return JSON format matching fetched UserCard structure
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

GRANT EXECUTE ON FUNCTION public.draw_starter_card_transaction(UUID) TO authenticated;
