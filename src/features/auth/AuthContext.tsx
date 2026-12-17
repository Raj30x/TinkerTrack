import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { authService } from '@/services/auth';
import type { Profile, UserProfile, UserRole } from '@/types';
import type { LoginFormValues, RegisterFormValues } from '@/schemas/auth';
import { queryClient } from '@/lib/queryClient';
import { toast } from 'sonner';
import { AuthContext, type AuthContextType } from './context';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loadedProfile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const profileRequest = useRef<symbol | null>(null);
  const profile = session?.user.id === loadedProfile?.id ? loadedProfile : null;

  // Sync profile data to UserProfile format
  const user: UserProfile | null = useMemo(() => {
    if (!session?.user) return null;
    return {
      id: session.user.id,
      email: session.user.email || profile?.email || '',
      full_name: profile?.full_name || session.user.user_metadata?.full_name || 'Lab Member',
      // Authoritative role originates from profiles table, strictly defaulting to student
      role: profile?.role || 'student',
      department: profile?.department || null,
      student_id: profile?.student_or_staff_id || null,
      phone: profile?.phone || null,
      created_at: profile?.created_at || session.user.created_at,
      updated_at: profile?.updated_at || session.user.updated_at || session.user.created_at,
    };
  }, [session, profile]);

  const role: UserRole = user?.role || 'student';
  const isAuthenticated = Boolean(session?.user && profile);

  const isAdmin = role === 'admin';
  const isLabAssistant = role === 'lab_assistant';
  const isStaff = role === 'admin' || role === 'lab_assistant' || role === 'faculty';
  const isStudent = role === 'student';

  const loadUserProfile = useCallback(async (userId: string) => {
    const request = Symbol();
    profileRequest.current = request;
    try {
      const dbProfile = await authService.fetchProfile(userId);
      if (request !== profileRequest.current) return;
      if (!dbProfile) {
        // A deleted account can still have a local session. Never recreate it.
        const { data } = await supabase.auth.getSession();
        if (request !== profileRequest.current || data.session?.user.id !== userId) return;
        queryClient.clear();
        setSession(null);
        setProfile(null);
        await supabase.auth.signOut({ scope: 'local' });
        return;
      }
      setProfile(dbProfile);
    } catch (err) {
      if (request === profileRequest.current) {
        console.error('Failed to load user profile from database:', err);
      }
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await loadUserProfile(session.user.id);
    }
  }, [session, loadUserProfile]);

  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      if (!isSupabaseConfigured) {
        if (mounted) setIsLoading(false);
        return;
      }

      try {
        const { data: { session: initialSession }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('Initial session fetch error:', error.message);
        }

        if (initialSession?.user && mounted) {
          setSession(initialSession);
          await loadUserProfile(initialSession.user.id);
        }
      } catch (err) {
        console.error('Authentication initialization failed:', err);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    initializeAuth();

    if (isSupabaseConfigured) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (event, newSession) => {
          if (!mounted) return;

          const version = Symbol();
          profileRequest.current = version;
          if (event === 'SIGNED_OUT') {
            queryClient.clear();
            setSession(null);
            setProfile(null);
            setIsLoading(false);
            return;
          }

          if (newSession?.user) {
            setSession(newSession);
            // Profile queries need the auth lock released by this callback.
            setTimeout(() => {
              if (!mounted || version !== profileRequest.current) return;
              void loadUserProfile(newSession.user.id)
                .finally(() => { if (mounted) setIsLoading(false); });
            }, 0);
            return;
          } else {
            setSession(null);
            setProfile(null);
          }
          setIsLoading(false);
        }
      );

      return () => {
        profileRequest.current = null;
        mounted = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, [loadUserProfile]);

  const signIn = async (values: LoginFormValues, expectedRole?: UserRole) => {
    setIsLoading(true);
    try {
      if (expectedRole) {
        const { user: authedUser, session: newSession, profile: verifiedProfile } =
          await authService.signInWithRoleCheck(values, expectedRole);
        if (newSession && authedUser) {
          setSession(newSession);
          setProfile(verifiedProfile);
        }
      } else {
        const { user: authedUser, session: newSession } = await authService.signIn(values);
        if (newSession && authedUser) {
          setSession(newSession);
          await loadUserProfile(authedUser.id);
        }
      }
      toast.success('Signed in', {
        description: 'Welcome back.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid email or password';
      toast.error('Authentication failed', {
        description: message,
      });
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (values: RegisterFormValues): Promise<{ needsEmailConfirmation: boolean }> => {
    setIsLoading(true);
    try {
      const { user: registeredUser, session: newSession } = await authService.signUp(values);
      const needsEmailConfirmation = !newSession;
      if (newSession && registeredUser) {
        setSession(newSession);
        await loadUserProfile(registeredUser.id);
      }
      if (needsEmailConfirmation) {
        toast.success('Check your email', {
          description: 'We sent a confirmation link to your email address.',
        });
      } else {
        toast.success('Registration successful', {
          description: 'Your account was created as a Student.',
        });
      }
      return { needsEmailConfirmation };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      toast.error('Registration failed', {
        description: message,
      });
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerification = async (email: string) => {
    try {
      await authService.resendVerification(email);
      toast.success('Verification email sent', {
        description: 'Check your inbox for the confirmation link.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to resend verification email';
      toast.error('Could not resend', { description: message });
      throw err;
    }
  };

  const signOut = async () => {
    try {
      await authService.signOut();
      setSession(null);
      setProfile(null);
      toast.info('Signed out', {
        description: 'You have been signed out.',
      });
    } catch (err: unknown) {
      console.error('Sign out error:', err);
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await authService.resetPasswordForEmail(email);
      toast.success('Recovery link sent', {
        description: 'Check your email for password reset instructions.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Password recovery request failed';
      toast.error('Recovery failed', {
        description: message,
      });
      throw err;
    }
  };

  const updatePassword = async (password: string) => {
    try {
      await authService.updateUserPassword(password);
      toast.success('Password updated', {
        description: 'Your password has been updated.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update password';
      toast.error('Update failed', {
        description: message,
      });
      throw err;
    }
  };

  const value: AuthContextType = {
    session,
    user,
    profile,
    role,
    isAuthenticated,
    isLoading,
    isConfigured: isSupabaseConfigured,
    isAdmin,
    isLabAssistant,
    isStaff,
    isStudent,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
    resendVerification,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
