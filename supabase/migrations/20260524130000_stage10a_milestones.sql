-- Migration to support Stage 10A repeatable invite milestones.
-- Updates claim_invite_milestone RPC to support infinite repeatable milestones of target >= 10 (step 5).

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
