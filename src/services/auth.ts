import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Profile, UserRole } from '@/types';
import type { LoginFormValues, RegisterFormValues, ProfileUpdateFormValues, AccessRequestFormValues } from '@/schemas/auth';

export interface AuthResponse<T = unknown> {
  data: T | null;
  error: string | null;
}

/**
 * Authentication and user profile service.
 * All operations interact directly with Supabase Auth and RLS-protected database tables.
 */
export const authService = {
  async deleteUser(userId: string): Promise<void> {
    const { error } = await supabase.rpc('delete_lab_user', { p_user_id: userId });
    if (error) throw error;
  },

  /**
   * Authenticate with email and password.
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
   * Authenticate and verify role matches the targeted portal.
   * If role does not match, user is immediately signed out and an error is raised.
   */
  async signInWithRoleCheck(values: LoginFormValues, targetRole?: UserRole) {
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

    if (!data.user) {
      throw new Error('Authentication succeeded but user identity is missing.');
    }

    // Fetch authoritative database profile
    let profile = await this.fetchProfile(data.user.id);
    if (!profile) {
      profile = await this.ensureProfile(data.user);
    }

    if (!profile) {
      await this.signOut();
      throw new Error('User profile not found. Contact the laboratory administrator.');
    }

    if (targetRole && profile.role !== targetRole) {
      // Immediate termination of session on role mismatch
      await this.signOut();
      const formatRole = (r: UserRole) => {
        switch (r) {
          case 'admin': return 'Administrator';
          case 'lab_assistant': return 'Lab Assistant';
          case 'faculty': return 'Faculty';
          case 'student': return 'Student';
        }
      };
      throw new Error(
        `Role Mismatch: Your account possesses "${formatRole(profile.role)}" privileges. Please use the ${formatRole(profile.role)} Portal.`
      );
    }

    return { ...data, profile };
  },

  /**
   * Register a new user account.
   * New accounts always default to the 'student' role.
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
      if (error.message.includes('Database error saving new user')) {
        throw new Error(
          'Registration error: could not create the user profile. Verify your details or contact the lab administrator.'
        );
      }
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
   * Administrative Role Modification — Phase 7 Secure Version
   *
   * Calls the `secure_update_user_role` SECURITY DEFINER RPC.
   * The RPC enforces admin-only authority, prevents self-demotion,
   * and writes an immutable audit_logs record server-side.
   * No privileged credentials are exposed to the browser.
   */
  async updateUserRole(userId: string, newRole: UserRole): Promise<Profile> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data: rpcData, error: rpcError } = await supabase.rpc(
      'secure_update_user_role',
      {
        p_target_user_id: userId,
        p_new_role: newRole,
      }
    );

    if (rpcError) {
      // Surface the PG EXCEPTION message cleanly
      const msg = rpcError.message || 'Role update rejected by database policy.';
      throw new Error(msg);
    }

    const result = rpcData as Record<string, unknown> | null;
    if (result && result['success'] === false) {
      throw new Error(String(result['error'] ?? 'Role update failed.'));
    }

    // Fetch the updated profile to return current state
    const updated = await this.fetchProfile(userId);
    if (!updated) {
      throw new Error('Could not retrieve updated profile after role change.');
    }
    return updated;
  },


  /**
   * Submit access request for Faculty or Lab Assistant roles.
   * Queued as 'pending' for administrator review.
   */
  async submitAccessRequest(values: AccessRequestFormValues) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase
      .from('access_requests')
      .insert({
        full_name: values.full_name,
        email: values.email,
        requested_role: values.requested_role,
        department: values.department || null,
        staff_or_employee_id: values.staff_or_employee_id || null,
        reason: values.reason,
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  },

  /**
   * Retrieve access requests (administrator only).
   */
  async fetchAccessRequests() {
    if (!isSupabaseConfigured) return [];

    const { data, error } = await supabase
      .from('access_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data || [];
  },

  /**
   * Approve an access request and upgrade user role (administrator only).
   */
  async approveAccessRequest(requestId: string, adminNotes?: string) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase.rpc('approve_access_request', {
      p_request_id: requestId,
      p_admin_notes: adminNotes || null,
    });

    if (error) {
      throw error;
    }

    return data;
  },

  /**
   * Reject an access request (administrator only).
   */
  async rejectAccessRequest(requestId: string, adminNotes?: string) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase.rpc('reject_access_request', {
      p_request_id: requestId,
      p_admin_notes: adminNotes || null,
    });

    if (error) {
      throw error;
    }

    return data;
  },
};

export default authService;
