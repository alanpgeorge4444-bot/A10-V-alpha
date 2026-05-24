-- Migration: Stage 11A.1 - Combat Stat Separation Refactor
-- Alter cards table to add case-sensitive attackingPower and defendingPower columns.

ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS "attackingPower" INTEGER CHECK ("attackingPower" >= 0 AND "attackingPower" <= 150);
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS "defendingPower" INTEGER CHECK ("defendingPower" >= 0 AND "defendingPower" <= 150);

-- Update the existing cards with their stats from carddetials.txt
UPDATE public.cards SET "attackingPower" = 47, "defendingPower" = 55 WHERE slug = 'georgekutty_white';
UPDATE public.cards SET "attackingPower" = 43, "defendingPower" = 33 WHERE slug = 'chaandhupottu_white';
UPDATE public.cards SET "attackingPower" = 77, "defendingPower" = 73 WHERE slug = 'vasu_annan_gold';
UPDATE public.cards SET "attackingPower" = 86, "defendingPower" = 83 WHERE slug = 'rajamanikyam_black';
UPDATE public.cards SET "attackingPower" = 91, "defendingPower" = 87 WHERE slug = 'aadu_thoma_legend';
UPDATE public.cards SET "attackingPower" = 90, "defendingPower" = 88 WHERE slug = 'bilal_legend';

-- Default fallback logic for any custom cards that might not have matching slugs
UPDATE public.cards SET "attackingPower" = power WHERE "attackingPower" IS NULL;
UPDATE public.cards SET "defendingPower" = power WHERE "defendingPower" IS NULL;

ALTER TABLE public.cards ALTER COLUMN "attackingPower" SET DEFAULT 0;
ALTER TABLE public.cards ALTER COLUMN "defendingPower" SET DEFAULT 0;

ALTER TABLE public.cards ALTER COLUMN "attackingPower" SET NOT NULL;
ALTER TABLE public.cards ALTER COLUMN "defendingPower" SET NOT NULL;
