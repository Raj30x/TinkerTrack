import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Cpu,
  ClipboardList,
  Users,
  FileBarChart,
  LogOut,
  Inbox,
  PackageSearch,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, QueryClientContext, QueryClient } from '@tanstack/react-query';
import { borrowingService } from '@/services/borrowing';

const fallbackQueryClient = new QueryClient();

// ── Types ─────────────────────────────────────────────────────────────────
interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roleRequirement?: 'admin' | 'staff';
}

interface QuickLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | null;
}

// ── Nav config ────────────────────────────────────────────────────────────
const navItems: NavItem[] = [
  { name: 'Dashboard',           href: '/',          icon: LayoutDashboard },
  { name: 'Component Inventory', href: '/inventory', icon: Cpu },
  { name: 'Borrowing Requests',  href: '/borrowing', icon: ClipboardList },
  { name: 'User Management',     href: '/users',     icon: Users,        roleRequirement: 'admin' },
  { name: 'Reports & Audit',     href: '/reports',   icon: FileBarChart, roleRequirement: 'staff' },
];

// ── Reusable NavRow ───────────────────────────────────────────────────────
const NavRow: React.FC<{ item: NavItem; onClose?: () => void }> = ({ item, onClose }) => (
  <NavLink
    to={item.href}
    end={item.href === '/'}
    onClick={onClose}
    className={({ isActive }) =>
      cn(
        'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
        isActive
          ? 'bg-white text-primary shadow-lg shadow-primary/20'
          : 'text-white/60 hover:bg-white/10 hover:text-white'
      )
    }
  >
    {({ isActive }) => (
      <>
        <span className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-150',
          isActive
            ? 'bg-primary/10 text-primary'
            : 'bg-white/10 text-white/70 group-hover:bg-white/15 group-hover:text-white'
        )}>
          <item.icon className="h-4 w-4" />
        </span>

        <span className={cn('flex-1 leading-tight', isActive ? 'font-semibold text-primary' : '')}>
          {item.name}
        </span>

        {isActive && (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-primary/50" />
        )}
      </>
    )}
  </NavLink>
);

// ── Main Sidebar ──────────────────────────────────────────────────────────
interface SidebarProps { isOpen?: boolean; onClose?: () => void; }

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { isAdmin, isStaff, signOut, isAuthenticated, user, profile, role } = useAuth();

  const filtered = navItems.filter((i) => {
    if (i.roleRequirement === 'admin') return isAdmin;
    if (i.roleRequirement === 'staff') return isStaff;
    return true;
  });

  // Pending loan count for badge
  const hasQueryClient = Boolean(React.useContext(QueryClientContext));
  const loanQueueQ = useQuery(
    {
      queryKey: ['sidebar-loan-queue'],
      queryFn: () => borrowingService.fetchBorrowRequests({ page: 1, pageSize: 1, statusFilter: 'pending' }),
      enabled: isStaff && hasQueryClient,
      staleTime: 30_000,
    },
    React.useContext(QueryClientContext) ?? fallbackQueryClient
  );
  const pendingCount = isStaff ? (loanQueueQ.data?.count ?? 0) : 0;

  const displayName = user?.full_name || profile?.full_name || 'Lab Member';
  const initials = displayName.split(' ').map((s: string) => s[0]).join('').slice(0, 2).toUpperCase();

  const roleLabel = role === 'lab_assistant' ? 'Lab Assistant'
    : role === 'admin' ? 'Administrator'
    : role === 'faculty' ? 'Faculty'
    : 'Student';

  const quickLinks: QuickLink[] = isStaff
    ? [
        { label: 'Loan Queue',     href: '/borrowing', icon: Inbox,         badge: pendingCount },
        { label: 'Receive Stock',  href: '/inventory', icon: PackageSearch },
        { label: 'Browse Catalog', href: '/inventory', icon: Cpu },
        { label: 'Reports',        href: '/reports',   icon: FileBarChart },
      ]
    : [
        { label: 'My Requests',    href: '/borrowing', icon: ClipboardList },
        { label: 'Browse Catalog', href: '/inventory', icon: Cpu },
      ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-screen w-[248px] flex-col transition-transform duration-200 ease-out lg:static lg:h-screen lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        style={{
          background: 'linear-gradient(160deg, #1e1b4b 0%, #2d2a7a 40%, #312e81 70%, #3730a3 100%)',
        }}
      >
        {/* Decorative background blobs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-none">
          <div className="absolute -top-20 -right-10 h-56 w-56 rounded-full opacity-20"
            style={{ background: 'radial-gradient(circle, #818cf8, transparent 70%)' }} />
          <div className="absolute top-1/3 -left-10 h-40 w-40 rounded-full opacity-10"
            style={{ background: 'radial-gradient(circle, #a5b4fc, transparent 70%)' }} />
          <div className="absolute bottom-20 right-0 h-48 w-48 rounded-full opacity-15"
            style={{ background: 'radial-gradient(circle, #6d28d9, transparent 70%)' }} />
        </div>

        {/* ── Brand header ───────────────────────────────────────────────── */}
        <div className="relative z-10 flex h-[64px] shrink-0 items-center gap-3 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 p-1 ring-1 ring-white/20 backdrop-blur-sm shadow-md overflow-hidden">
            <img src="/favicon.svg" alt="TinkerTrack Logo" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className="text-[16px] font-bold tracking-tight text-white">TinkerTrack</p>
            <p className="text-[10px] font-medium text-white/40 leading-none mt-0.5">Lab Management</p>
          </div>
        </div>

        {/* Thin separator */}
        <div className="relative z-10 mx-4 h-px bg-white/10" />

        {/* ── Navigation ─────────────────────────────────────────────────── */}
        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">
            Navigation
          </p>
          <nav className="space-y-0.5">
            {filtered.map((item) => (
              <NavRow key={item.href} item={item} onClose={onClose} />
            ))}
          </nav>

          {/* ── Quick Links ──────────────────────────────────────────────── */}
          {quickLinks.length > 0 && (
            <div className="mt-6">
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">
                Quick Links
              </p>
              <div className="space-y-0.5">
                {quickLinks.map((ql) => (
                  <NavLink
                    key={ql.label}
                    to={ql.href}
                    end={ql.href === '/'}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-xl px-3 py-2 text-[12.5px] transition-all duration-150',
                        isActive
                          ? 'bg-white/15 font-semibold text-white'
                          : 'font-medium text-white/50 hover:bg-white/8 hover:text-white/80'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-all',
                          isActive
                            ? 'bg-white/20 text-white shadow-[0_0_8px_rgba(255,255,255,0.3)]'
                            : 'bg-white/8 text-white/40 group-hover:bg-white/15 group-hover:text-white/70'
                        )}>
                          <ql.icon className="h-3 w-3" />
                        </span>

                        <span className={cn('flex-1', isActive && 'text-white drop-shadow-[0_0_8px_rgba(165,180,252,0.8)]')}>
                          {ql.label}
                        </span>

                        {/* Active glow indicator */}
                        {isActive && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-300 shadow-[0_0_6px_rgba(165,180,252,0.9)]" />
                        )}

                        {/* Badge */}
                        {ql.badge != null && ql.badge > 0 && (
                          <span className={cn(
                            'flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold',
                            isActive ? 'bg-white text-primary' : 'bg-white/20 text-white/80'
                          )}>
                            {ql.badge}
                          </span>
                        )}
                        {ql.badge === 0 && isStaff && (
                          <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white/10 px-1 text-[10px] font-semibold text-white/40">
                            0
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── User card ──────────────────────────────────────────────────── */}
        {isAuthenticated && (user || profile) && (
          <div className="relative z-10 shrink-0 p-3">
            <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                {/* Avatar */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-[12px] font-bold text-white ring-1 ring-white/20">
                  {initials}
                </div>
                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold leading-none text-white">{displayName}</p>
                  <span className="mt-1 inline-flex rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium text-white/70">
                    {roleLabel}
                  </span>
                </div>
                {/* Sign out */}
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/40 transition hover:bg-white/10 hover:text-white"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Brand footer card matching reference ───────────────────────── */}
        <div className="relative z-10 px-4 pb-4">
          <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 p-1 ring-1 ring-white/20">
                <img src="/favicon.svg" alt="TinkerTrack Logo" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-[13px] font-bold text-white leading-tight">TinkerTrack</p>
                <p className="text-[10px] text-white/50 leading-snug mt-0.5">
                  Hardware inventory & borrowing management for labs
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
