-- Migration to support Stage 10 Referral & Social Growth Systems.
-- Adds claimed milestones tracking, IP logging for anti-abuse, and RPCs for verification and claims.

-- 1. Add claimed milestones tracking to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS claimed_invite_milestones INTEGER[] DEFAULT '{}'::INTEGER[] NOT NULL;

-- 2. Add IP logging and metadata tracking to referrals
ALTER TABLE public.referrals 
ADD COLUMN IF NOT EXISTS invited_ip TEXT,
ADD COLUMN IF NOT EXISTS inviter_ip TEXT,
ADD COLUMN IF NOT EXISTS anti_abuse_metadata JSONB DEFAULT '{}'::jsonb NOT NULL;

-- 3. Update apply_referral_code RPC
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
  -- Resolve inviter ID from referral code
  SELECT id INTO v_inviter_id FROM public.profiles WHERE referral_code = p_code;

  IF v_inviter_id IS NULL THEN
    RAISE EXCEPTION 'Invalid referral code.';
  END IF;

  IF v_inviter_id = p_referee_id THEN
    RAISE EXCEPTION 'Cannot refer yourself.';
  END IF;

  -- Extract client remote IP from PostgREST headers securely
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

  -- Simple duplicate invite detection
  SELECT COUNT(*)::INTEGER INTO v_duplicate_count
  FROM public.referrals
  WHERE invited_ip = v_ip;

  IF v_duplicate_count > 0 THEN
    v_meta := jsonb_build_object('suspicious', true, 'duplicate_ip', true, 'duplicate_count', v_duplicate_count);
  ELSE
    v_meta := jsonb_build_object('suspicious', false, 'duplicate_ip', false);
  END IF;

  -- Insert referral as UNVERIFIED (verified = FALSE) by default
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

-- 4. Create verify_referral RPC
CREATE OR REPLACE FUNCTION public.verify_referral(
  p_referee_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_level INTEGER;
  v_cards_count INTEGER;
  v_result JSONB;
BEGIN
  -- Enforce that a user can only request verification for their own account
  IF auth.uid() <> p_referee_id THEN
    RAISE EXCEPTION 'Unauthorized verification request.';
  END IF;

  -- Fetch level
  SELECT level INTO v_level FROM public.profiles WHERE id = p_referee_id;
  
  -- Fetch card count
  SELECT COUNT(*)::INTEGER INTO v_cards_count FROM public.user_cards WHERE user_id = p_referee_id;

  -- Verify conditions: reach Level 2 and own at least 3 cards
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

-- 5. Create claim_invite_milestone RPC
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
    
  ELSIF p_milestone = 10 THEN
    -- Reward: Event Recruit Ticket (represented by +1 standard ticket for now)
    UPDATE public.profiles
    SET 
      reward_tickets = COALESCE(reward_tickets, 0) + 1,
      claimed_invite_milestones = array_append(claimed_invite_milestones, 10)
    WHERE id = v_user_id;
    
    v_result := jsonb_build_object('success', true, 'reward_type', 'event_ticket', 'amount', 1);
  ELSE
    RAISE EXCEPTION 'Invalid milestone target.';
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution permissions
GRANT EXECUTE ON FUNCTION public.verify_referral(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_invite_milestone(INTEGER) TO anon, authenticated;
