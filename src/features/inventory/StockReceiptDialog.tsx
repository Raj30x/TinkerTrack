import type { z } from 'zod';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PackagePlus, ArrowRight, Loader2 } from 'lucide-react';
import type { ComponentWithRelations } from '@/types/inventory';
import { stockReceiptSchema, type StockReceiptFormValues } from '@/schemas/inventory';
import { inventoryService } from '@/services/inventory';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

interface StockReceiptDialogProps {
  component: ComponentWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const StockReceiptDialog: React.FC<StockReceiptDialogProps> = ({
  component,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof stockReceiptSchema>, unknown, StockReceiptFormValues>({
    resolver: zodResolver(stockReceiptSchema),
    defaultValues: {
      component_id: component?.id || '',
      quantity: 1,
      reference: '',
      notes: '',
    },
    values: component ? {
      component_id: component.id,
      quantity: 1,
      reference: '',
      notes: '',
    } : undefined,
  });

  const quantityValue = watch('quantity') || 0;
  const currentPhysical = component?.quantity_on_hand || 0;
  const targetPhysical = currentPhysical + (Number(quantityValue) || 0);

  const onSubmit = async (values: StockReceiptFormValues) => {
    if (!component) return;
    setIsSubmitting(true);
    try {
      const receipt = {
        quantity: values.quantity,
        reference: values.reference || undefined,
        notes: values.notes || undefined,
      };
      if (component.reorder_status === 'ordered') {
        await inventoryService.advanceReorder(component, 'received', receipt);
      } else {
        await inventoryService.recordStockReceipt({ componentId: component.id, ...receipt });
      }

      toast.success('Stock Receipt Recorded', {
        description: `Successfully added ${values.quantity} ${component.unit_of_measurement || 'pcs'} to ${component.sku}.`,
      });
      reset();
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to record stock receipt.';
      toast.error('Transaction Failed', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!component) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <PackagePlus className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold">Record Stock Receipt</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {component.reorder_status === 'ordered' ? 'Record the delivered quantity and mark this reorder as received.' : 'Log incoming inventory stock received from suppliers or central lab storage.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1">
          <input type="hidden" {...register('component_id')} />
          {/* Target Component Preview */}
          <div className="p-3 rounded-lg border border-border bg-muted/30">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted font-bold text-foreground">
                {component.sku}
              </span>
              <span className="text-xs text-muted-foreground">{component.category?.name || 'Electronic Component'}</span>
            </div>
            <div className="text-sm font-semibold text-foreground mt-1 truncate">
              {component.name}
            </div>

            {/* Calculated Stock Impact */}
            <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-xs">
              <div>
                <span className="text-muted-foreground">Current Stock: </span>
                <span className="font-mono font-semibold text-foreground">{currentPhysical}</span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground">Incoming: </span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  +{Number(quantityValue) || 0}
                </span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground">Result: </span>
                <span className="font-mono font-bold text-foreground">{targetPhysical}</span>
              </div>
            </div>
          </div>

          {/* Quantity Input */}
          <div className="space-y-1.5">
            <Label htmlFor="receipt-qty" className="text-xs font-semibold">
              Quantity Received ({component.unit_of_measurement || 'pcs'}) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="receipt-qty"
              type="number"
              min="1"
              step="1"
              placeholder="e.g. 50"
              className="font-mono"
              {...register('quantity', { valueAsNumber: true })}
            />
            {errors.quantity && (
              <p className="text-xs text-destructive">{errors.quantity.message}</p>
            )}
          </div>

          {/* Supplier Reference */}
          <div className="space-y-1.5">
            <Label htmlFor="receipt-ref" className="text-xs font-semibold">
              Supplier / PO / Delivery Reference
            </Label>
            <Input
              id="receipt-ref"
              type="text"
              placeholder="e.g. Mouser PO-98421, DigiKey, Lab Donation"
              {...register('reference')}
            />
            {errors.reference && (
              <p className="text-xs text-destructive">{errors.reference.message}</p>
            )}
          </div>

          {/* Audit Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="receipt-notes" className="text-xs font-semibold">
              Receipt Notes
            </Label>
            <Textarea
              id="receipt-notes"
              rows={2}
              placeholder="Batch lot number, inspection notes, packing conditions..."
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
            <Button type="submit" size="action" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Record Receipt
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default StockReceiptDialog;
