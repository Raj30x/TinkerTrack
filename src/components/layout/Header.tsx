import React from 'react';
import { Menu, ShieldCheck, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';

interface HeaderProps {
  onMenuClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, role, isConfigured } = useAuth();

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

        {/* User profile section */}
        <div className="flex items-center gap-2.5 border-l border-border pl-3 sm:pl-4">
          <div className="hidden text-right sm:block">
            <div className="text-xs font-semibold text-foreground">
              {user?.full_name || 'Lab Member'}
            </div>
            <div className="text-[10px] uppercase font-mono tracking-wider text-muted-foreground">
              {role}
            </div>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
            <User className="h-4 w-4" />
          </div>
        </div>
      </div>
    </header>
  );
};
