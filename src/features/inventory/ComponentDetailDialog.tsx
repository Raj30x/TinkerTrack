import { safeWebUrl } from '@/utils/urls';
import React, { useState, useEffect } from 'react';
import {
  ExternalLink,
  Layers,
  MapPin,
  AlertTriangle,
  History,
  Info,
  Calendar,
  FileText,
  Building2,
  Cpu,
} from 'lucide-react';
import type { ComponentWithRelations, InventoryTransactionRow } from '@/types/inventory';
import { calculateComponentStockStatus } from '@/types/inventory';
import { inventoryService } from '@/services/inventory';
import { useAuth } from '@/hooks/useAuth';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface ComponentDetailDialogProps {
  component: ComponentWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBorrow?: () => void;
}

export const ComponentDetailDialog: React.FC<ComponentDetailDialogProps> = ({
  component,
  open,
  onOpenChange,
  onBorrow,
}) => {
  const { isAdmin, isLabAssistant } = useAuth();
  const isStaff = isAdmin || isLabAssistant;
  const [transactions, setTransactions] = useState<InventoryTransactionRow[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(false);

  useEffect(() => {
    if (open && component && isStaff) {
      setLoadingTxns(true);
      inventoryService
        .fetchComponentTransactions(component.id)
        .then((data) => setTransactions(data))
        .catch((err) => console.error('Failed to load transaction history:', err))
        .finally(() => setLoadingTxns(false));
    } else {
      setTransactions([]);
    }
  }, [open, component, isStaff]);

  if (!component) return null;

  const stockStatus = calculateComponentStockStatus(component);

  const getStatusBadge = () => {
    switch (stockStatus) {
      case 'available':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium">
            Available
          </Badge>
        );
      case 'low_stock':
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-medium gap-1">
            <AlertTriangle className="h-3 w-3" />
            Low Stock
          </Badge>
        );
      case 'out_of_stock':
        return (
          <Badge variant="destructive" className="font-medium">
            Out of Stock
          </Badge>
        );
      case 'discontinued':
        return (
          <Badge variant="outline" className="text-muted-foreground font-medium">
            Inactive
          </Badge>
        );
    }
  };

  const locationDisplay =
    component.storage_location_rel
      ? `${component.storage_location_rel.lab_name} • ${component.storage_location_rel.cabinet} / ${component.storage_location_rel.shelf}${component.storage_location_rel.bin ? ` / ${component.storage_location_rel.bin}` : ''}`
      : component.storage_location || 'Not Assigned';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                {component.sku}
              </span>
              {getStatusBadge()}
            </div>
            {safeWebUrl(component.datasheet_url) && (
              <a
                href={safeWebUrl(component.datasheet_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <FileText className="h-3.5 w-3.5" />
                Technical Datasheet
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <DialogTitle className="text-xl font-bold tracking-tight text-foreground mt-2">
            {component.name}
          </DialogTitle>
          {component.description && (
            <DialogDescription className="text-sm text-muted-foreground mt-1">
              {component.description}
            </DialogDescription>
          )}
        </DialogHeader>
        {onBorrow && component.is_active && component.available_quantity > 0 && (
          <Button onClick={onBorrow}>Request this component</Button>
        )}

        <div className="space-y-6 pt-2">
          {/* Real Stock Levels Grid */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Stock Invariants & Quantities
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card className="bg-muted/40 border-border">
                <CardContent className="p-3 text-center">
                  <div className="text-xs text-muted-foreground">Physical Stock</div>
                  <div className="text-xl font-bold font-mono text-foreground mt-0.5">
                    {component.quantity_on_hand}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-medium uppercase mt-0.5">
                    {component.unit_of_measurement || 'pcs'} on hand
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-muted/40 border-border">
                <CardContent className="p-3 text-center">
                  <div className="text-xs text-muted-foreground">Reserved Loans</div>
                  <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                    {component.quantity_reserved}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-medium uppercase mt-0.5">
                    Active Reservations
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-muted/40 border-border">
                <CardContent className="p-3 text-center">
                  <div className="text-xs text-muted-foreground">Available to Borrow</div>
                  <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {component.available_quantity}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-medium uppercase mt-0.5">
                    Available Now
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-muted/40 border-border">
                <CardContent className="p-3 text-center">
                  <div className="text-xs text-muted-foreground">Min Threshold</div>
                  <div className="text-xl font-bold font-mono text-muted-foreground mt-0.5">
                    {component.min_threshold}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-medium uppercase mt-0.5">
                    Reorder Trigger
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Specifications & Hardware Metadata */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Hardware Specifications
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-card">
                <Layers className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Category</div>
                  <div className="font-medium text-foreground">
                    {component.category?.name || 'Uncategorized'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-card">
                <Building2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Manufacturer</div>
                  <div className="font-medium text-foreground">
                    {component.manufacturer || 'Generic / Unspecified'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-card">
                <Cpu className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Part Number (MPN)</div>
                  <div className="font-mono text-xs font-medium text-foreground">
                    {component.manufacturer_part_number || 'N/A'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-card">
                <Info className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Package / Footprint</div>
                  <div className="font-medium text-foreground">
                    {component.package_type || 'Standard'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Physical Storage Location Coordinates */}
          <div className="p-3.5 rounded-lg border border-border bg-muted/20">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary shrink-0">
                <MapPin className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted-foreground font-medium">Laboratory Storage Coordinates</div>
                <div className="font-semibold text-foreground text-sm mt-0.5">{locationDisplay}</div>
                {component.storage_location_rel?.description && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {component.storage_location_rel.description}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Audit Trail: Recent Inventory Movement (Staff Only) */}
          {isStaff && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" />
                  Recent Transaction Ledger (Audited)
                </h4>
                <span className="text-[11px] text-muted-foreground">Last 20 movements</span>
              </div>

              {loadingTxns ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  Loading ledger transactions...
                </div>
              ) : transactions.length === 0 ? (
                <div className="py-5 text-center text-xs text-muted-foreground rounded-md border border-dashed border-border">
                  No stock transactions recorded yet for this component.
                </div>
              ) : (
                <div className="rounded-md border border-border overflow-hidden">
                  <Table className="text-xs">
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="py-2">Transaction #</TableHead>
                        <TableHead className="py-2">Type</TableHead>
                        <TableHead className="py-2 text-right">Delta</TableHead>
                        <TableHead className="py-2 text-right">Balance</TableHead>
                        <TableHead className="py-2">Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((txn) => {
                        const isPositive = txn.quantity_delta > 0;
                        return (
                          <TableRow key={txn.id} className="hover:bg-muted/30">
                            <TableCell className="font-mono text-[11px] py-1.5">
                              {txn.transaction_number}
                            </TableCell>
                            <TableCell className="py-1.5 capitalize">
                              <Badge variant="outline" className="text-[10px] py-0">
                                {txn.transaction_type.replace('_', ' ')}
                              </Badge>
                            </TableCell>
                            <TableCell
                              className={`py-1.5 text-right font-mono font-semibold ${
                                isPositive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {isPositive ? `+${txn.quantity_delta}` : txn.quantity_delta}
                            </TableCell>
                            <TableCell className="py-1.5 text-right font-mono text-muted-foreground">
                              {txn.previous_quantity} &rarr; {txn.new_quantity}
                            </TableCell>
                            <TableCell className="py-1.5 text-muted-foreground text-[11px] whitespace-nowrap">
                              {new Date(txn.created_at).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}

          {/* Record Metadata */}
          <div className="pt-2 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              Cataloged: {new Date(component.created_at).toLocaleDateString()}
            </span>
            <span>Last Updated: {new Date(component.updated_at).toLocaleDateString()}</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ComponentDetailDialog;
