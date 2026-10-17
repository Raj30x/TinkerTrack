import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, ArrowLeft, RefreshCw, Loader2, ShieldCheck, Inbox } from 'lucide-react';
import { AuthBrandHeader } from '@/components/layout/AuthBrandHeader';
import { useAuth } from '@/hooks/useAuth';
import { AuthShell } from '@/components/layout/AuthShell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
  const navigate = useNavigate();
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
    <AuthShell>
      <AuthBrandHeader subtitle="ELECTRONICS LAB · INVENTORY & TRACKING" />

      <Card className="rounded-2xl border border-border/60 bg-card/95 shadow-xl backdrop-blur">
        <CardHeader className="pb-3 pt-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/15">
            <Mail className="h-6 w-6" />
          </div>
          <CardTitle className="mt-3 text-[17px] font-semibold">Check your email</CardTitle>
          <CardDescription className="mx-auto max-w-[32ch] text-xs leading-relaxed">
            We sent a confirmation link to your institutional inbox. Open it to verify your account and continue to sign in.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pb-6">
          {email ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs">
              <Inbox className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate font-mono font-medium text-foreground">{email}</span>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
              No email address found for this session. Try creating your account again or contact lab support.
            </div>
          )}

          <div className="rounded-lg border border-border/60 bg-background px-3 py-3 text-xs leading-relaxed text-muted-foreground">
            <p className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Supabase email confirmation is enabled — your account stays inactive until you click the link in the email. Check <span className="font-medium text-foreground">Spam / Promotions</span> if you don&apos;t see it within a minute.
              </span>
            </p>
          </div>

          {resendSuccess && (
            <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
              Confirmation email resent — please check your inbox.
            </div>
          )}
          {resendError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {resendError}
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <Button
              onClick={handleResend}
              disabled={isResending || cooldown > 0 || !email}
              className="w-full text-xs font-medium"
            >
              {isResending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending…
                </>
              ) : cooldown > 0 ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Resend available in {cooldown}s
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Resend confirmation email
                </>
              )}
            </Button>

            <Button asChild variant="outline" className="w-full text-xs">
              <Link to="/login">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to sign in
              </Link>
            </Button>

            <button
              type="button"
              onClick={() => navigate('/register')}
              className="pt-1 text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Used the wrong email? <span className="font-medium text-primary">Create account again</span>
            </button>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
};

export default VerifyEmailPage;
