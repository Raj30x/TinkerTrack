import { lazy, Suspense } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AccountLayout } from '@/features/auth/AccountLayout';
import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from './AppLayout';

const LandingPage = lazy(() => import('@/features/landing/LandingPage'));

export function RootLayout() {
  const home = useMatch('/');
  const { isAuthenticated, isLoading, role } = useAuth();

  if (home && !isLoading && !isAuthenticated) {
    return <Suspense fallback={<p role="status">Loading TinkerTrack…</p>}><LandingPage /></Suspense>;
  }

  return <ProtectedRoute>{role === 'member' ? <MemberWorkspace /> : <AppLayout />}</ProtectedRoute>;
}

function MemberWorkspace() {
  const { refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <AccountLayout title="Faculty access review"
      description="You’re signed in as a member. Faculty access is available once a lab administrator approves your request.">
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void refreshProfile()}>Check access</Button>
        <Button variant="outline" onClick={async () => {
          await signOut();
          navigate('/login/faculty', { replace: true });
        }}>Sign out</Button>
      </div>
    </AccountLayout>
  );
}
