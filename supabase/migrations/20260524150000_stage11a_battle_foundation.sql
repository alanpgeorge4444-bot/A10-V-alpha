-- 20260524150000_stage11a_battle_foundation.sql
-- Migration to create tables for async PvP battles, shields, and logs.

-- 1. Create battle_records table
CREATE TABLE IF NOT EXISTS public.battle_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attacker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  defender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attacker_username TEXT NOT NULL,
  defender_username TEXT NOT NULL,
  attacker_snapshot JSONB NOT NULL,
  defender_snapshot JSONB NOT NULL,
  attacker_score INTEGER DEFAULT 0 NOT NULL,
  defender_score INTEGER DEFAULT 0 NOT NULL,
  status TEXT DEFAULT 'completed' NOT NULL, -- starts as completed since it is resolved async immediately
  result TEXT NOT NULL, -- 'attacker_win', 'defender_win', 'draw'
  slots JSONB NOT NULL, -- array of BattleSlotResult
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. Create battle_shields table
CREATE TABLE IF NOT EXISTS public.battle_shields (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- 3. Create battle_logs table
CREATE TABLE IF NOT EXISTS public.battle_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  battle_id UUID NOT NULL REFERENCES public.battle_records(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 4. Create Indexes
CREATE INDEX IF NOT EXISTS idx_battle_records_attacker ON public.battle_records(attacker_id);
CREATE INDEX IF NOT EXISTS idx_battle_records_defender ON public.battle_records(defender_id);
CREATE INDEX IF NOT EXISTS idx_battle_shields_expires_at ON public.battle_shields(expires_at);

-- 5. Row Level Security Policies
ALTER TABLE public.battle_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_shields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_logs ENABLE ROW LEVEL SECURITY;

-- Battle Records RLS
DROP POLICY IF EXISTS "Allow public read access to battle records" ON public.battle_records;
CREATE POLICY "Allow public read access to battle records" ON public.battle_records
  FOR SELECT TO authenticated USING (auth.uid() = attacker_id OR auth.uid() = defender_id);

DROP POLICY IF EXISTS "Allow authenticated insert of battle records" ON public.battle_records;
CREATE POLICY "Allow authenticated insert of battle records" ON public.battle_records
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = attacker_id);

-- Battle Shields RLS
DROP POLICY IF EXISTS "Allow public read access to battle shields" ON public.battle_shields;
CREATE POLICY "Allow public read access to battle shields" ON public.battle_shields
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated modification of battle shields" ON public.battle_shields;
CREATE POLICY "Allow authenticated modification of battle shields" ON public.battle_shields
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Battle Logs RLS
DROP POLICY IF EXISTS "Allow authenticated read of battle logs" ON public.battle_logs;
CREATE POLICY "Allow authenticated read of battle logs" ON public.battle_logs
  FOR SELECT TO authenticated USING (true);
