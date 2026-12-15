import React, { useState, useCallback, useEffect } from 'react';
import {
  Plus,
  RefreshCw,
  AlertTriangle,
  ClipboardList,
  Clock,
  CheckCircle2,
  Archive,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { borrowingService } from '@/services/borrowing';
import { FacultyRequestQueue } from './RequestRemoval';
import { queryClient } from '@/lib/queryClient';
import { errorMessage } from '@/lib/errorMessage';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { BorrowRequestTable } from './BorrowRequestTable';
import { NewBorrowRequestDialog } from './NewBorrowRequestDialog';
import { RequestDetailDialog } from './RequestDetailDialog';
import { ApproveRejectDialog } from './ApproveRejectDialog';
import { IssueDialog } from './IssueDialog';
import { ReturnDialog } from './ReturnDialog';
import type {
  BorrowRequestWithDetails,
  BorrowRequestStatusFilter,
  PaginatedBorrowRequests,
} from '@/types/borrowing';

// ─── Metrics strip component ──────────────────────────────────────────────────

interface MetricCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: 'amber' | 'emerald' | 'violet' | 'slate';
}

const MetricCard: React.FC<MetricCardProps> = ({ label, value, icon, tone = 'slate' }) => {
  const toneMap = {
    amber: { num: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-100 text-amber-600 ring-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:ring-amber-900/30' },
    emerald: { num: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 text-emerald-600 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:ring-emerald-900/30' },
    violet: { num: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-100 text-violet-600 ring-violet-100 dark:bg-violet-950/40 dark:text-violet-400 dark:ring-violet-900/30' },
    slate: { num: 'text-foreground', bg: 'bg-muted text-muted-foreground ring-border/50' },
  };
  const t = toneMap[tone];
  return (
    <div className="flex items-center justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)] dark:shadow-none">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
        <p className={`mt-2 font-mono text-[28px] font-bold leading-none tracking-tight ${t.num}`}>{value}</p>
      </div>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-4 ${t.bg}`}>
        {icon}
      </span>
    </div>
  );
};

// ─── Main BorrowingModule ─────────────────────────────────────────────────────

export const BorrowingModule: React.FC = () => {
  const { user, role, isAdmin, isLabAssistant } = useAuth();
  const [showQueue, setShowQueue] = useState(false);
  const isStaff = isAdmin || isLabAssistant;

  // Data state
  const [result, setResult] = useState<PaginatedBorrowRequests>({
    data: [], count: 0, page: 1, pageSize: 15, totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<BorrowRequestStatusFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Dialog state
  const [newRequestOpen, setNewRequestOpen]         = useState(false);
  const [detailRequest, setDetailRequest]           = useState<BorrowRequestWithDetails | null>(null);
  const [approveRequest, setApproveRequest]         = useState<BorrowRequestWithDetails | null>(null);
  const [rejectRequest, setRejectRequest]           = useState<BorrowRequestWithDetails | null>(null);
  const [issueRequest, setIssueRequest]             = useState<BorrowRequestWithDetails | null>(null);
  const [returnRequest, setReturnRequest]           = useState<BorrowRequestWithDetails | null>(null);

  const loadRequests = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    setQueryError(null);
    try {
      const data = await borrowingService.fetchBorrowRequests({
        statusFilter,
        userId:   isStaff ? undefined : user.id,
        page:     currentPage,
        pageSize: 15,
      });
      setResult(data);
    } catch (err: unknown) {
      const msg = errorMessage(err, 'Failed to load requests.');
      setQueryError(msg);
      toast.error('Query Failed', { description: msg });
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, isStaff, statusFilter, currentPage]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleRefresh = async () => {
    await Promise.all([
      loadRequests(),
      role === 'faculty' && showQueue && queryClient.invalidateQueries({
        queryKey: ['faculty-request-queue', user?.id],
      }),
    ]);
    toast.success('Refreshed', { description: 'Borrow request data synchronized.' });
  };

  const handleMutationSuccess = () => {
    loadRequests();
  };

  const handleCancelRequest = async (req: BorrowRequestWithDetails) => {
    try {
      await borrowingService.cancelBorrowRequest(req.id);
      toast.success('Request Cancelled', {
        description: `${req.request_number} has been cancelled.`,
      });
      loadRequests();
    } catch (err: unknown) {
      const msg = errorMessage(err, 'Cancellation failed.');
      toast.error('Cancel Failed', { description: msg });
    }
  };

  // Compute quick metrics from current page of results
  // (not global — just shows counts of what's loaded)
  const allData = result.data;
  const pendingCount   = allData.filter((r) => r.status === 'pending').length;
  const approvedCount  = allData.filter((r) => r.status === 'approved').length;
  const issuedCount    = allData.filter((r) => r.status === 'issued' || r.status === 'partially_returned').length;

  const statusOptions: Array<{ value: BorrowRequestStatusFilter; label: string }> = [
    { value: 'all',               label: 'All Statuses'       },
    { value: 'pending',           label: 'Pending Review'      },
    { value: 'approved',          label: 'Approved'            },
    { value: 'issued',            label: 'Issued / On Loan'    },
    { value: 'fulfilled', label: 'Fulfilled' },
    { value: 'partially_returned',label: 'Partially Returned'  },
    { value: 'returned',          label: 'Returned'            },
    { value: 'rejected',          label: 'Rejected'            },
    { value: 'cancelled',         label: 'Cancelled'           },
  ];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="workspace-page-heading flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {isStaff ? 'Borrowing Requests' : 'My Requests'}
            </h1>
            <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
              {result.count} {result.count === 1 ? 'request' : 'requests'}
            </span>
          </div>

        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
            className="h-9 gap-1.5 rounded-full text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {!isStaff && (
            <Button size="sm" onClick={() => setNewRequestOpen(true)} className="order-first h-9 gap-1.5 rounded-full px-4 text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" />
              New Request
            </Button>
          )}
        </div>
      </div>

      {role === 'faculty' && user && (
        <div className="space-y-3">
          <Button variant="outline" aria-expanded={showQueue} onClick={() => setShowQueue(!showQueue)}>
            {showQueue ? 'Hide student requests' : 'Student requests'}
          </Button>
          {showQueue && <FacultyRequestQueue userId={user.id} />}
        </div>
      )}

      {/* Staff metrics strip */}
      {isStaff && (
        <div className="grid grid-cols-3 gap-3">
          <MetricCard
            label="Pending Review"
            value={pendingCount}
            icon={<Clock className="h-[18px] w-[18px]" />}
            tone={pendingCount > 0 ? 'amber' : 'slate'}
          />
          <MetricCard
            label="Approved — Awaiting Pickup"
            value={approvedCount}
            icon={<CheckCircle2 className="h-[18px] w-[18px]" />}
            tone={approvedCount > 0 ? 'emerald' : 'slate'}
          />
          <MetricCard
            label="Currently On Loan"
            value={issuedCount}
            icon={<Archive className="h-[18px] w-[18px]" />}
            tone={issuedCount > 0 ? 'violet' : 'slate'}
          />
        </div>
      )}

      {/* Staff: tab-based view with quick filters; Student: single list */}
      {isStaff ? (
        <Tabs
          defaultValue="pending"
          onValueChange={(val) => {
            setStatusFilter(val as BorrowRequestStatusFilter);
            setCurrentPage(1);
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <TabsList>
              <TabsTrigger value="pending" className="text-xs">
                Pending
                {pendingCount > 0 && (
                  <Badge className="ml-1.5 h-4 px-1.5 text-[10px] bg-amber-500/20 text-amber-600 dark:text-amber-400 border-none">
                    {pendingCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="approved" className="text-xs">Approved</TabsTrigger>
              <TabsTrigger value="issued"   className="text-xs">On Loan</TabsTrigger>
              <TabsTrigger value="all"      className="text-xs">All</TabsTrigger>
            </TabsList>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as BorrowRequestStatusFilter);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter requests by status" className="w-[180px] h-8 text-xs">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {statusOptions.map((opt) => (
            <TabsContent key={opt.value} value={opt.value} className="mt-0">
              <RequestListContent
                requests={result.data}
                isLoading={isLoading}
                queryError={queryError}
                isStaffView={true}
                statusFilter={statusFilter}
                currentPage={currentPage}
                totalPages={result.totalPages}
                totalCount={result.count}
                onViewDetail={setDetailRequest}
                onApprove={setApproveRequest}
                onRemoved={() => {
                  if (currentPage > 1 && result.data.length === 1) setCurrentPage(currentPage - 1);
                  else void loadRequests();
                }}
                onReject={setRejectRequest}
                onIssue={setIssueRequest}
                onReturn={setReturnRequest}
                onPageChange={setCurrentPage}
                onRetry={loadRequests}
              />
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <>
          {/* Student status filter */}
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as BorrowRequestStatusFilter);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-[180px] h-8 text-xs">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <RequestListContent
            requests={result.data}
            isLoading={isLoading}
            queryError={queryError}
            isStaffView={false}
            statusFilter={statusFilter}
            currentPage={currentPage}
            totalPages={result.totalPages}
            totalCount={result.count}
            onViewDetail={setDetailRequest}
            onCancel={handleCancelRequest}
            onPageChange={setCurrentPage}
            onRetry={loadRequests}
          />
        </>
      )}

      {/* Dialogs */}
      <NewBorrowRequestDialog
        open={newRequestOpen}
        onOpenChange={setNewRequestOpen}
        onSuccess={handleMutationSuccess}
      />

      <RequestDetailDialog
        request={detailRequest}
        open={Boolean(detailRequest)}
        onOpenChange={(open) => !open && setDetailRequest(null)}
      />

      <ApproveRejectDialog
        request={approveRequest}
        mode="approve"
        open={Boolean(approveRequest)}
        onOpenChange={(open) => !open && setApproveRequest(null)}
        onSuccess={handleMutationSuccess}
      />

      <ApproveRejectDialog
        request={rejectRequest}
        mode="reject"
        open={Boolean(rejectRequest)}
        onOpenChange={(open) => !open && setRejectRequest(null)}
        onSuccess={handleMutationSuccess}
      />

      <IssueDialog
        request={issueRequest}
        open={Boolean(issueRequest)}
        onOpenChange={(open) => !open && setIssueRequest(null)}
        onSuccess={handleMutationSuccess}
      />

      <ReturnDialog
        request={returnRequest}
        open={Boolean(returnRequest)}
        onOpenChange={(open) => !open && setReturnRequest(null)}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
};

// ─── RequestListContent ───────────────────────────────────────────────────────

interface RequestListContentProps {
  onRemoved?: () => void;
  requests: BorrowRequestWithDetails[];
  isLoading: boolean;
  queryError: string | null;
  isStaffView: boolean;
  statusFilter: BorrowRequestStatusFilter;
  currentPage: number;
  totalPages: number;
  totalCount: number;
  onViewDetail: (req: BorrowRequestWithDetails) => void;
  onApprove?: (req: BorrowRequestWithDetails) => void;
  onReject?: (req: BorrowRequestWithDetails) => void;
  onIssue?: (req: BorrowRequestWithDetails) => void;
  onReturn?: (req: BorrowRequestWithDetails) => void;
  onCancel?: (req: BorrowRequestWithDetails) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
}

const RequestListContent: React.FC<RequestListContentProps> = ({
  onRemoved,
  requests,
  isLoading,
  queryError,
  isStaffView,
  statusFilter,
  currentPage,
  totalPages,
  totalCount,
  onViewDetail,
  onApprove,
  onReject,
  onIssue,
  onReturn,
  onCancel,
  onPageChange,
  onRetry,
}) => {
  if (queryError) {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="p-6 text-center space-y-3">
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
          <h3 className="text-sm font-semibold text-foreground">Query Error</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">{queryError}</p>
          <Button size="sm" variant="outline" onClick={onRetry}>Try Again</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <BorrowRequestTable
        onRemoved={onRemoved}
        requests={requests}
        isLoading={isLoading}
        isStaffView={isStaffView}
        onViewDetail={onViewDetail}
        onApprove={onApprove}
        onReject={onReject}
        onIssue={onIssue}
        onReturn={onReturn}
        onCancel={onCancel}
      />

      {/* Empty state */}
      {!isLoading && requests.length === 0 && !queryError && (
        <Card className="border-dashed border-border bg-card/60">
          <CardContent className="flex min-h-[220px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground ring-8 ring-muted/20">
              <ClipboardList className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">
              No requests found
            </h3>
            <p className="mt-1.5 max-w-md text-xs text-muted-foreground leading-relaxed">
              {isStaffView || statusFilter !== 'all'
                ? 'No borrow requests match the current filter. Try selecting a different status.'
                : 'You have no borrow requests yet. Use the New Request button to submit your first hardware loan request.'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Loading skeleton for initial load */}
      {isLoading && requests.length === 0 && (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-md" />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
          <span>
            Page {currentPage} of {totalPages} — {totalCount} total
          </span>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default BorrowingModule;
