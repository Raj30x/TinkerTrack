import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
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
  RefreshCw,
  GraduationCap,
  PackageOpen,
  Clock3,
  Hourglass,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { inventoryService } from '@/services/inventory';
import { borrowingService } from '@/services/borrowing';
import type { BorrowRequestWithDetails } from '@/types/borrowing';
import { isBorrowRequestOverdue } from '@/types/borrowing';
import { cn } from '@/lib/utils';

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
function dueLabel(d: number | null) {
  if (d === null) return 'No due date';
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `${d} days left`;
}

function statusMeta(status: string, overdue: boolean) {
  if (overdue) return { label: 'Overdue', hint: 'Return these components to the lab counter.', cls: 'bg-rose-100 text-rose-700 ring-rose-200', bar: 'bg-rose-500' };
  const s = status.toLowerCase();
  if (s === 'pending') return { label: 'Awaiting approval', hint: 'A lab assistant will review this soon.', cls: 'bg-amber-100 text-amber-700 ring-amber-200', bar: 'bg-amber-400' };
  if (s === 'approved') return { label: 'Approved', hint: 'Collect your components at the lab counter.', cls: 'bg-emerald-100 text-emerald-700 ring-emerald-200', bar: 'bg-emerald-500' };
  if (s === 'issued') return { label: 'Borrowed', hint: 'Return them by the due date.', cls: 'bg-sky-100 text-sky-700 ring-sky-200', bar: 'bg-sky-500' };
  if (s === 'partially_returned') return { label: 'Partly returned', hint: 'Return the remaining items.', cls: 'bg-sky-100 text-sky-700 ring-sky-200', bar: 'bg-sky-500' };
  if (s === 'returned') return { label: 'Returned', hint: 'All done. Thank you!', cls: 'bg-muted text-muted-foreground ring-border', bar: 'bg-border' };
  if (s === 'rejected') return { label: 'Rejected', hint: 'Not approved. Create a new request.', cls: 'bg-rose-100 text-rose-600 ring-rose-200', bar: 'bg-rose-300' };
  if (s === 'cancelled') return { label: 'Cancelled', hint: 'This request was cancelled.', cls: 'bg-muted text-muted-foreground ring-border', bar: 'bg-border' };
  return { label: status, hint: '', cls: 'bg-muted text-muted-foreground ring-border', bar: 'bg-border' };
}

const ACTIVE = ['approved', 'issued', 'partially_returned'];
type Filter = 'all' | 'pending' | 'on_loan' | 'overdue';

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.07 } } };
const item = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.36, ease: [0.16, 1, 0.3, 1] as const } },
};

// ── AttentionBanner component ─────────────────────────────────────────────
interface AttentionData {
  tone: string;
  icon: React.ElementType;
  title: string;
  text: string;
  action: { label: string; onClick: () => void } | null;
}
interface ToneStyle { box: string; icon: string; title: string; text: string; }
const AttentionBanner: React.FC<{ attention: AttentionData; toneBg: Record<string, ToneStyle> }> = ({ attention, toneBg }) => {
  const toneStyle = toneBg[attention.tone] ?? { box: 'bg-muted border-border', icon: 'bg-primary text-primary-foreground', title: 'text-foreground', text: 'text-muted-foreground' };
  const Icon = attention.icon;
  return (
    <div className={cn('flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center', toneStyle.box)}>
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', toneStyle.icon)}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-bold', toneStyle.title)}>{attention.title}</p>
        <p className={cn('mt-0.5 text-[12px] leading-relaxed', toneStyle.text)}>{attention.text}</p>
      </div>
      {attention.action ? (
        <Button
          type="button"
          onClick={attention.action.onClick}
          size="sm"
          className="h-9 shrink-0 rounded-full px-4 text-xs font-semibold sm:w-auto"
        >
          {attention.action.label}
        </Button>
      ) : (
        <Button asChild size="sm" className="h-9 shrink-0 rounded-full px-4 text-xs font-semibold sm:w-auto">
          <Link to="/borrowing"><Plus className="mr-1.5 h-3.5 w-3.5" />New request</Link>
        </Button>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
export const StudentDashboardPage: React.FC = () => {
  const { user, profile, role } = useAuth();
  const reduce = useReducedMotion();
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

  const personal = useMemo(() => {
    const pending = borrows.filter(r => r.status === 'pending').length;
    const onLoan = borrows.filter(r => ACTIVE.includes(r.status)).length;
    const overdue = borrows.filter(r => isBorrowRequestOverdue(r)).length;
    const returned = borrows.filter(r => r.status === 'returned').length;
    return { pending, onLoan, overdue, returned, total: borrows.length };
  }, [borrows]);

  const upcomingDeadlines = useMemo(() => {
    const active = borrows.filter(r => ACTIVE.includes(r.status) && (r.expected_return_date || r.required_date));
    return active.slice().sort((a, b) =>
      new Date((a.expected_return_date || a.required_date)!).getTime() -
      new Date((b.expected_return_date || b.required_date)!).getTime()
    ).slice(0, 5);
  }, [borrows]);

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    let out = borrows;
    if (filter === 'pending') out = out.filter(r => r.status === 'pending');
    if (filter === 'on_loan') out = out.filter(r => ACTIVE.includes(r.status));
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

  const showList = (f: Filter) => {
    setFilter(f);
    listRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  // Attention banner
  const nextDue = upcomingDeadlines[0];
  const nextDueDays = nextDue ? daysUntil(nextDue.expected_return_date ?? nextDue.required_date) : null;
  const attention = useMemo(() => {
    if (borrowsQ.isLoading) return null;
    if (personal.overdue > 0)
      return {
        tone: 'rose' as const,
        icon: AlertTriangle,
        title: `${personal.overdue} ${personal.overdue === 1 ? 'loan is' : 'loans are'} overdue`,
        text: 'Return the components to the lab counter today.',
        action: { label: 'Show overdue loans', onClick: () => showList('overdue') },
      };
    if (nextDue && nextDueDays !== null && nextDueDays <= 2)
      return {
        tone: 'amber' as const,
        icon: Timer,
        title: nextDueDays <= 0 ? 'A return is due today' : nextDueDays === 1 ? 'A return is due tomorrow' : 'A return is due in 2 days',
        text: `${nextDue.request_number ?? 'Your loan'} must be back by ${fmtDate(nextDue.expected_return_date ?? nextDue.required_date)}.`,
        action: { label: 'Show my loans', onClick: () => showList('on_loan') },
      };
    if (personal.pending > 0)
      return {
        tone: 'blue' as const,
        icon: Hourglass,
        title: `${personal.pending} ${personal.pending === 1 ? 'request is' : 'requests are'} waiting for approval`,
        text: 'Nothing needed from you — a lab assistant will review it soon.',
        action: { label: 'Show pending', onClick: () => showList('pending') },
      };
    if (personal.onLoan > 0)
      return {
        tone: 'emerald' as const,
        icon: CheckCircle2,
        title: 'All caught up',
        text: 'Your borrowed components are on schedule. Nothing is due soon.',
        action: { label: 'Show my loans', onClick: () => showList('on_loan') },
      };
    return {
      tone: 'slate' as const,
      icon: PackageOpen,
      title: "You haven't borrowed anything yet",
      text: 'Browse the catalog and send a request. Takes about a minute.',
      action: null,
    };
  }, [borrowsQ.isLoading, personal, nextDue, nextDueDays]); // eslint-disable-line react-hooks/exhaustive-deps

  const toneBg: Record<string, { box: string; icon: string; title: string; text: string }> = {
    rose: { box: 'bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800/40', icon: 'bg-rose-600 text-white', title: 'text-rose-900 dark:text-rose-300', text: 'text-rose-700 dark:text-rose-400' },
    amber: { box: 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800/40', icon: 'bg-amber-500 text-white', title: 'text-amber-900 dark:text-amber-300', text: 'text-amber-700 dark:text-amber-400' },
    blue: { box: 'bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800/40', icon: 'bg-blue-600 text-white', title: 'text-blue-900 dark:text-blue-300', text: 'text-blue-700 dark:text-blue-400' },
    emerald: { box: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800/40', icon: 'bg-emerald-600 text-white', title: 'text-emerald-900 dark:text-emerald-300', text: 'text-emerald-700 dark:text-emerald-400' },
    slate: { box: 'bg-muted/50 border-border', icon: 'bg-primary text-primary-foreground', title: 'text-foreground', text: 'text-muted-foreground' },
  };

  const todayLong = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const busy = metricsQ.isFetching || borrowsQ.isFetching;

  return (
    <motion.div
      variants={container}
      initial={reduce ? false : 'hidden'}
      animate="visible"
      className="mx-auto max-w-[960px] space-y-5 pb-24 lg:pb-8"
    >

      {/* ── 1. HERO CARD ─────────────────────────────────────────────────── */}
      <motion.div variants={item} className="overflow-hidden rounded-2xl bg-primary shadow-lg">
        {/* Top gradient strip */}
        <div className="relative overflow-hidden px-6 py-6 sm:px-8">
          <div className="pointer-events-none absolute -top-12 right-0 h-48 w-64 rounded-full bg-primary-foreground/10 blur-[80px]" />
          <div className="pointer-events-none absolute bottom-0 left-1/4 h-32 w-48 rounded-full bg-primary-foreground/5 blur-[60px]" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/10 px-3 py-1 text-[11px] font-semibold text-primary-foreground ring-1 ring-primary-foreground/20">
                  <GraduationCap className="h-3.5 w-3.5" />
                  {roleLabel}
                </span>
              </div>
              <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-primary-foreground sm:text-3xl">
                {greeting()}, {firstName}
              </h1>
              <p className="mt-1 text-sm text-primary-foreground/50">{todayLong}</p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/20 text-[15px] font-bold text-primary-foreground shadow-lg">
                {firstName.slice(0, 2).toUpperCase()}
              </div>
              <button
                type="button"
                onClick={refreshAll}
                disabled={busy}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 text-[11px] font-medium text-primary-foreground transition hover:bg-primary-foreground/20 disabled:opacity-60"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
                <span className="hidden sm:inline">{busy ? 'Updating…' : 'Refresh'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Attention banner */}
        <div className="px-6 pb-5 sm:px-8" aria-live="polite">
          {attention ? (
            <AttentionBanner attention={attention} toneBg={toneBg} />
          ) : (
            <Skeleton className="h-[72px] w-full rounded-xl" />
          )}
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-3 gap-2 border-t border-white/10 px-4 py-4 sm:px-6">
          {([
            { key: 'pending' as Filter, label: 'Waiting', value: personal.pending, icon: Hourglass, danger: false },
            { key: 'on_loan' as Filter, label: 'Borrowed', value: personal.onLoan, icon: PackageCheck, danger: false },
            { key: 'overdue' as Filter, label: 'Overdue', value: personal.overdue, icon: AlertTriangle, danger: personal.overdue > 0 },
          ]).map(s => (
            <button
              key={s.key}
              type="button"
              onClick={() => showList(s.key)}
              className={cn(
                'flex flex-col items-start rounded-xl p-3 text-left transition active:scale-[0.98] sm:p-4',
                s.danger
                  ? 'bg-rose-600/20 ring-1 ring-rose-400/30'
                  : 'bg-white/10 ring-1 ring-white/10 hover:bg-white/15'
              )}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <s.icon className={cn('h-4 w-4', s.danger ? 'text-rose-300' : 'text-white/60')} />
                <span className={cn('font-mono text-2xl font-bold leading-none', s.danger ? 'text-rose-200' : 'text-white')}>
                  {fmt(s.value)}
                </span>
              </div>
              <span className={cn('mt-2 text-[11px] font-semibold', s.danger ? 'text-rose-300' : 'text-white/70')}>
                {s.label}
              </span>
            </button>
          ))}
        </div>

        {/* Lab stock strip */}
        {configured && m && (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-3 text-sm sm:px-8">
            <span className="flex items-center gap-2 text-white/50">
              <Boxes className="h-4 w-4" />
              <span className="text-[12px]">{fmt(m.total_available_units)} units available · {fmt(m.active_component_types)} component types</span>
            </span>
            <Link to="/inventory" className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-white/70 hover:text-white">
              Open catalog <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </motion.div>

      {/* ── 2. QUICK ACTIONS ─────────────────────────────────────────────── */}
      <motion.section variants={item} className="space-y-3">
        <h2 className="px-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">What would you like to do?</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            to="/borrowing"
            className="group flex items-center gap-3 rounded-2xl bg-primary p-4 shadow-sm transition hover:opacity-90 active:scale-[0.99] sm:col-span-2"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 ring-1 ring-primary-foreground/10">
              <Plus className="h-5 w-5 text-primary-foreground" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-bold text-primary-foreground">Request components</p>
              <p className="mt-0.5 text-xs text-primary-foreground/60">Browse the catalog and submit a borrow request</p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-primary-foreground/50 transition group-hover:translate-x-0.5" />
          </Link>

          {[
            { to: '/inventory', icon: Search, title: 'Check stock', sub: 'What is available now', bg: 'bg-primary/10', fg: 'text-primary' },
            { to: '/borrowing', icon: History, title: 'See my loans', sub: 'Status & due dates', bg: 'bg-blue-100', fg: 'text-blue-700' },
            { to: '/inventory', icon: Cpu, title: 'Find a component', sub: 'Which bin or shelf', bg: 'bg-primary', fg: 'text-primary-foreground' },
          ].map(a => (
            <Link
              key={a.title}
              to={a.to}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm active:scale-[0.99]"
            >
              <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', a.bg, a.fg)}>
                <a.icon className="h-5 w-5" />
              </span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">{a.title}</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{a.sub}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50" />
            </Link>
          ))}
        </div>
      </motion.section>

      {/* ── 3. DEADLINES + REQUESTS GRID ─────────────────────────────────── */}
      <motion.div variants={item} className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.15fr]">
        {/* Return dates */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-b border-border p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100">
                <Timer className="h-4 w-4 text-amber-600" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-foreground">Return Deadlines</h3>
                <p className="text-[11px] text-muted-foreground">Earliest due first · Overdue in red</p>
              </div>
            </div>
          </div>
          <div className="p-5">
            {borrowsQ.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
            ) : upcomingDeadlines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/40 px-4 py-8 text-center">
                <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500" />
                <p className="mt-2 text-sm font-semibold text-foreground">Nothing to return</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {borrows.length === 0 ? 'Send a request and due dates will appear here.' : 'All active loans are on schedule.'}
                </p>
                {borrows.length === 0 && (
                  <Button asChild size="sm" className="mt-3 h-9 rounded-full px-4 text-xs">
                    <Link to="/borrowing">Request components</Link>
                  </Button>
                )}
              </div>
            ) : (
              <ul className="space-y-2">
                {upcomingDeadlines.map((r) => {
                  const due = r.expected_return_date ?? r.required_date;
                  const d = daysUntil(due);
                  const overdue = isBorrowRequestOverdue(r);
                  const soon = d !== null && d <= 2;
                  const countBg = overdue ? 'bg-rose-600 text-white' : soon ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground';
                  const cardBorder = overdue ? 'border-rose-200 bg-rose-50' : 'border-border';
                  return (
                    <li key={r.id} className={cn('flex items-center gap-3 rounded-xl border p-3', cardBorder)}>
                      <span className={cn('flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl text-center', countBg)}>
                        <span className="text-xl font-bold leading-none">{d === null ? '—' : Math.abs(d)}</span>
                        <span className="mt-0.5 text-[10px] leading-none">{d !== null && d < 0 ? 'late' : d === 1 ? 'day' : 'days'}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-bold text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Return by {fmtDate(due)}</p>
                        <p className="text-[10px] text-muted-foreground/60">{r.items?.length ?? 0} item{(r.items?.length ?? 0) !== 1 ? 's' : ''}</p>
                      </div>
                      <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold', countBg)}>
                        {dueLabel(d)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <Button asChild variant="outline" size="sm" className="mt-4 h-9 w-full rounded-full text-xs">
              <Link to="/borrowing">View all loans <ArrowRight className="ml-1.5 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
        </div>

        {/* My requests */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm" ref={listRef}>
          <div className="border-b border-border p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
                  <ClipboardList className="h-4 w-4 text-primary-foreground" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">My Requests</h3>
                  <p className="text-[11px] text-muted-foreground">Search by purpose, part, or number</p>
                </div>
              </div>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground ring-1 ring-border">
                {filtered.length} of {borrows.length}
              </span>
            </div>
          </div>

          <div className="space-y-3 p-5">
            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search requests or parts…"
                className="h-10 w-full rounded-xl border border-border bg-muted/40 pl-10 pr-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {/* Filter tabs */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-border bg-muted/40 p-1">
              {([
                ['all', 'All', borrows.length],
                ['pending', 'Waiting', personal.pending],
                ['on_loan', 'Borrowed', personal.onLoan],
                ['overdue', 'Overdue', personal.overdue],
              ] as const).map(([k, label, count]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    'flex min-h-[36px] shrink-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition',
                    filter === k
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                  <span className={cn(
                    'rounded-full px-1.5 text-[10px] font-bold',
                    filter === k ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground',
                    k === 'overdue' && count > 0 && filter !== k ? 'bg-rose-600 text-white' : ''
                  )}>
                    {count}
                  </span>
                </button>
              ))}
            </div>

            {/* Request list */}
            {borrowsQ.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
            ) : filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/40 px-4 py-8 text-center">
                <ClipboardList className="mx-auto h-5 w-5 text-muted-foreground/40" />
                <p className="mt-2 text-sm font-semibold text-foreground">No requests match</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {(filter !== 'all' || query) && (
                    <Button type="button" variant="outline" size="sm" onClick={() => { setFilter('all'); setQuery(''); }} className="h-8 rounded-full text-xs">
                      Clear filters
                    </Button>
                  )}
                  <Button asChild size="sm" className="h-8 rounded-full text-xs">
                    <Link to="/borrowing">Request components</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="space-y-2">
                {filtered.map((r) => {
                  const overdue = isBorrowRequestOverdue(r);
                  const due = r.expected_return_date ?? r.required_date;
                  const s = statusMeta(r.status, overdue);
                  const d = daysUntil(due);
                  const active = ACTIVE.includes(r.status);
                  return (
                    <li
                      key={r.id}
                      className={cn(
                        'relative overflow-hidden rounded-xl border bg-card p-3.5',
                        overdue ? 'border-rose-200' : 'border-border'
                      )}
                    >
                      {/* Left status bar */}
                      <div className={cn('absolute inset-y-0 left-0 w-1', s.bar)} />
                      <div className="flex items-start justify-between gap-2 pl-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-bold text-foreground">{r.request_number ?? r.purpose ?? 'Request'}</p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{r.purpose ?? '—'}</p>
                        </div>
                        <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1', s.cls)}>
                          {s.label}
                        </span>
                      </div>

                      {s.hint && <p className="mt-1.5 pl-3 text-[11px] text-muted-foreground">{s.hint}</p>}

                      <div className="mt-2 flex flex-wrap gap-1.5 pl-3">
                        {(r.items ?? []).slice(0, 3).map(it => (
                          <span key={it.id} className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] text-foreground">
                            {it.component?.name ?? it.component?.sku ?? it.component_id.slice(0, 6)} × {it.quantity_requested}
                          </span>
                        ))}
                        {(r.items?.length ?? 0) > 3 && (
                          <span className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                            +{(r.items?.length ?? 0) - 3}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2 pl-3">
                        <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          <Clock3 className="h-3 w-3" />
                          {fmtDate(due)}
                          {active && d !== null && (
                            <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-bold', d < 0 ? 'bg-rose-600 text-white' : d <= 2 ? 'bg-amber-400 text-amber-900' : 'bg-muted text-muted-foreground')}>
                              {dueLabel(d)}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground/50">{fmtTime(r.created_at)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <Button asChild variant="outline" size="sm" className="h-9 w-full rounded-full text-xs">
              <Link to="/borrowing">Open all requests <ArrowRight className="ml-1.5 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
        </div>
      </motion.div>

      {/* ── 4. HOW BORROWING WORKS ───────────────────────────────────────── */}
      <motion.div variants={item} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
            <BookOpen className="h-4 w-4 text-primary-foreground" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-foreground">How borrowing works</h3>
            <p className="text-[11px] text-muted-foreground">Four steps from finding a part to returning it</p>
          </div>
        </div>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {[
            { n: 1, title: 'Find the part', desc: 'Check stock and bin location in the catalog.' },
            { n: 2, title: 'Send a request', desc: 'Add components, purpose, and a return date.' },
            { n: 3, title: 'Collect it', desc: 'Once approved, pick up at the lab counter.' },
            { n: 4, title: 'Return on time', desc: 'Bring it back by the due date.' },
          ].map(s => (
            <li key={s.n} className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-col sm:gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {s.n}
              </span>
              <div>
                <p className="text-[12px] font-bold text-foreground">{s.title}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </motion.div>

      {/* ── 5. SYSTEM MODULES ────────────────────────────────────────────── */}
      <motion.section variants={item} className="space-y-3">
        <h2 className="px-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">System Modules</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link to="/inventory" className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground ring-1 ring-border transition group-hover:bg-primary group-hover:text-primary-foreground">
              <Cpu className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="font-semibold text-foreground">Component Inventory</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">Browse catalog, check stock &amp; bin locations</p>
              {m && (
                <div className="mt-2 flex gap-1.5">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{fmt(m.active_component_types)} SKUs</span>
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{fmt(m.total_available_units)} avail</span>
                </div>
              )}
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground/40 transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>

          <Link to="/borrowing" className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-primary-foreground">
              <ClipboardList className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="font-semibold text-foreground">Borrowing Requests</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">Submit requests and track loan status</p>
              {m && (
                <div className="mt-2 flex gap-1.5">
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', personal.pending > 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-muted text-muted-foreground')}>
                    {fmt(personal.pending)} pending
                  </span>
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{fmt(personal.onLoan)} on loan</span>
                </div>
              )}
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground/40 transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        </div>

        {/* Restricted notice */}
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3 text-[11px] text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" />
          User management, inventory tools and audit logs are available to lab staff and administrators.
        </div>
      </motion.section>

      {/* Mobile nav */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pointer-events-auto grid w-full max-w-[540px] grid-cols-3 gap-1 rounded-2xl border border-border bg-card/95 p-1.5 shadow-[0_8px_32px_rgba(15,23,42,0.15)] backdrop-blur">
          <Link to="/borrowing" className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl bg-primary text-[11px] font-semibold text-primary-foreground">
            <Plus className="h-5 w-5" />
            New request
          </Link>
          <Link to="/inventory" className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium text-muted-foreground hover:bg-muted">
            <Search className="h-5 w-5" />
            Catalog
          </Link>
          <Link to="/borrowing" className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium text-muted-foreground hover:bg-muted">
            <ClipboardList className="h-5 w-5" />
            My loans
          </Link>
        </div>
      </nav>
    </motion.div>
  );
};

export default StudentDashboardPage;
