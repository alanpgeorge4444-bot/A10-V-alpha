-- 20260527120000_sync_progression_columns.sql
-- Migration to add progression columns to profiles table for multi-device sync

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS daily_streak INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_claimed_date TEXT DEFAULT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS missions JSONB DEFAULT '[]'::jsonb NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_claimed BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_draws_remaining INTEGER DEFAULT 15 NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_completed BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS starter_show_onboarding BOOLEAN DEFAULT FALSE NOT NULL;
