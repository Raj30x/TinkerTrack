import React from 'react';
import { Menu, Search, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBadge } from './StatusBadge';
import { useAuth } from '@/hooks/useAuth';

interface TopHeaderProps {
  onMenuClick: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onMenuClick }) => {
  const { user, role } = useAuth();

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

        {/* Institutional search shortcut */}
        <div className="relative hidden md:block">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search SKU, component name, or request number..."
            className="h-9 w-64 rounded-md border border-input bg-background pl-9 pr-4 text-xs transition-all placeholder:text-muted-foreground focus:w-80 focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Active user badge & role */}
        <div className="flex items-center gap-2.5 border-l border-border pl-3 sm:pl-4">
          <div className="hidden text-right sm:block">
            <div className="text-xs font-semibold text-foreground">
              {user?.full_name || 'Lab User'}
            </div>
            <div className="text-[11px] text-muted-foreground font-mono">
              {user?.department || 'Department of ECE'}
            </div>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
            <User className="h-4 w-4" />
          </div>
          <StatusBadge status={role} type="role" className="hidden sm:inline-flex" />
        </div>
      </div>
    </header>
  );
};
