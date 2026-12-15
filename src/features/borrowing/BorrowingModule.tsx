import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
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
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

  const [search, setSearch] = useState('');
  const [borrowerSearch, setBorrowerSearch] = useState('');
  useEffect(() => {
    if (search.trim() === borrowerSearch) return;
    const timer = window.setTimeout(() => {
      setBorrowerSearch(search.trim());
      setCurrentPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, borrowerSearch]);

  // Dialog state
  const [newRequestOpen, setNewRequestOpen]         = useState(false);
  const [detailRequest, setDetailRequest]           = useState<BorrowRequestWithDetails | null>(null);
  const [approveRequest, setApproveRequest]         = useState<BorrowRequestWithDetails | null>(null);
  const [rejectRequest, setRejectRequest]           = useState<BorrowRequestWithDetails | null>(null);
  const [issueRequest, setIssueRequest]             = useState<BorrowRequestWithDetails | null>(null);
  const [returnRequest, setReturnRequest]           = useState<BorrowRequestWithDetails | null>(null);

  const latestLoad = useRef(0);
  const loadRequests = useCallback(async () => {
    if (!user?.id) return;
    const loadId = ++latestLoad.current;
    setIsLoading(true);
    setQueryError(null);
    try {
      const data = await borrowingService.fetchBorrowRequests({
        statusFilter,
        borrowerSearch: isStaff ? borrowerSearch : undefined,
        userId:   isStaff ? undefined : user.id,
        page:     currentPage,
        pageSize: 15,
      });
      if (loadId === latestLoad.current) setResult(data);
    } catch (err: unknown) {
      if (loadId !== latestLoad.current) return;
      const msg = errorMessage(err, 'Failed to load requests.');
      setQueryError(msg);
      toast.error('Query Failed', { description: msg });
    } finally {
      if (loadId === latestLoad.current) setIsLoading(false);
    }
  }, [user?.id, isStaff, statusFilter, currentPage, borrowerSearch]);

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
    if (currentPage > 1 && result.data.length === 1) setCurrentPage(currentPage - 1);
    else loadRequests();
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

  const statusOptions: Array<{ value: BorrowRequestStatusFilter; label: string }> = [
    { value: 'all',               label: 'All Statuses'       },
    { value: 'pending',           label: 'Pending Review'      },
    { value: 'approved',          label: 'Approved'            },
    { value: 'on_loan',           label: 'On Loan'             },
    { value: 'due_today',         label: 'Due today'          },
    { value: 'overdue',           label: 'Overdue'            },
    { value: 'issued',            label: 'Issued'              },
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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="action"
            onClick={handleRefresh}
            disabled={isLoading}
            className="rounded-lg"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {!isStaff && (
            <Button size="action" onClick={() => setNewRequestOpen(true)} className="order-first rounded-lg">
              <Plus className="h-3.5 w-3.5" />
              New Request
            </Button>
          )}
        </div>
      </div>

      {role === 'faculty' && user && (
        <div className="space-y-3">
          <Button size="action" aria-expanded={showQueue} onClick={() => setShowQueue(!showQueue)}>
            {showQueue ? 'Hide student requests' : 'Student requests'}
          </Button>
          {showQueue && <FacultyRequestQueue userId={user.id} />}
        </div>
      )}

      {/* Staff: tab-based view with quick filters; Student: single list */}
      {isStaff ? (
        <Tabs
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(val as BorrowRequestStatusFilter);
            setCurrentPage(1);
          }}
        >
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-[1_1_20rem] text-sm font-semibold" htmlFor="borrower-search">
              Find a borrower
              <span className="relative mt-1 block">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
                <input id="borrower-search" type="search" value={search} maxLength={100}
                  placeholder="Name, ID, full email or request #"
                  className="h-10 w-full rounded-lg border bg-background pl-9 pr-2 text-sm font-normal focus-visible:ring-2 focus-visible:ring-ring"
                  onChange={event => setSearch(event.target.value)} />
              </span>
            </label>
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <TabsList aria-label="Request status" className="hidden h-auto gap-1 sm:flex sm:flex-wrap">
              <TabsTrigger value="all" className="min-h-11 gap-2">All</TabsTrigger>
              <TabsTrigger value="pending" className="min-h-11 gap-2">
                <Clock className="h-4 w-4" /> Pending
              </TabsTrigger>
              <TabsTrigger value="approved" className="min-h-11 gap-2">
                <CheckCircle2 className="h-4 w-4" /> Approved
              </TabsTrigger>
              <TabsTrigger value="on_loan" className="min-h-11 gap-2">
                <Archive className="h-4 w-4" /> On Loan
              </TabsTrigger>
              <TabsTrigger value="due_today" className="min-h-11">Due today</TabsTrigger>
              <TabsTrigger value="overdue" className="min-h-11">Overdue</TabsTrigger>
            </TabsList>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as BorrowRequestStatusFilter);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter requests by status" className="h-11 w-auto min-w-0 flex-1 sm:ml-auto sm:max-w-[190px] text-sm">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="min-h-10 text-sm">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="h-11 px-3" onClick={() => {
              setSearch('');
              setBorrowerSearch('');
              setStatusFilter('all');
              setCurrentPage(1);
            }}>Clear filters</Button>
          </div>

          {statusOptions.map((opt) => (
            <TabsContent key={opt.value} value={opt.value} className="mt-0">
              <RequestListContent
                requests={result.data}
                isLoading={isLoading || search.trim() !== borrowerSearch}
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
              <SelectTrigger aria-label="Filter my requests by status" className="w-full sm:w-[190px] h-11 text-sm">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="min-h-10 text-sm">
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
          <Button size="action" variant="outline" onClick={onRetry}>Try Again</Button>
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
                ? 'Check the spelling or clear the filters to see all requests.'
                : 'You have no borrow requests yet. Use the New Request button to submit your first hardware loan request.'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap gap-2 items-center justify-between pt-2 text-sm text-muted-foreground">
          <span>
            Page {currentPage} of {totalPages} — {totalCount} total
          </span>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="action"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="action"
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
