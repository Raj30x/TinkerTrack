import React from 'react';
import {
  Calendar,
  MapPin,
  FileText,
  Clock,
  User,
  CheckCircle,
  History,
  Package,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { RequestStatusBadge } from './RequestStatusBadge';
import { isBorrowRequestOverdue, outstandingUnitCount } from '@/types/borrowing';
import type { BorrowRequestWithDetails } from '@/types/borrowing';

interface RequestDetailDialogProps {
  request: BorrowRequestWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions?: React.ReactNode;
}

export const RequestDetailDialog: React.FC<RequestDetailDialogProps> = ({
  request,
  open,
  onOpenChange,
  actions,
}) => {
  if (!request) return null;

  const overdue   = isBorrowRequestOverdue(request);
  const outstanding = outstandingUnitCount(request);
  const returnDate  = request.required_date ?? request.expected_return_date;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                {request.request_number}
              </span>
              <RequestStatusBadge status={request.status} overdue={overdue} />
              {request.course_code && (
                <Badge variant="outline" className="font-mono text-[10px]">
                  {request.course_code}
                </Badge>
              )}
            </div>
            <span className="text-[11px] text-muted-foreground">
              Submitted {new Date(request.created_at).toLocaleDateString()}
            </span>
          </div>
          <DialogTitle className="text-lg font-bold tracking-tight text-foreground mt-1">
            {request.purpose}
          </DialogTitle>
          {request.project_name && (
            <p className="text-sm text-muted-foreground">{request.project_name}</p>
          )}
        </DialogHeader>
        {actions}

        <div className="space-y-5 pt-2">
          {/* Key info grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="flex items-start gap-2 p-2.5 rounded-lg border border-border bg-card">
              <User className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div>
                <div className="text-muted-foreground font-medium">Requester</div>
                <div className="font-semibold text-foreground">
                  {request.requester?.full_name ?? '—'}
                </div>
                {request.requester?.student_or_staff_id && (
                  <div className="font-mono text-muted-foreground text-[11px]">
                    {request.requester.student_or_staff_id}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2 p-2.5 rounded-lg border border-border bg-card">
              <Calendar className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div>
                <div className="text-muted-foreground font-medium">Return Date</div>
                <div className={`font-semibold ${overdue ? 'text-red-600 dark:text-red-400' : 'text-foreground'}`}>
                  {returnDate
                    ? new Date(returnDate).toLocaleDateString(undefined, {
                        month: 'short', day: 'numeric', year: 'numeric',
                      })
                    : '—'}
                </div>
                {overdue && (
                  <div className="text-red-500 text-[11px] font-medium">Overdue</div>
                )}
              </div>
            </div>

            {outstanding > 0 && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-muted-foreground font-medium">Outstanding</div>
                  <div className="font-semibold font-mono text-amber-600 dark:text-amber-400">
                    {outstanding} units
                  </div>
                </div>
              </div>
            )}

            {request.actual_return_date && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-muted-foreground font-medium">Returned On</div>
                  <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {new Date(request.actual_return_date).toLocaleDateString(undefined, {
                      month: 'short', day: 'numeric', year: 'numeric',
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Component line items */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5" />
              Requested Components
            </h4>
            <div className="rounded-md border border-border overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-2.5 font-semibold text-muted-foreground">Component</th>
                    <th className="text-right p-2.5 font-semibold text-muted-foreground">Requested</th>
                    <th className="text-right p-2.5 font-semibold text-muted-foreground">Approved</th>
                    <th className="text-right p-2.5 font-semibold text-muted-foreground">Issued</th>
                    <th className="text-right p-2.5 font-semibold text-muted-foreground">Returned</th>
                    <th className="text-left p-2.5 font-semibold text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(request.items ?? []).map((item, idx) => {
                    const outstanding = item.quantity_issued - item.quantity_returned;
                    return (
                      <tr
                        key={item.id}
                        className={`border-t border-border ${idx % 2 === 0 ? '' : 'bg-muted/20'}`}
                      >
                        <td className="p-2.5">
                          <div className="font-mono font-semibold text-foreground">
                            {item.component?.sku ?? item.component_id.slice(0, 8)}
                          </div>
                          <div className="text-muted-foreground text-[11px] truncate max-w-[160px]">
                            {item.component?.name ?? '—'}
                          </div>
                        </td>
                        <td className="p-2.5 text-right font-mono">{item.quantity_requested}</td>
                        <td className="p-2.5 text-right font-mono">
                          <span className={item.quantity_approved > 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-muted-foreground'}>
                            {item.quantity_approved}
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-mono">
                          <span className={item.quantity_issued > 0 ? 'text-violet-600 dark:text-violet-400 font-semibold' : 'text-muted-foreground'}>
                            {item.quantity_consumed ? item.quantity_consumed + ' consumed' : item.quantity_issued}
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-mono">
                          <span className={item.quantity_returned > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-muted-foreground'}>
                            {item.quantity_returned}
                          </span>
                          {outstanding > 0 && (
                            <span className="text-red-500 text-[10px] block">
                              {outstanding} due
                            </span>
                          )}
                        </td>
                        <td className="p-2.5">
                          <RequestStatusBadge status={item.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Staff notes */}
          {(request.notes || request.review_notes) && (
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1.5">
                <FileText className="h-3.5 w-3.5" />
                Staff Notes
              </div>
              <p className="text-xs text-foreground leading-relaxed">
                {request.notes ?? request.review_notes}
              </p>
            </div>
          )}

          {/* Reviewer info */}
          {request.reviewer && (
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border">
              <span className="flex items-center gap-1">
                <History className="h-3 w-3" />
                Reviewed by {request.reviewer.full_name}
              </span>
              {request.approved_at && (
                <span>
                  {new Date(request.approved_at).toLocaleDateString(undefined, {
                    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </span>
              )}
            </div>
          )}

          {/* Storage location hint */}
          {(request.items ?? []).some((i) => i.component) && (
            <div className="space-y-1">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <MapPin className="h-3 w-3" />
                Storage Locations
              </h4>
              {(request.items ?? []).map((item) =>
                item.component ? (
                  <div key={item.id} className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-muted-foreground">{item.component.sku}</span>
                    <span className="text-muted-foreground">
                      {/* Storage location not joined in this query — shown when available */}
                      {item.component.is_active ? 'In catalog' : 'Inactive'}
                    </span>
                  </div>
                ) : null
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RequestDetailDialog;
