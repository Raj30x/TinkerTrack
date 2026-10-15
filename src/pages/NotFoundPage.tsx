import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
      <div className="rounded-full bg-muted/60 p-4 text-muted-foreground ring-8 ring-muted/20">
        <AlertTriangle className="h-8 w-8 text-amber-600" />
      </div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground">
        404 — Page Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The requested laboratory route or component resource does not exist in the TinkerTrack system.
      </p>
      <div className="mt-6">
        <Button asChild size="sm">
          <Link to="/" className="flex items-center gap-1.5">
            <Home className="h-4 w-4" /> Return to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFoundPage;
