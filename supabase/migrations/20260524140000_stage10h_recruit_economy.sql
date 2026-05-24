-- 20260524140000_stage10h_recruit_economy.sql
-- Migration to update the draw_card_pack RPC to exclude White and Legend cards, and use new Standard Recruit probabilities.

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
