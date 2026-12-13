import { lazy, Suspense } from 'react';
import { useMatch } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from './AppLayout';

const LandingPage = lazy(() => import('@/features/landing/LandingPage'));

export function RootLayout() {
  const home = useMatch('/');
  const { isAuthenticated, isLoading } = useAuth();

  if (home && !isLoading && !isAuthenticated) {
    return <Suspense fallback={<p role="status">Loading TinkerTrack…</p>}><LandingPage /></Suspense>;
  }

  return <ProtectedRoute><AppLayout /></ProtectedRoute>;
}
