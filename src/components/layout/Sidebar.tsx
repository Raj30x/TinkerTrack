import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Cpu,
  ClipboardList,
  Users,
  FileBarChart,
  FlaskConical,
  Shield,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roleRequirement?: 'admin' | 'staff';
  desc: string;
}

const navItems: NavItem[] = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard, desc: 'Overview' },
  { name: 'Component Inventory', href: '/inventory', icon: Cpu, desc: 'Catalog' },
  { name: 'Borrowing Requests', href: '/borrowing', icon: ClipboardList, desc: 'Requests' },
  { name: 'User Management', href: '/users', icon: Users, roleRequirement: 'admin', desc: 'Directory' },
  { name: 'Reports & Audit', href: '/reports', icon: FileBarChart, roleRequirement: 'staff', desc: 'Audit' },
];

const NavRow: React.FC<{ item: NavItem; onClose?: () => void }> = ({ item, onClose }) => (
  <NavLink
    to={item.href}
    end={item.href === '/'}
    onClick={onClose}
    className={({ isActive }) =>
      cn(
        'group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors',
        isActive
          ? 'bg-foreground text-background shadow-sm'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
      )
    }
  >
    {({ isActive }) => (
      <>
        <span className="flex items-center gap-3">
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', isActive ? 'bg-white/15 text-background' : 'bg-muted text-muted-foreground group-hover:bg-card')}>
            <item.icon className="h-4 w-4 shrink-0" />
          </span>
          <span className="flex flex-col items-start leading-none">
            <span className="text-[13px] font-semibold">{item.name}</span>
            <span className={cn('text-[11px]', isActive ? 'text-white/60' : 'text-muted-foreground/70')}>{item.desc}</span>
          </span>
        </span>
        {item.roleRequirement === 'admin' && (
          <Badge variant="outline" className={cn('hidden text-[9px] uppercase font-mono px-1 py-0 sm:inline-flex', isActive ? 'border-white/20 text-white/70' : 'border-border text-muted-foreground')}>
            <Shield className="mr-0.5 h-2.5 w-2.5 inline" /> Admin
          </Badge>
        )}
        {item.roleRequirement === 'staff' && (
          <Badge variant="outline" className={cn('hidden text-[9px] uppercase font-mono px-1 py-0 sm:inline-flex', isActive ? 'border-white/20 text-white/70' : 'border-border text-muted-foreground')}>
            Staff
          </Badge>
        )}
      </>
    )}
  </NavLink>
);

interface SidebarProps { isOpen?: boolean; onClose?: () => void; }

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { isAdmin, isStaff, signOut, isAuthenticated, user, role } = useAuth();
  const filtered = navItems.filter((i) => {
    if (i.roleRequirement === 'admin') return isAdmin;
    if (i.roleRequirement === 'staff') return isStaff;
    return true;
  });

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden" onClick={onClose} aria-hidden />}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-border bg-card transition-transform duration-200 ease-out lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand — quiet, editorial */}
        <div className="flex h-[56px] items-center gap-3 border-b border-border px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background">
            <FlaskConical className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[14px] font-bold tracking-tight text-foreground">TinkerTrack</span>
              <span className="rounded bg-muted px-1 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-muted-foreground">LAB</span>
            </div>
            <p className="font-mono text-[11px] leading-none text-muted-foreground">Electronics Inventory</p>
          </div>
          <span className="ml-auto hidden h-6 w-6 items-center justify-center rounded-full bg-muted text-muted-foreground lg:flex">
            <Sparkles className="h-3 w-3" />
          </span>
        </div>

        <div className="px-4 py-3">
          <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Workspace</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {filtered.map((item) => <NavRow key={item.href} item={item} onClose={onClose} />)}
        </nav>

        {/* User strip */}
        {isAuthenticated && user && (
          <div className="mx-3 mb-3 rounded-xl border border-border bg-muted/40 p-3">
            <p className="truncate text-xs font-semibold text-foreground">{user.full_name || 'Lab Member'}</p>
            <p className="truncate font-mono text-[11px] capitalize text-muted-foreground">{role.replace('_', ' ')}</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => signOut()}
              className="mt-2 h-7 w-full justify-start rounded-lg px-2 text-xs text-muted-foreground hover:text-destructive"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
        )}

        <div className="border-t border-border px-4 py-3">
          <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
            <span>TinkerTrack</span>
            <a href="https://github.com/Raj30x/TinkerTrack" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">v0.1.0</a>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
