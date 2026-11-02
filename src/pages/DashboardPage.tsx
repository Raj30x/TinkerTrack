import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Cpu,
  ClipboardList,
  FileBarChart,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Activity,
  ArrowUpRight,
  RefreshCw,
  Inbox,
  Boxes,
  CircleAlert,
  Timer,
  Plus,
  PackageSearch,
  TrendingUp,
  Zap,
  Users,
  BarChart3,
  Calendar,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { PulsingDot } from '@/components/common/MotionPrimitives';
import { isSupabaseConfigured } from '@/lib/supabase';
import { reportsService } from '@/services/reports';
import type { TransactionReportRow } from '@/services/reports';
import { borrowingService } from '@/services/borrowing';
import type { BorrowRequestWithDetails } from '@/types/borrowing';
import { isBorrowRequestOverdue } from '@/types/borrowing';
import { cn } from '@/lib/utils';

// ── helpers ───────────────────────────────────────────────────────────────
const nf = new Intl.NumberFormat('en-US');
const fmt = (n: number) => nf.format(n);

function fmtTime(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function fmtDate(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fuelPct(a: number, min: number) { return min > 0 ? Math.min(100, Math.round((a / min) * 100)) : 100; }
function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / 86400000);
}

// ── motion ────────────────────────────────────────────────────────────────
const container = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } } };
const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const } },
};

// ── KPI Card ─────────────────────────────────────────────────────────────
interface KpiCardProps {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  progress?: number;
  href?: string;
  barColor?: string;
  iconBg?: string;
  numColor?: string;
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon: Icon,
  label,
  value,
  sub,
  progress,
  href,
  barColor = 'bg-primary',
  iconBg = 'bg-primary/10 text-primary',
  numColor = 'text-foreground',
}) => {
  const body = (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-border/90 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_25px_-4px_rgba(25,28,60,0.1)] hover:border-primary/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
          <p className={cn('mt-2 font-mono text-[32px] font-bold leading-none', numColor)}>{value}</p>
          {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
        </div>
        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', iconBg)}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {typeof progress === 'number' && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className={cn('h-full rounded-full', barColor)}
            />
          </div>
          <p className="mt-1.5 text-right font-mono text-[10px] text-muted-foreground">{progress}%</p>
        </div>
      )}
    </div>
  );
  return href ? <Link to={href} className="block h-full">{body}</Link> : body;
};

// ── Status pill ───────────────────────────────────────────────────────────
function statusPill(status: string) {
  const s = status.toLowerCase();
  if (s === 'pending') return 'bg-amber-100 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/40';
  if (s === 'approved') return 'bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/40';
  if (s === 'issued' || s === 'partially_returned') return 'bg-sky-100 text-sky-700 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800/40';
  if (s === 'returned') return 'bg-muted text-muted-foreground ring-border';
  if (s === 'rejected' || s === 'cancelled') return 'bg-rose-100 text-rose-700 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800/40';
  return 'bg-muted text-muted-foreground ring-border';
}

// ════════════════════════════════════════════════════════════════════════════
export const DashboardPage: React.FC = () => {
  const { user, profile, isAdmin, isStaff, role } = useAuth();
  const userName = user?.full_name || profile?.full_name || 'there';
  const firstName = userName.split(' ')[0] || 'there';

  const roleLabel = useMemo(() => {
    switch (role) {
      case 'admin': return 'Administrator';
      case 'lab_assistant': return 'Lab Assistant';
      case 'faculty': return 'Faculty';
      default: return 'Student';
    }
  }, [role]);

  const roleColor = useMemo(() => {
    switch (role) {
      case 'admin': return 'bg-rose-500 text-white';
      case 'lab_assistant': return 'bg-amber-500 text-white';
      case 'faculty': return 'bg-violet-500 text-white';
      default: return 'bg-blue-500 text-white';
    }
  }, [role]);

  const metricsQ = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: () => reportsService.fetchDashboardMetrics(),
    enabled: isSupabaseConfigured,
    staleTime: 45_000,
    refetchOnWindowFocus: false,
  });
  const lowStockQ = useQuery({
    queryKey: ['dashboard-low-stock'],
    queryFn: () => reportsService.fetchLowStockComponents(),
    enabled: isStaff,
    staleTime: 60_000,
  });
  const txQ = useQuery({
    queryKey: ['dashboard-transactions'],
    queryFn: () => reportsService.fetchTransactionHistory({ limit: 8 }),
    enabled: isStaff,
    staleTime: 30_000,
  });
  const borrowsQ = useQuery({
    queryKey: ['dashboard-borrows', user?.id ?? profile?.id, isStaff ? 'all' : 'mine'],
    queryFn: () =>
      borrowingService.fetchBorrowRequests({
        page: 1,
        pageSize: 16,
        sortOrder: 'desc',
        ...(isStaff ? {} : (user?.id ?? profile?.id) ? { userId: user?.id ?? profile?.id } : {}),
      }),
    staleTime: 30_000,
  });
  const categoriesQ = useQuery({
    queryKey: ['dashboard-categories'],
    queryFn: () => reportsService.fetchInventoryByCategory(),
    enabled: isSupabaseConfigured,
    staleTime: 60_000,
  });

  const configured = isSupabaseConfigured;
  const m = metricsQ.data;

  const lowStock = useMemo(() => (lowStockQ.data ?? []).slice(0, 6), [lowStockQ.data]);
  const recentTx = useMemo(() => (txQ.data ?? []).slice(0, 5), [txQ.data]);
  const recentBorrows = useMemo(() => (borrowsQ.data?.data ?? []).slice(0, 6), [borrowsQ.data]);

  const categories = useMemo(
    () =>
      (categoriesQ.data ?? [])
        .slice()
        .sort((a, b) => b.total_physical - a.total_physical || a.category_name.localeCompare(b.category_name))
        .slice(0, 6),
    [categoriesQ.data]
  );

  const availPct = m && m.total_physical_units > 0 ? Math.round((m.total_available_units / m.total_physical_units) * 100) : 0;
  const reservedPct = m && m.total_physical_units > 0 ? Math.round((m.total_reserved_units / m.total_physical_units) * 100) : 0;
  const healthPct = m
    ? Math.max(0, Math.min(100, Math.round(((m.active_component_types - m.low_stock_count) / Math.max(1, m.active_component_types)) * 100)))
    : 0;

  const upcomingDeadlines = useMemo(() => {
    const all = (borrowsQ.data?.data ?? []) as BorrowRequestWithDetails[];
    const active = all.filter((r) => ['approved', 'issued', 'partially_returned'].includes(r.status) && (r.expected_return_date || r.required_date));
    return active
      .slice()
      .sort(
        (a, b) =>
          new Date((a.expected_return_date || a.required_date)!).getTime() -
          new Date((b.expected_return_date || b.required_date)!).getTime()
      )
      .slice(0, 5);
  }, [borrowsQ.data]);

  const [wlFilter, setWlFilter] = useState<'all' | 'pending' | 'overdue'>('all');
  const workloadItems = useMemo(() => {
    const all = (borrowsQ.data?.data ?? []) as BorrowRequestWithDetails[];
    if (wlFilter === 'pending') return all.filter((r) => r.status === 'pending').slice(0, 8);
    if (wlFilter === 'overdue') return all.filter((r) => isBorrowRequestOverdue(r)).slice(0, 8);
    return all.slice(0, 8);
  }, [borrowsQ.data, wlFilter]);

  const refreshAll = () => {
    void metricsQ.refetch();
    void categoriesQ.refetch();
    if (isStaff) { void lowStockQ.refetch(); void txQ.refetch(); }
    void borrowsQ.refetch();
  };

  const todayLong = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const initials = userName.split(' ').map((s: string) => s[0]).join('').slice(0, 2).toUpperCase();

  // Quick actions definition
  const quickActions = isStaff
    ? [
        { to: '/borrowing', icon: Inbox,       label: 'Loan queue',    sub: m ? `${fmt(m.pending_requests)} pending` : '0 pending', primary: true },
        { to: '/inventory', icon: Plus,        label: 'Receive stock', sub: 'Log incoming units' },
        { to: '/inventory', icon: PackageSearch,label: 'Browse catalog',sub: 'SKUs & bin locations' },
        { to: '/reports',   icon: FileBarChart, label: 'Reports',       sub: 'Export & audit' },
      ]
    : [
        { to: '/borrowing', icon: Plus,         label: 'New request',   sub: 'Borrow components', primary: true },
        { to: '/inventory', icon: PackageSearch,label: 'Browse catalog',sub: 'Check availability' },
        { to: '/borrowing', icon: ClipboardList, label: 'My loans',      sub: 'Track status' },
        { to: '/inventory', icon: Cpu,          label: 'Find components',sub: 'Storage bins' },
      ];

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5 pb-8">

      {/* ── HERO HEADER ──────────────────────────────────────────────────── */}
      <motion.div variants={item}>
        <div className="relative overflow-hidden rounded-2xl shadow-xl"
          style={{ background: 'linear-gradient(135deg, #3730a3 0%, #4f46e5 50%, #6d28d9 100%)' }}
        >
          {/* Decorative blobs */}
          <div className="pointer-events-none absolute -top-16 right-0 h-56 w-80 rounded-full opacity-20" style={{ background: 'radial-gradient(circle, #818cf8, transparent)' }} />
          <div className="pointer-events-none absolute bottom-0 left-1/3 h-40 w-56 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, #c4b5fd, transparent)' }} />
          <div className="pointer-events-none absolute top-0 right-1/4 h-32 w-48 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, #a5b4fc, transparent)' }} />

          <div className="relative z-10 px-6 py-5 sm:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              {/* Left: avatar + greeting */}
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[17px] font-bold text-white ring-1 ring-white/20 backdrop-blur-sm">
                  {initials}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                      {greeting()}, {firstName}
                    </h1>
                    <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-semibold', roleColor)}>
                      {roleLabel}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="flex items-center gap-1.5">
                      <PulsingDot className="bg-emerald-400" />
                      <span className="font-mono text-[11px] font-semibold text-white/70">LIVE</span>
                    </span>
                    <span className="text-white/40">·</span>
                    <span className="text-sm text-white/60">{todayLong}</span>
                  </div>
                  <p className="mt-1 text-[12px] text-white/40">
                    Signed in as <span className="font-semibold text-white/60">{userName}</span>
                    {profile?.department && <> · {profile.department}</>}
                  </p>
                </div>
              </div>

              {/* Right: actions */}
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refreshAll}
                  disabled={metricsQ.isFetching}
                  className="h-8 gap-1.5 rounded-full border-white/20 bg-white/10 text-xs text-white hover:bg-white/20 backdrop-blur-sm"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', metricsQ.isFetching && 'animate-spin')} />
                  Refresh
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="h-9 gap-1.5 rounded-full bg-white/15 px-4 text-xs font-semibold text-white ring-1 ring-white/20 hover:bg-white/25 backdrop-blur-sm"
                >
                  <Link to="/borrowing">
                    <Inbox className="h-3.5 w-3.5" />
                    {isStaff ? 'Loan queue' : 'New request'}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── INVENTORY SNAPSHOT ───────────────────────────────────────────── */}
      {configured && (
        <motion.section variants={item} className="space-y-3">
          <h2 className="px-0.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            Inventory Snapshot
          </h2>

          {metricsQ.isLoading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[140px] rounded-2xl" />)}
            </div>
          ) : metricsQ.isError ? (
            <div className="flex items-center justify-between rounded-2xl border border-border/90 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
              <p className="text-sm text-muted-foreground">Could not load metrics.</p>
              <Button variant="outline" size="sm" className="h-8 rounded-full text-xs" onClick={() => void metricsQ.refetch()}>Retry</Button>
            </div>
          ) : m ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <KpiCard
                icon={Boxes}
                label="Catalog SKUs"
                value={fmt(m.active_component_types)}
                sub={`${fmt(m.total_physical_units)} total units`}
                progress={healthPct}
                barColor="bg-primary"
                iconBg="bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary"
                numColor="text-foreground"
                href="/inventory"
              />
              <KpiCard
                icon={CheckCircle2}
                label="Available"
                value={fmt(m.total_available_units)}
                sub={`${availPct}% of stock`}
                progress={availPct}
                barColor="bg-emerald-500"
                iconBg="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                numColor="text-emerald-600 dark:text-emerald-400"
              />
              <KpiCard
                icon={Zap}
                label="On Loan"
                value={fmt(m.total_reserved_units)}
                sub={`${reservedPct}% reserved`}
                progress={reservedPct}
                barColor="bg-orange-400"
                iconBg="bg-orange-100 text-orange-500 dark:bg-orange-950/60 dark:text-orange-400"
                numColor="text-foreground"
              />
              <KpiCard
                icon={AlertTriangle}
                label="Low Stock"
                value={fmt(m.low_stock_count)}
                sub="SKUs below threshold"
                progress={m.low_stock_count > 0 ? Math.round((m.low_stock_count / Math.max(1, m.active_component_types)) * 100) : 0}
                barColor={m.low_stock_count > 0 ? 'bg-rose-500' : 'bg-muted'}
                iconBg={m.low_stock_count > 0 ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400' : 'bg-amber-100 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400'}
                numColor={m.low_stock_count > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'}
                href="/inventory"
              />
            </div>
          ) : null}
        </motion.section>
      )}

      {/* ── QUICK ACTIONS ────────────────────────────────────────────────── */}
      <motion.section variants={item} className="space-y-3">
        <h2 className="px-0.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {quickActions.map((a, i) => (
            <Link
              key={`${a.label}-${i}`}
              to={a.to}
              className={cn(
                'group flex flex-col gap-3 rounded-2xl border p-4 transition-all duration-200',
                (a as { primary?: boolean }).primary
                  ? 'border-primary/40 bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:opacity-95 hover:-translate-y-0.5'
                  : 'border-border/90 bg-card shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)] hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-[0_8px_25px_-4px_rgba(25,28,60,0.1)]'
              )}
            >
              <span className={cn(
                'flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                (a as { primary?: boolean }).primary ? 'bg-white/15' : 'bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary'
              )}>
                <a.icon className="h-4.5 w-4.5" style={{ width: '18px', height: '18px' }} />
              </span>
              <div className="flex-1">
                <p className={cn('text-sm font-bold', (a as { primary?: boolean }).primary ? 'text-white' : 'text-foreground')}>
                  {a.label}
                </p>
                <p className={cn('mt-0.5 text-[11px]', (a as { primary?: boolean }).primary ? 'text-white/60' : 'text-muted-foreground')}>
                  {a.sub}
                </p>
              </div>
              <ArrowRight className={cn('h-3.5 w-3.5 self-end transition group-hover:translate-x-0.5', (a as { primary?: boolean }).primary ? 'text-white/50' : 'text-muted-foreground/40')} />
            </Link>
          ))}
        </div>
      </motion.section>

      {/* ── WORKLOAD + LOW STOCK (2-col) ──────────────────────────────────── */}
      <motion.div variants={item} className="grid grid-cols-1 gap-5 lg:grid-cols-2">

        {/* Workload */}
        <div className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ClipboardList className="h-4 w-4 text-primary" />
                {isStaff ? 'Workload' : 'My Requests'}
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {isStaff ? 'Triage: pending first, overdue next.' : 'Your loan requests by status.'}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
              {(['all', 'pending', 'overdue'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setWlFilter(k)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-[11px] font-semibold capitalize transition-all',
                    wlFilter === k ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {k === 'all' ? 'All' : k.charAt(0).toUpperCase() + k.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {borrowsQ.isLoading ? (
            <div className="space-y-1 p-4">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
            </div>
          ) : workloadItems.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                <ClipboardList className="h-6 w-6 text-muted-foreground/50" />
              </div>
              <p className="mt-3 text-sm font-semibold text-foreground">No matching requests</p>
              <p className="mt-1 text-xs text-muted-foreground">Try a different filter.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <th className="px-5 py-2.5">Request</th>
                  <th className="hidden px-5 py-2.5 sm:table-cell">Purpose</th>
                  <th className="px-5 py-2.5">Due</th>
                  <th className="px-5 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {workloadItems.map((r: BorrowRequestWithDetails) => (
                  <tr key={r.id} className="group transition hover:bg-muted/20">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[12px] font-bold text-foreground">
                      {r.request_number ?? r.id.toString().slice(0, 8)}
                    </td>
                    <td className="hidden max-w-[160px] truncate px-5 py-3 text-xs text-muted-foreground sm:table-cell">
                      {r.purpose ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">
                      {fmtDate(r.expected_return_date ?? r.required_date)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ring-1', statusPill(r.status))}>
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="flex items-center justify-between border-t border-border px-5 py-3">
            <span className="text-[11px] text-muted-foreground">Showing {workloadItems.length} requests</span>
            <Link to="/borrowing" className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Low Stock */}
        {isStaff ? (
          <div className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2 border-b border-border p-5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Low Stock Components
                </h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">SKUs at or near their minimum threshold.</p>
              </div>
              <Link to="/inventory" className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted">
                Inventory <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            {lowStockQ.isLoading ? (
              <div className="space-y-1 p-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
            ) : lowStock.length === 0 ? (
              <div className="m-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800/40 dark:bg-emerald-950/30">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">All SKUs above threshold</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <th className="px-5 py-2.5">Component</th>
                    <th className="hidden px-5 py-2.5 sm:table-cell">Category</th>
                    <th className="px-5 py-2.5">Stock / Min</th>
                    <th className="px-5 py-2.5">Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lowStock.map((row) => {
                    const pct = fuelPct(row.available_quantity, row.min_threshold);
                    return (
                      <tr key={row.id} className="transition hover:bg-muted/20">
                        <td className="px-5 py-3">
                          <p className="truncate text-xs font-semibold text-foreground">{row.name}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">{row.sku}</p>
                        </td>
                        <td className="hidden px-5 py-3 text-xs text-muted-foreground sm:table-cell">{row.category_name ?? 'Uncategorized'}</td>
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-bold text-foreground">
                          {row.available_quantity} / {row.min_threshold}
                        </td>
                        <td className="px-5 py-3">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn('h-full rounded-full', pct <= 25 ? 'bg-rose-500' : pct <= 60 ? 'bg-amber-500' : 'bg-emerald-500')}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          /* Non-staff: show upcoming deadlines in right slot */
          <div className="rounded-2xl border border-border/90 bg-card shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b border-border p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Calendar className="h-4 w-4 text-primary" />
                Upcoming Deadlines
              </h3>
              <Link to="/borrowing" className="text-[11px] font-semibold text-muted-foreground hover:text-primary">
                All <ArrowUpRight className="inline h-3 w-3" />
              </Link>
            </div>
            <div className="p-4">
              {upcomingDeadlines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                  <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500" />
                  <p className="mt-2 text-xs font-semibold text-foreground">No upcoming deadlines</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {upcomingDeadlines.map((r: BorrowRequestWithDetails) => {
                    const due = r.expected_return_date ?? r.required_date;
                    const d = daysUntil(due);
                    const overdue = isBorrowRequestOverdue(r);
                    const label = d === null ? '—' : d === 0 ? 'Today' : d < 0 ? `${Math.abs(d)}d late` : `${d}d`;
                    const tile = overdue ? 'bg-rose-600 text-white' : d !== null && d <= 2 ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground';
                    return (
                      <li key={r.id} className={cn('flex items-center gap-3 rounded-xl border p-3', overdue ? 'border-rose-200 bg-rose-50 dark:border-rose-800/40 dark:bg-rose-950/30' : 'border-border')}>
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold', tile)}>
                          {label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-semibold text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                          <p className="text-[11px] text-muted-foreground">due {fmtDate(due)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </motion.div>

      {/* ── STOCK DISTRIBUTION + TOP CATEGORIES ─────────────────────────── */}
      <motion.div variants={item} className="grid grid-cols-1 gap-5 lg:grid-cols-2">

        {/* Stock Distribution (donut-style) */}
        <div className="rounded-2xl border border-border/90 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Layers className="h-4 w-4 text-primary" />
                Stock Distribution
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">By component category</p>
            </div>
            {m && (
              <span className="rounded-full bg-muted px-3 py-1 font-mono text-[11px] font-medium text-muted-foreground">
                {fmt(m.total_physical_units)} units
              </span>
            )}
          </div>

          {m ? (
            <div className="flex items-center gap-6">
              {/* Donut chart (SVG) */}
              <div className="relative flex-shrink-0">
                <svg width="120" height="120" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="hsl(var(--muted))" strokeWidth="16" />
                  {availPct > 0 && (
                    <circle
                      cx="60" cy="60" r="46"
                      fill="none"
                      stroke="currentColor"
                      className="text-primary"
                      strokeWidth="16"
                      strokeDasharray={`${availPct * 2.89} ${289 - availPct * 2.89}`}
                      strokeDashoffset="72.25"
                      strokeLinecap="round"
                    />
                  )}
                  {reservedPct > 0 && (
                    <circle
                      cx="60" cy="60" r="46"
                      fill="none"
                      stroke="#f97316"
                      strokeWidth="16"
                      strokeDasharray={`${reservedPct * 2.89} ${289 - reservedPct * 2.89}`}
                      strokeDashoffset={`${72.25 - availPct * 2.89}`}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-lg font-bold text-foreground">{fmt(m.total_physical_units)}</span>
                  <span className="text-[10px] text-muted-foreground">units</span>
                </div>
              </div>

              {/* Legend */}
              <div className="flex-1 space-y-3">
                {[
                  { label: 'Available', color: 'bg-primary', value: fmt(m.total_available_units), pct: availPct },
                  { label: 'On loan',   color: 'bg-orange-400', value: fmt(m.total_reserved_units), pct: reservedPct },
                  { label: 'Health',    color: 'bg-emerald-500', value: `${healthPct}%`, pct: healthPct },
                ].map(({ label, color, value, pct }) => (
                  <div key={label} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', color)} />
                      <span className="text-[12px] text-foreground">{label}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-[12px] font-bold text-foreground">{value}</span>
                      <span className="w-10 text-right text-[11px] text-muted-foreground">{pct}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-6 w-full rounded-full" />)}</div>
          )}
        </div>

        {/* Top Categories */}
        <div className="rounded-2xl border border-border/90 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <BarChart3 className="h-4 w-4 text-primary" />
              Top categories
            </h3>
            <Link to="/inventory" className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
              Open catalog <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {categoriesQ.isLoading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-5 w-full rounded-full" />)}</div>
          ) : categories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 py-8 text-center">
              <p className="text-xs text-muted-foreground">No category data available.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {categories.map((row) => {
                const maxPhysical = categories[0]?.total_physical ?? 1;
                const pct = Math.max(6, Math.round((row.total_physical / maxPhysical) * 100));
                return (
                  <div key={row.category_name} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 truncate text-[12px] font-medium text-foreground">{row.category_name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-14 shrink-0 text-right font-mono text-[12px] font-semibold text-foreground">
                      {fmt(row.total_physical)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>

      {/* ── UPCOMING DEADLINES + RECENT ACTIVITY ─────────────────────────── */}
      <motion.div variants={item} className="grid grid-cols-1 gap-5 lg:grid-cols-2">

        {/* Upcoming Deadlines */}
        <div className="rounded-2xl border border-border/90 bg-card shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-border p-4 sm:px-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Calendar className="h-4 w-4 text-primary" />
              Upcoming Deadlines
            </h3>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-border bg-muted px-3 py-0.5 text-[11px] font-medium text-muted-foreground">All</span>
            </div>
          </div>
          <div className="p-4 sm:px-5">
            {borrowsQ.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>
            ) : upcomingDeadlines.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                  <Calendar className="h-6 w-6 text-muted-foreground/50" />
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">No upcoming deadlines</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {upcomingDeadlines.map((r: BorrowRequestWithDetails) => {
                  const due = r.expected_return_date ?? r.required_date;
                  const d = daysUntil(due);
                  const overdue = isBorrowRequestOverdue(r);
                  const label = d === null ? '—' : d === 0 ? 'Today' : d === 1 ? '+1d' : d < 0 ? `${Math.abs(d)}d late` : `${d}d`;
                  const tile = overdue ? 'bg-rose-600 text-white' : d !== null && d <= 2 ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground';
                  return (
                    <li key={r.id} className={cn('flex items-center gap-3 rounded-xl border p-3', overdue ? 'border-rose-200 bg-rose-50 dark:border-rose-800/40 dark:bg-rose-950/30' : 'border-border')}>
                      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold', tile)}>
                        {label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-semibold text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                        <p className="text-[11px] text-muted-foreground">due {fmtDate(due)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl border border-border/90 bg-card shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="border-b border-border p-4 sm:px-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Activity className="h-4 w-4 text-primary" />
              Recent Activity
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {isStaff ? 'Stock movements & loan events.' : 'Your recent loan requests.'}
            </p>
          </div>
          <div className="p-4 sm:px-5">
            {isStaff ? (
              txQ.isLoading || borrowsQ.isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <Skeleton className="h-7 w-7 rounded-full" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentTx.length === 0 && recentBorrows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-8 text-center">
                  <Activity className="mx-auto h-5 w-5 text-muted-foreground/50" />
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">No recorded activity</p>
                </div>
              ) : (
                <ol className="relative border-l-2 border-border pl-5 space-y-4">
                  {(() => {
                    type Ico = React.ComponentType<{ className?: string }>;
                    const txItems = recentTx.map((t: TransactionReportRow) => ({
                      key: `tx-${t.id}`,
                      at: t.created_at,
                      title: String(t.transaction_type).replace(/_/g, ' '),
                      subtitle: `${t.component_name ?? t.component_sku ?? 'Component'} · ${t.quantity > 0 ? '+' : ''}${t.quantity}`,
                      meta: `${t.performed_by_name ?? 'System'} · ${fmtTime(t.created_at)}`,
                      icon: (t.transaction_type === 'stock_in' ? Plus : t.transaction_type === 'damaged_loss' ? AlertTriangle : TrendingUp) as Ico,
                      dot: t.transaction_type === 'stock_in' ? 'bg-emerald-500' : t.transaction_type === 'damaged_loss' ? 'bg-rose-500' : 'bg-primary',
                    }));
                    const borrowItems = recentBorrows.slice(0, 3).map((r: BorrowRequestWithDetails) => ({
                      key: `br-${r.id}`,
                      at: r.created_at,
                      title: `Request ${r.request_number ?? ''}`,
                      subtitle: (r.purpose ?? '').slice(0, 48) || 'Borrow request',
                      meta: `${r.requester?.full_name ?? 'Member'} · ${fmtTime(r.created_at)}`,
                      icon: ClipboardList as Ico,
                      dot: 'bg-primary',
                    }));
                    return [...txItems, ...borrowItems]
                      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
                      .slice(0, 6)
                      .map((it) => {
                        const Ic = it.icon;
                        return (
                          <li key={it.key} className="relative">
                            <span className={cn('absolute -left-[25px] flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-card', it.dot)}>
                              <Ic className="h-3 w-3 text-white" />
                            </span>
                            <p className="truncate text-[12px] font-semibold capitalize text-foreground">{it.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{it.subtitle}</p>
                            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/60">{it.meta}</p>
                          </li>
                        );
                      });
                  })()}
                </ol>
              )
            ) : (
              <ol className="relative border-l-2 border-border pl-5 space-y-4">
                {recentBorrows.length === 0 ? (
                  <li className="py-6 text-center text-xs text-muted-foreground">No recent activity.</li>
                ) : (
                  recentBorrows.slice(0, 5).map((r: BorrowRequestWithDetails) => (
                    <li key={r.id} className="relative">
                      <span className="absolute -left-[25px] flex h-6 w-6 items-center justify-center rounded-full bg-primary ring-4 ring-card">
                        <ClipboardList className="h-3 w-3 text-white" />
                      </span>
                      <p className="truncate text-[12px] font-semibold text-foreground">
                        {`${r.request_number ?? 'Request'} · ${r.status.replace('_', ' ')}`}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{r.purpose ?? '—'}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/60">{fmtTime(r.created_at)}</p>
                    </li>
                  ))
                )}
              </ol>
            )}
            <div className="mt-4 flex gap-2">
              <Button asChild variant="outline" size="sm" className="h-8 flex-1 rounded-full text-xs">
                <Link to="/borrowing"><ClipboardList className="mr-1.5 h-3.5 w-3.5" />Requests</Link>
              </Button>
              {isStaff && (
                <Button asChild variant="outline" size="sm" className="h-8 flex-1 rounded-full text-xs">
                  <Link to="/reports"><FileBarChart className="mr-1.5 h-3.5 w-3.5" />Reports</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </motion.div>

    </motion.div>
  );
};

export default DashboardPage;
