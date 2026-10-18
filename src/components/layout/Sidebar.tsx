import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Cpu,
  ClipboardList,
  Users,
  FileBarChart,
  FlaskConical,
  Database,
  ExternalLink,
  Shield,
  LogOut,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roleRequirement?: 'admin' | 'staff';
}

const navItems: NavItem[] = [
  {
    name: 'Dashboard',
    href: '/',
    icon: LayoutDashboard,
  },
  {
    name: 'Component Inventory',
    href: '/inventory',
    icon: Cpu,
  },
  {
    name: 'Borrowing Requests',
    href: '/borrowing',
    icon: ClipboardList,
  },
  {
    name: 'User Management',
    href: '/users',
    icon: Users,
    roleRequirement: 'admin',
  },
  {
    name: 'Reports & Audit',
    href: '/reports',
    icon: FileBarChart,
    roleRequirement: 'staff',
  },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { isAuthenticated, isAdmin, isStaff, signOut } = useAuth();

  const filteredNavItems = navItems.filter((item) => {
    if (item.roleRequirement === 'admin') return isAdmin;
    if (item.roleRequirement === 'staff') return isStaff;
    return true;
  });

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 ease-in-out lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Institutional branding header */}
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-foreground">
                TinkerTrack
              </span>
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                LAB
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              Electronics Inventory
            </p>
          </div>
        </div>

        {/* Database connectivity status */}
        <div className="border-b border-border bg-muted/40 px-4 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <Database className="h-3.5 w-3.5" />
              Backend
            </span>
            {isSupabaseConfigured ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Supabase Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Config Required
              </span>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Core Modules
          </div>
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )
              }
            >
              <div className="flex items-center gap-3">
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.name}</span>
              </div>
              {item.roleRequirement === 'admin' && (
                <Badge
                  variant="outline"
                  className="text-[9px] uppercase font-mono px-1 py-0 border-border text-muted-foreground"
                >
                  <Shield className="mr-0.5 h-2.5 w-2.5 inline" /> Admin
                </Badge>
              )}
              {item.roleRequirement === 'staff' && (
                <Badge
                  variant="outline"
                  className="text-[9px] uppercase font-mono px-1 py-0 border-border text-muted-foreground"
                >
                  Staff
                </Badge>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer — theme + auth + meta */}
        <div className="border-t border-border bg-muted/20 p-3.5 space-y-2">
          <ThemeToggle variant="sidebar" />
          {isAuthenticated && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => signOut()}
              className="w-full justify-start text-xs text-muted-foreground hover:text-destructive"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Sign Out
            </Button>
          )}
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>TinkerTrack v0.1.0</span>
            <a
              href="https://github.com/Raj30x/TinkerTrack"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 transition-colors hover:text-foreground"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
