-- Safe deletion script to reset player progression data for clean alpha state.
-- Wipes all registered accounts, progression, battle records/shields/logs, referrals, and squads.
-- DOES NOT delete or modify rows in the master `public.cards` table (preserves the collectible ecosystem).

-- Disable triggers temporarily to avoid key constraint blocking during cascade deletes
SET session_replication_role = 'replica';

DELETE FROM public.battle_logs;
DELETE FROM public.battle_records;
DELETE FROM public.battle_shields;
DELETE FROM public.referrals;
DELETE FROM public.squads;
DELETE FROM public.user_cards;
DELETE FROM public.profiles;

-- Delete all user records from Supabase auth schema (triggers auth.users RLS triggers)
DELETE FROM auth.users;

-- Re-enable triggers
SET session_replication_role = 'origin';
