import React, { useState } from 'react';
import { AlertTriangle, Power, Loader2 } from 'lucide-react';
import type { ComponentWithRelations } from '@/types/inventory';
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
import { toast } from 'sonner';

interface DeactivateConfirmDialogProps {
  component: ComponentWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: ComponentWithRelations) => void;
}

export const DeactivateConfirmDialog: React.FC<DeactivateConfirmDialogProps> = ({
  component,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!component) return null;

  const willDeactivate = component.is_active;

  const handleToggle = async () => {
    setIsSubmitting(true);
    try {
      const updated = await inventoryService.toggleComponentActive(component.id, !willDeactivate);
      toast.success(
        willDeactivate ? 'Component Deactivated' : 'Component Reactivated',
        {
          description: willDeactivate
            ? `${component.sku} is now marked inactive and hidden from active student loans.`
            : `${component.sku} is now active and available in the catalog.`,
        }
      );
      onOpenChange(false);
      onSuccess(updated);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Status update failed.';
      toast.error('Action Failed', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-amber-500">
            {willDeactivate ? <AlertTriangle className="h-5 w-5" /> : <Power className="h-5 w-5" />}
            <DialogTitle className="text-lg font-bold">
              {willDeactivate ? 'Deactivate Component' : 'Reactivate Component'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {willDeactivate
              ? 'Are you sure you want to deactivate this component from the active catalog?'
              : 'Reactivate this component to make it available for laboratory borrowing.'}
          </DialogDescription>
        </DialogHeader>

        <div className="py-2 text-sm space-y-2">
          <div className="p-3 rounded-lg border border-border bg-muted/30">
            <div className="font-mono text-xs font-semibold text-foreground">{component.sku}</div>
            <div className="font-medium text-foreground mt-0.5">{component.name}</div>
            <div className="text-xs text-muted-foreground mt-1">
              Current stock: <span className="font-mono">{component.quantity_on_hand}</span> • Reserved: <span className="font-mono">{component.quantity_reserved}</span>
            </div>
          </div>

          {willDeactivate ? (
            <p className="text-xs text-muted-foreground leading-relaxed">
              Deactivated components remain preserved in historical audit ledgers and existing loan records, but students and faculty will no longer be able to submit new borrow requests for them.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground leading-relaxed">
              Reactivating will immediately restore this component to the active laboratory catalog.
            </p>
          )}
        </div>

        <DialogFooter className="pt-2 border-t border-border flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={willDeactivate ? 'destructive' : 'default'}
            size="sm"
            disabled={isSubmitting}
            onClick={handleToggle}
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {willDeactivate ? 'Confirm Deactivation' : 'Reactivate Component'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeactivateConfirmDialog;
