import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import board from './missing-board.svg';

export function NotFoundPage() {
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = '404 | Page not found | TinkerTrack';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.append(robots);
    return () => {
      document.title = previousTitle;
      robots.remove();
    };
  }, []);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-gradient-to-br from-background via-background to-primary/10 text-foreground">
      <header className="border-b border-border/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 sm:px-10">
          <Link className="flex items-center gap-2 font-display text-xl font-bold tracking-tight" to="/">
            <img src="/favicon.svg" width="36" height="36" alt="" /> TinkerTrack
          </Link>
          <ThemeToggle className="!h-11 !w-11 rounded-full border bg-card" />
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-6 px-6 py-10 sm:px-10 md:grid-cols-[.9fr_1.1fr]">
        <div className="mx-auto w-full max-w-md md:mx-0">
          <p className="flex items-center gap-2 font-mono text-sm font-semibold uppercase tracking-widest text-primary">
            <span className="h-px w-8 bg-current" /> Error 404
          </p>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight lg:text-6xl">
            Page not found
          </h1>
          <p className="mt-4 max-w-sm leading-7 text-muted-foreground">
            This link may be outdated. Check the address or head back to TinkerTrack.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="action" className="px-5 dark:bg-indigo-600 dark:hover:bg-indigo-700">
              <Link to="/" replace>
                {isAuthenticated ? 'Back to dashboard' : 'Back to home'}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Button>
            {!isLoading && (
              <Button asChild variant="outline" size="action" className="bg-card px-5">
                <Link to={isAuthenticated ? '/inventory' : '/login'} replace>
                  {isAuthenticated ? 'View inventory' : 'Log in'}
                </Link>
              </Button>
            )}
          </div>
        </div>
        <div className="relative order-first mx-auto w-full max-w-[min(23rem,45vh)] md:order-last md:max-w-none" aria-hidden="true">
          <div className="absolute inset-0 [background-image:radial-gradient(hsl(var(--primary)/.28)_1px,transparent_1px)] [background-size:17px_17px] [mask-image:radial-gradient(ellipse,black_45%,transparent_75%)]" />
          <img src={board} alt="" width="540" height="400" className="relative w-full" />
        </div>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-2 border-t px-6 py-5 text-xs text-muted-foreground sm:px-10">
        <span>Electronics and Computer Engineering Lab</span>
        <span>Developed by Team R2Duo</span>
      </footer>
    </div>
  );
}

export default NotFoundPage;
