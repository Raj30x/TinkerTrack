import { displayDeadline } from '@/lib/loanDates';
import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle, XCircle, Loader2, AlertTriangle } from 'lucide-react';
import {
  approveRequestSchema,
  rejectRequestSchema,
  type ApproveRequestFormValues,
  type RejectRequestFormValues,
} from '@/schemas/borrowing';
import { borrowingService } from '@/services/borrowing';
import { useAuth } from '@/hooks/useAuth';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { RequestStatusBadge } from './RequestStatusBadge';
import { toast } from 'sonner';
import type { BorrowRequestWithDetails } from '@/types/borrowing';

interface ApproveRejectDialogProps {
  request: BorrowRequestWithDetails | null;
  mode: 'approve' | 'reject';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const ApproveRejectDialog: React.FC<ApproveRejectDialogProps> = ({
  request,
  mode,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const approveForm = useForm<ApproveRequestFormValues>({
    resolver: zodResolver(approveRequestSchema),
    defaultValues: { request_id: request?.id ?? '', notes: '' },
    values: request ? { request_id: request.id, notes: '' } : undefined,
  });

  const rejectForm = useForm<RejectRequestFormValues>({
    resolver: zodResolver(rejectRequestSchema),
    defaultValues: { request_id: request?.id ?? '', reason: '' },
    values: request ? { request_id: request.id, reason: '' } : undefined,
  });

  if (!request) return null;

  const handleApprove = async (values: ApproveRequestFormValues) => {
    if (!user?.id) return;
    setIsSubmitting(true);
    try {
      await borrowingService.approveBorrowRequest(
        { request_id: values.request_id, notes: values.notes ?? null },
        user.id
      );
      toast.success('Request Approved', {
        description: `${request.request_number} has been approved and stock reserved.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Approval failed.';
      toast.error('Approval Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (values: RejectRequestFormValues) => {
    if (!user?.id) return;
    setIsSubmitting(true);
    try {
      await borrowingService.rejectBorrowRequest(
        { request_id: values.request_id, reason: values.reason },
        user.id
      );
      toast.success('Request Rejected', {
        description: `${request.request_number} has been rejected${request.status === 'approved' ? ' and reserved stock released.' : '.'}`,
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Rejection failed.';
      toast.error('Rejection Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isApprove = mode === 'approve';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="pb-3 border-b border-border">
          <div className={`flex items-center gap-2 ${isApprove ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {isApprove
              ? <CheckCircle className="h-5 w-5" />
              : <XCircle className="h-5 w-5" />}
            <DialogTitle className="text-lg font-bold">
              {isApprove ? 'Approve Request' : 'Reject Request'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {isApprove
              ? 'Approving will atomically reserve the requested component stock.'
              : 'Rejection will release any reserved stock back to available inventory.'}
          </DialogDescription>
        </DialogHeader>

        {/* Request summary */}
        <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-foreground">
              {request.request_number}
            </span>
            <RequestStatusBadge status={request.status} />
          </div>
          <p className="break-words text-lg font-semibold text-foreground">{request.purpose}</p>
          <SubmittedDate value={request.created_at} />
          {(request.required_date || request.expected_return_date) && (
            <p className="text-sm font-semibold">Due {displayDeadline(request.required_date || request.expected_return_date)}</p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground pt-1 border-t border-border">
            <span>Requester: <span className="text-base font-semibold text-foreground">{request.requester?.full_name ?? '—'}</span></span>
            <span>{request.items?.length ?? 0} component{(request.items?.length ?? 0) === 1 ? '' : 's'}</span>
          </div>

          {/* Stock availability warning on approve */}
          {isApprove && (
            <div className="pt-1 space-y-0.5">
              {request.items?.map((item) => {
                const available = item.component?.available_quantity ?? 0;
                const requested = item.quantity_requested;
                const insufficient = available < requested;
                return (
                  <div key={item.id} className={`flex items-center justify-between text-xs ${insufficient ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>
                    <span className="font-mono">{item.component?.sku ?? item.component_id.slice(0, 8)}</span>
                    <span>
                      Requested: <span className="font-semibold">{requested}</span>
                      {' '}/ Available: <span className={`font-semibold ${insufficient ? 'text-red-600' : 'text-emerald-600 dark:text-emerald-400'}`}>{available}</span>
                      {insufficient && <AlertTriangle className="h-3 w-3 ml-1 inline" />}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Form */}
        {isApprove ? (
          <form onSubmit={approveForm.handleSubmit(handleApprove)} className="space-y-3">
            <input type="hidden" {...approveForm.register('request_id')} />
            <div className="space-y-1.5">
              <Label htmlFor="approve-notes" className="text-xs font-semibold">
                Approval Notes (optional)
              </Label>
              <Textarea
                id="approve-notes"
                rows={2}
                placeholder="e.g. Approved for lab project — return by due date."
                {...approveForm.register('notes')}
              />
            </div>
            <DialogFooter className="pt-2 border-t border-border flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="action" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" size="action" className="bg-emerald-700 hover:bg-emerald-800 text-white" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Approval
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={rejectForm.handleSubmit(handleReject)} className="space-y-3">
            <input type="hidden" {...rejectForm.register('request_id')} />
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason" className="text-xs font-semibold">
                Rejection Reason <span className="text-destructive">*</span>
              </Label>
              <Input
                id="reject-reason"
                placeholder="e.g. Insufficient stock — requested quantity not available."
                {...rejectForm.register('reason')}
              />
              {rejectForm.formState.errors.reason && (
                <p className="text-xs text-destructive">
                  {rejectForm.formState.errors.reason.message}
                </p>
              )}
            </div>
            <DialogFooter className="pt-2 border-t border-border flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="action" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" size="action" variant="destructive" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Rejection
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ApproveRejectDialog;
