-- Migration: Support real-player matchmaking for simulation matches
-- 1. Create a trigger to automatically calculate OVR and update profiles.squad_power when a squad is saved.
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

  UPDATE public.profiles
  SET squad_power = v_ovr
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_sync_squad_power ON public.squads;
CREATE TRIGGER trigger_sync_squad_power
  AFTER INSERT OR UPDATE OF gk, lb, cb1, cb2, rb, dmf, cmf1, cmf2, lwf, cf, rwf ON public.squads
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_squad_power();

-- 2. One-time sync for existing squads to populate profiles.squad_power
UPDATE public.profiles p
SET squad_power = COALESCE((
  SELECT round(avg(c.power))
  FROM public.squads s
  CROSS JOIN LATERAL (
    VALUES (s.gk), (s.lb), (s.cb1), (s.cb2), (s.rb), (s.dmf), (s.cmf1), (s.cmf2), (s.lwf), (s.cf), (s.rwf)
  ) AS slots(uc_id)
  JOIN public.user_cards uc ON uc.id = slots.uc_id
  JOIN public.cards c ON uc.card_id = c.id
  WHERE s.user_id = p.id
), 0);

-- 3. Create a server-side RPC to safely retrieve matchmaking opponent snapshots bypassing client-side RLS
CREATE OR REPLACE FUNCTION public.get_matchmaking_opponents(
  p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(opp), '[]'::jsonb) INTO v_result
  FROM (
    SELECT 
      p.id AS user_id,
      p.username,
      COALESCE(p.avatar_type, 'avatar_1') AS avatar_type,
      COALESCE(p.level, 1) AS level,
      p.squad_power,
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
      ) AS lineup
    FROM public.profiles p
    JOIN public.squads s ON p.id = s.user_id
    WHERE p.id <> p_user_id
      AND p.squad_power > 0
  ) opp;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_matchmaking_opponents(UUID) TO authenticated;
