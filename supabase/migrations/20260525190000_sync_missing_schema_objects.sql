-- Migration: Sync missing schema objects
-- Adds columns to profiles and missing RLS policies to align with setup_database.sql

-- 1. Add missing columns to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS reward_tickets INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'player' NOT NULL;

-- 2. Enable RLS on profiles table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Sync RLS policies for profiles
DROP POLICY IF EXISTS "Profiles are publicly readable" ON public.profiles;
CREATE POLICY "Profiles are publicly readable" ON public.profiles 
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Managers can update their own profile" ON public.profiles;
CREATE POLICY "Managers can update their own profile" ON public.profiles 
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- 4. Sync missing RLS policy for user_cards
DROP POLICY IF EXISTS "Allow users to insert their own user cards" ON public.user_cards;
CREATE POLICY "Allow users to insert their own user cards" ON public.user_cards 
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 5. Sync missing RLS policy for battle_logs
DROP POLICY IF EXISTS "Allow authenticated insert of battle logs" ON public.battle_logs;
CREATE POLICY "Allow authenticated insert of battle logs" ON public.battle_logs 
  FOR INSERT TO authenticated WITH CHECK (true);

-- 6. Sync RLS policies for cards write access (admin only)
DROP POLICY IF EXISTS "Allow admin insert access to cards" ON public.cards;
CREATE POLICY "Allow admin insert access to cards" ON public.cards 
  FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Allow admin update access to cards" ON public.cards;
CREATE POLICY "Allow admin update access to cards" ON public.cards 
  FOR UPDATE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Allow admin delete access to cards" ON public.cards;
CREATE POLICY "Allow admin delete access to cards" ON public.cards 
  FOR DELETE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- 7. Initialize Storage Buckets (card-assets, sound-assets)
INSERT INTO storage.buckets (id, name, public)
VALUES ('card-assets', 'card-assets', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('sound-assets', 'sound-assets', true)
ON CONFLICT (id) DO NOTHING;

-- 8. Clean up seeded static cards (preserving custom cards)
DELETE FROM public.user_cards WHERE card_id IN (
  SELECT id FROM public.cards WHERE slug IN (
    'georgekutty_white',
    'chaandhupottu_white',
    'vasu_annan_gold',
    'rajamanikyam_black',
    'aadu_thoma_legend',
    'bilal_legend',
    'ajin_silver',
    'alan_silver',
    'vijayan_silver',
    'daasan_silver'
  )
);

DELETE FROM public.cards WHERE slug IN (
  'georgekutty_white',
  'chaandhupottu_white',
  'vasu_annan_gold',
  'rajamanikyam_black',
  'aadu_thoma_legend',
  'bilal_legend',
  'ajin_silver',
  'alan_silver',
  'vijayan_silver',
  'daasan_silver'
);



