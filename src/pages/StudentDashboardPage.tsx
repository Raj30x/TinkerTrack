import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Cpu,
  ClipboardList,
  Search,
  History,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Timer,
  Plus,
  ChevronRight,
  BookOpen,
  Boxes,
  CalendarDays,
  ArrowUpRight,
  RefreshCw,
  GraduationCap,
  PackageOpen,
  Wrench,
  Clock3,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { inventoryService } from '@/services/inventory';
import { borrowingService } from '@/services/borrowing';
import type { BorrowRequestWithDetails } from '@/types/borrowing';
import { isBorrowRequestOverdue } from '@/types/borrowing';

// ── helpers ───────────────────────────────────────────────────────────────
const nf = new Intl.NumberFormat('en-US');
const fmt = (n: number) => nf.format(n);

function fmtDate(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtTime(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / 86400000);
}
function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
function statusMeta(status: string, overdue: boolean) {
  if (overdue) return { label: 'Overdue', cls: 'bg-[#E11D48] text-white border-[#E11D48]', dot: 'bg-[#E11D48]' };
  const s = status.toLowerCase();
  if (s === 'pending') return { label: 'Pending review', cls: 'bg-[#FFCC02] text-[#0F172A] border-[#FFCC02]', dot: 'bg-amber-500' };
  if (s === 'approved') return { label: 'Approved', cls: 'bg-emerald-600 text-white border-emerald-600', dot: 'bg-emerald-500' };
  if (s === 'issued' || s === 'partially_returned') return { label: s === 'partially_returned' ? 'Partly returned' : 'On loan', cls: 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-white dark:text-[#0F172A]', dot: 'bg-sky-500' };
  if (s === 'returned') return { label: 'Returned', cls: 'bg-white text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-300', dot: 'bg-slate-400' };
  if (s === 'rejected' || s === 'cancelled') return { label: s.charAt(0).toUpperCase() + s.slice(1), cls: 'bg-white text-rose-700 border-rose-200', dot: 'bg-rose-500' };
  return { label: status, cls: 'bg-white text-slate-600 border-slate-200', dot: 'bg-slate-400' };
}

// ── motion ────────────────────────────────────────────────────────────────
const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.05, delayChildren: 0.06 } } };
const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } },
};

// ════════════════════════════════════════════════════════════════════════════
export const StudentDashboardPage: React.FC = () => {
  const { user, profile, role } = useAuth();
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
    queryKey: ['student-inventory-metrics'],
    queryFn: async () => {
      const inv = await inventoryService.fetchInventoryMetrics();
      return {
        active_component_types: inv.activeComponents,
        total_available_units: inv.totalAvailableQuantity,
        generated_at: new Date().toISOString(),
      };
    },
    enabled: isSupabaseConfigured,
    staleTime: 45_000,
    refetchOnWindowFocus: false,
  });

  const borrowsQ = useQuery({
    queryKey: ['student-dashboard-borrows', userId],
    queryFn: () =>
      borrowingService.fetchBorrowRequests({
        page: 1,
        pageSize: 20,
        sortOrder: 'desc',
        ...(userId ? { userId } : {}),
      }),
    staleTime: 30_000,
  });

  const m = metricsQ.data;
  const borrows = useMemo(() => (borrowsQ.data?.data ?? []) as BorrowRequestWithDetails[], [borrowsQ.data]);
  const configured = isSupabaseConfigured;

  // personal stats derived from own requests (more meaningful than global metrics)
  const personal = useMemo(() => {
    const pending = borrows.filter(r => r.status === 'pending').length;
    const onLoan = borrows.filter(r => ['approved', 'issued', 'partially_returned'].includes(r.status)).length;
    const overdue = borrows.filter(r => isBorrowRequestOverdue(r)).length;
    const returned = borrows.filter(r => r.status === 'returned').length;
    return { pending, onLoan, overdue, returned, total: borrows.length };
  }, [borrows]);

  const upcomingDeadlines = useMemo(() => {
    const active = borrows.filter(r => ['approved', 'issued', 'partially_returned'].includes(r.status) && (r.expected_return_date || r.required_date));
    return active.slice().sort((a, b) => new Date((a.expected_return_date || a.required_date)!).getTime() - new Date((b.expected_return_date || b.required_date)!).getTime()).slice(0, 5);
  }, [borrows]);

  const [filter, setFilter] = useState<'all' | 'pending' | 'on_loan' | 'overdue'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    let out = borrows;
    if (filter === 'pending') out = out.filter(r => r.status === 'pending');
    if (filter === 'on_loan') out = out.filter(r => ['approved', 'issued', 'partially_returned'].includes(r.status));
    if (filter === 'overdue') out = out.filter(r => isBorrowRequestOverdue(r));
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      out = out.filter(r =>
        (r.request_number ?? '').toLowerCase().includes(q) ||
        (r.purpose ?? '').toLowerCase().includes(q) ||
        (r.items ?? []).some(it => (it.component?.name ?? '').toLowerCase().includes(q) || (it.component?.sku ?? '').toLowerCase().includes(q))
      );
    }
    return out.slice(0, 8);
  }, [borrows, filter, query]);

  const refreshAll = () => {
    void metricsQ.refetch();
    void borrowsQ.refetch();
  };

  const todayLong = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const todayShort = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });

  return (
    <div className="dashboard-frame p-3 sm:p-4 lg:p-5">
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="mx-auto max-w-[980px] space-y-5 pb-24 lg:pb-8">
      {/* ── Identity bar — hero within the board ───────────────────────── */}
      <motion.div variants={itemVariants} className="dashboard-card rounded-[1.4rem] bg-white dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white dark:bg-white dark:text-[#0F172A]">
                <GraduationCap className="h-3 w-3" /> Student workspace
              </span>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] capitalize text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {roleLabel}
              </span>
              <span className="hidden items-center gap-1.5 font-mono text-[11px] text-slate-400 sm:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Live
              </span>
            </div>
            <h1 className="mt-3 text-[22px] font-[750] leading-none tracking-[-0.02em] text-[#0F172A] dark:text-white sm:text-[26px]">
              {greeting()}, {firstName}
            </h1>
            <p className="mt-1.5 max-w-[55ch] text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              Your bench for {todayLong}. Keep loans and due dates in one view.
              <span className="hidden sm:inline"> — {userName}{profile?.department ? ` · ${profile.department}` : ''}</span>
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={refreshAll}
                disabled={metricsQ.isFetching || borrowsQ.isFetching}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${metricsQ.isFetching || borrowsQ.isFetching ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                <CalendarDays className="h-3 w-3" /> {todayShort}
              </span>
              {m?.generated_at && (
                <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">Updated {fmtTime(m.generated_at)}</span>
              )}
            </div>
          </div>

          {/* avatar / bench mark — hidden on very small, visible from sm */}
          <div className="hidden shrink-0 flex-col items-end gap-2 sm:flex">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFCC02] text-[#0F172A] ring-1 ring-black/5">
              <span className="font-mono text-sm font-bold tracking-tight">{firstName.slice(0, 2).toUpperCase()}</span>
            </div>
            <span className="rounded-full bg-slate-900 px-2.5 py-1 text-center font-mono text-[10px] leading-none text-white dark:bg-white dark:text-slate-900">
              {todayShort}
            </span>
          </div>
        </div>

        {/* bench-rule divider */}
        <div className="h-px bg-[repeating-linear-gradient(90deg,#E2E8F0_0_8px,transparent_8px_12px)] dark:bg-[repeating-linear-gradient(90deg,#1e293b_0_8px,transparent_8px_12px)]" />

        {/* ── Personal stats — 3-up, thumb-friendly ───────────────────── */}
        <div className="grid grid-cols-3 gap-2 p-3 sm:p-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-slate-700 dark:bg-slate-800/50">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending</p>
            <p className="mt-1 font-mono text-xl font-bold leading-none tracking-tight text-[#0F172A] dark:text-white">{fmt(personal.pending)}</p>
            <p className="mt-1 text-[11px] leading-none text-slate-500">{personal.pending === 0 ? 'All clear' : 'Awaiting review'}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">On loan</p>
            <p className="mt-1 font-mono text-xl font-bold leading-none tracking-tight text-[#0F172A] dark:text-white">{fmt(personal.onLoan)}</p>
            <p className="mt-1 text-[11px] leading-none text-slate-500">{personal.overdue > 0 ? `${fmt(personal.overdue)} overdue` : 'On track'}</p>
          </div>
          <div className={['rounded-2xl border p-3 text-center', personal.overdue > 0 ? 'border-rose-200 bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/20' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'].join(' ')}>
            <p className={['text-[10px] font-semibold uppercase tracking-wider', personal.overdue > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'].join(' ')}>Overdue</p>
            <p className={['mt-1 font-mono text-xl font-bold leading-none tracking-tight', personal.overdue > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-[#0F172A] dark:text-white'].join(' ')}>{fmt(personal.overdue)}</p>
            <p className={['mt-1 text-[11px] leading-none', personal.overdue > 0 ? 'text-rose-600/80 dark:text-rose-300/70' : 'text-slate-500'].join(' ')}>{personal.overdue > 0 ? 'Return now' : 'None'}</p>
          </div>
        </div>

        {/* lab health compact — available units */}
        {configured && m && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Boxes className="h-3.5 w-3.5" /> {fmt(m.active_component_types)} SKUs · {fmt(m.total_available_units)} available
            </span>
            <Link to="/inventory" className="inline-flex items-center gap-1 font-medium text-[#0F172A] hover:underline dark:text-white">
              Open catalog <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        )}
      </motion.div>

      {!configured && (
        <motion.div variants={itemVariants}>
          <Card className="border-dashed">
            <CardContent className="py-8 text-center">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm font-semibold">Service temporarily unavailable</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">Your workspace will populate automatically when the connection is restored.</p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* ── Quick actions — 2x2 bento, 56px touch targets ─────────────── */}
      <motion.section variants={itemVariants} className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">Quick actions</h2>
          <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">Tap to go</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/borrowing"
            className="group flex min-h-[64px] items-center gap-3 rounded-2xl bg-[#0F172A] p-4 text-white shadow-sm transition hover:bg-[#0F172A]/90 active:scale-[0.98] dark:bg-white dark:text-[#0F172A]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/10 dark:bg-slate-900 dark:text-white">
              <Plus className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-none">New request</span>
              <span className="mt-1 block truncate text-xs opacity-70">Borrow components</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 opacity-60 transition group-hover:translate-x-0.5" />
          </Link>

          <Link
            to="/inventory"
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-[#0F172A] ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700">
              <Search className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-none text-[#0F172A] dark:text-white">Browse catalog</span>
              <span className="mt-1 block text-xs text-slate-500">Check availability</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            to="/borrowing"
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFCC02] text-[#0F172A]">
              <History className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-none text-[#0F172A] dark:text-white">My loans</span>
              <span className="mt-1 block text-xs text-slate-500">Track status</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            to="/inventory"
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
              <Cpu className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-none text-[#0F172A] dark:text-white">Find components</span>
              <span className="mt-1 block text-xs text-slate-500">Bins & locations</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>
        </div>
      </motion.section>

      {/* ── Your bench — deadlines + filtered loan rail ────────────────── */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Deadlines — bench tickets */}
        <Card className="dashboard-card overflow-hidden">
          <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFCC02] text-[#0F172A]">
                  <Timer className="h-3.5 w-3.5" />
                </span>
                Upcoming deadlines
              </CardTitle>
              <Link to="/borrowing" className="inline-flex h-7 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                View loans <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <CardDescription className="text-xs">Soonest due first — overdue at the top.</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            {borrowsQ.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[64px] w-full rounded-2xl" />)}</div>
            ) : borrowsQ.isError ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                Could not load deadlines. <button type="button" onClick={() => void borrowsQ.refetch()} className="font-medium text-[#0F172A] underline underline-offset-4 dark:text-white">Retry</button>
              </div>
            ) : upcomingDeadlines.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
                <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white"><CheckCircle2 className="h-4 w-4" /></span>
                <p className="mt-2 text-xs font-semibold text-[#0F172A] dark:text-white">No upcoming deadlines</p>
                <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-slate-500">
                  {borrows.length === 0 ? 'Create a borrowing request to see due dates here.' : 'All active loans are on schedule.'}
                </p>
                {borrows.length === 0 && <Button asChild size="sm" className="mt-3 h-8 rounded-full px-4 text-xs"><Link to="/borrowing">Create request</Link></Button>}
              </div>
            ) : (
              <div className="relative pl-4">
                {/* steel rail */}
                <div className="pointer-events-none absolute bottom-2 left-[7px] top-2 w-px bg-slate-200 dark:bg-slate-700" />
                <ul className="space-y-3">
                  {upcomingDeadlines.map((r) => {
                    const due = r.expected_return_date ?? r.required_date;
                    const d = daysUntil(due);
                    const overdue = isBorrowRequestOverdue(r);
                    const label = d === null ? '—' : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : d < 0 ? `${Math.abs(d)}d overdue` : `In ${d}d`;
                    return (
                      <li
                        key={r.id}
                        className={[
                          'relative overflow-hidden rounded-2xl border bg-white dark:bg-slate-900',
                          overdue ? 'border-rose-200 dark:border-rose-900/40' : d !== null && d <= 2 ? 'border-amber-200 dark:border-amber-900/30' : 'border-slate-200 dark:border-slate-700',
                        ].join(' ')}
                      >
                        {/* perforated left edge */}
                        <div className="pointer-events-none absolute bottom-0 left-0 top-0 flex w-3 flex-col items-center justify-around py-2 opacity-60">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                        </div>
                        {/* left accent bar */}
                        <div className={['absolute bottom-0 left-0 top-0 w-1', overdue ? 'bg-rose-500' : d !== null && d <= 2 ? 'bg-amber-500' : 'bg-slate-900 dark:bg-slate-600'].join(' ')} />
                        <div className="flex items-center gap-3 py-3 pl-6 pr-3">
                          <span className={['flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[11px] font-bold', overdue ? 'border-rose-200 bg-rose-500 text-white' : d !== null && d <= 2 ? 'border-amber-200 bg-amber-500 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'].join(' ')}>
                            {d !== null && d < 0 ? '!' : d ?? '—'}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold leading-none text-[#0F172A] dark:text-white">{r.request_number ?? r.purpose ?? 'Request'}</p>
                            <p className="mt-1 truncate text-[11px] text-slate-500">due {fmtDate(due)} · {(r.items?.length ?? 0)} item{(r.items?.length ?? 0) === 1 ? '' : 's'}</p>
                          </div>
                          <span className={['shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold', overdue ? 'border-rose-500 bg-rose-500 text-white' : d !== null && d <= 2 ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'].join(' ')}>
                            {label}
                          </span>
                        </div>
                        {/* rail dot */}
                        <span className={['absolute -left-[13px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-white dark:border-slate-900', overdue ? 'bg-rose-500' : d !== null && d <= 2 ? 'bg-amber-500' : 'bg-slate-900 dark:bg-slate-400'].join(' ')} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Filtered bench list — search + pills + tickets */}
        <Card className="dashboard-card overflow-hidden">
          <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  <PackageOpen className="h-3.5 w-3.5" />
                </span>
                My requests
              </CardTitle>
              <span className="rounded-full bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                {fmt(filtered.length)} / {fmt(borrows.length)}
              </span>
            </div>
            <CardDescription className="text-xs">Filter by status or search by purpose, SKU, or request number.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0 sm:p-5 sm:pt-0">
            {/* search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search requests, SKUs, purpose…"
                className="h-9 w-full rounded-full border border-slate-200 bg-white pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
              />
            </div>

            {/* filter pills — large hit area, segmented */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-full border border-slate-200 bg-slate-50 p-1 scrollbar-none dark:border-slate-700 dark:bg-slate-800/50">
              {([
                ['all', 'All'],
                ['pending', 'Pending'],
                ['on_loan', 'On loan'],
                ['overdue', 'Overdue'],
              ] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={[
                    'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                    filter === k ? 'bg-[#0F172A] text-white shadow-sm dark:bg-white dark:text-[#0F172A]' : 'text-slate-600 hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            {borrowsQ.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[76px] w-full rounded-2xl" />)}</div>
            ) : borrowsQ.isError ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                Could not load requests. <button type="button" onClick={() => void borrowsQ.refetch()} className="font-medium underline underline-offset-4">Retry</button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/30">
                <ClipboardList className="mx-auto h-5 w-5 text-slate-400" />
                <p className="mt-2 text-xs font-semibold text-[#0F172A] dark:text-white">No matching requests</p>
                <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-slate-500">Try a different filter or create a new borrowing request.</p>
                <Button asChild size="sm" className="mt-3 h-8 rounded-full px-4 text-xs"><Link to="/borrowing">Create request</Link></Button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {filtered.map((r) => {
                  const overdue = isBorrowRequestOverdue(r);
                  const due = r.expected_return_date ?? r.required_date;
                  const s = statusMeta(r.status, overdue);
                  const d = daysUntil(due);
                  return (
                    <li
                      key={r.id}
                      className={[
                        'group relative overflow-hidden rounded-2xl border bg-white p-3 dark:bg-slate-900',
                        overdue ? 'border-rose-200 dark:border-rose-900/30' : 'border-slate-200 dark:border-slate-700',
                      ].join(' ')}
                    >
                      <div className={['absolute inset-x-0 top-0 h-1', overdue ? 'bg-rose-500' : s.dot].join(' ')} />
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-2 truncate text-xs font-semibold leading-none text-[#0F172A] dark:text-white">
                            <span className="truncate">{r.request_number ?? r.purpose ?? 'Request'}</span>
                            {overdue && <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"><AlertTriangle className="h-3 w-3" /> Overdue</span>}
                          </p>
                          <p className="mt-1.5 line-clamp-1 text-[11px] leading-relaxed text-slate-500">{r.purpose ?? '—'}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(r.items ?? []).slice(0, 3).map(it => (
                              <span key={it.id} className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] leading-none text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {it.component?.sku ?? it.component_id.slice(0, 6)} · {it.quantity_requested}
                              </span>
                            ))}
                            {(r.items?.length ?? 0) > 3 && (
                              <span className="inline-flex items-center rounded-full bg-slate-900 px-2 py-0.5 font-mono text-[10px] leading-none text-white dark:bg-white dark:text-slate-900">
                                +{ (r.items?.length ?? 0) - 3 }
                              </span>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline" className={['shrink-0 rounded-full border px-2 py-1 text-[11px] font-semibold', s.cls].join(' ')}>
                          {s.label}
                        </Badge>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                          <Clock3 className="h-3 w-3" /> due {fmtDate(due)}
                          {d !== null && <span className={['rounded-full px-1.5 py-0.5 text-[10px] font-bold', d < 0 ? 'bg-rose-500 text-white' : d <= 2 ? 'bg-amber-400 text-[#0F172A]' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'].join(' ')}>{d < 0 ? `${Math.abs(d)}d late` : d === 0 ? 'today' : `${d}d`}</span>}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">{fmtTime(r.created_at)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <Button asChild variant="outline" size="sm" className="h-9 w-full justify-center gap-1.5 rounded-full border-slate-200 text-xs dark:border-slate-700">
              <Link to="/borrowing">Open all requests <ArrowRight className="h-3.5 w-3.5" /></Link>
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Modules — kept for institutional nav + test compatibility ──── */}
      <motion.section variants={itemVariants} className="space-y-3">
        <h2 className="px-0.5 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">System modules</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Card className="dashboard-card group">
            <CardHeader className="p-4 pb-2">
              <div className="flex items-start justify-between gap-3">
                <CardTitle className="text-sm font-semibold leading-tight">Component Inventory</CardTitle>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-50 text-[#0F172A] ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700">
                  <Cpu className="h-4 w-4" />
                </span>
              </div>
              <CardDescription className="text-xs leading-relaxed">Browse catalog, verify stock, and check bin locations.</CardDescription>
              {m && <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant="secondary" className="rounded-full font-mono text-[11px]">{fmt(m.active_component_types)} SKUs</Badge><Badge variant="outline" className="rounded-full font-mono text-[11px]">{fmt(m.total_available_units)} avail</Badge></div>}
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full text-xs">
                <Link to="/inventory">Open catalog <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="dashboard-card group">
            <CardHeader className="p-4 pb-2">
              <div className="flex items-start justify-between gap-3">
                <CardTitle className="text-sm font-semibold leading-tight">Borrowing Requests</CardTitle>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFCC02] text-[#0F172A]">
                  <ClipboardList className="h-4 w-4" />
                </span>
              </div>
              <CardDescription className="text-xs leading-relaxed">Submit loan requests and track approval status.</CardDescription>
              {m && <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant={personal.pending > 0 ? 'default' : 'secondary'} className="rounded-full font-mono text-[11px]">{fmt(personal.pending)} pending</Badge><Badge variant="outline" className="rounded-full font-mono text-[11px]">{fmt(personal.onLoan)} on loan</Badge></div>}
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full justify-between rounded-full text-xs">
                <Link to="/borrowing">View my requests <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* staff modules restricted — intentionally quiet, not shouty */}
        <Card className="flex flex-col justify-center border-dashed bg-slate-50/60 p-4 dark:bg-slate-800/30">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-500 dark:text-slate-400"><Wrench className="h-4 w-4" /> Staff modules restricted</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">User management and audit records are available to lab staff and administrators.</p>
        </Card>
      </motion.section>

      {/* ── Borrowing procedure — horizontal scroll on mobile, grid on desktop ─ */}
      <motion.div variants={itemVariants}>
        <Card className="dashboard-card overflow-hidden">
          <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]"><BookOpen className="h-3.5 w-3.5" /></span>
              <CardTitle className="text-sm font-semibold">Borrowing procedure</CardTitle>
            </div>
            <CardDescription className="text-xs">Four steps from catalog to counter.</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            {/* mobile: swipe row */}
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0">
              {[
                { n: 1, title: 'Browse catalog', desc: 'Verify stock and bin locations.' },
                { n: 2, title: 'Submit request', desc: 'List components with purpose and due date.' },
                { n: 3, title: 'Collect hardware', desc: 'Approved requests issued at the counter.' },
                { n: 4, title: 'Return on time', desc: 'Return by due date to keep privileges.' },
              ].map(s => (
                <div key={s.n} className="min-w-[184px] shrink-0 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50 sm:min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-[#0F172A] dark:text-white">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F172A] font-mono text-[11px] text-white dark:bg-white dark:text-[#0F172A]">{s.n}</span>
                    <span className="text-xs">{s.title}</span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{s.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Footer mark ──────────────────────────────────────────────── */}
      <motion.p variants={itemVariants} className="flex items-center justify-center gap-1.5 px-2 py-2 text-center font-mono text-[11px] text-slate-400">
        TinkerTrack · Electronics Lab
      </motion.p>

      {/* ── Mobile sticky action bar — thumb zone ────────────────────── */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-3 lg:hidden">
        <div className="pointer-events-auto flex w-full max-w-[560px] items-center gap-2 rounded-full border border-slate-200 bg-white p-2 shadow-[0_8px_32px_rgba(15,23,42,0.18)] dark:border-slate-700 dark:bg-slate-900">
          <Button asChild size="sm" className="h-10 flex-1 rounded-full bg-[#0F172A] text-sm font-semibold text-white hover:bg-[#0F172A]/90 dark:bg-white dark:text-[#0F172A]">
            <Link to="/borrowing" className="inline-flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" /> New request</Link>
          </Button>
          <Link to="/inventory" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Search className="h-4 w-4" />
          </Link>
          <Link to="/borrowing" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFCC02] text-[#0F172A]">
            <ClipboardList className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </motion.div>
    </div>
  );
};

export default StudentDashboardPage;
