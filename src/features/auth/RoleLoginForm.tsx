import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  ShieldAlert,
  AlertTriangle,
  GraduationCap,
  School,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/schemas/auth';
import type { UserRole } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

interface RoleLoginFormProps {
  targetRole: UserRole;
}

interface RoleConfig {
  title: string;
  badge: string;
  badgeVariant?: 'default' | 'secondary' | 'outline' | 'destructive';
  description: string;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  secondaryAction?: {
    label: string;
    linkText: string;
    href: string;
  };
  adminNotice?: string;
  landingPath: string;
}

const ROLE_CONFIGS: Record<UserRole, RoleConfig> = {
  student: {
    title: 'Student Portal',
    badge: 'Student Tier',
    badgeVariant: 'outline',
    description: 'Sign in to access the electronics component catalog, request item loans, and view active checkouts.',
    icon: GraduationCap,
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    secondaryAction: {
      label: 'New student?',
      linkText: 'Register student account',
      href: '/register/student',
    },
    landingPath: '/inventory',
  },
  faculty: {
    title: 'Faculty Portal',
    badge: 'Academic Tier',
    badgeVariant: 'secondary',
    description: 'Sign in to manage academic course hardware kits, reserve components for design projects, and supervise labs.',
    icon: School,
    iconBg: 'bg-blue-500/10',
    iconColor: 'text-blue-600 dark:text-blue-400',
    secondaryAction: {
      label: 'Need faculty access?',
      linkText: 'Submit access request',
      href: '/request-access/faculty',
    },
    landingPath: '/inventory',
  },
  lab_assistant: {
    title: 'Lab Assistant Portal',
    badge: 'Staff Tier',
    badgeVariant: 'secondary',
    description: 'Sign in to record stock receipts, handle routine inventory checkouts, inspect returned hardware, and adjust stock.',
    icon: Wrench,
    iconBg: 'bg-amber-500/10',
    iconColor: 'text-amber-600 dark:text-amber-400',
    secondaryAction: {
      label: 'Assigned as assistant?',
      linkText: 'Submit access request',
      href: '/request-access/lab-assistant',
    },
    landingPath: '/inventory',
  },
  admin: {
    title: 'Administrator Portal',
    badge: 'Admin Tier',
    badgeVariant: 'default',
    description: 'Authorized laboratory administrators only. Operations are recorded in institutional audit logs.',
    icon: ShieldAlert,
    iconBg: 'bg-destructive/10',
    iconColor: 'text-destructive',
    adminNotice: 'Administrator accounts are strictly provisioned by existing administrators. Public registration is prohibited.',
    landingPath: '/inventory',
  },
};

function getPortalUrlForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/login/admin';
    case 'lab_assistant':
      return '/login/lab-assistant';
    case 'faculty':
      return '/login/faculty';
    case 'student':
      return '/login/student';
  }
}

export const RoleLoginForm: React.FC<RoleLoginFormProps> = ({ targetRole }) => {
  const { signIn, isAuthenticated, role: currentRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mismatchedRole, setMismatchedRole] = useState<UserRole | null>(null);

  const config = ROLE_CONFIGS[targetRole];
  const IconComponent = config.icon;

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || config.landingPath;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // Redirect if already authenticated and role matches
  React.useEffect(() => {
    if (isAuthenticated && currentRole === targetRole) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, currentRole, targetRole, navigate, from]);

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    setMismatchedRole(null);
    setIsSubmitting(true);
    try {
      await signIn(values, targetRole);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid institutional email or password.';
      setAuthError(message);

      // Check if error contains role mismatch indication
      if (message.includes('Role Mismatch')) {
        if (message.includes('student') || message.includes('Student')) setMismatchedRole('student');
        else if (message.includes('faculty') || message.includes('Faculty')) setMismatchedRole('faculty');
        else if (message.includes('lab_assistant') || message.includes('Lab Assistant')) setMismatchedRole('lab_assistant');
        else if (message.includes('admin') || message.includes('Administrator')) setMismatchedRole('admin');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-6">
        {/* Header Branding */}
        <div className="flex flex-col items-center text-center">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${config.iconBg} ${config.iconColor} shadow-sm`}>
            <IconComponent className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            {config.title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground font-mono">
            TinkerTrack Electronics Laboratory System
          </p>
        </div>

        {/* Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold text-foreground">
                Sign In to Your Account
              </CardTitle>
              <Badge variant={config.badgeVariant} className="text-[10px] uppercase font-mono">
                {config.badge}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {config.description}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Role Mismatch Alert */}
            {mismatchedRole && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">Role Authorization Mismatch</p>
                    <p className="text-[11px] leading-relaxed">
                      Your credentials belong to the{' '}
                      <span className="font-mono font-bold capitalize">{mismatchedRole.replace('_', ' ')}</span> portal.
                    </p>
                    <Link
                      to={getPortalUrlForRole(mismatchedRole)}
                      className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2 hover:opacity-80 mt-1"
                    >
                      Go to {ROLE_CONFIGS[mismatchedRole].title} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* General Auth Error */}
            {authError && !mismatchedRole && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {/* Email Input */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium">
                  Institutional Email
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                  </div>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="user@university.edu"
                    className="pl-9 text-xs"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p id="email-error" className="text-[11px] text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-xs font-medium">
                    Password
                  </Label>
                  <Link
                    to="/forgot-password"
                    className="text-[11px] text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <Lock className="h-4 w-4" />
                  </div>
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="pl-9 pr-10 text-xs"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p id="password-error" className="text-[11px] text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full text-xs font-medium"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying Credentials...
                  </>
                ) : (
                  <>
                    Sign In to TinkerTrack
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            {/* Secondary Action */}
            {config.secondaryAction && (
              <div className="mt-5 border-t border-border pt-4 text-center text-xs text-muted-foreground">
                {config.secondaryAction.label}{' '}
                <Link to={config.secondaryAction.href} className="font-semibold text-primary hover:underline">
                  {config.secondaryAction.linkText}
                </Link>
              </div>
            )}

            {/* Admin Notice */}
            {config.adminNotice && (
              <div className="mt-5 border-t border-border pt-3 text-center text-[11px] text-muted-foreground">
                {config.adminNotice}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Portal Switcher Link */}
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <Link to="/auth" className="text-primary hover:underline font-medium">
            &larr; Return to All Portals
          </Link>
          <span className="font-mono text-[10px]">RLS Protected</span>
        </div>
      </div>
    </div>
  );
};

export default RoleLoginForm;
