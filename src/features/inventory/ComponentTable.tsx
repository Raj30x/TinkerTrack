import { safeWebUrl } from '@/utils/urls';
import React from 'react';
import {
  FileText,
  Eye,
  PackagePlus,
  SlidersHorizontal,
  Edit,
  Power,
  AlertTriangle,
  MapPin,
} from 'lucide-react';
import type { ComponentWithRelations } from '@/types/inventory';
import { calculateComponentStockStatus } from '@/types/inventory';
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface ComponentTableProps {
  components: ComponentWithRelations[];
  isLoading: boolean;
  onViewDetail: (component: ComponentWithRelations) => void;
  onReceiveStock?: (component: ComponentWithRelations) => void;
  onAdjustStock?: (component: ComponentWithRelations) => void;
  onEditComponent?: (component: ComponentWithRelations) => void;
  onToggleActive?: (component: ComponentWithRelations) => void;
}

export const ComponentTable: React.FC<ComponentTableProps> = ({
  components,
  isLoading,
  onViewDetail,
  onReceiveStock,
  onAdjustStock,
  onEditComponent,
  onToggleActive,
}) => {
  const { isAdmin, isLabAssistant } = useAuth();
  const canManage = isAdmin || isLabAssistant;

  if (isLoading) {
    return <div className="space-y-3" aria-label="Loading inventory">
      {[0, 1, 2].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
    </div>;
  }
  if (!components.length) return null;

  return (
    <section aria-label="Components" className="workflow-list divide-y rounded-xl border bg-card">
      {components.map(comp => {
        const datasheet = safeWebUrl(comp.datasheet_url);
        const status = calculateComponentStockStatus(comp);

        const renderStatusBadge = () => {
          switch (status) {
            case 'available':
              return (
                <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-xs font-medium">
                  Available
                </Badge>
              );
            case 'low_stock':
              return (
                <Badge className="bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-500/20 text-xs font-medium gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  Low Stock
                </Badge>
              );
            case 'out_of_stock':
              return (
                <Badge variant="destructive" className="text-xs font-medium">
                  Out of Stock
                </Badge>
              );
            case 'discontinued':
              return (
                <Badge variant="outline" className="text-muted-foreground text-xs font-medium">
                  Inactive
                </Badge>
              );
          }
        };

        const locationStr = comp.storage_location_rel
          ? `${comp.storage_location_rel.cabinet} / ${comp.storage_location_rel.shelf}${comp.storage_location_rel.bin ? ` / ${comp.storage_location_rel.bin}` : ''}`
          : comp.storage_location || 'Unassigned';

        return (
          <article key={comp.id} aria-label={comp.name} className="inventory-line text-sm">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold">{comp.name}</h3>
                {renderStatusBadge()}
              </div>
              <p className="text-muted-foreground">
                <span className="font-mono text-xs">{comp.sku}</span>
                {comp.category && <> · {comp.category.name}</>}
                {comp.package_type && <> · <span>{comp.package_type}</span></>}
              </p>
              {(comp.manufacturer || comp.manufacturer_part_number) && (
                <p className="flex flex-wrap gap-x-2">
                  <span>{comp.manufacturer}</span>
                  <span className="font-mono">{comp.manufacturer_part_number}</span>
                </p>
              )}
              <p className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" /> <span>Location: {locationStr}</span>
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
              <div><dt>Physical</dt><dd className="mt-1 text-base font-medium text-foreground">{comp.quantity_on_hand}</dd></div>
              <div><dt>Reserved</dt><dd className="mt-1 text-base font-medium text-foreground">{comp.quantity_reserved}</dd></div>
              <div><dt>Available</dt><dd className="mt-1 text-base font-bold text-foreground">{comp.available_quantity}</dd></div>
            </dl>
            <div className="workflow-actions">
              {canManage && onReceiveStock && (
                <Button size="action" title="Record Stock Receipt" onClick={() => onReceiveStock(comp)}>
                  <PackagePlus className="h-4 w-4" /> Receive stock
                </Button>
              )}
              {canManage && onAdjustStock && (
                <Button variant="outline" size="action" title="Justified Stock Adjustment" onClick={() => onAdjustStock(comp)}>
                  <SlidersHorizontal className="h-4 w-4" /> Adjust stock
                </Button>
              )}
              <Button variant="outline" size="action" title="View Component Details" onClick={() => onViewDetail(comp)}>
                <Eye className="h-4 w-4" /> Details
              </Button>
              {canManage && onEditComponent && (
                <Button variant="outline" size="action" title="Edit Component" onClick={() => onEditComponent(comp)}>
                  <Edit className="h-4 w-4" /> Edit
                </Button>
              )}
              {datasheet && (
                <Button asChild variant="ghost" size="action">
                  <a href={datasheet} target="_blank" rel="noopener noreferrer" title="Open Technical Datasheet">
                    <FileText className="h-4 w-4" /> Datasheet
                  </a>
                </Button>
              )}
              {canManage && onToggleActive && (
                <Button variant="ghost" size="action" className={comp.is_active ? 'text-red-700 dark:text-red-400' : 'text-primary'}
                  title={comp.is_active ? 'Deactivate Component' : 'Reactivate Component'}
                  onClick={() => onToggleActive(comp)}>
                  <Power className="h-4 w-4" /> {comp.is_active ? 'Deactivate' : 'Reactivate'}
                </Button>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
};

export default ComponentTable;
