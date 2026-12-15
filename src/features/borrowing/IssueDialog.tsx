import { displayDeadline } from '@/lib/loanDates';
import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Package, Loader2, AlertTriangle } from 'lucide-react';
import { issueRequestSchema, type IssueRequestFormValues } from '@/schemas/borrowing';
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
import { toast } from 'sonner';
import type { BorrowRequestWithDetails } from '@/types/borrowing';

interface IssueDialogProps {
  request: BorrowRequestWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const IssueDialog: React.FC<IssueDialogProps> = ({
  request,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IssueRequestFormValues>({
    resolver: zodResolver(issueRequestSchema),
    defaultValues: { request_id: request?.id ?? '', notes: '' },
    values: request ? { request_id: request.id, notes: '' } : undefined,
  });

  if (!request) return null;

  const onSubmit = async (values: IssueRequestFormValues) => {
    if (!user?.id) return;
    setIsSubmitting(true);
    try {
      await borrowingService.issueBorrowRequest(
        { request_id: values.request_id, notes: values.notes ?? null },
        user.id
      );
      toast.success('Components Issued', {
        description: `${request.request_number} has been issued. Physical stock reduced.`,
      });
      reset();
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Issuance failed.';
      toast.error('Issuance Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalApproved = request.items?.reduce((s, i) => s + i.quantity_approved, 0) ?? 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400">
            <Package className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold">Issue Components</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Physically hand over the approved components. This will reduce on-hand stock by the approved quantities.
          </DialogDescription>
        </DialogHeader>

        {/* Request summary */}
        <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-2">
          <p className="break-words text-lg font-semibold">{request.purpose}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs">{request.request_number}</span>
            <span className="text-base font-semibold">{request.requester?.full_name ?? 'Unknown requester'}</span>
          </div>
          <SubmittedDate value={request.created_at} />
          {(request.required_date || request.expected_return_date) && (
            <p className="text-sm font-semibold">Due {displayDeadline(request.required_date || request.expected_return_date)}</p>
          )}

          {/* Items to issue */}
          <div className="space-y-1 pt-1.5 border-t border-border">
            {request.items?.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">
                  {item.component?.sku ?? item.component_id.slice(0, 8)}
                </span>
                <span>
                  <span className="font-semibold text-foreground">{item.quantity_approved}</span>
                  <span className="text-muted-foreground ml-1">{item.component?.unit_of_measurement ?? 'pcs'}</span>
                </span>
              </div>
            ))}
          </div>

          <div className="pt-1.5 border-t border-border flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Total units to issue</span>
            <span className="font-mono font-bold text-foreground">{totalApproved}</span>
          </div>
        </div>

        <div className="p-2.5 rounded-md border border-amber-500/30 bg-amber-500/5 flex items-start gap-2 text-xs">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-amber-700 dark:text-amber-300">
            This action is irreversible. Physical on-hand stock will decrease. Confirm the student is present and has received the components.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input type="hidden" {...register('request_id')} />
          <div className="space-y-1.5">
            <Label htmlFor="issue-notes" className="text-xs font-semibold">
              Issuance Notes (optional)
            </Label>
            <Textarea
              id="issue-notes"
              rows={2}
              placeholder="e.g. Components verified and handed to student at lab counter."
              {...register('notes')}
            />
            {errors.notes && (
              <p className="text-xs text-destructive">{errors.notes.message}</p>
            )}
          </div>

          <DialogFooter className="pt-2 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="action"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="action"
              className="bg-violet-600 hover:bg-violet-700 text-white"
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Issuance
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default IssueDialog;
