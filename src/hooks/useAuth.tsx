import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { INITIAL_PROFILES } from '@/services/mockData';
import type { UserProfile, UserRole } from '@/types/inventory';

interface AuthContextType {
  user: UserProfile | null;
  role: UserRole;
  isLoading: boolean;
  isConfigured: boolean;
  canManageStock: boolean;
  canApproveRequests: boolean;
  canManageUsers: boolean;
  isStudent: boolean;
  signIn: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  switchDemoRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(INITIAL_PROFILES[0] ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      if (!isSupabaseConfigured) {
        setIsLoading(false);
        return;
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user && mounted) {
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();

          if (profile) {
            setUser(profile);
          }
        }
      } catch (err) {
        console.error('Failed to restore Supabase session', err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    initAuth();

    if (isSupabaseConfigured) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();
          if (profile) setUser(profile);
        } else {
          setUser(null);
        }
      });

      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, []);

  const role: UserRole = user?.role || 'student';

  // Role permissions
  const canManageStock = role === 'admin' || role === 'lab_assistant';
  const canApproveRequests = role === 'admin' || role === 'lab_assistant' || role === 'faculty';
  const canManageUsers = role === 'admin';
  const isStudent = role === 'student';

  const signIn = async (email: string) => {
    if (!isSupabaseConfigured) {
      const found = INITIAL_PROFILES.find((p) => p.email === email);
      if (found) setUser(found);
      return;
    }
    // Live Supabase sign in via magic link / OTP or password
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) throw new Error(error.message);
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  const switchDemoRole = (newRole: UserRole) => {
    const target = INITIAL_PROFILES.find((p) => p.role === newRole);
    if (target) {
      setUser(target);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isLoading,
        isConfigured: isSupabaseConfigured,
        canManageStock,
        canApproveRequests,
        canManageUsers,
        isStudent,
        signIn,
        signOut,
        switchDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
