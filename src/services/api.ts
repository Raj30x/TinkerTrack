import { supabase, isSupabaseConfigured } from '@/lib/supabase';

/**
 * Foundation API Service Layer
 * Operations and database queries will be bound in subsequent development phases.
 */
export const api = {
  isConfigured: isSupabaseConfigured,
  client: supabase,
};

export default api;
