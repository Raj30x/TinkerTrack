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
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { MagneticButton } from '@/components/common/MagneticButton';
import { PulsingDot, FloatingElement, ShimmerBar } from '@/components/common/MotionPrimitives';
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
    <div className="min-h-[100dvh] p-4 sm:p-5 lg:p-6">
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="mx-auto max-w-[1400px] space-y-8">
        
        {/* ━━ HERO — Asymmetric Split Layout (DESIGN_VARIANCE: 8) ━━━━━━━━━━━━━━━━━━━ */}
        <motion.section variants={itemVariants} className="relative overflow-hidden rounded-[2.5rem] border border-blue-200 bg-white shadow-[0_20px_40px_-15px_rgba(15,23,42,0.08)] dark:border-blue-900/40 dark:bg-slate-900">
          {/* Background radial gradients matching blue theme */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -right-32 top-0 h-[600px] w-[600px] rounded-full bg-[radial-gradient(ellipse_at_center,hsl(221_83%_53%_/_0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_center,hsl(217_91%_60%_/_0.12),transparent_70%)]" />
            <div className="absolute -left-24 bottom-0 h-[500px] w-[500px] rounded-full bg-[radial-gradient(ellipse_at_center,hsl(199_89%_48%_/_0.06),transparent_68%)] dark:bg-[radial-gradient(ellipse_at_center,hsl(199_89%_48%_/_0.08),transparent_68%)]" />
          </div>

          <div className="relative grid min-h-[380px] grid-cols-1 gap-8 p-8 sm:p-10 lg:grid-cols-[1.4fr_1fr]">
            {/* Left — Content (Left-aligned, anti-center bias) */}
            <div className="flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-2.5">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.2 }}
                  className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1.5 backdrop-blur dark:border-blue-900/40 dark:bg-blue-950/30"
                >
                  <PulsingDot className="bg-primary" />
                  <span className="font-display text-xs font-bold uppercase tracking-[0.15em] text-primary">Live System</span>
                </motion.div>
                <Badge variant="outline" className="rounded-full border-blue-200 bg-white/60 px-3 py-1 font-mono text-[11px] font-semibold capitalize backdrop-blur dark:border-blue-900/40 dark:bg-slate-800/60">
                  {roleLabel}
                </Badge>
              </div>

              {/* Premium Typography — tracking-tighter, no Inter */}
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                className="mt-6 font-display text-4xl font-[800] leading-none tracking-tighter text-foreground md:text-5xl lg:text-6xl"
              >
                {greeting()},<br />
                <span className="bg-gradient-to-br from-primary to-primary/60 bg-clip-text text-transparent">{firstName}</span>
              </motion.h1>
              
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="mt-4 max-w-[65ch] text-base leading-relaxed text-muted-foreground"
              >
                {isStaff
                  ? 'Command center for lab operations. Review loan requests, track stock health, and manage hardware distribution from a unified workspace.'
                  : `Your electronics lab workspace for ${todayLong.split(',')[0]}. Submit loan requests, track approvals, and manage your active hardware loans.`}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.4 }}
                className="mt-6 flex flex-wrap items-center gap-3"
              >
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={refreshAll} 
                  disabled={metricsQ.isFetching} 
                  className="h-9 gap-2 rounded-full border-blue-200 bg-white/80 text-xs font-semibold backdrop-blur transition hover:border-primary hover:bg-primary hover:text-white dark:border-blue-900/40 dark:bg-slate-800/60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${metricsQ.isFetching ? 'animate-spin' : ''}`} />
                  Refresh Data
                </Button>
                <div className="flex items-center gap-2 rounded-full border border-blue-200 bg-white/60 px-3 py-1.5 backdrop-blur dark:border-blue-900/40 dark:bg-slate-800/40">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" />
                  <span className="font-mono text-xs font-medium text-foreground">{todayShort}</span>
                </div>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="mt-4 text-xs text-muted-foreground/70"
              >
                Signed in as <span className="font-semibold text-foreground">{userName}</span>
                {profile?.department && <span> · {profile.department}</span>}
              </motion.p>
            </div>

            {/* Right — Today's Snapshot (Elevated card) */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.25 }}
              className="flex items-center"
            >
              <div className="w-full rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.08)] dark:border-blue-900/40 dark:bg-slate-800/80">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">Today</h2>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-primary dark:border-blue-900/40 dark:bg-blue-950/30">
                    {todayShort}
                  </span>
                </div>
                
                {metricsQ.isLoading ? (
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-24 rounded-2xl" />
                    ))}
                  </div>
                ) : m ? (
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.5, type: 'spring', stiffness: 100, damping: 20 }}
                      className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4 text-center dark:border-blue-900/30 dark:from-blue-950/20 dark:to-slate-800"
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Pending</p>
                      <p className="mt-2 font-mono text-2xl font-[900] leading-none text-foreground">{fmt(m.pending_requests)}</p>
                      <p className="mt-1.5 text-[11px] leading-none text-muted-foreground">{m.pending_requests === 0 ? 'All clear' : 'Awaiting review'}</p>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.6, type: 'spring', stiffness: 100, damping: 20 }}
                      className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4 text-center dark:border-blue-900/30 dark:from-blue-950/20 dark:to-slate-800"
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Active</p>
                      <p className="mt-2 font-mono text-2xl font-[900] leading-none text-foreground">{fmt(m.issued_items)}</p>
                      <p className="mt-1.5 text-[11px] leading-none text-muted-foreground">{m.overdue_items > 0 ? `${fmt(m.overdue_items)} overdue` : 'On schedule'}</p>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.7, type: 'spring', stiffness: 100, damping: 20 }}
                      className={[
                        'relative overflow-hidden rounded-2xl border p-4 text-center',
                        m.overdue_items > 0
                          ? 'border-rose-200 bg-gradient-to-br from-rose-50 to-white dark:border-rose-900/30 dark:from-rose-950/20 dark:to-slate-800'
                          : 'border-blue-100 bg-gradient-to-br from-blue-50 to-white dark:border-blue-900/30 dark:from-blue-950/20 dark:to-slate-800',
                      ].join(' ')}
                    >
                      {m.overdue_items > 0 && <ShimmerBar className="absolute inset-0 opacity-30" />}
                      <p className={[
                        'text-[10px] font-bold uppercase tracking-wider',
                        m.overdue_items > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
                      ].join(' ')}>
                        Overdue
                      </p>
                      <p className={[
                        'mt-2 font-mono text-2xl font-[900] leading-none',
                        m.overdue_items > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-foreground',
                      ].join(' ')}>
                        {fmt(m.overdue_items)}
                      </p>
                      <p className={[
                        'mt-1.5 text-[11px] leading-none',
                        m.overdue_items > 0 ? 'text-rose-600/80 dark:text-rose-400/80' : 'text-muted-foreground',
                      ].join(' ')}>
                        {m.overdue_items > 0 ? 'Needs attention' : 'None'}
                      </p>
                    </motion.div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-blue-200 bg-blue-50/30 p-6 text-center text-xs text-muted-foreground dark:border-blue-900/30 dark:bg-blue-950/10">
                    Data unavailable. Connect to view live metrics.
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* Offline notice */}
        {!configured && (
          <motion.div variants={itemVariants}>
            <Card className="border-dashed border-blue-200 bg-blue-50/20 dark:border-blue-900/30 dark:bg-blue-950/10">
              <CardContent className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-blue-200 bg-white shadow-sm dark:border-blue-900/40 dark:bg-slate-800">
                  <Activity className="h-5 w-5 text-primary" />
                </div>
                <p className="mt-4 font-display text-sm font-bold text-foreground">Service temporarily unavailable</p>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Your workspace will populate automatically when the connection is restored.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ━━ LAB HEALTH — Bento Grid (asymmetric, perpetual motion) ━━━━━━━━━━━━━━━━ */}
        {configured && (
          <motion.section variants={itemVariants} className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">
                Lab Health
              </h2>
              <div className="flex items-center gap-2">
                <PulsingDot className="bg-emerald-500" />
                <span className="font-mono text-[11px] font-medium text-muted-foreground">Live Metrics</span>
              </div>
            </div>

            {metricsQ.isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-[200px] rounded-[2.5rem]" />
                ))}
              </div>
            ) : metricsQ.isError ? (
              <div className="rounded-[2.5rem] border border-blue-200 bg-white p-6 dark:border-blue-900/40 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-muted-foreground">Could not load metrics.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-full border-blue-200 text-xs dark:border-blue-900/40"
                    onClick={() => void metricsQ.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              </div>
            ) : m ? (
              <motion.div 
                className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {/* Catalog Card — Largest, 2x height on desktop */}
                <motion.div
                  variants={itemVariants}
                  className="group relative overflow-hidden rounded-[2.5rem] border border-blue-200 bg-white p-8 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-blue-900/40 dark:bg-slate-800 md:col-span-1 md:row-span-2"
                >
                  {/* Radial gradient background */}
                  <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[radial-gradient(ellipse_at_center,hsl(221_83%_53%_/_0.1),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_center,hsl(217_91%_60%_/_0.15),transparent_70%)]" />
                  
                  <div className="relative">
                    <div className="flex items-center gap-2.5">
                      <FloatingElement delay={0.2}>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/20">
                          <Boxes className="h-5 w-5" />
                        </div>
                      </FloatingElement>
                      <div>
                        <p className="font-display text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">
                          Catalog
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground/70">Component SKUs</p>
                      </div>
                    </div>

                    <div className="mt-8">
                      <p className="font-mono text-5xl font-[900] leading-none tracking-tighter text-foreground">
                        {fmt(m.active_component_types)}
                      </p>
                      <p className="mt-2 text-sm font-medium text-muted-foreground">
                        Active SKU types
                      </p>
                    </div>

                    <div className="mt-6 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Total units</span>
                        <span className="font-mono font-bold text-foreground">{fmt(m.total_physical_units)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Health score</span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{healthPct}%</span>
                      </div>
                    </div>

                    <div className="mt-6">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Stock status</span>
                        <span className="font-mono font-semibold text-foreground">{fmt(m.active_component_types - m.low_stock_count)} / {fmt(m.active_component_types)}</span>
                      </div>
                      <div className="relative h-2 overflow-hidden rounded-full bg-blue-100 dark:bg-slate-700">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${healthPct}%` }}
                          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                          className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70"
                        />
                      </div>
                      <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                        {fmt(m.low_stock_count)} below threshold
                      </p>
                    </div>
                  </div>
                </motion.div>

                {/* Available Units */}
                <motion.div
                  variants={itemVariants}
                  className="group relative overflow-hidden rounded-[2.5rem] border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-emerald-900/30 dark:from-emerald-950/20 dark:to-slate-800"
                >
                  <div className="relative">
                    <div className="flex items-center gap-2">
                      <PulsingDot className="bg-emerald-500" />
                      <p className="font-display text-xs font-bold uppercase tracking-[0.15em] text-emerald-700 dark:text-emerald-400">
                        Available
                      </p>
                    </div>
                    <p className="mt-4 font-mono text-4xl font-[900] leading-none tracking-tighter text-foreground">
                      {fmt(m.total_available_units)}
                    </p>
                    <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {availPct}% of total stock
                    </p>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-emerald-100 dark:bg-slate-700">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${availPct}%` }}
                        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
                        className="h-full rounded-full bg-emerald-500"
                      />
                    </div>
                  </div>
                </motion.div>

                {/* Reserved Units */}
                <motion.div
                  variants={itemVariants}
                  className="group relative overflow-hidden rounded-[2.5rem] border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-amber-900/30 dark:from-amber-950/20 dark:to-slate-800"
                >
                  <div className="relative">
                    <div className="flex items-center gap-2">
                      <motion.span
                        animate={{
                          scale: [1, 1.2, 1],
                          opacity: [0.7, 1, 0.7],
                        }}
                        transition={{
                          duration: 2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="inline-block h-2 w-2 rounded-full bg-amber-500"
                      />
                      <p className="font-display text-xs font-bold uppercase tracking-[0.15em] text-amber-700 dark:text-amber-400">
                        Reserved
                      </p>
                    </div>
                    <p className="mt-4 font-mono text-4xl font-[900] leading-none tracking-tighter text-foreground">
                      {fmt(m.total_reserved_units)}
                    </p>
                    <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                      {reservedPct}% on loan
                    </p>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-amber-100 dark:bg-slate-700">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${reservedPct}%` }}
                        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.5 }}
                        className="h-full rounded-full bg-amber-500"
                      />
                    </div>
                  </div>
                </motion.div>

                {/* Low Stock Alert */}
                <motion.div
                  variants={itemVariants}
                  className={[
                    'group relative overflow-hidden rounded-[2.5rem] border p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06)]',
                    m.low_stock_count > 0
                      ? 'border-rose-200 bg-gradient-to-br from-rose-50 to-white dark:border-rose-900/30 dark:from-rose-950/20 dark:to-slate-800'
                      : 'border-blue-200 bg-gradient-to-br from-blue-50 to-white dark:border-blue-900/30 dark:from-blue-950/20 dark:to-slate-800',
                  ].join(' ')}
                >
                  {m.low_stock_count > 0 && (
                    <div className="pointer-events-none absolute inset-0">
                      <ShimmerBar className="opacity-20" />
                    </div>
                  )}
                  <div className="relative">
                    <div className="flex items-center gap-2">
                      <CircleAlert className={[
                        'h-4 w-4',
                        m.low_stock_count > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
                      ].join(' ')} />
                      <p className={[
                        'font-display text-xs font-bold uppercase tracking-[0.15em]',
                        m.low_stock_count > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-muted-foreground',
                      ].join(' ')}>
                        Low Stock
                      </p>
                    </div>
                    <p className={[
                      'mt-4 font-mono text-4xl font-[900] leading-none tracking-tighter',
                      m.low_stock_count > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-foreground',
                    ].join(' ')}>
                      {fmt(m.low_stock_count)}
                    </p>
                    <p className="mt-2 text-xs font-medium text-muted-foreground">
                      SKUs below threshold
                    </p>
                    {m.low_stock_count > 0 && (
                      <Link
                        to="/inventory"
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline dark:text-rose-400"
                      >
                        View inventory <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            ) : null}
          </motion.section>
        )}

        {/* ━━ QUICK ACTIONS — Magnetic Hover + Liquid Glass ━━━━━━━━━━━━━━━━━━━━━━ */}
        <motion.section variants={itemVariants} className="space-y-4">
          <div className="px-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">
              Quick Actions
            </h2>
          </div>

          {isStaff ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Primary CTA — Magnetic + Gradient */}
              <MagneticButton strength={0.2}>
                <Link
                  to="/borrowing"
                  className="group relative flex h-full items-center gap-4 overflow-hidden rounded-[2.5rem] border border-primary bg-gradient-to-br from-primary to-primary/80 p-6 text-white shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.1)_inset] transition hover:shadow-[0_12px_32px_rgba(15,23,42,0.18),0_0_0_1px_rgba(255,255,255,0.1)_inset] dark:from-primary dark:to-primary/90"
                >
                  {/* Liquid glass inner border */}
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  
                  <FloatingElement delay={0.3}>
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
                      <ClipboardList className="h-6 w-6" />
                    </div>
                  </FloatingElement>
                  
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight">Loan Queue</p>
                    <p className="mt-1 text-xs text-white/80">
                      {m ? `${fmt(m.pending_requests)} pending` : 'Review & issue'}
                    </p>
                  </div>
                  
                  <ArrowRight className="h-5 w-5 shrink-0 opacity-70 transition group-hover:translate-x-1 group-hover:opacity-100" />
                </Link>
              </MagneticButton>

              {/* Secondary actions with liquid glass */}
              <MagneticButton strength={0.15}>
                <Link
                  to="/inventory"
                  className="group flex h-full items-center gap-4 rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06),0_0_0_1px_rgba(255,255,255,0.6)_inset] transition hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:border-blue-900/40 dark:bg-slate-800/80 dark:shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.05)_inset]"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/30">
                    <Plus className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight text-foreground">Receive Stock</p>
                    <p className="mt-1 text-xs text-muted-foreground">Log incoming units</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </MagneticButton>

              <MagneticButton strength={0.15}>
                <Link
                  to="/inventory"
                  className="group flex h-full items-center gap-4 rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06),0_0_0_1px_rgba(255,255,255,0.6)_inset] transition hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:border-blue-900/40 dark:bg-slate-800/80 dark:shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.05)_inset]"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/30">
                    <Search className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight text-foreground">Browse Catalog</p>
                    <p className="mt-1 text-xs text-muted-foreground">SKUs & bins</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </MagneticButton>

              <MagneticButton strength={0.15}>
                <Link
                  to="/reports"
                  className="group flex h-full items-center gap-4 rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06),0_0_0_1px_rgba(255,255,255,0.6)_inset] transition hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:border-blue-900/40 dark:bg-slate-800/80 dark:shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.05)_inset]"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/30">
                    <FileBarChart className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight text-foreground">Reports</p>
                    <p className="mt-1 text-xs text-muted-foreground">Export CSV</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </MagneticButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MagneticButton strength={0.2}>
                <Link
                  to="/borrowing"
                  className="group relative flex h-full items-center gap-4 overflow-hidden rounded-[2.5rem] border border-primary bg-gradient-to-br from-primary to-primary/80 p-6 text-white shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.1)_inset] transition hover:shadow-[0_12px_32px_rgba(15,23,42,0.18),0_0_0_1px_rgba(255,255,255,0.1)_inset] dark:from-primary dark:to-primary/90"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <FloatingElement delay={0.3}>
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
                      <Plus className="h-6 w-6" />
                    </div>
                  </FloatingElement>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight">New Request</p>
                    <p className="mt-1 text-xs text-white/80">Borrow components</p>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 opacity-70 transition group-hover:translate-x-1 group-hover:opacity-100" />
                </Link>
              </MagneticButton>

              <MagneticButton strength={0.15}>
                <Link
                  to="/inventory"
                  className="group flex h-full items-center gap-4 rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06),0_0_0_1px_rgba(255,255,255,0.6)_inset] transition hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:border-blue-900/40 dark:bg-slate-800/80 dark:shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.05)_inset]"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/30">
                    <Search className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight text-foreground">Browse Catalog</p>
                    <p className="mt-1 text-xs text-muted-foreground">Check availability</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </MagneticButton>

              <MagneticButton strength={0.15}>
                <Link
                  to="/borrowing"
                  className="group flex h-full items-center gap-4 rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06),0_0_0_1px_rgba(255,255,255,0.6)_inset] transition hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:border-blue-900/40 dark:bg-slate-800/80 dark:shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.05)_inset]"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/30">
                    <History className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight text-foreground">My Loans</p>
                    <p className="mt-1 text-xs text-muted-foreground">Track status</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </MagneticButton>

              <MagneticButton strength={0.15}>
                <Link
                  to="/inventory"
                  className="group flex h-full items-center gap-4 rounded-[2.5rem] border border-blue-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06),0_0_0_1px_rgba(255,255,255,0.6)_inset] transition hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:border-blue-900/40 dark:bg-slate-800/80 dark:shadow-[0_8px_24px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.05)_inset]"
                >
                  <div className="pointer-events-none absolute inset-0 rounded-[2.5rem] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/30">
                    <Cpu className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold leading-tight text-foreground">Find Components</p>
                    <p className="mt-1 text-xs text-muted-foreground">Storage bins</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </MagneticButton>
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
