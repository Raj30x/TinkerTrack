import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  redirectTo?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
  redirectTo = '/login',
}) => {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        data-testid="auth-loading-state"
        className="flex min-h-[60vh] flex-col items-center justify-center gap-3"
      >
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground font-mono">
          Verifying laboratory authorization credentials...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-12 px-4">
        <Card className="border-border bg-card">
          <CardHeader className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg font-semibold text-foreground">
              Restricted Laboratory Access
            </CardTitle>
            <CardDescription>
              Your active account credentials do not satisfy the authorization requirements for this section.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            <div className="rounded-md border border-border bg-muted/40 p-4 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Your Assigned Role:</span>
                <Badge variant="outline" className="font-mono uppercase">{role}</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Required Authorization:</span>
                <div className="flex gap-1">
                  {allowedRoles.map((r) => (
                    <Badge key={r} variant="secondary" className="font-mono text-[10px] uppercase">
                      {r}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              If you require access to this module, please submit a role modification request to a Laboratory Administrator.
            </p>

            <div className="flex justify-center pt-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Return to Lab Overview
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
