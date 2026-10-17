import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Profile, UserRole } from '@/types';
import type { LoginFormValues, RegisterFormValues, ProfileUpdateFormValues } from '@/schemas/auth';

export interface AuthResponse<T = unknown> {
  data: T | null;
  error: string | null;
}

/**
 * Institutional Authentication & User Profile Service Layer
 * All operations interact directly with Supabase Auth and RLS-protected database tables.
 */
export const authService = {
  /**
   * Authenticate with institutional credentials.
   */
  async signIn(values: LoginFormValues) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured. Please set environment variables.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      throw error;
    }

    return data;
  },

  /**
   * Register a new user account.
   * By institutional policy and database constraints, new accounts are strictly defaulted to 'student'.
   */
  async signUp(values: RegisterFormValues) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured. Please set environment variables.');
    }

    // Role is intentionally excluded from user metadata to prevent privilege selection
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: {
          full_name: values.full_name,
          student_id: values.student_id || null,
          department: values.department || null,
        },
      },
    });

    if (error) {
      throw error;
    }

    return data;
  },

  /**
   * Terminate active Supabase session.
   */
  async signOut() {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
  },

  /**
   * Send password recovery email.
   */
  async resetPasswordForEmail(email: string, redirectTo?: string) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured. Please set environment variables.');
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo || `${window.location.origin}/reset-password`,
    });

    if (error) {
      throw error;
    }
  },

  /**
   * Update password for an authenticated session.
   */
  async updateUserPassword(password: string) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured. Please set environment variables.');
    }

    const { data, error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      throw error;
    }

    return data;
  },

  /**
   * Fetch authoritative user profile from database.
   * This is the single source of truth for the user's role (governed by RLS).
   */
  async fetchProfile(userId: string): Promise<Profile | null> {
    if (!isSupabaseConfigured) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.warn(`Profile fetch for ${userId} returned error:`, error.message);
      return null;
    }

    return data as Profile | null;
  },

  /**
   * Ensure user profile exists upon registration or sign-in fallback.
   */
  async ensureProfile(user: { id: string; email?: string; user_metadata?: Record<string, unknown> }): Promise<Profile | null> {
    if (!isSupabaseConfigured || !user.id) return null;

    // Check if profile exists first
    const existing = await this.fetchProfile(user.id);
    if (existing) return existing;

    // Fallback self-insert (strictly receives student role via RLS WITH CHECK and database trigger)
    const email = user.email || '';
    const fullName = (user.user_metadata?.full_name as string) || (user.user_metadata?.name as string) || email.split('@')[0] || 'Lab Member';
    const studentId = (user.user_metadata?.student_id as string) || null;
    const department = (user.user_metadata?.department as string) || null;

    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        email,
        full_name: fullName,
        student_or_staff_id: studentId,
        department,
        role: 'student',
      })
      .select()
      .maybeSingle();

    if (error) {
      console.warn('Fallback profile creation failed:', error.message);
      return null;
    }

    return data as Profile | null;
  },

  /**
   * Update self profile details.
   */
  async updateProfile(userId: string, values: ProfileUpdateFormValues): Promise<Profile | null> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: values.full_name,
        student_or_staff_id: values.student_or_staff_id || null,
        department: values.department || null,
        phone: values.phone || null,
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Profile;
  },

  /**
   * Administrative User Directory Fetch
   * Only accessible to authenticated administrators via RLS.
   */
  async fetchAllProfiles(): Promise<Profile[]> {
    if (!isSupabaseConfigured) return [];

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return (data || []) as Profile[];
  },

  /**
   * Resend email confirmation (verification) link for users who have not confirmed.
   */
  async resendVerification(email: string) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured. Please set environment variables.');
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });
    if (error) throw error;
  },

  /**
   * Administrative Role Modification
   * Enforced at the database level by trigger and RLS: only an admin can update roles.
   */
  async updateUserRole(userId: string, newRole: UserRole): Promise<Profile> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Profile;
  },
};

export default authService;
