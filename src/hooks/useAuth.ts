import { useContext } from 'react';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { UserProfile, UserRole } from '@/types';

export type AuthState = AuthContextType;

/**
 * useAuth Hook
 * Provides session state, authenticated user profile, and authoritative role verification.
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context) {
    return context;
  }

  // Graceful fallback for components rendered without AuthProvider in isolated tests
  const fallbackUser: UserProfile = {
    id: 'test-lab-member',
    email: 'lab.member@university.edu',
    full_name: 'Lab Member',
    role: 'student',
    department: 'Electronics Engineering',
    student_id: 'LAB-2026-001',
    phone: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    session: null,
    user: fallbackUser,
    profile: null,
    role: 'student' as UserRole,
    isAuthenticated: false,
    isLoading: false,
    isConfigured: isSupabaseConfigured,
    isAdmin: false,
    isLabAssistant: false,
    isStaff: false,
    isStudent: true,
    signIn: async () => {},
    signUp: async () => ({ needsEmailConfirmation: false }),
    signOut: async () => {},
    resetPassword: async () => {},
    updatePassword: async () => {},
    resendVerification: async () => {},
    refreshProfile: async () => {},
  };
}

export default useAuth;
