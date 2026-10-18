import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Profile, UserProfile, UserRole } from '@/types';
import type { LoginFormValues, RegisterFormValues } from '@/schemas/auth';

export interface AuthContextType {
  session: Session | null;
  user: UserProfile | null;
  profile: Profile | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  isAdmin: boolean;
  isLabAssistant: boolean;
  isStaff: boolean;
  isStudent: boolean;
  signIn: (values: LoginFormValues, expectedRole?: UserRole) => Promise<void>;
  signUp: (values: RegisterFormValues) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
