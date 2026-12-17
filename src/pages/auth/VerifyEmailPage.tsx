import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AccountLayout } from '@/features/auth/AccountLayout';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

function useVerifyEmailParams(): string {
  const location = useLocation();
  const stateEmail = (location.state as { email?: string } | null)?.email;
  if (stateEmail) return stateEmail;
  const sp = new URLSearchParams(location.search);
  return sp.get('email') ?? '';
}

export const VerifyEmailPage: React.FC = () => {
  const email = useVerifyEmailParams();
  const { resendVerification } = useAuth();
  const [isResending, setIsResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleResend = async () => {
    if (!email) {
      setResendError('No email found. Please register again or sign in.');
      return;
    }
    setResendError(null);
    setResendSuccess(false);
    setIsResending(true);
    try {
      await resendVerification(email);
      setResendSuccess(true);
      setCooldown(30);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not resend confirmation email.';
      setResendError(msg);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AccountLayout title="Check your email" description={email
      ? <>Open the confirmation link sent to <strong className="text-foreground">{email}</strong> to verify your student account.</>
      : 'Open the confirmation link in your registration email. If you already verified your account, you can sign in.'}>
      {email && (
        <div className="mb-5 space-y-4">
          <p className="text-sm text-muted-foreground">If you can’t find the message, check your spam folder before requesting another link.</p>
          {resendSuccess && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Confirmation email resent.</p>}
          {resendError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{resendError}</p>}
          <Button variant="outline" size="action" onClick={handleResend} disabled={isResending || cooldown > 0}>
            {isResending ? 'Sending…' : cooldown > 0 ? 'Resend in ' + cooldown + 's' : 'Resend confirmation email'}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-5 border-t pt-5">
        <Button asChild size="action"><Link to="/login">Back to sign in</Link></Button>
        <Link className="text-sm font-medium hover:underline" to="/register/student">Use a different email</Link>
      </div>
    </AccountLayout>
  );
};

export default VerifyEmailPage;
