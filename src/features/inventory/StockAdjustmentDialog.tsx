import type { z } from 'zod';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { SlidersHorizontal, ArrowRight, AlertTriangle, Loader2 } from 'lucide-react';
import type { ComponentWithRelations } from '@/types/inventory';
import { stockAdjustmentSchema, type StockAdjustmentFormValues } from '@/schemas/inventory';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

interface StockAdjustmentDialogProps {
  component: ComponentWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const StockAdjustmentDialog: React.FC<StockAdjustmentDialogProps> = ({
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
    setValue,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof stockAdjustmentSchema>, unknown, StockAdjustmentFormValues>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      component_id: component?.id || '',
      adjustment_type: 'audit_adjustment',
      adjustment_quantity: 0,
      reason: '',
      notes: '',
    },
    values: component
      ? {
          component_id: component.id,
          adjustment_type: 'audit_adjustment',
          adjustment_quantity: 0,
          reason: '',
          notes: '',
        }
      : undefined,
  });

  const delta = Number(watch('adjustment_quantity')) || 0;
  const adjustmentType = watch('adjustment_type');

  const currentPhysical = component?.quantity_on_hand || 0;
  const currentReserved = component?.quantity_reserved || 0;
  const targetPhysical = currentPhysical + Number(delta);

  // Invariant validations
  const isNegativeStock = targetPhysical < 0;
  const isBelowReserved = targetPhysical < currentReserved;
  const hasInvariantViolation = isNegativeStock || isBelowReserved;

  const onSubmit = async (values: StockAdjustmentFormValues) => {
    if (!component) return;

    if (hasInvariantViolation) {
      toast.error('Invariant Violation', {
        description: isNegativeStock
          ? 'Physical stock cannot be reduced below zero.'
          : `Physical stock (${targetPhysical}) cannot be reduced below active reserved loan units (${currentReserved}).`,
      });
      return;
    }

    setIsSubmitting(true);
    const qty = values.adjustment_quantity ?? values.quantity ?? 0;
    const reasonText = (values.reason || values.notes || '').trim();
    try {
      await inventoryService.adjustStock({
        componentId: component.id,
        adjustmentQuantity: qty,
        reason: reasonText,
        notes: values.notes || undefined,
        transactionType: values.adjustment_type,
      });

      toast.success('Stock Adjustment Logged', {
        description: `Adjusted ${component.sku} by ${qty > 0 ? `+${qty}` : qty} units.`,
      });
      reset();
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Stock adjustment failed.';
      toast.error('Adjustment Failed', { description: message });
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
            <SlidersHorizontal className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold">Justified Stock Correction</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Make justified inventory stock adjustments for cycle audits, damage, or lab reconciliation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1">
          <input type="hidden" {...register('component_id')} />
          {/* Target Component Summary & Invariant Monitor */}
          <div className="p-3 rounded-lg border border-border bg-muted/30">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted font-bold text-foreground">
                {component.sku}
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                Reserved: <span className="font-mono text-foreground font-semibold">{currentReserved}</span>
              </span>
            </div>
            <div className="text-sm font-semibold text-foreground mt-1 truncate">
              {component.name}
            </div>

            {/* Invariant Visual Preview */}
            <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-xs">
              <div>
                <span className="text-muted-foreground">Current Stock: </span>
                <span className="font-mono font-semibold text-foreground">{currentPhysical}</span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground">Delta: </span>
                <span
                  className={`font-mono font-semibold ${
                    delta > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : delta < 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-muted-foreground'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground">Target: </span>
                <span
                  className={`font-mono font-bold ${
                    hasInvariantViolation ? 'text-destructive' : 'text-foreground'
                  }`}
                >
                  {targetPhysical}
                </span>
              </div>
            </div>
          </div>

          {/* Invariant Violation Alert */}
          {hasInvariantViolation && (
            <div className="p-2.5 rounded-md border border-destructive/30 bg-destructive/10 text-destructive text-xs flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Database Invariant Violation</div>
                <div className="text-[11px] mt-0.5">
                  {isNegativeStock
                    ? 'Adjustment results in negative stock, which is prohibited by database check constraint.'
                    : `Physical stock (${targetPhysical}) cannot be lower than currently reserved hardware loans (${currentReserved}).`}
                </div>
              </div>
            </div>
          )}

          {/* Adjustment Classification Type */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              Adjustment Classification <span className="text-destructive">*</span>
            </Label>
            <Select
              value={adjustmentType}
              onValueChange={(val) =>
                setValue('adjustment_type', val as StockAdjustmentFormValues['adjustment_type'])
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select classification" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="audit_adjustment">Audit Reconciliation (Cycle Count Disparity)</SelectItem>
                <SelectItem value="damaged_loss">Damaged / Broken / Disposal</SelectItem>
                <SelectItem value="stock_out">Manual Stock-Out / Project Check</SelectItem>
                <SelectItem value="stock_in">Manual Correction (Found Stock)</SelectItem>
              </SelectContent>
            </Select>
            {errors.adjustment_type && (
              <p className="text-xs text-destructive">{errors.adjustment_type.message}</p>
            )}
          </div>

          {/* Quantity Delta Input */}
          <div className="space-y-1.5">
            <Label htmlFor="adjust-qty" className="text-xs font-semibold">
              Quantity Delta (Positive for addition, negative for deduction) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="adjust-qty"
              type="number"
              step="1"
              placeholder="e.g. -5 or +10"
              className="font-mono"
              {...register('adjustment_quantity', { valueAsNumber: true })}
            />
            {errors.adjustment_quantity && (
              <p className="text-xs text-destructive">{errors.adjustment_quantity.message}</p>
            )}
          </div>

          {/* Mandatory Justification Reason */}
          <div className="space-y-1.5">
            <Label htmlFor="adjust-reason" className="text-xs font-semibold">
              Mandatory Justification Reason <span className="text-destructive">*</span>
            </Label>
            <Input
              id="adjust-reason"
              type="text"
              placeholder="e.g. Physical count discrepancy after Fall semester audit"
              {...register('reason')}
            />
            {errors.reason && (
              <p className="text-xs text-destructive">{errors.reason.message}</p>
            )}
          </div>

          {/* Audit Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="adjust-notes" className="text-xs font-semibold">
              Additional Audit Notes
            </Label>
            <Textarea
              id="adjust-notes"
              rows={2}
              placeholder="Specific details on damaged pins, verified bin number, authorization note..."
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
              variant={delta < 0 ? 'destructive' : 'default'}
              disabled={isSubmitting || hasInvariantViolation || delta === 0}
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Apply Adjustment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default StockAdjustmentDialog;
