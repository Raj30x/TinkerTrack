import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/schemas/auth';
import type { UserRole } from '@/types';
import { AccountField, AccountLayout, AccountSubmit } from './AccountLayout';
import { portals, signInLinks } from './portals';

const linkStyle = 'font-semibold text-indigo-700 hover:underline dark:text-indigo-300';

export function RoleLoginForm({ targetRole }: { targetRole: Exclude<UserRole, 'member'> }) {
  const { signIn, isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const portal = portals[targetRole];
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated && (role === targetRole || (targetRole === 'faculty' && role === 'member'))) return <Navigate to="/" replace />;

  async function onSubmit(values: LoginFormValues) {
    try {
      await signIn(values, targetRole);
      navigate('/', { replace: true });
    } catch (err) {
      setError('root', { message: err instanceof Error ? err.message : 'Invalid email or password.' });
    }
  }

  const message = errors.root?.message;
  const suggested = message?.includes('Role Mismatch') && Object.values(portals).find(
    p => message.includes(p.name + ' Portal')
  );

  return (
    <AccountLayout active={portal.name} links={signInLinks}
      title={portal.name + ' Portal'}
      description={portal.description}>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <AccountField field={register('email')} label="Email address"
          type="email" autoComplete="username" error={errors.email?.message} />
        <AccountField field={register('password')} label="Password" type="password"
          autoComplete="current-password" error={errors.password?.message}
          labelAction={<Link to="/forgot-password" className={'text-sm ' + linkStyle}>Forgot password?</Link>} />
        <AccountSubmit busy={isSubmitting} busyLabel="Signing in…" error={suggested ? (
          <>
            <strong>Wrong portal.</strong> Your account uses the {suggested.name} Portal.{' '}
            <Link to={suggested.login} className="font-semibold underline">Go to {suggested.name} Portal</Link>
          </>
        ) : message}>Sign in</AccountSubmit>
      </form>
      {portal.access && (
        <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
          {portal.prompt}{' '}
          <Link className={linkStyle} to={portal.access}>
            {targetRole === 'student' ? 'Register student account' : targetRole === 'faculty' ? 'Register faculty account' : 'Submit access request'}
          </Link>
        </p>
      )}
    </AccountLayout>
  );
}

export default RoleLoginForm;
