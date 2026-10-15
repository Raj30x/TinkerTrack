import { createClient } from '@supabase/supabase-js';


const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl !== 'https://your-project.supabase.co' &&
    !supabaseUrl.includes('placeholder')
);

/**
 * Standard Supabase client using public anon key.
 * All queries are strictly constrained by Row Level Security (RLS).
 */
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://mock.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'mock-anon-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  }
);
