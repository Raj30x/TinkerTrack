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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
    return (
      <div className="rounded-md border border-border overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="w-[280px]">Component & SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Manufacturer / MPN</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Physical</TableHead>
              <TableHead className="text-right">Reserved</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
                <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
                <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
                <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                <TableCell className="text-right"><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (components.length === 0) {
    return null; // Empty state handled by parent catalog view
  }

  return (
    <div className="rounded-md border border-border bg-card overflow-x-auto shadow-sm">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="w-[280px] text-xs font-semibold">Component & SKU</TableHead>
            <TableHead className="text-xs font-semibold">Category</TableHead>
            <TableHead className="text-xs font-semibold">Manufacturer / MPN</TableHead>
            <TableHead className="text-xs font-semibold">Status</TableHead>
            <TableHead className="text-xs font-semibold text-right">Physical</TableHead>
            <TableHead className="text-xs font-semibold text-right">Reserved</TableHead>
            <TableHead className="text-xs font-semibold text-right">Available</TableHead>
            <TableHead className="text-xs font-semibold">Storage Location</TableHead>
            <TableHead className="text-xs font-semibold text-right pr-4">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {components.map((comp) => {
            const status = calculateComponentStockStatus(comp);

            const renderStatusBadge = () => {
              switch (status) {
                case 'available':
                  return (
                    <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-medium">
                      Available
                    </Badge>
                  );
                case 'low_stock':
                  return (
                    <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-medium gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      Low Stock
                    </Badge>
                  );
                case 'out_of_stock':
                  return (
                    <Badge variant="destructive" className="text-[11px] font-medium">
                      Out of Stock
                    </Badge>
                  );
                case 'discontinued':
                  return (
                    <Badge variant="outline" className="text-muted-foreground text-[11px] font-medium">
                      Inactive
                    </Badge>
                  );
              }
            };

            const locationStr = comp.storage_location_rel
              ? `${comp.storage_location_rel.cabinet} / ${comp.storage_location_rel.shelf}${comp.storage_location_rel.bin ? ` / ${comp.storage_location_rel.bin}` : ''}`
              : comp.storage_location || 'Unassigned';

            return (
              <TableRow key={comp.id} className="hover:bg-muted/30 transition-colors">
                {/* Name & SKU */}
                <TableCell className="py-2.5">
                  <div className="flex flex-col">
                    <span className="font-semibold text-foreground text-sm line-clamp-1">
                      {comp.name}
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono text-xs text-muted-foreground font-medium">
                        {comp.sku}
                      </span>
                      {comp.package_type && (
                        <span className="text-[11px] text-muted-foreground/80">
                          • {comp.package_type}
                        </span>
                      )}
                    </div>
                  </div>
                </TableCell>

                {/* Category */}
                <TableCell className="py-2.5">
                  {comp.category ? (
                    <Badge variant="outline" className="text-xs font-normal">
                      {comp.category.name}
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>

                {/* Manufacturer & MPN */}
                <TableCell className="py-2.5">
                  <div className="flex flex-col text-xs">
                    <span className="text-foreground font-medium">
                      {comp.manufacturer || '—'}
                    </span>
                    {comp.manufacturer_part_number && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {comp.manufacturer_part_number}
                      </span>
                    )}
                  </div>
                </TableCell>

                {/* Stock Status Badge */}
                <TableCell className="py-2.5">{renderStatusBadge()}</TableCell>

                {/* Physical Stock */}
                <TableCell className="py-2.5 text-right font-mono text-xs font-medium text-foreground">
                  {comp.quantity_on_hand}
                </TableCell>

                {/* Reserved Stock */}
                <TableCell className="py-2.5 text-right font-mono text-xs font-medium text-amber-600 dark:text-amber-400">
                  {comp.quantity_reserved}
                </TableCell>

                {/* Available Stock */}
                <TableCell className="py-2.5 text-right font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {comp.available_quantity}
                </TableCell>

                {/* Storage Location */}
                <TableCell className="py-2.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 truncate max-w-[160px]" title={locationStr}>
                    <MapPin className="h-3 w-3 text-muted-foreground/70 shrink-0" />
                    {locationStr}
                  </span>
                </TableCell>

                {/* Actions */}
                <TableCell className="py-2.5 text-right pr-4">
                  <div className="flex items-center justify-end gap-1">
                    {/* Datasheet Link */}
                    {safeWebUrl(comp.datasheet_url) ? (
                      <a
                        href={safeWebUrl(comp.datasheet_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-primary transition-colors"
                        title="Open Technical Datasheet"
                      >
                        <FileText className="h-4 w-4" />
                        <span className="sr-only">Datasheet</span>
                      </a>
                    ) : (
                      <span className="p-1.5 text-muted-foreground/20 cursor-not-allowed">
                        <FileText className="h-4 w-4" />
                      </span>
                    )}

                    {/* View Details */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      onClick={() => onViewDetail(comp)}
                      title="View Component Details"
                    >
                      <Eye className="h-4 w-4" />
                      <span className="sr-only">View Details</span>
                    </Button>

                    {/* Authorized Staff Actions */}
                    {canManage && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400"
                          onClick={() => onReceiveStock?.(comp)}
                          title="Record Stock Receipt"
                        >
                          <PackagePlus className="h-4 w-4" />
                          <span className="sr-only">Receive Stock</span>
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-primary"
                          onClick={() => onAdjustStock?.(comp)}
                          title="Justified Stock Adjustment"
                        >
                          <SlidersHorizontal className="h-4 w-4" />
                          <span className="sr-only">Adjust Stock</span>
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          onClick={() => onEditComponent?.(comp)}
                          title="Edit Component"
                        >
                          <Edit className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          className={`h-7 w-7 ${
                            comp.is_active
                              ? 'text-muted-foreground hover:text-destructive'
                              : 'text-amber-500 hover:text-emerald-600'
                          }`}
                          onClick={() => onToggleActive?.(comp)}
                          title={comp.is_active ? 'Deactivate Component' : 'Reactivate Component'}
                        >
                          <Power className="h-4 w-4" />
                          <span className="sr-only">
                            {comp.is_active ? 'Deactivate' : 'Reactivate'}
                          </span>
                        </Button>
                      </>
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

export default ComponentTable;
