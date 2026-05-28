-- Migration: Add lifetime starter pack progress columns to profiles table
-- Drops the parameter UUID signature for draw_starter_card_transaction and updates it to use auth.uid()

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_pack_completed BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_draws_used INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_pack_completed_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Drop function with old signature (using user_id parameter)
DROP FUNCTION IF EXISTS public.draw_starter_card_transaction(UUID);

-- Re-create draw_starter_card_transaction to resolve auth.uid() securely server-side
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

  -- Fetch current starter status for user
  SELECT starter_draws_remaining, starter_claimed, starter_pack_completed, starter_draws_used
  INTO v_remaining, v_claimed, v_completed, v_used
  FROM public.profiles
  WHERE id = v_user_id;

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
    RAISE EXCEPTION 'No eligible cards found for starter gacha draw.';
  END IF;

  -- Insert user_card instance (ownership registry)
  INSERT INTO public.user_cards (user_id, card_id, equipped, locked)
  VALUES (v_user_id, v_card_id, false, false)
  RETURNING id INTO v_user_card_id;

  -- Decrement draws remaining and increment draws used
  v_remaining := v_remaining - 1;
  v_used := v_used + 1;
  v_completed := (v_remaining = 0);

  -- Update user profile
  IF v_completed THEN
    UPDATE public.profiles
    SET starter_draws_remaining = v_remaining,
        starter_draws_used = v_used,
        starter_pack_completed = v_completed,
        starter_completed = v_completed, -- keep synchronized for compatibility
        starter_pack_completed_at = TIMEZONE('utc'::text, NOW())
    WHERE id = v_user_id;
  ELSE
    UPDATE public.profiles
    SET starter_draws_remaining = v_remaining,
        starter_draws_used = v_used
    WHERE id = v_user_id;
  END IF;

  -- Return JSON format matching expected structure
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

GRANT EXECUTE ON FUNCTION public.draw_starter_card_transaction() TO authenticated;
