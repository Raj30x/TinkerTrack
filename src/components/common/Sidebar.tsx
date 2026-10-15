import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Cpu,
  ClipboardList,
  History,
  ShieldCheck,
  FlaskConical,
  Database,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  adminOnly?: boolean;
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
    name: 'Borrow Requests',
    href: '/requests',
    icon: ClipboardList,
  },
  {
    name: 'Transactions & Audit',
    href: '/transactions',
    icon: History,
  },
];

export const Sidebar: React.FC<{ isOpen?: boolean; onClose?: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const { role, isConfigured, switchDemoRole } = useAuth();

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 ease-in-out lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand header */}
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-foreground">
                TinkerTrack
              </span>
              <span className="rounded bg-primary/10 px-1.5 py-0.2 text-[10px] font-semibold text-primary">
                LAB
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              Electronics Inventory
            </p>
          </div>
        </div>

        {/* Database Connection Status Banner */}
        <div className="border-b border-border bg-muted/40 px-4 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <Database className="h-3.5 w-3.5" />
              Database
            </span>
            {isConfigured ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Supabase Live
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400" title="Connected to local in-memory fallback. Add Supabase keys to .env to connect live instance.">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Local Foundation
              </span>
            )}
          </div>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Core Operations
          </div>
          {navItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        {/* Role Persona Switcher for Development & Testing */}
        <div className="border-t border-border p-3 bg-muted/20">
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active Persona
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">
              Dev Mode
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 text-xs">
            <button
              type="button"
              onClick={() => switchDemoRole('admin')}
              className={cn(
                'rounded px-1.5 py-1 text-center font-medium transition-colors',
                role === 'admin'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/80 text-muted-foreground hover:bg-muted'
              )}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => switchDemoRole('lab_assistant')}
              className={cn(
                'rounded px-1.5 py-1 text-center font-medium transition-colors',
                role === 'lab_assistant'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/80 text-muted-foreground hover:bg-muted'
              )}
            >
              Assistant
            </button>
            <button
              type="button"
              onClick={() => switchDemoRole('student')}
              className={cn(
                'rounded px-1.5 py-1 text-center font-medium transition-colors',
                role === 'student'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/80 text-muted-foreground hover:bg-muted'
              )}
            >
              Student
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 px-1">
            <span className="text-[10px] text-muted-foreground">v0.1.0 Foundation</span>
            <a
              href="https://github.com/Raj30x/TinkerTrack"
              target="_blank"
              rel="noreferrer"
              className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-0.5"
            >
              Repo <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      </aside>
    </>
  );
};
