import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// 1. Environment variables validation
if (!supabaseUrl) {
  console.warn(
    'WARNING: VITE_SUPABASE_URL is not defined in your environment variables. ' +
    'Please configure a .env file with appropriate credentials.'
  );
}

if (!supabaseAnonKey) {
  console.warn(
    'WARNING: VITE_SUPABASE_ANON_KEY is not defined in your environment variables. ' +
    'Please configure a .env file with appropriate credentials.'
  );
}

// 2. Initialize Supabase Client Singleton using database type definitions
export const supabase = createClient<Database>(
  supabaseUrl || 'https://placeholder-project.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

export default supabase;
