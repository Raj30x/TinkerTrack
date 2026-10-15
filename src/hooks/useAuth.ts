import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { UserProfile, UserRole } from '@/types';

export interface AuthState {
  user: UserProfile | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  isConfigured: boolean;
}

/**
 * useAuth Hook
 * Foundation hook providing session state and role verification.
 */
export function useAuth(): AuthState {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      if (!isSupabaseConfigured) {
        if (mounted) setIsLoading(false);
        return;
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && mounted) {
          setUser({
            id: session.user.id,
            email: session.user.email || '',
            full_name: session.user.user_metadata?.full_name || 'Lab Member',
            role: (session.user.user_metadata?.role as UserRole) || 'student',
            department: session.user.user_metadata?.department || null,
            student_id: session.user.user_metadata?.student_id || null,
            phone: null,
            created_at: session.user.created_at,
            updated_at: session.user.updated_at || session.user.created_at,
          });
        }
      } catch (error) {
        console.error('Session restoration failed:', error);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    checkSession();

    if (isSupabaseConfigured) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (_event, session) => {
          if (session?.user && mounted) {
            setUser({
              id: session.user.id,
              email: session.user.email || '',
              full_name: session.user.user_metadata?.full_name || 'Lab Member',
              role: (session.user.user_metadata?.role as UserRole) || 'student',
              department: session.user.user_metadata?.department || null,
              student_id: session.user.user_metadata?.student_id || null,
              phone: null,
              created_at: session.user.created_at,
              updated_at: session.user.updated_at || session.user.created_at,
            });
          } else if (mounted) {
            setUser(null);
          }
        }
      );

      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, []);

  return {
    user,
    role: user?.role || 'student',
    isAuthenticated: Boolean(user),
    isLoading,
    isConfigured: isSupabaseConfigured,
  };
}
