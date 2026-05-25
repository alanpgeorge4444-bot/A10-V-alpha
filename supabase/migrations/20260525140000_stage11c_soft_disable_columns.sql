-- Migration: Stage 11C.2 - Soft Disable & Recruit Pool Persistence Columns
-- Alter cards table to add soft-disable and recruit control columns.

ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS available_in_standard_pool BOOLEAN DEFAULT TRUE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS available_in_starter_pool BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS hidden_from_recruit BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS event_only BOOLEAN DEFAULT FALSE NOT NULL;

-- Synchronize starter pool availability with card rarity (default to true for white cards)
UPDATE public.cards SET available_in_starter_pool = TRUE WHERE rarity = 'white';
