-- RPC to release a user card for credits
CREATE OR REPLACE FUNCTION public.release_user_card(
  p_user_card_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_card_id UUID;
  v_rarity public.rarity_type;
  v_credits_to_grant INTEGER;
  v_updated_credits INTEGER;
  v_result JSONB;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  -- 1. Get the card details and verify ownership
  SELECT uc.card_id, c.rarity INTO v_card_id, v_rarity
  FROM public.user_cards uc
  JOIN public.cards c ON uc.card_id = c.id
  WHERE uc.id = p_user_card_id AND uc.user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User card not found or unauthorized.';
  END IF;

  -- 2. Determine credits based on rarity
  CASE v_rarity::TEXT
    WHEN 'white' THEN v_credits_to_grant := 50;
    WHEN 'bronze' THEN v_credits_to_grant := 75;
    WHEN 'silver' THEN v_credits_to_grant := 100;
    WHEN 'gold' THEN v_credits_to_grant := 150;
    WHEN 'black' THEN v_credits_to_grant := 200;
    WHEN 'legend' THEN v_credits_to_grant := 300;
    ELSE v_credits_to_grant := 0;
  END CASE;

  -- 3. Delete the user card (only this specific row, other duplicates are untouched)
  DELETE FROM public.user_cards
  WHERE id = p_user_card_id AND user_id = v_user_id;

  -- 4. Grant credits to the user profile
  UPDATE public.profiles
  SET draw_credits = draw_credits + v_credits_to_grant
  WHERE id = v_user_id
  RETURNING draw_credits INTO v_updated_credits;

  SELECT jsonb_build_object(
    'success', true,
    'credits_granted', v_credits_to_grant,
    'updated_credits', v_updated_credits
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
