import { displayDeadline } from '@/lib/loanDates';
import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RotateCcw, Loader2 } from 'lucide-react';
import {
  returnRequestSchema,
  partialReturnSchema,
  type ReturnRequestFormValues,
  type PartialReturnFormValues,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import type { BorrowRequestWithDetails } from '@/types/borrowing';

interface ReturnDialogProps {
  request: BorrowRequestWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const ReturnDialog: React.FC<ReturnDialogProps> = ({
  request,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [partialItemId, setPartialItemId] = useState<string>('');

  const fullForm = useForm<ReturnRequestFormValues>({
    resolver: zodResolver(returnRequestSchema),
    defaultValues: { request_id: request?.id ?? '', notes: '' },
    values: request ? { request_id: request.id, notes: '' } : undefined,
  });

  const partialForm = useForm<PartialReturnFormValues>({
    resolver: zodResolver(partialReturnSchema),
    defaultValues: {
      request_id: request?.id ?? '',
      item_id:    '',
      return_qty: 1,
      notes:      '',
    },
    values: request
      ? { request_id: request.id, item_id: '', return_qty: 1, notes: '' }
      : undefined,
  });

  if (!request) return null;

  const outstandingItems = (request.items ?? []).filter(
    (item) => item.quantity_issued > item.quantity_returned
  );

  const selectedItem = outstandingItems.find((i) => i.id === partialItemId);
  const maxReturnQty = selectedItem
    ? selectedItem.quantity_issued - selectedItem.quantity_returned
    : 0;

  const handleFullReturn = async (values: ReturnRequestFormValues) => {
    if (!user?.id) return;
    setIsSubmitting(true);
    try {
      await borrowingService.returnBorrowRequest(
        { request_id: values.request_id, notes: values.notes ?? null },
        user.id
      );
      toast.success('Return Recorded', {
        description: `All components from ${request.request_number} returned to stock.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Return failed.';
      toast.error('Return Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePartialReturn = async (values: PartialReturnFormValues) => {
    if (!user?.id) return;
    setIsSubmitting(true);
    try {
      await borrowingService.partialReturnItem(
        {
          request_id: values.request_id,
          item_id:    values.item_id,
          return_qty: values.return_qty,
          notes:      values.notes ?? null,
        },
        user.id
      );
      toast.success('Partial Return Recorded', {
        description: `${values.return_qty} units returned to stock for ${request.request_number}.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Partial return failed.';
      toast.error('Partial Return Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <RotateCcw className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold">Record Component Return</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Record the physical return of loaned components. Stock will be restored.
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
          <div className="space-y-1 pt-1 border-t border-border">
            {outstandingItems.map((item) => {
              const outstanding = item.quantity_issued - item.quantity_returned;
              return (
                <div key={item.id} className="flex items-center justify-between text-xs">
                  <span className="font-mono text-muted-foreground">
                    {item.component?.sku ?? item.component_id.slice(0, 8)}
                  </span>
                  <span>
                    <span className="font-semibold text-foreground">{outstanding}</span>
                    <span className="text-muted-foreground ml-1">outstanding</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <Tabs defaultValue="full" className="w-full">
          <TabsList className="h-auto w-full">
            <TabsTrigger value="full" className="flex-1 min-h-11 px-1 text-sm">
              Full Return
            </TabsTrigger>
            <TabsTrigger value="partial" className="flex-1 min-h-11 px-1 text-sm">
              Partial Return
            </TabsTrigger>
          </TabsList>

          {/* Full Return */}
          <TabsContent value="full" className="mt-3">
            <form onSubmit={fullForm.handleSubmit(handleFullReturn)} className="space-y-3">
              <input type="hidden" {...fullForm.register('request_id')} />
              <p className="text-xs text-muted-foreground">
                Records the return of all outstanding items. Request will be marked as{' '}
                <strong>Returned</strong>.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="full-notes" className="text-xs font-semibold">
                  Return Notes (optional)
                </Label>
                <Textarea
                  id="full-notes"
                  rows={2}
                  placeholder="e.g. All components inspected — good condition."
                  {...fullForm.register('notes')}
                />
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
                  className="bg-amber-700 hover:bg-amber-800 text-white"
                  disabled={isSubmitting || outstandingItems.length === 0}
                >
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Record Full Return
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          {/* Partial Return */}
          <TabsContent value="partial" className="mt-3">
            <form onSubmit={partialForm.handleSubmit(handlePartialReturn)} className="space-y-3">
              <input type="hidden" {...partialForm.register('request_id')} />
              <p className="text-xs text-muted-foreground">
                Records a partial return for a specific item. Request status will be set to{' '}
                <strong>Partially Returned</strong>.
              </p>

              {/* Item selector */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  Select Component <span className="text-destructive">*</span>
                </Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={partialItemId}
                  onChange={(e) => {
                    setPartialItemId(e.target.value);
                    partialForm.setValue('item_id', e.target.value);
                    partialForm.setValue('return_qty', 1);
                  }}
                >
                  <option value="">Select item to return...</option>
                  {outstandingItems.map((item) => {
                    const outstanding = item.quantity_issued - item.quantity_returned;
                    return (
                      <option key={item.id} value={item.id}>
                        {item.component?.sku ?? item.component_id.slice(0, 8)}
                        {' '}— {outstanding} outstanding
                      </option>
                    );
                  })}
                </select>
                {partialForm.formState.errors.item_id && (
                  <p className="text-xs text-destructive">
                    {partialForm.formState.errors.item_id.message}
                  </p>
                )}
              </div>

              {/* Return quantity */}
              {partialItemId && (
                <div className="space-y-1.5">
                  <Label htmlFor="partial-qty" className="text-xs font-semibold">
                    Return Quantity <span className="text-destructive">*</span>
                    {maxReturnQty > 0 && (
                      <span className="ml-1 font-normal text-muted-foreground">
                        (max {maxReturnQty})
                      </span>
                    )}
                  </Label>
                  <Input
                    id="partial-qty"
                    type="number"
                    min={1}
                    max={maxReturnQty}
                    className="max-w-[120px] font-mono"
                    {...partialForm.register('return_qty', { valueAsNumber: true })}
                  />
                  {partialForm.formState.errors.return_qty && (
                    <p className="text-xs text-destructive">
                      {partialForm.formState.errors.return_qty.message}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="partial-notes" className="text-xs font-semibold">
                  Notes (optional)
                </Label>
                <Textarea
                  id="partial-notes"
                  rows={2}
                  placeholder="e.g. 3 of 5 resistors returned — remaining on student bench."
                  {...partialForm.register('notes')}
                />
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
                  className="bg-amber-700 hover:bg-amber-800 text-white"
                  disabled={isSubmitting || !partialItemId}
                >
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Record Partial Return
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default ReturnDialog;
