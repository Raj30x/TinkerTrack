import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  Mail,
  User,
  BookOpen,
  Building,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Check,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { studentRegisterSchema, type StudentRegisterFormValues } from '@/schemas/auth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

export const StudentRegisterPage: React.FC = () => {
  const { signUp, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isRegistered, setIsRegistered] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<StudentRegisterFormValues>({
    resolver: zodResolver(studentRegisterSchema),
    defaultValues: {
      email: '',
      password: '',
      confirmPassword: '',
      full_name: '',
      student_id: '',
      department: '',
    },
  });

  const passwordValue = watch('password') || '';
  const hasMinLength = passwordValue.length >= 8;
  const hasUppercase = /[A-Z]/.test(passwordValue);
  const hasNumber = /[0-9]/.test(passwordValue);

  // Redirect if already authenticated
  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/inventory', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const onSubmit = async (values: StudentRegisterFormValues) => {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await signUp(values);
      setIsRegistered(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please check your information.';
      setAuthError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRegistered) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-6">
          <Card className="border-border bg-card shadow-sm text-center">
            <CardHeader className="pb-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary mb-2">
                <Check className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold text-foreground">
                Student Account Registered
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Your institutional student profile has been created with Student Tier borrowing privileges.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                You can now log in using your institutional email credentials at the Student Portal to browse lab components and request item loans.
              </p>
              <Button asChild className="w-full text-xs font-medium">
                <Link to="/login/student">
                  Proceed to Student Login
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-6">
        {/* Branding Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            Student Account Registration
          </h1>
          <p className="mt-1 text-xs text-muted-foreground font-mono">
            TinkerTrack Electronics Laboratory
          </p>
        </div>

        {/* Registration Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold text-foreground">
                Register as Student
              </CardTitle>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                Student Tier
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Register for institutional borrowing privileges and lab component tracking access.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Role Notice Banner */}
            <div className="mb-4 flex items-start gap-2.5 rounded-md border border-primary/20 bg-primary/5 p-3 text-xs text-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-semibold text-primary">Default Role Assignment:</span>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  All self-registrations strictly receive Student privileges. Administrative or assistant roles must be granted by a lab administrator.
                </p>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {/* Full Name */}
              <div className="space-y-1.5">
                <Label htmlFor="full_name" className="text-xs font-medium">
                  Full Name <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <User className="h-4 w-4" />
                  </div>
                  <Input
                    id="full_name"
                    type="text"
                    autoComplete="name"
                    placeholder="Ada Lovelace"
                    className="pl-9 text-xs"
                    aria-invalid={Boolean(errors.full_name)}
                    aria-describedby={errors.full_name ? 'name-error' : undefined}
                    {...register('full_name')}
                  />
                </div>
                {errors.full_name && (
                  <p id="name-error" className="text-[11px] text-destructive">
                    {errors.full_name.message}
                  </p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium">
                  Institutional Email <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                  </div>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="student@university.edu"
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

              {/* Student ID & Department */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="student_id" className="text-xs font-medium">
                    Student ID
                  </Label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                      <BookOpen className="h-4 w-4" />
                    </div>
                    <Input
                      id="student_id"
                      type="text"
                      placeholder="STU-2026-001"
                      className="pl-9 text-xs"
                      aria-invalid={Boolean(errors.student_id)}
                      {...register('student_id')}
                    />
                  </div>
                  {errors.student_id && (
                    <p className="text-[11px] text-destructive">{errors.student_id.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="department" className="text-xs font-medium">
                    Department
                  </Label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                      <Building className="h-4 w-4" />
                    </div>
                    <Input
                      id="department"
                      type="text"
                      placeholder="ECE"
                      className="pl-9 text-xs"
                      aria-invalid={Boolean(errors.department)}
                      {...register('department')}
                    />
                  </div>
                  {errors.department && (
                    <p className="text-[11px] text-destructive">{errors.department.message}</p>
                  )}
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-medium">
                  Password <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <Lock className="h-4 w-4" />
                  </div>
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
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

                {/* Password Strength Checklist */}
                <div className="mt-2 space-y-1 rounded-md bg-muted/50 p-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <div className={`h-1.5 w-1.5 rounded-full ${hasMinLength ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                    <span className={hasMinLength ? 'text-foreground' : ''}>At least 8 characters</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className={`h-1.5 w-1.5 rounded-full ${hasUppercase ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                    <span className={hasUppercase ? 'text-foreground' : ''}>At least one uppercase letter</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className={`h-1.5 w-1.5 rounded-full ${hasNumber ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                    <span className={hasNumber ? 'text-foreground' : ''}>At least one number</span>
                  </div>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword" className="text-xs font-medium">
                  Confirm Password <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <Lock className="h-4 w-4" />
                  </div>
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="pl-9 text-xs"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
                    {...register('confirmPassword')}
                  />
                </div>
                {errors.confirmPassword && (
                  <p id="confirm-error" className="text-[11px] text-destructive">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full text-xs font-medium mt-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Registering Student Account...
                  </>
                ) : (
                  <>
                    Create Student Account
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-5 border-t border-border pt-4 text-center text-xs text-muted-foreground">
              Already have an account?{' '}
              <Link to="/login/student" className="font-semibold text-primary hover:underline">
                Student Sign In
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Return to Portals Link */}
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <Link to="/auth" className="text-primary hover:underline font-medium">
            &larr; Return to All Portals
          </Link>
          <span className="font-mono text-[10px]">Student Self-Registration</span>
        </div>
      </div>
    </div>
  );
};

export default StudentRegisterPage;
