-- 20260523150000_expand_profiles.sql
-- Migration to expand the profiles table with stats, presets, and customized metadata fields.

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS display_name TEXT,
ADD COLUMN IF NOT EXISTS bio VARCHAR(160),
ADD COLUMN IF NOT EXISTS favorite_card_id UUID REFERENCES public.cards(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS avatar_type TEXT DEFAULT 'avatar_1' NOT NULL,
ADD COLUMN IF NOT EXISTS banner_type TEXT DEFAULT 'banner_default' NOT NULL,
ADD COLUMN IF NOT EXISTS level INTEGER DEFAULT 1 NOT NULL,
ADD COLUMN IF NOT EXISTS xp INTEGER DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS wins INTEGER DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS losses INTEGER DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS collection_count INTEGER DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS squad_power INTEGER DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL;

-- Optimizes lookups by username for public profiles
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
