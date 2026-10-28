import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Cpu,
  ClipboardList,
  Users,
  FileBarChart,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  AlertTriangle,
  Activity,
  History,
  ArrowUpRight,
  RefreshCw,
  Search,
  Inbox,
  Truck,
  Undo2,
  Boxes,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  CircleAlert,
  Sparkles,
  CalendarDays,
  Target,
  Timer,
  Plus,
  Wrench,
  PackageSearch,
  LayoutGrid,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
function statusPill(status: string) {
  const s = status.toLowerCase();
  if (s === 'pending') return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300';
  if (s === 'approved') return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300';
  if (s === 'issued' || s === 'partially_returned') return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-300';
  if (s === 'returned') return 'border-border bg-muted text-muted-foreground';
  if (s === 'rejected' || s === 'cancelled') return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300';
  return 'border-border bg-muted text-muted-foreground';
}

// ── motion ────────────────────────────────────────────────────────────────
const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } } };
const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] as const } },
};

// ── small presentational primitives (local, no external API change) ───────
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
const toneIconBg: Record<Tone, string> = {
  neutral: 'bg-foreground text-background',
  success: 'bg-emerald-500 text-white',
  warning: 'bg-amber-500 text-white',
  danger: 'bg-rose-500 text-white',
  info: 'bg-primary text-primary-foreground',
};
const toneBar: Record<Tone, string> = {
  neutral: 'bg-foreground',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-primary',
};
const toneText: Record<Tone, string> = {
  neutral: 'text-foreground',
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-rose-600 dark:text-rose-400',
  info: 'text-primary',
};

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  tone?: Tone;
  progress?: number;
  href?: string;
}
const StatCard: React.FC<StatCardProps> = ({ icon: Icon, label, value, sub, tone = 'neutral', progress, href }) => {
  const body = (
    <Card className="h-full border-border/70 transition hover:border-foreground/20 hover:shadow-sm">
      <CardContent className="flex h-full flex-col justify-between gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold leading-none tracking-tight text-foreground sm:text-3xl">{value}</p>
          </div>
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', toneIconBg[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <div>
          {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
          {typeof progress === 'number' && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className={cn('h-full rounded-full', toneBar[tone])}
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link to={href} className="block h-full">{body}</Link> : body;
};

// ════════════════════════════════════════════════════════════════════════════
export const DashboardPage: React.FC = () => {
  const { user, profile, isAdmin, isStaff, role } = useAuth();
  const userName = user?.full_name || profile?.full_name || 'there';
  const firstName = userName.split(' ')[0] || 'there';
  const userId = user?.id ?? profile?.id ?? null;

  const roleLabel = useMemo(() => {
    switch (role) {
      case 'admin': return 'Administrator';
      case 'lab_assistant': return 'Lab Assistant';
      case 'faculty': return 'Faculty';
      default: return 'Student';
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
    queryKey: ['dashboard-borrows', userId, isStaff ? 'all' : 'mine'],
    queryFn: () =>
      borrowingService.fetchBorrowRequests({
        page: 1,
        pageSize: 16,
        sortOrder: 'desc',
        ...(isStaff ? {} : userId ? { userId } : {}),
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
  const recentTx = useMemo(() => (txQ.data ?? []).slice(0, 6), [txQ.data]);
  const recentBorrows = useMemo(() => (borrowsQ.data?.data ?? []).slice(0, 8), [borrowsQ.data]);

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

  // Workload filter
  const [wlFilter, setWlFilter] = useState<'all' | 'pending' | 'overdue' | 'mine'>('all');
  const workloadItems = useMemo(() => {
    const all = (borrowsQ.data?.data ?? []) as BorrowRequestWithDetails[];
    if (wlFilter === 'pending') return all.filter((r) => r.status === 'pending').slice(0, 6);
    if (wlFilter === 'overdue') return all.filter((r) => isBorrowRequestOverdue(r)).slice(0, 6);
    if (wlFilter === 'mine' && !isStaff) return all.slice(0, 6);
    return all.slice(0, 6);
  }, [borrowsQ.data, wlFilter]);

  const refreshAll = () => {
    void metricsQ.refetch();
    void categoriesQ.refetch();
    if (isStaff) { void lowStockQ.refetch(); void txQ.refetch(); }
    void borrowsQ.refetch();
  };

  const todayLong = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const todayShort = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });

  return (
    <div className="min-h-[100dvh] bg-muted/20 p-4 sm:p-5 lg:p-6">
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="mx-auto max-w-[1440px] space-y-6">

        {/* ━━ HEADER BAR — compact, functional, inventory-ops style ━━━━━━━━━━━ */}
        <motion.header variants={itemVariants} className="rounded-2xl border border-border bg-card px-5 py-4 shadow-sm sm:px-6 sm:py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <LayoutGrid className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    {greeting()}, {firstName}
                  </h1>
                  <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize">
                    {roleLabel}
                  </Badge>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-0.5">
                    <PulsingDot className="bg-emerald-500" />
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Live</span>
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  {isStaff
                    ? 'Lab operations overview — stock health, loan queue and audit activity.'
                    : `Your inventory workspace · ${todayLong}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full border border-border bg-muted/30 px-3 py-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono text-xs font-medium text-foreground">{todayShort}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={refreshAll}
                disabled={metricsQ.isFetching}
                className="h-8 gap-1.5 rounded-full text-xs"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', metricsQ.isFetching && 'animate-spin')} />
                Refresh
              </Button>
              <Button asChild size="sm" className="h-8 gap-1.5 rounded-full text-xs">
                <Link to="/borrowing">
                  {isStaff ? <ClipboardList className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {isStaff ? 'Loan queue' : 'New request'}
                </Link>
              </Button>
            </div>
          </div>
          <p className="mt-3 border-t border-border/60 pt-3 text-[11px] text-muted-foreground/70">
            Signed in as <span className="font-semibold text-foreground">{userName}</span>
            {profile?.department && <span> · {profile.department}</span>}
          </p>
        </motion.header>

        {/* Offline notice */}
        {!configured && (
          <motion.div variants={itemVariants}>
            <Card className="border-dashed">
              <CardContent className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-muted/30">
                  <Activity className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="mt-4 text-sm font-semibold text-foreground">Service temporarily unavailable</p>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Your workspace will populate automatically when the connection is restored.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ━━ ALERT STRIP — only renders when something needs attention ━━━━━━━ */}
        {configured && m && (m.overdue_items > 0 || m.low_stock_count > 0 || m.pending_requests > 0) && (
          <motion.div variants={itemVariants} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {m.pending_requests > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 dark:border-amber-900/30 dark:bg-amber-950/20">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white"><Inbox className="h-4 w-4" /></span>
                  <div>
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">{fmt(m.pending_requests)} pending</p>
                    <p className="text-[10px] text-amber-700/70 dark:text-amber-400/70">Awaiting approval</p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline" className="h-7 rounded-full border-amber-300 bg-white px-2.5 text-[11px] dark:bg-transparent">
                  <Link to="/borrowing">Review</Link>
                </Button>
              </div>
            )}
            {m.overdue_items > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 dark:border-rose-900/30 dark:bg-rose-950/20">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white"><Timer className="h-4 w-4" /></span>
                  <div>
                    <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">{fmt(m.overdue_items)} overdue</p>
                    <p className="text-[10px] text-rose-700/70 dark:text-rose-400/70">Past return date</p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline" className="h-7 rounded-full border-rose-300 bg-white px-2.5 text-[11px] dark:bg-transparent">
                  <Link to="/borrowing">Resolve</Link>
                </Button>
              </div>
            )}
            {m.low_stock_count > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 dark:border-sky-900/30 dark:bg-sky-950/20">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 text-white"><CircleAlert className="h-4 w-4" /></span>
                  <div>
                    <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">{fmt(m.low_stock_count)} low stock</p>
                    <p className="text-[10px] text-sky-700/70 dark:text-sky-400/70">Below threshold</p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline" className="h-7 rounded-full border-sky-300 bg-white px-2.5 text-[11px] dark:bg-transparent">
                  <Link to="/inventory">View</Link>
                </Button>
              </div>
            )}
          </motion.div>
        )}

        {/* ━━ KPI ROW ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {configured && (
          <motion.section variants={itemVariants} className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Inventory Snapshot</h2>
              {metricsQ.isFetching && <span className="font-mono text-[10px] text-muted-foreground">Syncing…</span>}
            </div>

            {metricsQ.isLoading ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[112px] rounded-xl" />)}
              </div>
            ) : metricsQ.isError ? (
              <Card><CardContent className="flex items-center justify-between gap-4 p-5">
                <p className="text-sm text-muted-foreground">Could not load metrics.</p>
                <Button variant="outline" size="sm" className="h-8 rounded-full text-xs" onClick={() => void metricsQ.refetch()}>Retry</Button>
              </CardContent></Card>
            ) : m ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  icon={Boxes}
                  label="Catalog SKUs"
                  value={fmt(m.active_component_types)}
                  sub={`${fmt(m.total_physical_units)} total units`}
                  tone="neutral"
                  progress={healthPct}
                  href="/inventory"
                />
                <StatCard
                  icon={CheckCircle2}
                  label="Available"
                  value={fmt(m.total_available_units)}
                  sub={`${availPct}% of stock`}
                  tone="success"
                  progress={availPct}
                />
                <StatCard
                  icon={Truck}
                  label="On loan"
                  value={fmt(m.total_reserved_units)}
                  sub={`${reservedPct}% reserved`}
                  tone="warning"
                  progress={reservedPct}
                />
                <StatCard
                  icon={CircleAlert}
                  label="Low stock"
                  value={fmt(m.low_stock_count)}
                  sub="SKUs below threshold"
                  tone={m.low_stock_count > 0 ? 'danger' : 'neutral'}
                  href="/inventory"
                />
              </div>
            ) : null}
          </motion.section>
        )}

        {/* ━━ QUICK ACTIONS — compact action bar ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <motion.section variants={itemVariants} className="space-y-3">
          <h2 className="px-0.5 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(isStaff
              ? [
                  { to: '/borrowing', icon: ClipboardList, label: 'Loan queue', sub: m ? `${fmt(m.pending_requests)} pending` : 'Review & issue', primary: true },
                  { to: '/inventory', icon: Plus, label: 'Receive stock', sub: 'Log incoming units' },
                  { to: '/inventory', icon: Search, label: 'Browse catalog', sub: 'SKUs & bins' },
                  { to: '/reports', icon: FileBarChart, label: 'Reports', sub: 'Export CSV' },
                ]
              : [
                  { to: '/borrowing', icon: Plus, label: 'New request', sub: 'Borrow components', primary: true },
                  { to: '/inventory', icon: Search, label: 'Browse catalog', sub: 'Check availability' },
                  { to: '/borrowing', icon: History, label: 'My loans', sub: 'Track status' },
                  { to: '/inventory', icon: Cpu, label: 'Find components', sub: 'Storage bins' },
                ]
            ).map((a, i) => (
              <Link
                key={`${a.label}-${i}`}
                to={a.to}
                className={cn(
                  'group flex h-full flex-col justify-between gap-3 rounded-xl border p-4 transition',
                  a.primary
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm hover:brightness-105'
                    : 'border-border bg-card hover:border-foreground/20 hover:shadow-sm'
                )}
              >
                <span className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-lg',
                  a.primary ? 'bg-white/15' : 'bg-muted text-foreground'
                )}>
                  <a.icon className="h-4 w-4" />
                </span>
                <div>
                  <p className={cn('text-sm font-semibold leading-tight', a.primary ? 'text-primary-foreground' : 'text-foreground')}>{a.label}</p>
                  <p className={cn('mt-0.5 text-[11px]', a.primary ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{a.sub}</p>
                </div>
                <ArrowRight className={cn(
                  'h-3.5 w-3.5 self-end transition group-hover:translate-x-0.5',
                  a.primary ? 'text-primary-foreground/70' : 'text-muted-foreground/60'
                )} />
              </Link>
            ))}
          </div>
        </motion.section>

        {/* ━━ MAIN GRID ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left — 2 cols */}
          <div className="space-y-6 lg:col-span-2">

            {/* Requests — tabbed table */}
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b border-border p-4">
                <div>
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                    <ClipboardList className="h-4 w-4 text-muted-foreground" />
                    {isStaff ? 'Workload' : 'My requests'}
                  </CardTitle>
                  <CardDescription className="mt-1 text-xs">
                    {isStaff ? 'Filter to triage — pending first, overdue next.' : 'Filter your loan requests by status.'}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1 rounded-full border border-border bg-muted/30 p-1">
                  {(['all', 'pending', 'overdue'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWlFilter(k)}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition',
                        wlFilter === k ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {borrowsQ.isLoading ? (
                  <div className="space-y-px p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
                ) : borrowsQ.isError ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    Could not load requests. <button type="button" onClick={() => void borrowsQ.refetch()} className="font-medium text-foreground underline underline-offset-4">Retry</button>
                  </div>
                ) : workloadItems.length === 0 ? (
                  <div className="px-4 py-10 text-center">
                    <ClipboardList className="mx-auto h-5 w-5 text-muted-foreground/50" />
                    <p className="mt-2 text-xs font-semibold text-foreground">No matching requests</p>
                    <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-muted-foreground">Try a different filter or create a new borrowing request.</p>
                    <Button asChild size="sm" className="mt-3 h-7 rounded-full px-3 text-xs"><Link to="/borrowing">Create request</Link></Button>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/20 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2 font-semibold">Request</th>
                        <th className="hidden px-4 py-2 font-semibold sm:table-cell">Purpose</th>
                        <th className="px-4 py-2 font-semibold">Due</th>
                        <th className="px-4 py-2 text-right font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {workloadItems.map((r: BorrowRequestWithDetails) => (
                        <tr key={r.id} className="transition hover:bg-muted/20">
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-foreground">
                            {r.request_number ?? r.id.toString().slice(0, 8)}
                          </td>
                          <td className="hidden max-w-[220px] truncate px-4 py-2.5 text-xs text-muted-foreground sm:table-cell">
                            {r.purpose ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">
                            {fmtDate(r.expected_return_date ?? r.required_date)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Badge variant="outline" className={cn('rounded-full font-mono text-[10px] capitalize', statusPill(r.status))}>
                              {r.status.replace('_', ' ')}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
                  <span className="text-[11px] text-muted-foreground">Showing {workloadItems.length} of latest requests</span>
                  <Link to="/borrowing" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
                    View all <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Low stock — staff only, table format */}
            {isStaff && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-border p-4">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                      <PackageSearch className="h-4 w-4 text-muted-foreground" />
                      Low stock components
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs">SKUs at or near their minimum threshold.</CardDescription>
                  </div>
                  <Link to="/inventory" className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                    Inventory <ExternalLink className="h-3 w-3" />
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  {lowStockQ.isLoading ? (
                    <div className="space-y-px p-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
                  ) : lowStockQ.isError ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                      Could not load low-stock items. <button type="button" onClick={() => void lowStockQ.refetch()} className="font-medium text-foreground underline underline-offset-4">Retry</button>
                    </div>
                  ) : lowStock.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white"><CheckCircle2 className="h-4 w-4" /></span>
                      <p className="mt-2 text-xs font-semibold text-foreground">All SKUs above threshold</p>
                    </div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/20 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <th className="px-4 py-2 font-semibold">Component</th>
                          <th className="hidden px-4 py-2 font-semibold sm:table-cell">Category</th>
                          <th className="px-4 py-2 font-semibold">Stock</th>
                          <th className="px-4 py-2 text-right font-semibold">Level</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {lowStock.map((row) => {
                          const pct = fuelPct(row.available_quantity, row.min_threshold);
                          return (
                            <tr key={row.id} className="transition hover:bg-muted/20">
                              <td className="px-4 py-2.5">
                                <p className="truncate text-xs font-semibold text-foreground">{row.name}</p>
                                <p className="font-mono text-[10px] text-muted-foreground">{row.sku}</p>
                              </td>
                              <td className="hidden px-4 py-2.5 text-xs text-muted-foreground sm:table-cell">{row.category_name ?? 'Uncategorized'}</td>
                              <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-foreground">
                                {row.available_quantity} / {row.min_threshold}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                                  <div className={cn('h-full', pct <= 25 ? 'bg-rose-500' : pct <= 60 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${pct}%` }} />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Stock distribution by category */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-border p-4">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Target className="h-4 w-4 text-muted-foreground" />
                  Stock distribution
                </CardTitle>
                <span className="rounded-full bg-muted px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground">
                  {m ? fmt(m.total_physical_units) : '—'} units
                </span>
              </CardHeader>
              <CardContent className="p-4">
                {m ? (
                  <>
                    <div className="flex h-2.5 overflow-hidden rounded-full border border-border bg-muted/60 p-0.5">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${availPct}%` }} transition={{ duration: 0.7 }} className="rounded-full bg-emerald-500" />
                      <motion.div initial={{ width: 0 }} animate={{ width: `${reservedPct}%` }} transition={{ duration: 0.7, delay: 0.08 }} className="rounded-full bg-amber-400" />
                      <div className="flex-1" />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
                        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Available</span>
                        <span className="mt-1 block font-mono text-sm font-bold text-foreground">{fmt(m.total_available_units)}</span>
                        <span className="text-[11px] text-muted-foreground">{availPct}%</span>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
                        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-amber-400" /> On loan</span>
                        <span className="mt-1 block font-mono text-sm font-bold text-foreground">{fmt(m.total_reserved_units)}</span>
                        <span className="text-[11px] text-muted-foreground">{reservedPct}%</span>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
                        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-foreground" /> Health</span>
                        <span className="mt-1 block font-mono text-sm font-bold text-foreground">{healthPct}%</span>
                        <span className="text-[11px] text-muted-foreground">catalog</span>
                      </div>
                    </div>

                    {categories.length > 0 && (
                      <div className="mt-4 border-t border-border pt-4">
                        <div className="mb-2 flex items-center justify-between">
                          <p className="text-xs font-semibold text-foreground">Top categories</p>
                          <Link to="/inventory" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
                            Open catalog <ChevronRight className="h-3 w-3" />
                          </Link>
                        </div>
                        <div className="space-y-2.5">
                          {categories.map((row) => {
                            const maxPhysical = categories[0]?.total_physical ?? 1;
                            const pct = Math.max(6, Math.round((row.total_physical / maxPhysical) * 100));
                            return (
                              <div key={row.category_name} className="flex items-center gap-3">
                                <span className="w-24 shrink-0 truncate text-xs font-medium text-foreground sm:w-28">{row.category_name}</span>
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                  <div className="h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="w-12 shrink-0 text-right font-mono text-xs text-muted-foreground">{fmt(row.total_physical)}</span>
                                {row.low_stock_count > 0 && (
                                  <span className="rounded-full bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-300">
                                    {row.low_stock_count} low
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-6 w-full rounded-full" />)}</div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right — 1 col: deadlines + activity + modules */}
          <div className="space-y-6">

            {/* Deadlines */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-border p-4">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Timer className="h-4 w-4 text-muted-foreground" />
                  Upcoming deadlines
                </CardTitle>
                <Link to="/borrowing" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
                  All <ArrowUpRight className="h-3 w-3" />
                </Link>
              </CardHeader>
              <CardContent className="p-4">
                {borrowsQ.isLoading ? (
                  <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div>
                ) : borrowsQ.isError ? (
                  <div className="rounded-lg border border-border bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                    Could not load deadlines. <button type="button" onClick={() => void borrowsQ.refetch()} className="font-medium text-foreground underline underline-offset-4">Retry</button>
                  </div>
                ) : upcomingDeadlines.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-6 text-center">
                    <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white"><CheckCircle2 className="h-4 w-4" /></span>
                    <p className="mt-2 text-xs font-semibold text-foreground">No upcoming deadlines</p>
                    <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
                      {recentBorrows.length === 0 ? 'Create a borrowing request to see due dates here.' : 'All active loans are on schedule.'}
                    </p>
                    {recentBorrows.length === 0 && <Button asChild size="sm" className="mt-3 h-7 rounded-full px-3 text-xs"><Link to="/borrowing">Create request</Link></Button>}
                  </div>
                ) : (
                  <ul className="space-y-1.5">
                    {upcomingDeadlines.map((r: BorrowRequestWithDetails) => {
                      const due = r.expected_return_date ?? r.required_date;
                      const d = daysUntil(due);
                      const overdue = isBorrowRequestOverdue(r);
                      const label = d === null ? '—' : d === 0 ? 'Due today' : d === 1 ? 'Tomorrow' : d !== null && d < 0 ? `${Math.abs(d)}d over` : `${d}d`;
                      return (
                        <li key={r.id} className={cn('flex items-center gap-2.5 rounded-lg border px-3 py-2', overdue ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900/30 dark:bg-rose-950/20' : 'border-border bg-card')}>
                          <span className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold',
                            overdue ? 'bg-rose-500 text-white' : d !== null && d <= 2 ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'
                          )}>
                            {d !== null && d < 0 ? '!' : d ?? '—'}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold leading-none text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                            <p className="mt-1 truncate text-[10px] text-muted-foreground">due {fmtDate(due)}</p>
                          </div>
                          <span className={cn(
                            'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            overdue ? 'bg-rose-500 text-white' : d !== null && d <= 2 ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'
                          )}>
                            {label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Recent activity */}
            <Card>
              <CardHeader className="border-b border-border p-4">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <History className="h-4 w-4 text-muted-foreground" />
                  Recent activity
                </CardTitle>
                <CardDescription className="text-xs">{isStaff ? 'Latest stock movements and loan events.' : 'Your most recent loan requests.'}</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                {isStaff ? (
                  txQ.isLoading || borrowsQ.isLoading ? (
                    <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex gap-3"><Skeleton className="h-7 w-7 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div>
                    ))}</div>
                  ) : recentTx.length === 0 && recentBorrows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border bg-muted/20 px-3 py-8 text-center">
                      <Activity className="mx-auto h-5 w-5 text-muted-foreground/60" />
                      <p className="mt-2 text-xs font-semibold text-foreground">No recorded activity</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Movements and loan events appear here as they are logged.</p>
                    </div>
                  ) : (
                    <ol className="relative border-l border-border pl-5">
                      {(() => {
                        type Ico = React.ComponentType<{ className?: string }>;
                        const txItems = recentTx.map((t: TransactionReportRow) => ({
                          key: `tx-${t.id}`,
                          at: t.created_at,
                          title: String(t.transaction_type).replace(/_/g, ' '),
                          subtitle: `${t.component_name ?? t.component_sku ?? 'Component'} · ${t.quantity > 0 ? '+' : ''}${t.quantity} → ${t.new_quantity}`,
                          meta: `${t.performed_by_name ?? 'System'} · ${fmtTime(t.created_at)}`,
                          icon: (t.transaction_type === 'stock_in' ? Plus : t.transaction_type === 'damaged_loss' ? AlertTriangle : Layers) as Ico,
                          tone: t.transaction_type === 'stock_in' ? 'bg-emerald-500 text-white' : t.transaction_type === 'damaged_loss' ? 'bg-rose-500 text-white' : 'bg-foreground text-background',
                        }));
                        const borrowItems = recentBorrows.slice(0, 3).map((r: BorrowRequestWithDetails) => ({
                          key: `br-${r.id}`,
                          at: r.created_at,
                          title: `Request ${r.request_number ?? ''}`,
                          subtitle: (r.purpose ?? '').slice(0, 56) || 'Borrow request',
                          meta: `${r.requester?.full_name ?? 'Member'} · ${fmtTime(r.created_at)}`,
                          icon: ClipboardList as Ico,
                          tone: 'bg-amber-500 text-white',
                        }));
                        const merged = [...txItems, ...borrowItems].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 6);
                        return merged.map((it) => {
                          const Ic = it.icon;
                          return (
                            <li key={it.key} className="relative py-2.5 first:pt-1">
                              <span className={cn('absolute -left-[25px] flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-card', it.tone)}>
                                <Ic className="h-3 w-3" />
                              </span>
                              <p className="truncate text-xs font-semibold capitalize leading-none text-foreground">{it.title}</p>
                              <p className="mt-1 truncate text-[11px] leading-relaxed text-muted-foreground">{it.subtitle}</p>
                              <p className="mt-1 font-mono text-[10px] leading-none text-muted-foreground/70">{it.meta}</p>
                            </li>
                          );
                        });
                      })()}
                    </ol>
                  )
                ) : (
                  <ol className="relative border-l border-border pl-5">
                    {recentBorrows.length === 0 ? (
                      <li className="py-6 text-center text-xs text-muted-foreground">No recent activity. Your loans will appear here.</li>
                    ) : (
                      recentBorrows.slice(0, 5).map((r: BorrowRequestWithDetails) => (
                        <li key={r.id} className="relative py-2.5 first:pt-1">
                          <span className="absolute -left-[25px] flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-background ring-4 ring-card"><ClipboardList className="h-3 w-3" /></span>
                          <p className="truncate text-xs font-semibold leading-none text-foreground">{`${r.request_number ?? 'Request'} · ${r.status.replace('_', ' ')}`}</p>
                          <p className="mt-1 truncate text-[11px] text-muted-foreground">{r.purpose ?? '—'}</p>
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground/70">{fmtTime(r.created_at)}</p>
                        </li>
                      ))
                    )}
                  </ol>
                )}
                <div className="mt-4 flex gap-2">
                  <Button asChild variant="outline" size="sm" className="h-8 flex-1 rounded-full text-xs"><Link to="/borrowing"><ClipboardList className="mr-1.5 h-3.5 w-3.5" /> Requests</Link></Button>
                  {isStaff && <Button asChild variant="outline" size="sm" className="h-8 flex-1 rounded-full text-xs"><Link to="/reports"><FileBarChart className="mr-1.5 h-3.5 w-3.5" /> Audit log</Link></Button>}
                </div>
              </CardContent>
            </Card>

            {/* System modules — compact list */}
            <Card>
              <CardHeader className="border-b border-border p-4">
                <CardTitle className="text-sm font-semibold">System modules</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                <Link to="/inventory" className="group flex items-center gap-3 px-4 py-3 transition hover:bg-muted/20">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground ring-1 ring-border"><Cpu className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">Component Inventory</p>
                    <p className="truncate text-[11px] text-muted-foreground">Catalog, stock levels &amp; bin locations</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
                </Link>
                <Link to="/borrowing" className="group flex items-center gap-3 px-4 py-3 transition hover:bg-muted/20">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground ring-1 ring-border"><ClipboardList className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">Borrowing Requests</p>
                    <p className="truncate text-[11px] text-muted-foreground">{isStaff ? 'Approve, issue & return hardware' : 'Submit & track loan requests'}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
                </Link>
                {isAdmin ? (
                  <>
                    <Link to="/users" className="group flex items-center gap-3 px-4 py-3 transition hover:bg-muted/20">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground ring-1 ring-border"><Users className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground">User Management</p>
                        <p className="truncate text-[11px] text-muted-foreground">Roles &amp; permissions</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
                    </Link>
                    <Link to="/reports" className="group flex items-center gap-3 px-4 py-3 transition hover:bg-muted/20">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground ring-1 ring-border"><FileBarChart className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground">Reports &amp; Audit</p>
                        <p className="truncate text-[11px] text-muted-foreground">Transaction records</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
                    </Link>
                  </>
                ) : isStaff ? (
                  <Link to="/reports" className="group flex items-center gap-3 px-4 py-3 transition hover:bg-muted/20">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground ring-1 ring-border"><FileBarChart className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground">Reports &amp; Audit</p>
                      <p className="truncate text-[11px] text-muted-foreground">Transaction records</p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 px-4 py-3 text-muted-foreground">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <p className="text-[11px] leading-relaxed">User management and audit records are restricted to lab staff.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </motion.div>

        {/* ━━ PROCEDURE STRIP ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {!isStaff ? (
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader className="border-b border-border p-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-semibold">Borrowing procedure</CardTitle>
                </div>
                <CardDescription className="text-xs">Four steps from catalog to counter.</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { n: 1, title: 'Browse catalog', desc: 'Verify stock and bin locations.' },
                    { n: 2, title: 'Submit request', desc: 'List components with purpose and due date.' },
                    { n: 3, title: 'Collect hardware', desc: 'Approved requests issued at the counter.' },
                    { n: 4, title: 'Return on time', desc: 'Return by due date to keep privileges.' },
                  ].map((s) => (
                    <div key={s.n} className="rounded-lg border border-border bg-muted/20 p-3.5">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground font-mono text-[11px] text-background">{s.n}</span>
                        <span>{s.title}</span>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ) : (
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader className="border-b border-border p-4">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-semibold">Staff operations</CardTitle>
                </div>
                <CardDescription className="text-xs">Standard duty cycle for lab staff.</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-border bg-muted/20 p-3.5">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground"><Clock className="h-3.5 w-3.5 text-amber-600" /> Request approval</div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">Review pending requests. Approvals reserve stock atomically.</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3.5">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground"><Truck className="h-3.5 w-3.5 text-sky-600" /> Hardware issuance</div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">Record handovers so quantities reflect the physical counter.</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3.5">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground"><Undo2 className="h-3.5 w-3.5 text-emerald-600" /> Stock returns</div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">Process full or partial returns to restore stock.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        <motion.p variants={itemVariants} className="flex items-center justify-center gap-1.5 px-2 py-2 text-center font-mono text-[11px] text-muted-foreground/40">
          <Sparkles className="h-3 w-3" /> TinkerTrack · Electronics Lab
        </motion.p>
      </motion.div>
    </div>
  );
};

export default DashboardPage;