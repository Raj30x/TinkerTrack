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
  CalendarDays,
  RefreshCw,
  GraduationCap,
  PackageOpen,
  Wrench,
  Clock3,
  ShieldAlert,
  Hourglass,
  PackageCheck,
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
// Plain-words countdown, e.g. "3 days left" / "2 days overdue"
function dueLabel(d: number | null) {
  if (d === null) return 'No due date';
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `${d} days left`;
}

// Status → label, colours AND a one-line "what do I do now?" hint.
function statusMeta(status: string, overdue: boolean) {
  if (overdue) return { label: 'Overdue', hint: 'Return these components to the lab counter now.', cls: 'bg-rose-600 text-white border-rose-600', bar: 'bg-rose-500' };
  const s = status.toLowerCase();
  if (s === 'pending') return { label: 'Waiting for approval', hint: 'A lab assistant will review this soon.', cls: 'bg-[#FFCC02] text-[#0F172A] border-[#FFCC02]', bar: 'bg-[#FFCC02]' };
  if (s === 'approved') return { label: 'Approved', hint: 'Collect your components at the lab counter.', cls: 'bg-emerald-600 text-white border-emerald-600', bar: 'bg-emerald-500' };
  if (s === 'issued') return { label: 'Borrowed', hint: 'You have these components. Return them by the due date.', cls: 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-white dark:text-[#0F172A]', bar: 'bg-sky-500' };
  if (s === 'partially_returned') return { label: 'Partly returned', hint: 'Some items are still with you. Return the rest.', cls: 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-white dark:text-[#0F172A]', bar: 'bg-sky-500' };
  if (s === 'returned') return { label: 'Returned', hint: 'All done. Thank you!', cls: 'bg-white text-slate-600 border-slate-300 dark:bg-slate-900 dark:text-slate-300', bar: 'bg-slate-300' };
  if (s === 'rejected') return { label: 'Rejected', hint: 'Not approved. Create a new request if you still need it.', cls: 'bg-white text-rose-700 border-rose-300', bar: 'bg-rose-300' };
  if (s === 'cancelled') return { label: 'Cancelled', hint: 'This request was cancelled.', cls: 'bg-white text-slate-600 border-slate-300', bar: 'bg-slate-300' };
  return { label: status, hint: '', cls: 'bg-white text-slate-600 border-slate-300', bar: 'bg-slate-300' };
}

const ACTIVE = ['approved', 'issued', 'partially_returned'];
type Filter = 'all' | 'pending' | 'on_loan' | 'overdue';

// ── motion: one calm entrance, skipped for people who prefer less motion ──
const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.06 } } };
const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const } },
};

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2 dark:focus-visible:ring-white';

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
    return active.slice().sort((a, b) => new Date((a.expected_return_date || a.required_date)!).getTime() - new Date((b.expected_return_date || b.required_date)!).getTime()).slice(0, 5);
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

  // tapping a stat card filters the list below and scrolls to it
  const showList = (f: Filter) => {
    setFilter(f);
    listRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  // ── "What needs my attention?" — one plain sentence at the top ──────────
  const nextDue = upcomingDeadlines[0];
  const nextDueDays = nextDue ? daysUntil(nextDue.expected_return_date ?? nextDue.required_date) : null;
  const attention = useMemo(() => {
    if (borrowsQ.isLoading) return null;
    if (personal.overdue > 0)
      return {
        tone: 'rose' as const,
        icon: AlertTriangle,
        title: `${personal.overdue} ${personal.overdue === 1 ? 'loan is' : 'loans are'} overdue`,
        text: 'Please return the components to the lab counter today so you can keep borrowing.',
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
        tone: 'slate' as const,
        icon: Hourglass,
        title: `${personal.pending} ${personal.pending === 1 ? 'request is' : 'requests are'} waiting for approval`,
        text: 'You do not need to do anything. A lab assistant will review it soon.',
        action: { label: 'Show pending requests', onClick: () => showList('pending') },
      };
    if (personal.onLoan > 0)
      return {
        tone: 'green' as const,
        icon: CheckCircle2,
        title: 'You are all caught up',
        text: 'Your borrowed components are on schedule. Nothing is due soon.',
        action: { label: 'Show my loans', onClick: () => showList('on_loan') },
      };
    return {
      tone: 'yellow' as const,
      icon: PackageOpen,
      title: 'You have not borrowed anything yet',
      text: 'Pick the components you need and send a request. It takes about a minute.',
      action: null,
    };
  }, [borrowsQ.isLoading, personal, nextDue, nextDueDays]); // eslint-disable-line react-hooks/exhaustive-deps

  const toneCls = {
    rose: { box: 'border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30', icon: 'bg-rose-600 text-white', title: 'text-rose-900 dark:text-rose-100', text: 'text-rose-800/80 dark:text-rose-200/80' },
    amber: { box: 'border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30', icon: 'bg-amber-500 text-white', title: 'text-amber-900 dark:text-amber-100', text: 'text-amber-900/75 dark:text-amber-200/80' },
    slate: { box: 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50', icon: 'bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]', title: 'text-[#0F172A] dark:text-white', text: 'text-slate-600 dark:text-slate-300' },
    green: { box: 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30', icon: 'bg-emerald-600 text-white', title: 'text-emerald-900 dark:text-emerald-100', text: 'text-emerald-900/75 dark:text-emerald-200/80' },
    yellow: { box: 'border-[#FFCC02] bg-[#FFF8D6] dark:border-yellow-700/60 dark:bg-yellow-950/20', icon: 'bg-[#FFCC02] text-[#0F172A]', title: 'text-[#0F172A] dark:text-white', text: 'text-slate-700 dark:text-slate-300' },
  };

  const todayLong = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const todayShort = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
  const busy = metricsQ.isFetching || borrowsQ.isFetching;

  const statCards: { key: Filter; label: string; value: number; sub: string; icon: React.ElementType; danger?: boolean }[] = [
    { key: 'pending', label: 'Waiting for approval', value: personal.pending, sub: personal.pending === 0 ? 'Nothing waiting' : 'Tap to view', icon: Hourglass },
    { key: 'on_loan', label: 'Borrowed now', value: personal.onLoan, sub: personal.onLoan === 0 ? 'Nothing borrowed' : 'Tap to view', icon: PackageCheck },
    { key: 'overdue', label: 'Overdue', value: personal.overdue, sub: personal.overdue > 0 ? 'Return now' : 'None. Great!', icon: AlertTriangle, danger: personal.overdue > 0 },
  ];

  return (
    <div className="dashboard-frame p-3 sm:p-4 lg:p-5">
      <motion.div
        variants={containerVariants}
        initial={reduce ? false : 'hidden'}
        animate="visible"
        className="mx-auto max-w-[980px] space-y-5 pb-28 lg:pb-8"
      >
        {/* ── 1. Who am I, what's the date, what needs me? ───────────────── */}
        <motion.div variants={itemVariants} className="dashboard-card overflow-hidden rounded-[1.4rem] bg-white dark:bg-slate-900">
          <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-2.5 py-1 text-xs font-semibold text-white dark:bg-white dark:text-[#0F172A]">
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden /> Student workspace
                </span>
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {roleLabel}
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-[#0F172A] dark:text-white sm:text-[28px]">
                {greeting()}, {firstName}
              </h1>
              <p className="mt-1 max-w-[55ch] text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {todayLong}
                {profile?.department ? `, ${profile.department}` : ''}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFCC02] text-[#0F172A] ring-1 ring-black/5"
                aria-hidden
              >
                <span className="text-sm font-bold">{firstName.slice(0, 2).toUpperCase()}</span>
              </div>
              <button
                type="button"
                onClick={refreshAll}
                disabled={busy}
                aria-label="Refresh dashboard"
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 ${focusRing}`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden />
                <span className="hidden sm:inline">{busy ? 'Updating' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* attention banner — the single most important message */}
          <div className="px-4 pb-4 sm:px-5 sm:pb-5" aria-live="polite">
            {attention ? (
              <div className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${toneCls[attention.tone].box}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneCls[attention.tone].icon}`}>
                  <attention.icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-base font-semibold leading-snug ${toneCls[attention.tone].title}`}>{attention.title}</p>
                  <p className={`mt-0.5 text-sm leading-relaxed ${toneCls[attention.tone].text}`}>{attention.text}</p>
                </div>
                {attention.action ? (
                  <Button type="button" onClick={attention.action.onClick} className="h-11 w-full shrink-0 rounded-full bg-[#0F172A] px-5 text-sm font-semibold text-white hover:bg-[#0F172A]/90 dark:bg-white dark:text-[#0F172A] sm:w-auto">
                    {attention.action.label}
                  </Button>
                ) : (
                  <Button asChild className="h-11 w-full shrink-0 rounded-full bg-[#0F172A] px-5 text-sm font-semibold text-white hover:bg-[#0F172A]/90 dark:bg-white dark:text-[#0F172A] sm:w-auto">
                    <Link to="/borrowing"><Plus className="mr-1.5 h-4 w-4" aria-hidden /> New request</Link>
                  </Button>
                )}
              </div>
            ) : (
              <Skeleton className="h-[84px] w-full rounded-2xl" />
            )}
          </div>

          {/* stats — each one is a button that filters the list below */}
          <div className="grid grid-cols-3 gap-2 border-t border-slate-100 p-3 dark:border-slate-800 sm:gap-3 sm:p-4">
            {statCards.map(s => (
              <button
                key={s.key}
                type="button"
                onClick={() => showList(s.key)}
                aria-label={`${s.label}: ${s.value}. Show these requests.`}
                className={[
                  'flex flex-col items-start rounded-2xl border p-3 text-left transition active:scale-[0.98] sm:p-4',
                  s.danger ? 'border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30' : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900',
                  focusRing,
                ].join(' ')}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <s.icon className={`h-4 w-4 ${s.danger ? 'text-rose-600' : 'text-slate-500'}`} aria-hidden />
                  <span className={`text-2xl font-bold leading-none tabular-nums ${s.danger ? 'text-rose-700 dark:text-rose-300' : 'text-[#0F172A] dark:text-white'}`}>{fmt(s.value)}</span>
                </span>
                <span className={`mt-2 text-xs font-semibold leading-tight sm:text-sm ${s.danger ? 'text-rose-800 dark:text-rose-200' : 'text-[#0F172A] dark:text-white'}`}>{s.label}</span>
                <span className="mt-0.5 hidden text-xs text-slate-500 sm:block">{s.sub}</span>
              </button>
            ))}
          </div>

          {/* lab stock */}
          {configured && m && (
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm dark:border-slate-800">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <Boxes className="h-4 w-4" aria-hidden />
                Lab stock: {fmt(m.total_available_units)} units available across {fmt(m.active_component_types)} component types
              </span>
              <Link to="/inventory" className={`inline-flex shrink-0 items-center gap-1 rounded-md font-medium text-[#0F172A] hover:underline dark:text-white ${focusRing}`}>
                Open catalog <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          )}
        </motion.div>

        {!configured && (
          <motion.div variants={itemVariants}>
            <Card className="border-dashed">
              <CardContent className="py-8 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white">
                  <ShieldAlert className="h-5 w-5" aria-hidden />
                </div>
                <p className="mt-3 text-sm font-semibold">Service temporarily unavailable</p>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-600">Your workspace will fill in automatically when the connection is back. You can try Refresh in a moment.</p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ── 2. What can I do? ─────────────────────────────────────────── */}
        <motion.section variants={itemVariants} className="space-y-3" aria-labelledby="quick-actions">
          <h2 id="quick-actions" className="px-0.5 text-base font-semibold text-[#0F172A] dark:text-white">What would you like to do?</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              to="/borrowing"
              className={`group flex min-h-[72px] items-center gap-3 rounded-2xl bg-[#0F172A] p-4 text-white shadow-sm transition hover:bg-[#0F172A]/90 active:scale-[0.98] dark:bg-white dark:text-[#0F172A] sm:col-span-2 ${focusRing}`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/10 dark:bg-slate-900 dark:text-white">
                <Plus className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-tight">Request components</span>
                <span className="mt-0.5 block text-sm opacity-75">Ask the lab to lend you parts</span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 opacity-70 transition group-hover:translate-x-0.5" aria-hidden />
            </Link>

            {[
              { to: '/inventory', icon: Search, title: 'Check what is in stock', sub: 'See what is available now', tint: 'bg-slate-50 text-[#0F172A] ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700' },
              { to: '/borrowing', icon: History, title: 'See my loans', sub: 'Status and due dates', tint: 'bg-[#FFCC02] text-[#0F172A]' },
            ].map(a => (
              <Link
                key={a.title}
                to={a.to}
                className={`flex min-h-[72px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 ${focusRing}`}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${a.tint}`}>
                  <a.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight text-[#0F172A] dark:text-white">{a.title}</span>
                  <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{a.sub}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
              </Link>
            ))}

            <Link
              to="/inventory"
              className={`flex min-h-[72px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 sm:col-span-2 ${focusRing}`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                <Cpu className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-tight text-[#0F172A] dark:text-white">Find a component</span>
                <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">Look up which bin or shelf it is in</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
            </Link>
          </div>
        </motion.section>

        {/* ── 3. Deadlines + my requests ────────────────────────────────── */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.1fr]">
          {/* Return dates */}
          <Card className="dashboard-card overflow-hidden">
            <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFCC02] text-[#0F172A]">
                  <Timer className="h-4 w-4" aria-hidden />
                </span>
                When to return
              </CardTitle>
              <CardDescription className="text-sm">Earliest date first. Overdue items are marked in red.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
              {borrowsQ.isLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[72px] w-full rounded-2xl" />)}</div>
              ) : borrowsQ.isError ? (
                <div role="alert" className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800">
                  We could not load your return dates.{' '}
                  <button type="button" onClick={() => void borrowsQ.refetch()} className={`rounded font-semibold text-[#0F172A] underline underline-offset-4 dark:text-white ${focusRing}`}>Try again</button>
                </div>
              ) : upcomingDeadlines.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
                  <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white"><CheckCircle2 className="h-5 w-5" aria-hidden /></span>
                  <p className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-white">Nothing to return</p>
                  <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-slate-600">
                    {borrows.length === 0 ? 'Send a request and your return dates will show up here.' : 'All your active loans are on schedule.'}
                  </p>
                  {borrows.length === 0 && <Button asChild size="sm" className="mt-3 h-10 rounded-full px-5 text-sm"><Link to="/borrowing">Request components</Link></Button>}
                </div>
              ) : (
                <ul className="space-y-3">
                  {upcomingDeadlines.map((r) => {
                    const due = r.expected_return_date ?? r.required_date;
                    const d = daysUntil(due);
                    const overdue = isBorrowRequestOverdue(r);
                    const soon = d !== null && d <= 2;
                    const tile = overdue ? 'bg-rose-600 text-white' : soon ? 'bg-amber-500 text-white' : 'bg-slate-100 text-[#0F172A] dark:bg-slate-800 dark:text-white';
                    const border = overdue ? 'border-rose-200 dark:border-rose-900/50' : soon ? 'border-amber-200 dark:border-amber-900/40' : 'border-slate-200 dark:border-slate-700';
                    const itemCount = r.items?.length ?? 0;
                    return (
                      <li key={r.id} className={`flex items-center gap-3 rounded-2xl border bg-white p-3 dark:bg-slate-900 ${border}`}>
                        <span className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl ${tile}`} aria-hidden>
                          <span className="text-xl font-bold leading-none tabular-nums">{d === null ? '—' : Math.abs(d)}</span>
                          <span className="mt-0.5 text-[11px] leading-none">{d !== null && d < 0 ? 'late' : d === 1 ? 'day' : 'days'}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-white">{r.request_number ?? r.purpose ?? 'Request'}</p>
                          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">Return by {fmtDate(due)}</p>
                          <p className="text-xs text-slate-500">{itemCount} item{itemCount === 1 ? '' : 's'}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${overdue ? 'bg-rose-600 text-white' : soon ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                          {dueLabel(d)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Button asChild variant="outline" size="sm" className="mt-4 h-10 w-full justify-center gap-1.5 rounded-full border-slate-300 text-sm dark:border-slate-700">
                <Link to="/borrowing">View all loans <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </Button>
            </CardContent>
          </Card>

          {/* My requests */}
          <Card className="dashboard-card scroll-mt-4 overflow-hidden">
            <div ref={listRef} className="scroll-mt-4" />
            <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                    <ClipboardList className="h-4 w-4" aria-hidden />
                  </span>
                  My requests
                </CardTitle>
                <span className="rounded-full bg-slate-50 px-2.5 py-1 text-xs text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700" aria-label={`Showing ${filtered.length} of ${borrows.length}`}>
                  {fmt(filtered.length)} of {fmt(borrows.length)}
                </span>
              </div>
              <CardDescription className="text-sm">Pick a status, or search by purpose, part number or request number.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-0 sm:p-5 sm:pt-0">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search requests or parts"
                  aria-label="Search requests"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-10 pr-3 text-base placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
                />
              </div>

              <div role="tablist" aria-label="Filter requests by status" className="flex items-center gap-1 overflow-x-auto rounded-full border border-slate-200 bg-slate-50 p-1 scrollbar-none dark:border-slate-700 dark:bg-slate-800/50">
                {([
                  ['all', 'All', borrows.length],
                  ['pending', 'Waiting', personal.pending],
                  ['on_loan', 'Borrowed', personal.onLoan],
                  ['overdue', 'Overdue', personal.overdue],
                ] as const).map(([k, label, count]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={filter === k}
                    onClick={() => setFilter(k)}
                    className={[
                      'flex min-h-[40px] shrink-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition',
                      filter === k ? 'bg-[#0F172A] text-white shadow-sm dark:bg-white dark:text-[#0F172A]' : 'text-slate-600 hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white',
                      focusRing,
                    ].join(' ')}
                  >
                    {label}
                    <span className={`rounded-full px-1.5 text-xs tabular-nums ${filter === k ? 'bg-white/20' : 'bg-slate-200/70 dark:bg-slate-700'} ${k === 'overdue' && count > 0 && filter !== k ? '!bg-rose-600 text-white' : ''}`}>{count}</span>
                  </button>
                ))}
              </div>

              {borrowsQ.isLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[96px] w-full rounded-2xl" />)}</div>
              ) : borrowsQ.isError ? (
                <div role="alert" className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-center text-sm text-slate-600">
                  We could not load your requests.{' '}
                  <button type="button" onClick={() => void borrowsQ.refetch()} className={`rounded font-semibold underline underline-offset-4 ${focusRing}`}>Try again</button>
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/30">
                  <ClipboardList className="mx-auto h-6 w-6 text-slate-400" aria-hidden />
                  <p className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-white">No requests match</p>
                  <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-slate-600">Choose “All” or clear the search. You can also send a new request.</p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {(filter !== 'all' || query) && (
                      <Button type="button" variant="outline" size="sm" onClick={() => { setFilter('all'); setQuery(''); }} className="h-10 rounded-full px-4 text-sm">Clear filters</Button>
                    )}
                    <Button asChild size="sm" className="h-10 rounded-full px-4 text-sm"><Link to="/borrowing">Request components</Link></Button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-3">
                  {filtered.map((r) => {
                    const overdue = isBorrowRequestOverdue(r);
                    const due = r.expected_return_date ?? r.required_date;
                    const s = statusMeta(r.status, overdue);
                    const d = daysUntil(due);
                    const active = ACTIVE.includes(r.status);
                    return (
                      <li
                        key={r.id}
                        className={`relative overflow-hidden rounded-2xl border bg-white p-3.5 dark:bg-slate-900 ${overdue ? 'border-rose-200 dark:border-rose-900/40' : 'border-slate-200 dark:border-slate-700'}`}
                      >
                        <div className={`absolute inset-y-0 left-0 w-1.5 ${s.bar}`} aria-hidden />
                        <div className="flex items-start justify-between gap-2 pl-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-white">{r.request_number ?? r.purpose ?? 'Request'}</p>
                            <p className="mt-0.5 line-clamp-1 text-sm text-slate-600 dark:text-slate-400">{r.purpose ?? '—'}</p>
                          </div>
                          <Badge variant="outline" className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${s.cls}`}>
                            {overdue && <AlertTriangle className="mr-1 h-3 w-3" aria-hidden />}
                            {s.label}
                          </Badge>
                        </div>

                        {s.hint && <p className="mt-2 pl-2 text-sm text-slate-700 dark:text-slate-300">{s.hint}</p>}

                        <div className="mt-2.5 flex flex-wrap gap-1.5 pl-2">
                          {(r.items ?? []).slice(0, 3).map(it => (
                            <span key={it.id} className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {it.component?.name ?? it.component?.sku ?? it.component_id.slice(0, 6)} × {it.quantity_requested}
                            </span>
                          ))}
                          {(r.items?.length ?? 0) > 3 && (
                            <span className="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-1 text-xs text-white dark:bg-white dark:text-slate-900">
                              +{(r.items?.length ?? 0) - 3} more
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 pl-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <Clock3 className="h-3.5 w-3.5" aria-hidden /> Return by {fmtDate(due)}
                            {active && d !== null && (
                              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${d < 0 ? 'bg-rose-600 text-white' : d <= 2 ? 'bg-amber-400 text-[#0F172A]' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                                {dueLabel(d)}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 text-slate-500">Sent {fmtTime(r.created_at)}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <Button asChild variant="outline" size="sm" className="h-10 w-full justify-center gap-1.5 rounded-full border-slate-300 text-sm dark:border-slate-700">
                <Link to="/borrowing">Open all requests <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── 4. How borrowing works (a real sequence, so numbered) ─────── */}
        <motion.div variants={itemVariants}>
          <Card className="dashboard-card overflow-hidden">
            <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]"><BookOpen className="h-4 w-4" aria-hidden /></span>
                How borrowing works
              </CardTitle>
              <CardDescription className="text-sm">Four steps, from finding a part to returning it.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
              <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                {[
                  { n: 1, title: 'Find the part', desc: 'Check stock and the bin location in the catalog.' },
                  { n: 2, title: 'Send a request', desc: 'Add the components, your purpose and a return date.' },
                  { n: 3, title: 'Collect it', desc: 'Once approved, pick it up at the lab counter.' },
                  { n: 4, title: 'Return on time', desc: 'Bring it back by the due date to keep borrowing.' },
                ].map(s => (
                  <li key={s.n} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50 sm:flex-col sm:gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F172A] text-sm font-bold text-white dark:bg-white dark:text-[#0F172A]">{s.n}</span>
                    <span>
                      <span className="block text-sm font-semibold text-[#0F172A] dark:text-white">{s.title}</span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-slate-600 dark:text-slate-400">{s.desc}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── 5. System modules (kept for navigation + test compatibility) ─ */}
        <motion.section variants={itemVariants} className="space-y-3" aria-labelledby="modules">
          <h2 id="modules" className="px-0.5 text-base font-semibold text-[#0F172A] dark:text-white">System modules</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Card className="dashboard-card group">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-base font-semibold leading-tight">Component Inventory</CardTitle>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 text-[#0F172A] ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700">
                    <Cpu className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <CardDescription className="text-sm leading-relaxed">Browse the catalog, check stock and find bin locations.</CardDescription>
                {m && <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant="secondary" className="rounded-full text-xs">{fmt(m.active_component_types)} SKUs</Badge><Badge variant="outline" className="rounded-full text-xs">{fmt(m.total_available_units)} avail</Badge></div>}
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <Button asChild variant="outline" size="sm" className="h-10 w-full justify-between rounded-full text-sm">
                  <Link to="/inventory">Open catalog <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden /></Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="dashboard-card group">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-base font-semibold leading-tight">Borrowing Requests</CardTitle>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFCC02] text-[#0F172A]">
                    <ClipboardList className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <CardDescription className="text-sm leading-relaxed">Send loan requests and follow their approval status.</CardDescription>
                {m && <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant={personal.pending > 0 ? 'default' : 'secondary'} className="rounded-full text-xs">{fmt(personal.pending)} pending</Badge><Badge variant="outline" className="rounded-full text-xs">{fmt(personal.onLoan)} on loan</Badge></div>}
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <Button asChild variant="outline" size="sm" className="h-10 w-full justify-between rounded-full text-sm">
                  <Link to="/borrowing">View my requests <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden /></Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card className="flex flex-col justify-center border-dashed bg-slate-50/60 p-4 dark:bg-slate-800/30">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-400"><Wrench className="h-4 w-4" aria-hidden /> Staff modules restricted</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">User management and audit records are available to lab staff and administrators.</p>
          </Card>
        </motion.section>

        <motion.p variants={itemVariants} className="flex items-center justify-center gap-1.5 px-2 py-2 text-center text-xs text-slate-500">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          TinkerTrack, Electronics Lab
          {m?.generated_at && <span className="hidden sm:inline">. Updated {fmtTime(m.generated_at)} today ({todayShort})</span>}
        </motion.p>

        {/* ── Mobile action bar: labelled buttons, thumb zone ───────────── */}
        <nav aria-label="Quick navigation" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="pointer-events-auto grid w-full max-w-[560px] grid-cols-3 gap-1 rounded-3xl border border-slate-200 bg-white/95 p-1.5 shadow-[0_8px_32px_rgba(15,23,42,0.18)] backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
            <Link to="/borrowing" className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#0F172A] text-xs font-semibold text-white dark:bg-white dark:text-[#0F172A] ${focusRing}`}>
              <Plus className="h-5 w-5" aria-hidden /> New request
            </Link>
            <Link to="/inventory" className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-medium text-slate-700 dark:text-slate-200 ${focusRing}`}>
              <Search className="h-5 w-5" aria-hidden /> Catalog
            </Link>
            <Link to="/borrowing" className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-medium text-[#0F172A] dark:text-slate-200 ${focusRing}`}>
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#FFCC02]"><ClipboardList className="h-3.5 w-3.5" aria-hidden /></span> My loans
            </Link>
          </div>
        </nav>
      </motion.div>
    </div>
  );
};

export default StudentDashboardPage;