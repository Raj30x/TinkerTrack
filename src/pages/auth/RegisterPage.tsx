import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth';
import { AccountField, AccountLayout, AccountSubmit } from '@/features/auth/AccountLayout';
import { Button } from '@/components/ui/button';

export function RegisterPage({ studentPortal = false }: { studentPortal?: boolean }) {
  const { signUp, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [registered, setRegistered] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { password: '' },
  });
  const password = watch('password');
  const login = studentPortal ? '/login/student' : '/login';

  if (isAuthenticated) return <Navigate to="/" replace />;
  if (registered) return (
    <AccountLayout title="Student Account Registered" description="Sign in to view the lab inventory and request components.">
      <Button asChild size="action"><Link to={login}>Go to Student Sign In</Link></Button>
    </AccountLayout>
  );

  async function submit(values: RegisterFormValues) {
    setError('');
    try {
      const result = await signUp(values);
      if (result.needsEmailConfirmation) {
        navigate('/verify-email', { replace: true, state: { email: values.email } });
      } else {
        setRegistered(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account. Please try again.');
    }
  }

  const requirements = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: '1 uppercase letter', met: /[A-Z]/.test(password) },
    { label: '1 number', met: /[0-9]/.test(password) },
  ];

  return (
    <AccountLayout active="Student" login={login}
      title={studentPortal ? 'Student Account Registration' : 'Create account'}
      description="Students from all departments can register to borrow components from the AICTE IDEA Lab.">
      <form noValidate onSubmit={handleSubmit(submit)} className="space-y-5">
        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="sr-only">Student details</legend>
          <AccountField field={register('full_name')} label="Full name" autoComplete="name" error={errors.full_name?.message} />
          <AccountField field={register('email')} label="Email address" autoComplete="email" type="email" error={errors.email?.message} />
          <AccountField field={register('student_id')} label="Student ID" optional error={errors.student_id?.message} />
          <AccountField field={register('department')} label="Department" optional error={errors.department?.message} />
        </fieldset>
        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4 border-t pt-5 sm:grid-cols-2">
          <legend className="sr-only">Account security</legend>
          <AccountField field={register('password')} label="Password" autoComplete="new-password" type="password" hintId="requirements" error={errors.password?.message} />
          <AccountField field={register('confirmPassword')} label="Confirm password" autoComplete="new-password" type="password" error={errors.confirmPassword?.message} />
          <ul id="requirements" className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] sm:col-span-2">
            {requirements.map(({ label, met }) => (
              <li key={label} className={'flex items-center gap-1.5 ' + (met ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground')}>
                {met ? <Check size={15} aria-hidden /> : <span className="mx-1 h-2 w-2 rounded-full border border-current" />}
                <span className="sr-only">{met ? 'Met' : 'Required'}</span>{label}
              </li>
            ))}
          </ul>
        </fieldset>
        <AccountSubmit busy={isSubmitting} error={error}>Create account</AccountSubmit>
      </form>
    </AccountLayout>
  );
}

export default RegisterPage;
