import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, User, BookOpen, Building, Eye, EyeOff, Loader2, Check, ArrowRight } from 'lucide-react';
import { AuthBrandHeader } from '@/components/layout/AuthBrandHeader';
import { useAuth } from '@/hooks/useAuth';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth';
import { AuthShell } from '@/components/layout/AuthShell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const RegisterPage: React.FC = () => {
  const { signUp, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', confirmPassword: '', full_name: '', student_id: '', department: '' },
  });

  const passwordValue = watch('password') || '';
  const hasMinLength = passwordValue.length >= 8;
  const hasUppercase = /[A-Z]/.test(passwordValue);
  const hasNumber = /[0-9]/.test(passwordValue);

  React.useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true });
  }, [isAuthenticated, navigate]);

  const onSubmit = async (values: RegisterFormValues) => {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      const result = await signUp(values);
      if (result.needsEmailConfirmation) {
        navigate('/verify-email', { state: { email: values.email }, replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please check your information.';
      setAuthError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <AuthBrandHeader subtitle="ELECTRONICS LAB · CREATE ACCOUNT" />

      <Card className="rounded-2xl border border-border/60 bg-card/95 shadow-xl backdrop-blur">
        <CardHeader className="pb-4 pt-6">
          <CardTitle className="text-[17px] font-semibold tracking-tight">Create account</CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            Use your institutional email — you&apos;ll verify it before signing in.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {authError && (
            <div role="alert" className="mb-4 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {/* Full Name */}
            <div className="space-y-1.5">
              <Label htmlFor="full_name" className="text-xs font-medium">
                Full name <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="full_name"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  className="h-10 pl-9 text-sm placeholder:text-muted-foreground/55"
                  aria-invalid={Boolean(errors.full_name)}
                  {...register('full_name')}
                />
              </div>
              {errors.full_name && <p className="text-[11px] text-destructive">{errors.full_name.message}</p>}
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-medium">
                Institutional email <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@university.edu"
                  className="h-10 pl-9 text-sm placeholder:text-muted-foreground/55"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="text-[11px] text-destructive">{errors.email.message}</p>}
            </div>

            {/* ID & Department */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="student_id" className="text-xs font-medium">
                  Student / Staff ID <span className="text-[10px] font-normal text-muted-foreground">· optional</span>
                </Label>
                <div className="relative">
                  <BookOpen className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="student_id"
                    placeholder="ID-2026-001"
                    className="h-10 pl-9 font-mono text-sm placeholder:text-muted-foreground/55"
                    {...register('student_id')}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="department" className="text-xs font-medium">
                  Department <span className="text-[10px] font-normal text-muted-foreground">· optional</span>
                </Label>
                <div className="relative">
                  <Building className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="department"
                    placeholder="Electronics Eng."
                    className="h-10 pl-9 text-sm placeholder:text-muted-foreground/55"
                    {...register('department')}
                  />
                </div>
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-medium">
                Password <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="h-10 pl-9 pr-10 text-sm placeholder:text-muted-foreground/55"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby="password-rules"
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
              <div id="password-rules" className="grid grid-cols-3 gap-1 pt-1 text-[10px]">
                <span className={`flex items-center gap-1 ${hasMinLength ? 'font-medium text-emerald-600' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasMinLength ? 'opacity-100' : 'opacity-35'}`} /> 8+ chars
                </span>
                <span className={`flex items-center gap-1 ${hasUppercase ? 'font-medium text-emerald-600' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasUppercase ? 'opacity-100' : 'opacity-35'}`} /> 1 uppercase
                </span>
                <span className={`flex items-center gap-1 ${hasNumber ? 'font-medium text-emerald-600' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasNumber ? 'opacity-100' : 'opacity-35'}`} /> 1 number
                </span>
              </div>
              {errors.password && <p className="text-[11px] text-destructive">{errors.password.message}</p>}
            </div>

            {/* Confirm */}
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword" className="text-xs font-medium">
                Confirm password <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  className="h-10 pl-9 text-sm placeholder:text-muted-foreground/55"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register('confirmPassword')}
                />
              </div>
              {errors.confirmPassword && <p className="text-[11px] text-destructive">{errors.confirmPassword.message}</p>}
            </div>

            <Button type="submit" disabled={isSubmitting} className="h-10 w-full text-sm font-medium">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating account…
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  );
};

export default RegisterPage;
