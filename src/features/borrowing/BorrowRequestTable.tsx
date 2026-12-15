import React from 'react';
import {
  Calendar,
  Eye,
  CheckCircle,
  XCircle,
  Package,
  RotateCcw,
  AlertTriangle,
  User,
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { RequestStatusBadge } from './RequestStatusBadge';
import { RequestRemoval } from './RequestRemoval';
import { isBorrowRequestOverdue } from '@/types/borrowing';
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
    return (
      <div className="rounded-md border border-border overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead>Request #</TableHead>
              {isStaffView && <TableHead>Requester</TableHead>}
              <TableHead>Purpose</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Required By</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                {isStaffView && <TableCell><Skeleton className="h-4 w-32" /></TableCell>}
                <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (requests.length === 0) return null;

  return (
    <div className="rounded-md border border-border bg-card overflow-x-auto shadow-sm">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="text-xs font-semibold">Request #</TableHead>
            {isStaffView && (
              <TableHead className="text-xs font-semibold">Requester</TableHead>
            )}
            <TableHead className="text-xs font-semibold">Purpose</TableHead>
            <TableHead className="text-xs font-semibold">Components</TableHead>
            <TableHead className="text-xs font-semibold">Status</TableHead>
            <TableHead className="text-xs font-semibold">Required By</TableHead>
            <TableHead className="text-xs font-semibold text-right pr-4">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((req) => {
            const overdue = isBorrowRequestOverdue(req);
            const itemCount = req.items?.length ?? 0;
            const returnDate = req.required_date ?? req.expected_return_date;

            return (
              <TableRow
                key={req.id}
                className={`hover:bg-muted/30 transition-colors ${overdue ? 'bg-red-500/3' : ''}`}
              >
                {/* Request number */}
                <TableCell className="py-3">
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {req.request_number}
                  </span>
                  {overdue && (
                    <div className="flex items-center gap-1 mt-0.5">
                      <AlertTriangle className="h-3 w-3 text-red-500" />
                      <span className="text-[10px] text-red-500 font-medium">Overdue</span>
                    </div>
                  )}
                </TableCell>

                {/* Requester (staff view only) */}
                {isStaffView && (
                  <TableCell className="py-3">
                    <div className="flex items-center gap-1.5 text-xs">
                      <User className="h-3 w-3 text-muted-foreground shrink-0" />
                      <span className="text-foreground font-medium truncate max-w-[140px]">
                        {req.requester?.full_name ?? '—'}
                      </span>
                    </div>
                    {req.requester?.student_or_staff_id && (
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {req.requester.student_or_staff_id}
                      </span>
                    )}
                  </TableCell>
                )}

                {/* Purpose */}
                <TableCell className="py-3">
                  <p className="text-xs text-foreground line-clamp-2 max-w-[220px]">
                    {req.purpose}
                  </p>
                  {req.course_code && (
                    <Badge variant="outline" className="text-[10px] mt-0.5 font-mono">
                      {req.course_code}
                    </Badge>
                  )}
                </TableCell>

                {/* Component count */}
                <TableCell className="py-3">
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {itemCount}
                  </span>
                  <span className="text-[11px] text-muted-foreground ml-1">
                    {itemCount === 1 ? 'item' : 'items'}
                  </span>
                </TableCell>

                {/* Status */}
                <TableCell className="py-3">
                  <RequestStatusBadge status={req.status} overdue={overdue} />
                </TableCell>

                {/* Required date */}
                <TableCell className="py-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3 shrink-0" />
                    <span>
                      {returnDate
                        ? new Date(returnDate).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : '—'}
                    </span>
                  </div>
                </TableCell>

                {/* Actions */}
                <TableCell className="py-3 text-right pr-4">
                  <div className="flex items-center justify-end gap-1">
                    {/* View detail */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      onClick={() => onViewDetail(req)}
                      title="View Request Details"
                    >
                      <Eye className="h-4 w-4" />
                      <span className="sr-only">View Details</span>
                    </Button>

                    {isStaffView && onRemoved && ['pending', 'cancelled', 'rejected'].includes(req.status) && (
                      <RequestRemoval request={req} onRemoved={onRemoved} />
                    )}

                    {/* Staff: Approve */}
                    {isStaffView && onApprove && req.status === 'pending' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400"
                        onClick={() => onApprove(req)}
                        title="Approve Request"
                      >
                        <CheckCircle className="h-4 w-4" />
                        <span className="sr-only">Approve</span>
                      </Button>
                    )}

                    {/* Staff: Reject */}
                    {isStaffView && onReject && (req.status === 'pending' || req.status === 'approved') && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
                        onClick={() => onReject(req)}
                        title="Reject Request"
                      >
                        <XCircle className="h-4 w-4" />
                        <span className="sr-only">Reject</span>
                      </Button>
                    )}

                    {/* Staff: Issue */}
                    {isStaffView && onIssue && req.status === 'approved' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-violet-600 dark:hover:text-violet-400"
                        onClick={() => onIssue(req)}
                        title="Issue Components"
                      >
                        <Package className="h-4 w-4" />
                        <span className="sr-only">Issue</span>
                      </Button>
                    )}

                    {/* Staff: Return */}
                    {isStaffView &&
                      onReturn &&
                      (req.status === 'issued' || req.status === 'partially_returned') && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
                          onClick={() => onReturn(req)}
                          title="Record Return"
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span className="sr-only">Return</span>
                        </Button>
                      )}

                    {/* Student: Cancel pending */}
                    {!isStaffView && onCancel && req.status === 'pending' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => onCancel(req)}
                        title="Cancel Request"
                      >
                        <XCircle className="h-4 w-4" />
                        <span className="sr-only">Cancel</span>
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default BorrowRequestTable;
