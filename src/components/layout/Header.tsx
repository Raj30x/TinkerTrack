import React from 'react';
import { Menu, ShieldCheck, User, LogOut, LogIn } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types';

interface HeaderProps {
  onMenuClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, role, isAuthenticated, isConfigured, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const getRoleBadgeVariant = (userRole: UserRole) => {
    switch (userRole) {
      case 'admin':
        return 'destructive';
      case 'lab_assistant':
        return 'secondary';
      case 'faculty':
        return 'outline';
      case 'student':
      default:
        return 'success';
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/75 sm:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          className="lg:hidden"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>Institutional Electronics Lab System</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Backend status indicator */}
        <div className="hidden md:flex items-center">
          {isConfigured ? (
            <Badge variant="success" className="text-[11px] font-normal">
              Cloud Ready
            </Badge>
          ) : (
            <Badge variant="warning" className="text-[11px] font-normal">
              Awaiting Supabase Keys
            </Badge>
          )}
        </div>

        {/* User profile / Auth section */}
        {isAuthenticated ? (
          <div className="flex items-center gap-2.5 border-l border-border pl-3 sm:pl-4">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-semibold text-foreground">
                {user?.full_name || 'Lab Member'}
              </div>
              <div className="flex justify-end">
                <Badge
                  variant={getRoleBadgeVariant(role)}
                  className="mt-0.5 text-[9px] uppercase font-mono tracking-wider px-1.5 py-0"
                >
                  {role.replace('_', ' ')}
                </Badge>
              </div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="h-4 w-4" />
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              className="text-muted-foreground hover:text-destructive h-8 w-8 ml-1"
              title="Sign Out of Laboratory System"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 border-l border-border pl-3 sm:pl-4">
            <Button asChild variant="outline" size="sm" className="text-xs">
              <Link to="/login">
                <LogIn className="mr-1.5 h-3.5 w-3.5" />
                Sign In
              </Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
