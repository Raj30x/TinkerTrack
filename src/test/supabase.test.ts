import { describe, it, expect } from 'vitest';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

describe('Supabase Client Foundation', () => {
  it('instantiates Supabase client safely', () => {
    expect(supabase).toBeDefined();
    expect(supabase.auth).toBeDefined();
    expect(typeof supabase.from).toBe('function');
  });

  it('reports configuration status correctly based on environment', () => {
    expect(typeof isSupabaseConfigured).toBe('boolean');
  });
});
