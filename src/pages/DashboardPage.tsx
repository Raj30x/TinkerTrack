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
  TrendingUp,
  ChevronRight,
  ExternalLink,
  CircleAlert,
  Sparkles,
  GraduationCap,
  CalendarDays,
  Target,
  Timer,
  Plus,
  Wrench,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { reportsService } from '@/services/reports';
import type { TransactionReportRow } from '@/services/reports';
import { borrowingService } from '@/services/borrowing';
import type { BorrowRequestWithDetails } from '@/types/borrowing';
import { isBorrowRequestOverdue } from '@/types/borrowing';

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
function compactTime(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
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
const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } } };
const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] as const } },
};

// ── tiny atoms ────────────────────────────────────────────────────────────
const Eyebrow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
    {children}
  </span>
);
const SectionLabel: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => (
  <div className="flex items-center justify-between px-0.5">
    <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{children}</h2>
    {action}
  </div>
);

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
    <div className="dashboard-frame p-4 sm:p-5 lg:p-6">
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-7">

      {/* ━━ Hero — framed, heavier border than Auth cards ━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <motion.div variants={itemVariants} className="dashboard-card relative overflow-hidden rounded-[1.5rem] bg-card">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-16 h-[420px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,hsl(221_83%_40%_/_0.07),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_center,hsl(217_91%_60%_/_0.11),transparent_68%)]" />
          <div className="absolute -bottom-24 -left-20 hidden h-[320px] w-[420px] rounded-full bg-[radial-gradient(ellipse_at_center,hsl(38_92%_50%_/_0.06),transparent_65%)] sm:block" />
        </div>

        <div className="relative flex flex-col gap-6 p-6 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Eyebrow><GraduationCap className="h-3 w-3 text-primary" />Student workspace</Eyebrow>
              <Badge variant="outline" className="rounded-full border-border bg-muted/40 px-2.5 py-0.5 font-mono text-[11px] capitalize">
                {roleLabel}
              </Badge>
              {m?.generated_at && <span className="hidden font-mono text-[11px] text-muted-foreground/60 sm:inline">Updated {compactTime(m.generated_at)}</span>}
            </div>

            <h1 className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Inventory Overview</h1>
            <p className="mt-1.5 text-[24px] font-[750] leading-none tracking-[-0.03em] text-foreground sm:text-[28px]">
              {greeting()}, {firstName} <span className="inline-block align-baseline text-[20px]">—</span> <span className="font-normal text-muted-foreground">{todayLong.split(',')[0]}</span>
            </p>
            <p className="mt-2 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">
              {isStaff
                ? 'Lab at a glance. Loans, stock health, and the review queue — one calm surface.'
                : `Your lab workload for ${todayLong}. Stay on top of loans and due dates.`}
              <span className="ml-1 hidden text-muted-foreground/60 sm:inline">Signed in as <span className="font-semibold text-foreground">{userName}</span>{profile?.department ? ` · ${profile.department}` : ''}</span>
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={refreshAll} disabled={metricsQ.isFetching} className="h-8 gap-1.5 rounded-full border-border bg-card text-xs">
                <RefreshCw className={`h-3.5 w-3.5 ${metricsQ.isFetching ? 'animate-spin' : ''}`} /> Refresh
              </Button>
              <span className="hidden items-center gap-1.5 font-mono text-[11px] text-muted-foreground/60 sm:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Live
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/30 px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                <CalendarDays className="h-3 w-3" /> {todayShort}
              </span>
            </div>
          </div>

          {/* Today strip — compact, not noisy */}
          <div className="shrink-0 rounded-2xl border border-border bg-background p-4 sm:min-w-[320px] lg:max-w-[360px]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Today at a glance</p>
              <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border">{todayShort}</span>
            </div>
            {metricsQ.isLoading ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[72px] rounded-2xl" />)}
              </div>
            ) : m ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-border bg-card p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Pending</p>
                  <p className="mt-1 font-mono text-lg font-bold leading-none text-foreground">{fmt(m.pending_requests)}</p>
                  <p className="mt-1 text-[11px] leading-none text-muted-foreground">{m.pending_requests === 0 ? 'Clear' : 'Needs review'}</p>
                </div>
                <div className="rounded-2xl border border-border bg-card p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">On loan</p>
                  <p className="mt-1 font-mono text-lg font-bold leading-none text-foreground">{fmt(m.issued_items)}</p>
                  <p className="mt-1 text-[11px] leading-none text-muted-foreground">{m.overdue_items > 0 ? `${fmt(m.overdue_items)} overdue` : 'On track'}</p>
                </div>
                <div className={['rounded-2xl border p-3 text-center', m.overdue_items > 0 ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/30 dark:bg-rose-950/20' : 'border-border bg-card'].join(' ')}>
                  <p className={['text-[10px] font-semibold uppercase tracking-wider', m.overdue_items > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-muted-foreground'].join(' ')}>Overdue</p>
                  <p className={['mt-1 font-mono text-lg font-bold leading-none', m.overdue_items > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-foreground'].join(' ')}>{fmt(m.overdue_items)}</p>
                  <p className={['mt-1 text-[11px] leading-none', m.overdue_items > 0 ? 'text-rose-600/80 dark:text-rose-300/70' : 'text-muted-foreground'].join(' ')}>{m.overdue_items > 0 ? 'Action needed' : 'None'}</p>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-dashed border-border bg-card p-4 text-center text-xs text-muted-foreground">Data unavailable — connect to view live inventory.</div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Offline notice */}
      {!configured && (
        <motion.div variants={itemVariants}>
          <Card className="border-dashed border-border/80 bg-muted/20">
            <CardContent className="py-10 text-center">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-border">
                <Activity className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="mt-3 text-sm font-semibold text-foreground">Service temporarily unavailable</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">Your workspace will populate automatically when the connection is restored.</p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* ━━ Lab health — 4 metrics, one row, no repetition ━━━━━━━━━━━━━━━━━━━ */}
      {configured && (
        <motion.section variants={itemVariants} className="space-y-3">
          <SectionLabel action={<span className="hidden items-center gap-1 font-mono text-[11px] text-muted-foreground/60 sm:inline-flex"><TrendingUp className="h-3 w-3" /> Live</span>}>
            Lab health
          </SectionLabel>
          {metricsQ.isLoading ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-border bg-card p-5"><Skeleton className="h-4 w-20 rounded-full" /><Skeleton className="mt-4 h-7 w-16" /><Skeleton className="mt-3 h-1.5 w-full rounded-full" /></div>
              ))}
            </div>
          ) : metricsQ.isError ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">Could not load metrics.</p>
                <Button variant="outline" size="sm" className="h-8 rounded-full px-3 text-xs" onClick={() => void metricsQ.refetch()}>Retry</Button>
              </div>
            </div>
          ) : m ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="dashboard-card group relative overflow-hidden rounded-2xl bg-card p-5">
                <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[radial-gradient(ellipse_at_center,hsl(221_83%_40%_/_0.06),transparent_70%)]" />
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><Boxes className="h-3.5 w-3.5 text-primary" /> Catalog</p>
                <p className="mt-2 font-mono text-[26px] font-[800] leading-none tracking-tighter text-foreground">{fmt(m.active_component_types)} <span className="text-sm font-medium tracking-normal text-muted-foreground">SKUs</span></p>
                <p className="mt-1 text-xs text-muted-foreground"><span className="font-mono font-semibold text-foreground">{fmt(m.total_physical_units)}</span> units · {healthPct}% stocked</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${healthPct}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="h-full bg-foreground" />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-muted-foreground/70">{fmt(m.active_component_types - m.low_stock_count)} stable · {fmt(m.low_stock_count)} at risk</p>
              </div>

              <div className="dashboard-card rounded-2xl bg-card p-5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Available</p>
                <p className="mt-3 font-mono text-2xl font-bold leading-none tracking-tight text-foreground">{fmt(m.total_available_units)}</p>
                <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">{m.total_physical_units ? `${availPct}% of stock` : 'No stock'}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div initial={{ width: 0 }} animate={{ width: `${availPct}%` }} transition={{ duration: 0.8 }} className="h-full bg-emerald-500" /></div>
              </div>

              <div className="dashboard-card rounded-2xl bg-card p-5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><span className="h-2 w-2 rounded-full bg-amber-500" /> Reserved</p>
                <p className="mt-3 font-mono text-2xl font-bold leading-none tracking-tight text-foreground">{fmt(m.total_reserved_units)}</p>
                <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">{m.total_physical_units ? `${reservedPct}% on loan` : '—'}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div initial={{ width: 0 }} animate={{ width: `${reservedPct}%` }} transition={{ duration: 0.8, delay: 0.08 }} className="h-full bg-amber-500" /></div>
              </div>

              <div className={['dashboard-card rounded-2xl p-5', m.low_stock_count > 0 ? 'border-amber-200/70 bg-amber-50/40 dark:border-amber-900/30 dark:bg-amber-950/15' : 'bg-card'].join(' ')}>
                <p className={['flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider', m.low_stock_count > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'].join(' ')}><CircleAlert className="h-3.5 w-3.5" /> Low stock</p>
                <p className="mt-3 font-mono text-2xl font-bold leading-none tracking-tight text-foreground">{fmt(m.low_stock_count)}</p>
                <p className="mt-1 text-xs text-muted-foreground">SKUs ≤ threshold</p>
                <Link to="/inventory" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline dark:text-amber-300">
                  View inventory <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ) : null}
        </motion.section>
      )}

      {/* ━━ Quick actions — single row, restrained ━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <motion.section variants={itemVariants} className="space-y-3">
        <SectionLabel>Quick actions</SectionLabel>
        {isStaff ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/borrowing" className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-foreground bg-foreground p-4 text-background shadow-sm transition hover:bg-foreground/90">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/10"><ClipboardList className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none">Loan queue</p><p className="mt-1 truncate text-xs text-white/70">{m ? `${fmt(m.pending_requests)} pending` : 'Review & issue'}</p></div>
              <ArrowRight className="h-4 w-4 shrink-0 opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
            </Link>
            <Link to="/inventory" className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-foreground/10 hover:shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Plus className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none text-foreground">Receive stock</p><p className="mt-1 text-xs text-muted-foreground">Log incoming units</p></div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
            </Link>
            <Link to="/inventory" className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-foreground/10 hover:shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Search className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none text-foreground">Browse catalog</p><p className="mt-1 text-xs text-muted-foreground">SKUs & bins</p></div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
            </Link>
            <Link to="/reports" className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-foreground/10 hover:shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><FileBarChart className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none text-foreground">Reports</p><p className="mt-1 text-xs text-muted-foreground">Export CSV</p></div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/borrowing" className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-foreground bg-foreground p-4 text-background shadow-sm transition hover:bg-foreground/90">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/10"><Plus className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none">New request</p><p className="mt-1 text-xs text-white/70">Borrow components</p></div>
              <ArrowRight className="h-4 w-4 shrink-0 opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
            </Link>
            <Link to="/inventory" className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-foreground/10 hover:shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Search className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none text-foreground">Browse catalog</p><p className="mt-1 text-xs text-muted-foreground">Check availability</p></div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
            </Link>
            <Link to="/borrowing" className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-foreground/10 hover:shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><History className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none text-foreground">My loans</p><p className="mt-1 text-xs text-muted-foreground">Track status</p></div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
            </Link>
            <Link to="/inventory" className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-foreground/10 hover:shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Cpu className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-none text-foreground">Find components</p><p className="mt-1 text-xs text-muted-foreground">Storage bins</p></div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
            </Link>
          </div>
        )}
      </motion.section>

      {/* ━━ Main layout: 2:1 — workload left, activity right ━━━━━━━━━━━━━━━━ */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left — 2 cols */}
        <div className="space-y-6 lg:col-span-2">

          {/* Deadlines */}
          <Card className="dashboard-card">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-foreground text-background"><Timer className="h-3.5 w-3.5" /></span>
                  Upcoming deadlines
                </CardTitle>
                <Link to="/borrowing" className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  View loans <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              <CardDescription className="text-xs">Returns due soonest first — overdue at the top.</CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {borrowsQ.isLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[56px] w-full rounded-2xl" />)}</div>
              ) : borrowsQ.isError ? (
                <div className="rounded-2xl border border-border bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                  Could not load deadlines. <button type="button" onClick={() => void borrowsQ.refetch()} className="font-medium text-foreground underline underline-offset-4">Retry</button>
                </div>
              ) : upcomingDeadlines.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
                  <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white"><CheckCircle2 className="h-4 w-4" /></span>
                  <p className="mt-2 text-xs font-semibold text-foreground">No upcoming deadlines</p>
                  <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
                    {recentBorrows.length === 0 ? 'Create a borrowing request to see due dates here.' : 'All active loans are on schedule.'}
                  </p>
                  {recentBorrows.length === 0 && <Button asChild size="sm" className="mt-3 h-7 rounded-full px-3 text-xs"><Link to="/borrowing">Create request</Link></Button>}
                </div>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
                  {upcomingDeadlines.map((r: BorrowRequestWithDetails) => {
                    const due = r.expected_return_date ?? r.required_date;
                    const d = daysUntil(due);
                    const overdue = isBorrowRequestOverdue(r);
                    const label = d === null ? '—' : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : d !== null && d < 0 ? `${Math.abs(d)}d overdue` : `In ${d}d`;
                    return (
                      <li key={r.id} className={['flex items-center gap-3 px-3.5 py-3', overdue ? 'bg-rose-50/60 dark:bg-rose-950/20' : 'bg-card'].join(' ')}>
                        <span className={['flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[11px] font-bold', overdue ? 'border-rose-200 bg-rose-500 text-white dark:border-rose-900/40' : d !== null && d <= 2 ? 'border-amber-200 bg-amber-500 text-white' : 'border-border bg-muted/40 text-muted-foreground'].join(' ')}>
                          {d !== null && d < 0 ? '!' : d ?? '—'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold leading-none text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                          <p className="mt-1 truncate text-[11px] text-muted-foreground">{r.purpose ?? '—'} · due {fmtDate(due)}</p>
                        </div>
                        <span className={['shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold', overdue ? 'bg-rose-500 text-white' : d !== null && d <= 2 ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'].join(' ')}>{label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Workload — filtered list, single source for attention */}
          <Card className="dashboard-card">
            <CardHeader className="p-5 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-500 text-white"><AlertTriangle className="h-3.5 w-3.5" /></span>
                  {isStaff ? 'Workload' : 'My requests'}
                </CardTitle>
                {/* tiny filter pills — real functionality, not decoration */}
                <div className="flex items-center gap-1 rounded-full border border-border bg-muted/30 p-1">
                  {(['all', 'pending', 'overdue'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWlFilter(k)}
                      className={['rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition', wlFilter === k ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:text-foreground'].join(' ')}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
              <CardDescription className="text-xs">
                {isStaff ? 'Filter by status to triage — pending first, overdue next.' : 'Filter your loan requests by status.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-5 pt-0">
              {/* staff banners — only when relevant */}
              {isStaff && m && m.pending_requests > 0 && wlFilter !== 'overdue' && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 dark:border-amber-900/30 dark:bg-amber-950/20">
                  <p className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-white"><Inbox className="h-3 w-3" /></span>
                    {fmt(m.pending_requests)} awaiting approval
                  </p>
                  <Button asChild size="sm" className="h-7 rounded-full px-3 text-xs"><Link to="/borrowing">Review</Link></Button>
                </div>
              )}
              {isStaff && m && m.overdue_items > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-3.5 py-3 dark:border-rose-900/30 dark:bg-rose-950/20">
                  <p className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white"><Timer className="h-3 w-3" /></span>
                    {fmt(m.overdue_items)} overdue return{m.overdue_items === 1 ? '' : 's'}
                  </p>
                  <span className="hidden text-[11px] text-rose-600/80 dark:text-rose-300/70 sm:inline">Past expected return</span>
                </div>
              )}

              {/* filtered list */}
              {borrowsQ.isLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[56px] w-full rounded-2xl" />)}</div>
              ) : borrowsQ.isError ? (
                <div className="rounded-2xl border border-border bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                  Could not load requests. <button type="button" onClick={() => void borrowsQ.refetch()} className="font-medium text-foreground underline underline-offset-4">Retry</button>
                </div>
              ) : workloadItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
                  <ClipboardList className="mx-auto h-5 w-5 text-muted-foreground/50" />
                  <p className="mt-2 text-xs font-semibold text-foreground">No matching requests</p>
                  <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-muted-foreground">Try a different filter or create a new borrowing request.</p>
                  <Button asChild size="sm" className="mt-3 h-7 rounded-full px-3 text-xs"><Link to="/borrowing">Create request</Link></Button>
                </div>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
                  {workloadItems.map((r: BorrowRequestWithDetails) => (
                    <li key={r.id} className="flex items-center gap-3 bg-card px-3.5 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40 font-mono text-[10px] leading-none text-muted-foreground">
                        {(r.request_number ?? r.id).toString().slice(0, 6)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold leading-none text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                        <p className="mt-1 truncate text-[11px] text-muted-foreground">{r.purpose ?? '—'} · {fmtDate(r.expected_return_date ?? r.required_date)}</p>
                      </div>
                      <Badge variant="outline" className={['shrink-0 rounded-full font-mono text-[11px] capitalize', statusPill(r.status)].join(' ')}>
                        {r.status.replace('_', ' ')}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}

              {/* staff low-stock — kept but de-duplicated (no second low-stock card elsewhere) */}
              {isStaff && (
                <div className="border-t border-border pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-foreground">Low stock</p>
                    <Link to="/inventory" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
                      Inventory <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {lowStockQ.isLoading ? (
                    <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[56px] w-full rounded-2xl" />)}</div>
                  ) : lowStockQ.isError ? (
                    <div className="rounded-2xl border border-border bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">Could not load low-stock items. <button type="button" onClick={() => void lowStockQ.refetch()} className="font-medium text-foreground underline underline-offset-4">Retry</button></div>
                  ) : lowStock.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-3 py-6 text-center">
                      <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white"><CheckCircle2 className="h-4 w-4" /></span>
                      <p className="mt-2 text-xs font-semibold text-foreground">All SKUs above threshold</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
                      {lowStock.map((row) => {
                        const pct = fuelPct(row.available_quantity, row.min_threshold);
                        return (
                          <li key={row.id} className="flex items-center gap-3 bg-card px-3.5 py-3">
                            <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40 font-mono text-[10px] leading-none text-muted-foreground sm:flex">
                              {row.sku.slice(0, 6)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold leading-none text-foreground">{row.name}</p>
                              <p className="mt-1 flex items-center gap-1.5 truncate font-mono text-[11px] text-muted-foreground"><span className="truncate">{row.sku}</span><span className="h-1 w-1 shrink-0 rounded-full bg-border" /><span className="truncate">{row.category_name ?? 'Uncategorized'}</span></p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-mono text-xs font-bold leading-none text-foreground">{row.available_quantity} / {row.min_threshold}</p>
                              <div className="mt-1.5 h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className={['h-full', pct <= 25 ? 'bg-rose-500' : pct <= 60 ? 'bg-amber-500' : 'bg-emerald-500'].join(' ')} style={{ width: `${pct}%` }} /></div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Stock distribution — compact, no heavy table */}
          <Card className="dashboard-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 p-5 pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border"><Target className="h-3.5 w-3.5" /></span>
                Stock distribution
              </CardTitle>
              <span className="rounded-full bg-muted px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground">{m ? fmt(m.total_physical_units) : '—'} units</span>
            </CardHeader>
            <CardContent className="p-5 pt-2">
              {m ? (
                <>
                  <div className="flex h-2.5 overflow-hidden rounded-full border border-border bg-muted/60 p-0.5">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${availPct}%` }} transition={{ duration: 0.8 }} className="rounded-full bg-emerald-500" />
                    <motion.div initial={{ width: 0 }} animate={{ width: `${reservedPct}%` }} transition={{ duration: 0.8, delay: 0.1 }} className="rounded-full bg-amber-400" />
                    <div className="flex-1" />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-2xl border border-border bg-muted/20 px-3 py-2.5">
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Available</span>
                      <span className="mt-1 block font-mono text-sm font-bold text-foreground">{fmt(m.total_available_units)}</span>
                      <span className="text-[11px] text-muted-foreground">{availPct}%</span>
                    </div>
                    <div className="rounded-2xl border border-border bg-muted/20 px-3 py-2.5">
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-amber-400" /> On loan</span>
                      <span className="mt-1 block font-mono text-sm font-bold text-foreground">{fmt(m.total_reserved_units)}</span>
                      <span className="text-[11px] text-muted-foreground">{reservedPct}%</span>
                    </div>
                    <div className="rounded-2xl border border-border bg-muted/20 px-3 py-2.5">
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-foreground" /> In stock</span>
                      <span className="mt-1 block font-mono text-sm font-bold text-foreground">{healthPct}%</span>
                      <span className="text-[11px] text-muted-foreground">catalog</span>
                    </div>
                  </div>
                  {categories.length > 0 && (
                    <div className="mt-4 border-t border-border pt-4">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-semibold text-foreground">Top categories</p>
                        <Link to="/inventory" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">Open catalog <ChevronRight className="h-3 w-3" /></Link>
                      </div>
                      <div className="space-y-2.5">
                        {categories.map((row) => {
                          const maxPhysical = categories[0]?.total_physical ?? 1;
                          const pct = Math.max(6, Math.round((row.total_physical / maxPhysical) * 100));
                          return (
                            <div key={row.category_name} className="flex items-center gap-3">
                              <span className="w-24 shrink-0 truncate text-xs font-medium text-foreground sm:w-28">{row.category_name}</span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} /></div>
                              <span className="w-12 shrink-0 text-right font-mono text-xs text-muted-foreground">{fmt(row.total_physical)}</span>
                              {row.low_stock_count > 0 && <span className="rounded-full bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-300">{row.low_stock_count} low</span>}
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

        {/* Right — 1 col: activity + modules */}
        <div className="space-y-6">
          <Card className="dashboard-card">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-foreground text-background"><History className="h-3.5 w-3.5" /></span>
                Recent activity
              </CardTitle>
              <CardDescription className="text-xs">{isStaff ? 'Latest stock movements and loan events.' : 'Your most recent loan requests.'}</CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {isStaff ? (
                txQ.isLoading || borrowsQ.isLoading ? (
                  <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="flex gap-3"><Skeleton className="h-7 w-7 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div>)}</div>
                ) : recentTx.length === 0 && recentBorrows.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-3 py-8 text-center">
                    <Activity className="mx-auto h-5 w-5 text-muted-foreground/60" />
                    <p className="mt-2 text-xs font-semibold text-foreground">No recorded activity</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Movements and loan events appear here as they are logged.</p>
                  </div>
                ) : (
                  <ol className="relative border-l border-border pl-5">
                    {(() => {
                      type Ico = React.ComponentType<{ className?: string }>;
                      const txItems = recentTx.map((t: TransactionReportRow) => ({
                        key: `tx-${t.id}`, at: t.created_at, title: String(t.transaction_type).replace(/_/g, ' '), subtitle: `${t.component_name ?? t.component_sku ?? 'Component'} · ${t.quantity > 0 ? '+' : ''}${t.quantity} → ${t.new_quantity}`, meta: `${t.performed_by_name ?? 'System'} · ${fmtTime(t.created_at)}`, icon: (t.transaction_type === 'stock_in' ? Plus : t.transaction_type === 'damaged_loss' ? AlertTriangle : Layers) as Ico, tone: t.transaction_type === 'stock_in' ? 'bg-emerald-500 text-white' : t.transaction_type === 'damaged_loss' ? 'bg-rose-500 text-white' : 'bg-foreground text-background',
                      }));
                      const borrowItems = recentBorrows.slice(0, 3).map((r: BorrowRequestWithDetails) => ({
                        key: `br-${r.id}`, at: r.created_at, title: `Request ${r.request_number ?? ''}`, subtitle: (r.purpose ?? '').slice(0, 56) || 'Borrow request', meta: `${r.requester?.full_name ?? 'Member'} · ${fmtTime(r.created_at)}`, icon: ClipboardList as Ico, tone: 'bg-amber-500 text-white',
                      }));
                      const merged = [...txItems, ...borrowItems].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 6);
                      return merged.map((it) => {
                        const Ic = it.icon;
                        return (
                          <li key={it.key} className="relative py-3 first:pt-1">
                            <span className={['absolute -left-[25px] flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-card', it.tone].join(' ')}>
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
                      <li key={r.id} className="relative py-3 first:pt-1">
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

          {/* Modules — compact, kept for test compatibility */}
          <div className="space-y-3">
            <h3 className="px-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">System modules</h3>
            <div className="grid grid-cols-1 gap-3">
              <Card className="dashboard-card group">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-sm font-semibold leading-tight">Component Inventory</CardTitle>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border"><Cpu className="h-4 w-4" /></span>
                  </div>
                  <CardDescription className="text-xs leading-relaxed">Browse catalog, verify stock, and check bin locations.</CardDescription>
                  {m && <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant="secondary" className="rounded-full font-mono text-[11px]">{fmt(m.active_component_types)} SKUs</Badge><Badge variant="outline" className="rounded-full font-mono text-[11px]">{fmt(m.total_available_units)} avail</Badge></div>}
                </CardHeader>
                <CardContent className="p-4 pt-0"><Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full border-border bg-card text-xs"><Link to="/inventory">Open catalog <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link></Button></CardContent>
              </Card>

              <Card className="dashboard-card group">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-sm font-semibold leading-tight">Borrowing Requests</CardTitle>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border"><ClipboardList className="h-4 w-4" /></span>
                  </div>
                  <CardDescription className="text-xs leading-relaxed">{isStaff ? 'Review requests, approve hardware, and record returns.' : 'Submit loan requests and track approval status.'}</CardDescription>
                  {m && <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant={m.pending_requests > 0 ? 'default' : 'secondary'} className="rounded-full font-mono text-[11px]">{fmt(m.pending_requests)} pending</Badge><Badge variant="outline" className="rounded-full font-mono text-[11px]">{fmt(m.issued_items)} on loan</Badge></div>}
                </CardHeader>
                <CardContent className="p-4 pt-0"><Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full border-border bg-card text-xs"><Link to="/borrowing">{isStaff ? 'Manage requests' : 'View my requests'} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link></Button></CardContent>
              </Card>

              {isAdmin ? (
                <>
                  <Card className="dashboard-card group">
                    <CardHeader className="p-4 pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="text-sm font-semibold">User Management</CardTitle>
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border"><Users className="h-4 w-4" /></span>
                      </div>
                      <CardDescription className="text-xs leading-relaxed">Administer users, roles, and permissions.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-4 pt-0"><Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full border-border bg-card text-xs"><Link to="/users">Manage users <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link></Button></CardContent>
                  </Card>
                  <Card className="dashboard-card group">
                    <CardHeader className="p-4 pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="text-sm font-semibold">Reports & Audit</CardTitle>
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border"><FileBarChart className="h-4 w-4" /></span>
                      </div>
                      <CardDescription className="text-xs leading-relaxed">Audit logs and transaction records.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-4 pt-0"><Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full border-border bg-card text-xs"><Link to="/reports">Open reports <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link></Button></CardContent>
                  </Card>
                </>
              ) : isStaff ? (
                <Card className="dashboard-card group">
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-3">
                      <CardTitle className="text-sm font-semibold">Reports & Audit</CardTitle>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border"><FileBarChart className="h-4 w-4" /></span>
                    </div>
                    <CardDescription className="text-xs leading-relaxed">Audit logs and transaction records.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-4 pt-0"><Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full border-border bg-card text-xs"><Link to="/reports">Open reports <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link></Button></CardContent>
                </Card>
              ) : (
                <Card className="flex flex-col justify-center border-dashed border-border/80 bg-muted/20 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground"><ShieldCheck className="h-4 w-4" /> Staff modules restricted</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">User management and audit records are available to lab staff and administrators.</p>
                </Card>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Onboarding strip — quiet, useful, not an afterthought */}
      {!isStaff ? (
        <motion.div variants={itemVariants}>
          <Card className="dashboard-card">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-foreground text-background"><BookOpen className="h-3.5 w-3.5" /></span>
                <CardTitle className="text-sm font-semibold">Borrowing procedure</CardTitle>
              </div>
              <CardDescription className="text-xs">Four steps from catalog to counter.</CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { n: 1, title: 'Browse catalog', desc: 'Verify stock and bin locations.' },
                  { n: 2, title: 'Submit request', desc: 'List components with purpose and due date.' },
                  { n: 3, title: 'Collect hardware', desc: 'Approved requests issued at the counter.' },
                  { n: 4, title: 'Return on time', desc: 'Return by due date to keep privileges.' },
                ].map((s) => (
                  <div key={s.n} className="rounded-2xl border border-border bg-muted/20 p-4">
                    <div className="flex items-center gap-2 font-semibold text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground font-mono text-[11px] text-background">{s.n}</span><span>{s.title}</span></div>
                    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{s.desc}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <motion.div variants={itemVariants}>
          <Card className="dashboard-card">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-foreground text-background"><Wrench className="h-3.5 w-3.5" /></span>
                <CardTitle className="text-sm font-semibold">Staff operations</CardTitle>
              </div>
              <CardDescription className="text-xs">Standard duty cycle for lab staff.</CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-2xl border border-border bg-muted/20 p-4">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground"><Clock className="h-3.5 w-3.5 text-amber-600" /> Request approval</div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">Review pending requests. Approvals reserve stock atomically.</p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/20 p-4">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground"><Truck className="h-3.5 w-3.5 text-sky-600" /> Hardware issuance</div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">Record handovers so quantities reflect the physical counter.</p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/20 p-4">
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
