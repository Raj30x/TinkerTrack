import React from 'react';
import { Menu, Search, LogOut, LogIn, FlaskConical } from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types';

interface HeaderProps { onMenuClick: () => void; }

const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/inventory': 'Inventory',
  '/borrowing': 'Borrowing',
  '/requests': 'Borrowing',
  '/users': 'Users',
  '/reports': 'Reports',
};

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, role, isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const title = TITLES[location.pathname] ?? 'TinkerTrack';

  const handleSignOut = async () => { await signOut(); navigate('/login'); };

  const roleVariant = (r: UserRole) => {
    switch (r) {
      case 'admin': return 'destructive' as const;
      case 'lab_assistant': return 'secondary' as const;
      case 'faculty': return 'outline' as const;
      default: return 'success' as const;
    }
  };

  const initials = (user?.full_name || 'LM').split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[56px] w-full items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-xl supports-[backdrop-filter]:bg-card/70 sm:px-6">
      {/* left */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onMenuClick} className="h-8 w-8 lg:hidden" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </Button>

        {/* Mobile brand */}
        <Link to="/" className="flex items-center gap-2 lg:hidden">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground text-background">
            <FlaskConical className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold tracking-tight">TinkerTrack</span>
        </Link>

        {/* Desktop page title — quiet, editorial */}
        <div className="hidden items-center gap-2 lg:flex">
          <span className="text-sm font-semibold tracking-tight text-foreground">{title}</span>
          <span className="hidden h-3 w-px bg-border sm:block" aria-hidden />
          <span className="hidden text-xs text-muted-foreground sm:block">
            {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </span>
        </div>
      </div>

      {/* right */}
      <div className="flex items-center gap-1">
        <Link to="/inventory" className="hidden h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground sm:inline-flex">
          <Search className="h-3.5 w-3.5" /> Search
        </Link>
        <ThemeToggle variant="header" />

        {isAuthenticated ? (
          <div className="ml-1 flex items-center gap-2 border-l border-border pl-2 sm:pl-3">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-semibold leading-none text-foreground">{user?.full_name || 'Lab Member'}</div>
              <div className="mt-1 flex justify-end">
                <Badge variant={roleVariant(role)} className="px-1.5 py-0 text-[9px] uppercase tracking-wider font-mono">
                  {role.replace('_', ' ')}
                </Badge>
              </div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-[10px] font-bold tracking-wide text-background">
              {initials}
            </div>
            <Button variant="ghost" size="icon" onClick={handleSignOut} className="h-8 w-8 text-muted-foreground hover:text-destructive" title="Sign out" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="ml-1 border-l border-border pl-2 sm:pl-3">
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
