-- Migration: Add create_pvp_battle RPC to safely create a matchmaking record on the database.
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
  -- 1. Get attacker details (current user)
  v_attacker_id := auth.uid();
  IF v_attacker_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT username, COALESCE(avatar_type, 'avatar_1'), COALESCE(level, 1), COALESCE(squad_power, 0)
  INTO v_attacker_username, v_attacker_avatar, v_attacker_level, v_attacker_ovr
  FROM public.profiles
  WHERE id = v_attacker_id;

  -- Build attacker lineup snapshot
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

  -- 2. Find eligible defender (excluding self, power > 0, complete positions)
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

  -- 3. If no real opponent found, handle mock fallback or raise error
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

  -- 4. Create the battle row in matched status
  INSERT INTO public.battle_records (
    id, attacker_id, defender_id, attacker_username, defender_username,
    attacker_snapshot, defender_snapshot, attacker_score, defender_score,
    status, result, slots
  ) VALUES (
    v_battle_id, v_attacker_id, v_defender_id, v_attacker_username, v_defender_username,
    v_attacker_snapshot, v_defender_snapshot, 0, 0,
    'matched', 'draw', '[]'::jsonb
  );

  -- 5. Return battle details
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

GRANT EXECUTE ON FUNCTION public.create_pvp_battle() TO authenticated;
