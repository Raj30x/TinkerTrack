import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import React from 'react';
import {
  Calendar,
  Eye,
  CheckCircle,
  XCircle,
  Package,
  RotateCcw,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { RequestStatusBadge } from './RequestStatusBadge';
import { RequestRemoval } from './RequestRemoval';
import { campusDay, displayDeadline } from '@/lib/loanDates';
import { isBorrowRequestOverdue, outstandingUnitCount } from '@/types/borrowing';
import type { BorrowRequestWithDetails } from '@/types/borrowing';

interface BorrowRequestTableProps {
  onRemoved?: () => void;
  requests: BorrowRequestWithDetails[];
  isLoading: boolean;
  isStaffView?: boolean;
  onViewDetail: (req: BorrowRequestWithDetails) => void;
  onApprove?: (req: BorrowRequestWithDetails) => void;
  onReject?: (req: BorrowRequestWithDetails) => void;
  onIssue?: (req: BorrowRequestWithDetails) => void;
  onReturn?: (req: BorrowRequestWithDetails) => void;
  onCancel?: (req: BorrowRequestWithDetails) => void;
}

export const BorrowRequestTable: React.FC<BorrowRequestTableProps> = ({
  onRemoved,
  requests,
  isLoading,
  isStaffView = false,
  onViewDetail,
  onApprove,
  onReject,
  onIssue,
  onReturn,
  onCancel,
}) => {
  if (isLoading) {
    return <div className="space-y-3" aria-label="Loading requests">
      {[0, 1, 2].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
    </div>;
  }
  if (!requests.length) return null;

  return (
    <section aria-label="Borrow requests" className="workflow-list divide-y rounded-xl border bg-card">
      <div className="request-line workflow-head">
        <span>{isStaffView ? 'Requester' : 'Request'}</span>
        <span>Purpose &amp; items</span>
        <span>Status &amp; deadline</span>
        <span className="text-right">Actions</span>
      </div>
      {requests.map(req => {
        const overdue = isBorrowRequestOverdue(req);
        const date = req.required_date ?? req.expected_return_date;
        const count = req.items?.length ?? 0;
        const onLoan = req.status === 'issued' || req.status === 'partially_returned';
        const outstanding = onLoan ? outstandingUnitCount(req) : 0;
        return (
          <article key={req.id} aria-label={req.request_number} className="request-line text-sm">
            <div className="space-y-1">
              {isStaffView && (
                <>
                  <div className="flex items-start gap-1.5 text-base font-bold">
                    <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    {req.requester?.full_name ?? 'Unknown requester'}
                  </div>
                  {req.requester?.student_or_staff_id && <p>{req.requester.student_or_staff_id}</p>}
                </>
              )}
              <p className="font-mono text-xs font-semibold text-foreground">{req.request_number}</p>
              <SubmittedDate value={req.created_at} />
            </div>
            <div>
              <p className="text-base font-semibold leading-snug text-foreground" title={req.purpose}>{req.purpose}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
                {onLoan ? (
                  <span className="font-semibold text-foreground">{outstanding} {outstanding === 1 ? 'unit' : 'units'} outstanding</span>
                ) : <span>{count} {count === 1 ? 'item' : 'items'}</span>}
                {req.course_code && <Badge variant="outline">{req.course_code}</Badge>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <RequestStatusBadge status={req.status} />
              {overdue && <Badge variant="destructive">Overdue</Badge>}
              {onLoan && date && campusDay(date) === campusDay() && <Badge variant="warning">Due today</Badge>}
              {date && <span className="flex w-full items-center gap-1.5 text-[13px] text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0" />
                Due {displayDeadline(date)}
              </span>}
            </div>
            <div className="workflow-actions">
              {isStaffView && onApprove && req.status === 'pending' && (
                <Button size="action" title="Approve Request" onClick={() => onApprove(req)}
                  className="bg-emerald-700 text-white hover:bg-emerald-800">
                  <CheckCircle className="h-4 w-4" /> Approve
                </Button>
              )}
              {isStaffView && onIssue && req.status === 'approved' && (
                <Button size="action" title="Issue Components" onClick={() => onIssue(req)}>
                  <Package className="h-4 w-4" /> Issue items
                </Button>
              )}
              {isStaffView && onReturn && ['issued', 'partially_returned'].includes(req.status) && (
                <Button size="action" title="Record Return" onClick={() => onReturn(req)}>
                  <RotateCcw className="h-4 w-4" /> Record return
                </Button>
              )}
              {isStaffView && onReject && ['pending', 'approved'].includes(req.status) && (
                <Button size="action" variant="outline" title="Reject Request" onClick={() => onReject(req)}
                  className="border-red-500/40 text-red-700 dark:text-red-400">
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
              )}
              <Button size="action" variant="outline" title="View Request Details" onClick={() => onViewDetail(req)}>
                <Eye className="h-4 w-4" /> Details
              </Button>
              {!isStaffView && onCancel && req.status === 'pending' && (
                <Button size="action" variant="outline" title="Cancel Request" onClick={() => onCancel(req)}>
                  <XCircle className="h-4 w-4" /> Cancel request
                </Button>
              )}
              {isStaffView && onRemoved && ['pending', 'cancelled', 'rejected'].includes(req.status) && (
                <RequestRemoval request={req} onRemoved={onRemoved} />
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
};

export default BorrowRequestTable;
