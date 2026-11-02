import React from 'react';
import { Menu, Search, LogOut, LogIn, Bell } from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

interface HeaderProps { onMenuClick: () => void; }

const TITLES: Record<string, { label: string; sub: string }> = {
  '/': { label: 'Dashboard', sub: 'Your workspace overview' },
  '/inventory': { label: 'Inventory', sub: 'Component catalog & stock' },
  '/borrowing': { label: 'Borrowing', sub: 'Requests & loan management' },
  '/users': { label: 'Users', sub: 'Accounts & role management' },
  '/reports': { label: 'Reports', sub: 'Analytics & audit log' },
};

const ROLE_BADGE: Record<string, string> = {
  admin:         'bg-rose-500   text-white',
  lab_assistant: 'bg-amber-500  text-white',
  faculty:       'bg-violet-500 text-white',
  student:       'bg-blue-500   text-white',
};

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, profile, role, isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const page = TITLES[location.pathname] ?? { label: 'TinkerTrack', sub: 'Lab management' };
  const handleSignOut = async () => { await signOut(); navigate('/login'); };

  const displayName = user?.full_name || profile?.full_name || 'Lab Member';
  const initials = displayName.split(' ').map((s: string) => s[0]).join('').slice(0, 2).toUpperCase();
  const rolePill = ROLE_BADGE[role as UserRole] ?? ROLE_BADGE.student;
  const roleLabel = (role as string).replace(/_/g, ' ');

  return (
    <header className="sticky top-0 z-30 flex h-[60px] w-full items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-xl sm:px-6">
      {/* Hamburger (mobile) */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onMenuClick}
        className="h-9 w-9 shrink-0 rounded-xl lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Mobile brand logo */}
      <Link to="/" className="flex items-center lg:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 p-1 ring-1 ring-border">
          <img src="/favicon.svg" alt="TinkerTrack Logo" className="h-full w-full object-contain" />
        </div>
      </Link>

      {/* Search bar — center/left prominence matching reference */}
      <Link
        to="/inventory"
        className="flex flex-1 max-w-[360px] h-9 items-center gap-2 rounded-full border border-border bg-muted/60 px-4 text-[12px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1">Search catalog...</span>
        <span className="rounded bg-background px-1.5 font-mono text-[10px] text-muted-foreground/60">⌘K</span>
      </Link>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Right group */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Theme toggle */}
        <ThemeToggle variant="header" />

        {/* Bell */}
        <button
          type="button"
          className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-accent-foreground"
          aria-label="Notifications"
        >
          <Bell className="h-4.5 w-4.5" style={{ width: '18px', height: '18px' }} />
        </button>

        {/* User */}
        {isAuthenticated ? (
          <div className="flex items-center gap-2 border-l border-border pl-2 sm:pl-3">
            <div className="hidden flex-col items-end text-right sm:flex">
              <p className="text-[12px] font-semibold leading-none text-foreground">{displayName}</p>
              <span className={cn('mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold capitalize', rolePill)}>
                {roleLabel}
              </span>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-[11px] font-bold tracking-wide text-primary-foreground shadow-sm">
              {initials}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="hidden h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive sm:flex"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="border-l border-border pl-3">
            <Button asChild variant="outline" size="sm" className="h-8 rounded-full text-xs">
              <Link to="/login"><LogIn className="mr-1.5 h-3.5 w-3.5" />Sign in</Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
