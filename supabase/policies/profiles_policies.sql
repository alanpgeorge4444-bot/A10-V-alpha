-- profiles_policies.sql
-- Placeholder Row Level Security (RLS) policies for profiles table

-- 1. Select Policy: Anyone can view manager profiles (for leaderboards and invites)
CREATE POLICY "Profiles are publicly readable" 
ON public.profiles 
FOR SELECT 
USING (true);

-- 2. Update Policy: Managers can only edit their own usernames or avatar URLs
CREATE POLICY "Managers can update their own profile" 
ON public.profiles 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);
