import { deadlineLabel, displayDeadline } from '@/lib/loanDates';
import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Boxes,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Cpu,
  Inbox,
  Layers,
  Plus,
  RefreshCw,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { borrowingService } from '@/services/borrowing';
import { inventoryService } from '@/services/inventory';
import { reportsService } from '@/services/reports';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  isBorrowRequestOverdue,
  type BorrowRequestWithDetails,
} from '@/types/borrowing';
import { RequestDetailDialog } from '@/features/borrowing/RequestDetailDialog';
import { RequestStatusBadge } from '@/features/borrowing/RequestStatusBadge';
import { NewBorrowRequestDialog } from '@/features/borrowing/NewBorrowRequestDialog';
import { ApproveRejectDialog } from '@/features/borrowing/ApproveRejectDialog';
import { IssueDialog } from '@/features/borrowing/IssueDialog';
import { ReturnDialog } from '@/features/borrowing/ReturnDialog';
import { Button } from '@/components/ui/button';
import './workspace.css';

const roles = {
  admin: 'Administrator',
  faculty: 'Faculty',
  member: 'Member',
  lab_assistant: 'Lab assistant',
  student: 'Student',
};
const onLoan = (r: BorrowRequestWithDetails) =>
  ['issued', 'partially_returned'].includes(r.status);
const filters = ['All', 'Pending', 'On loan', 'Overdue'] as const;

function Panel({
  title,
  icon: Icon,
  children,
  action,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="desk-panel">
      <header>
        <Icon size={19} aria-hidden />
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: number;
  icon: LucideIcon;
}) {
  return (
    <div className="desk-metric">
      <Icon size={19} aria-hidden />
      <span>{label}</span>
      <strong>{value?.toLocaleString() ?? '—'}</strong>
    </div>
  );
}

function DataBlock({
  query,
  empty,
  message,
  children,
}: {
  query: { isError: boolean; isLoading: boolean; refetch: () => unknown };
  empty: boolean;
  message: string;
  children: ReactNode;
}) {
  if (!isSupabaseConfigured)
    return (
      <p className="desk-message">
        Connect the lab database to view these records.
      </p>
    );
  if (query.isError)
    return (
      <div className="desk-message" role="alert">
        Records could not be loaded.{' '}
        <button onClick={() => query.refetch()}>Try again</button>
      </div>
    );
  if (query.isLoading)
    return (
      <div className="desk-message animate-pulse" role="status">
        Loading records…
      </div>
    );
  return empty ? <p className="desk-message">{message}</p> : <>{children}</>;
}

export function Workspace({ student }: { student: boolean }) {
  const { user, profile, role, isStaff } = useAuth();
  const id = user?.id ?? profile?.id;
  const staff = !student && isStaff;
  const staffEnabled = isSupabaseConfigured && staff;
  const [filter, setFilter] = useState<(typeof filters)[number]>(staff ? 'Pending' : 'All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<BorrowRequestWithDetails | null>(
    null,
  );
  const [creating, setCreating] = useState(false);
  const [operation, setOperation] = useState<'approve' | 'reject' | 'issue' | 'return' | null>(null);
  const canManage = role === 'admin' || role === 'lab_assistant';
  const refresh = () => {
    setOperation(null);
    setSelected(null);
    queries.forEach(q => void q.refetch());
  };

  const requests = useQuery({
    queryKey: ['dashboard-requests', id, staff],
    enabled: isSupabaseConfigured && !!id,
    queryFn: async () => {
      const data: BorrowRequestWithDetails[] = [];
      let page = 1;
      let totalPages = 1;
      let count = 0;
      do {
        const result = await borrowingService.fetchBorrowRequests({
          page, pageSize: 100, sortOrder: 'desc',
          ...(canManage ? { borrowerSearch: '' } : { userId: id }),
        });
        data.push(...result.data);
        count = result.count;
        totalPages = result.totalPages;
        page += 1;
      } while (page <= totalPages);
      return { data, count };
    },
  });
  const metrics = useQuery({
    queryKey: ['dashboard-metrics'],
    enabled: staffEnabled,
    queryFn: () => reportsService.fetchDashboardMetrics(),
  });
  const stock = useQuery({
    queryKey: ['dashboard-low-stock'],
    enabled: staffEnabled,
    queryFn: () => reportsService.fetchLowStockComponents(),
  });
  const categories = useQuery({
    queryKey: ['dashboard-categories'],
    enabled: staffEnabled,
    queryFn: () => reportsService.fetchInventoryByCategory(),
  });
  const activity = useQuery({
    queryKey: ['dashboard-transactions'],
    enabled: staffEnabled,
    queryFn: () => reportsService.fetchTransactionHistory({ limit: 5 }),
  });
  const inventory = useQuery({
    queryKey: ['student-inventory-metrics-v2'],
    enabled: isSupabaseConfigured && !staff,
    queryFn: () => inventoryService.fetchInventoryMetrics(),
  });
  const queries = [
    requests,
    ...(staff ? [metrics, stock, categories, activity] : [inventory]),
  ];
  const rows = requests.data?.data ?? [];
  const visible = rows.filter((r) => {
    const matches =
      filter === 'All' ||
      (filter === 'Pending' && r.status === 'pending') ||
      (filter === 'On loan' && onLoan(r)) ||
      (filter === 'Overdue' && isBorrowRequestOverdue(r));
    const terms = [
      r.request_number,
      r.purpose,
      r.requester?.full_name,
      r.requester?.student_or_staff_id,
      ...r.items.flatMap((i) => [i.component?.name, i.component?.sku]),
    ];
    return (
      matches &&
      terms.join(' ').toLowerCase().includes(search.trim().toLowerCase())
    );
  });
  if (staff) {
    const priority = (r: BorrowRequestWithDetails) =>
      isBorrowRequestOverdue(r) ? 0 : r.status === 'pending' ? 1 : 2;
    visible.sort((a, b) => priority(a) - priority(b));
  }
  const deadlines = rows
    .filter((r) => onLoan(r) && (r.expected_return_date || r.required_date))
    .sort((a, b) =>
      (a.required_date || a.expected_return_date)!.localeCompare((b.required_date || b.expected_return_date)!),
    )
    .slice(0, 4);
  const summary = metrics.data;
  const metricQuery = staff ? metrics : inventory;
  const roleName = roles[role ?? 'student'] ?? 'Student';

  return (
    <div className="desk">
      <div className="desk-dateline">
        <span>
          <CalendarDays size={15} />
          {new Date().toLocaleDateString('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </span>
        <button
          disabled={!isSupabaseConfigured || queries.some((q) => q.isFetching)}
          onClick={() => queries.forEach((q) => void q.refetch())}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>
      <section className="desk-hero">
        <div className="desk-photo" aria-hidden="true" />
        <div className="desk-intro">
          <span className="desk-kicker">{roleName} workspace</span>
          <h1>{staff ? 'Lab overview' : 'My workbench'}</h1>

          <div className="desk-actions">
            {staff ? (
              <Link className="desk-primary" to="/borrowing">
                Review requests <ArrowRight size={16} />
              </Link>
            ) : (
              <button
                className="desk-primary"
                onClick={() => setCreating(true)}
              >
                <Plus size={16} />
                New request
              </button>
            )}
            <Link to="/inventory">
              Browse inventory <ChevronRight size={15} />
            </Link>
          </div>
        </div>
      </section>
      <section aria-label="Dashboard summary" className="desk-stats">
        <Metric
          icon={Cpu}
          label="Component types"
          value={
            staff
              ? summary?.active_component_types
              : inventory.data?.activeComponents
          }
        />
        <Metric
          icon={Boxes}
          label="Available units"
          value={
            staff
              ? summary?.total_available_units
              : inventory.data?.totalAvailableQuantity
          }
        />
        <Metric
          icon={Inbox}
          label={staff ? 'Pending requests' : 'My requests'}
          value={staff ? summary?.pending_requests : requests.data?.count}
        />
        <Metric
          icon={Layers}
          label={staff ? 'On loan' : 'Active loans'}
          value={
            staff
              ? summary?.issued_items
              : requests.data && rows.filter(onLoan).length
          }
        />
      </section>
      {metricQuery.isError && (
        <p role="alert" className="desk-message">
          Inventory totals could not be loaded.{' '}
          <button onClick={() => metricQuery.refetch()}>Retry totals</button>
        </p>
      )}
      <div className="desk-columns">
        <div className="desk-stack">
          <Panel
            title={staff ? 'Request queue' : 'My requests'}
            icon={ClipboardList}
            action={
              <Link to="/borrowing">
                View all <ArrowRight size={14} />
              </Link>
            }
          >
            <div className="desk-tools">
              <label>
                <Search size={16} />
                <input
                  aria-label="Search requests"
                  placeholder="Search requests"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div className="desk-filters">
                {filters.map((f) => (
                  <button
                    key={f}
                    aria-pressed={f === filter}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <DataBlock
              query={requests}
              empty={!visible.length}
              message={
                search || filter !== 'All'
                  ? 'No requests match these filters.'
                  : staff
                    ? 'New borrowing requests will appear here for review.'
                    : 'Your requests will appear here once you borrow a component.'
              }
            >
              {visible.slice(0, 6).map((r) => (
                <button
                  className="desk-row"
                  key={r.id}
                  onClick={() => setSelected(r)}
                >
                  <span>
                    <b>{r.purpose || r.project_name || r.request_number}</b>
                    <small>
                      {r.request_number}
                      {staff && r.requester && ' · ' + r.requester.full_name}
                    </small>
                    <SubmittedDate value={r.created_at} />
                  </span>
                  <RequestStatusBadge
                    status={r.status}
                    overdue={isBorrowRequestOverdue(r)}
                  />
                  <ChevronRight size={14} />
                </button>
              ))}
            </DataBlock>
          </Panel>
          <Panel title="Return deadlines" icon={CalendarDays}>
            <DataBlock
              query={requests}
              empty={!deadlines.length}
              message="No return dates for active loans."
            >
              {deadlines.map((r) => (
                <button
                  className="desk-row"
                  key={r.id}
                  onClick={() => setSelected(r)}
                >
                  <span>
                    <b>{r.purpose || r.project_name}</b>
                    <small>{r.request_number}{staff && r.requester && ' / ' + r.requester.full_name}</small>
                    <SubmittedDate value={r.created_at} />
                  </span>
                  <strong className="desk-deadline">
                    <span className={isBorrowRequestOverdue(r) ? 'text-red-700 dark:text-red-400' : 'text-foreground'}>
                      {deadlineLabel((r.required_date || r.expected_return_date)!)}
                    </span>
                    {displayDeadline(r.required_date || r.expected_return_date)}
                  </strong>
                </button>
              ))}
            </DataBlock>
          </Panel>
          {staff && (
            <Panel title="Stock activity" icon={Layers}>
              <DataBlock
                query={activity}
                empty={!activity.data?.length}
                message="Stock movements will appear here once recorded."
              >
                {activity.data?.map((t) => (
                  <div className="desk-row" key={t.id}>
                    <span>
                      <b>{t.component_name}</b>
                      <small>
                        {t.transaction_type.replace(/_/g, ' ')} ·{' '}
                        {new Date(t.created_at).toLocaleDateString()}
                      </small>
                    </span>
                    <strong>
                      {t.previous_quantity} → {t.new_quantity}
                    </strong>
                  </div>
                ))}
              </DataBlock>
            </Panel>
          )}
        </div>
        <div className="desk-stack">
          {staff ? (
            <Panel title="Lab Health" icon={Boxes}>
              <p className="desk-note">
                Components at or below their stock threshold
              </p>
              <DataBlock
                query={stock}
                empty={!stock.data?.length}
                message="All components are above their stock threshold."
              >
                {stock.data?.slice(0, 5).map((c) => (
                  <div className="desk-row" key={c.id}>
                    <span>
                      <b>{c.name}</b>
                      <small>{c.sku}</small>
                    </span>
                    <strong>{c.available_quantity} left</strong>
                  </div>
                ))}
              </DataBlock>
            </Panel>
          ) : (
            <Panel title="Borrowing procedure" icon={BookOpen}>
              <ol className="desk-guide">
                <li>Choose components and quantities.</li>
                <li>Submit your request for staff approval.</li>
                <li>Collect approved items and return them by the due date.</li>
              </ol>
            </Panel>
          )}
          {staff && (
            <Panel title="Inventory by category" icon={Cpu}>
              <DataBlock
                query={categories}
                empty={!categories.data?.length}
                message="Categories will appear as inventory is added."
              >
                {categories.data?.slice(0, 6).map((c) => (
                  <div key={c.category_name} className="desk-row">
                    <b>{c.category_name}</b>
                    <strong>{c.total_available} available</strong>
                  </div>
                ))}
              </DataBlock>
            </Panel>
          )}
        </div>
      </div>
      {selected && !operation && (
        <RequestDetailDialog
          open
          request={selected}
          actions={canManage && <div className="flex flex-wrap gap-2">
            {selected.status === 'pending' && <>
              <Button onClick={() => setOperation('approve')}>Approve request</Button>
              <Button variant="outline" onClick={() => setOperation('reject')}>Reject request</Button>
            </>}
            {selected.status === 'approved' && <Button onClick={() => setOperation('issue')}>Issue components</Button>}
            {onLoan(selected) && <Button onClick={() => setOperation('return')}>Record return</Button>}
          </div>}
          onOpenChange={(open) => !open && setSelected(null)}
        />
      )}
      {(operation === 'approve' || operation === 'reject') && selected &&
        <ApproveRejectDialog open request={selected} mode={operation} onOpenChange={open => !open && setOperation(null)} onSuccess={refresh} />}
      {operation === 'issue' && selected && <IssueDialog open request={selected} onOpenChange={open => !open && setOperation(null)} onSuccess={refresh} />}
      {operation === 'return' && selected && <ReturnDialog open request={selected} onOpenChange={open => !open && setOperation(null)} onSuccess={refresh} />}
      {creating && !staff && (
        <NewBorrowRequestDialog
          open
          onOpenChange={setCreating}
          onSuccess={() => void requests.refetch()}
        />
      )}
    </div>
  );
}
