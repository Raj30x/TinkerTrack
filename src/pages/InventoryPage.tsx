import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  SlidersHorizontal,
  ExternalLink,
  MapPin,
  Cpu,
  Package,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { inventoryService } from '@/services/inventory';
import { useAuth } from '@/hooks/useAuth';
import type {
  ComponentWithRelations,
  Category,
  StorageLocation,
  ComponentStockStatus,
} from '@/types/inventory';
import type { StockAdjustmentFormValues, ComponentFormValues } from '@/schemas/inventory';

export const InventoryPage: React.FC = () => {
  const { user, canManageStock } = useAuth();
  const [components, setComponents] = useState<ComponentWithRelations[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<StorageLocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Stock Adjustment Modal state
  const [adjustTarget, setAdjustTarget] = useState<ComponentWithRelations | null>(null);
  const [adjustType, setAdjustType] = useState<StockAdjustmentFormValues['adjustment_type']>('stock_in');
  const [adjustQuantity, setAdjustQuantity] = useState<number>(1);
  const [adjustNotes, setAdjustNotes] = useState<string>('');
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [isSubmittingAdjust, setIsSubmittingAdjust] = useState(false);

  // Add Component Modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState<Partial<ComponentFormValues>>({
    sku: '',
    name: '',
    description: '',
    total_quantity: 10,
    min_threshold: 5,
    package_type: '',
    datasheet_url: '',
    is_active: true,
  });
  const [addError, setAddError] = useState<string | null>(null);
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [compRes, catRes, locRes] = await Promise.all([
        inventoryService.getComponents(),
        inventoryService.getCategories(),
        inventoryService.getStorageLocations(),
      ]);
      setComponents(compRes.data);
      setCategories(catRes);
      setLocations(locRes);
    } catch (err) {
      console.error('Failed to load inventory data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter components
  const filteredComponents = useMemo(() => {
    return components.filter((item) => {
      const matchesSearch =
        search === '' ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.sku.toLowerCase().includes(search.toLowerCase());

      const matchesCat =
        selectedCategory === 'all' || item.category_id === selectedCategory;

      const matchesStatus =
        selectedStatus === 'all' || item.status === selectedStatus;

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [components, search, selectedCategory, selectedStatus]);

  // Handle stock adjustment submit
  const handleStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || !user) return;
    setAdjustError(null);

    if (adjustQuantity <= 0) {
      setAdjustError('Quantity must be greater than zero');
      return;
    }

    if (adjustType !== 'stock_in' && adjustTarget.available_quantity < adjustQuantity) {
      setAdjustError(
        `Cannot deduct ${adjustQuantity} units. Only ${adjustTarget.available_quantity} available.`
      );
      return;
    }

    if (!adjustNotes.trim()) {
      setAdjustError('Audit notes are required to track reason for movement');
      return;
    }

    try {
      setIsSubmittingAdjust(true);
      await inventoryService.adjustStock(
        {
          component_id: adjustTarget.id,
          adjustment_type: adjustType,
          quantity: adjustQuantity,
          notes: adjustNotes,
        },
        user.id
      );
      setAdjustTarget(null);
      setAdjustNotes('');
      setAdjustQuantity(1);
      await loadData();
    } catch (err: unknown) {
      setAdjustError(err instanceof Error ? err.message : 'Stock adjustment failed');
    } finally {
      setIsSubmittingAdjust(false);
    }
  };

  // Handle Add Component Submit
  const handleAddComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAddError(null);

    if (!addForm.sku || !addForm.name || addForm.total_quantity === undefined) {
      setAddError('SKU, Name, and Total Quantity are required.');
      return;
    }

    try {
      setIsSubmittingAdd(true);
      await inventoryService.createComponent(
        {
          sku: addForm.sku,
          name: addForm.name,
          description: addForm.description || '',
          category_id: addForm.category_id || (categories[0]?.id ?? null),
          storage_location_id: addForm.storage_location_id || (locations[0]?.id ?? null),
          total_quantity: Number(addForm.total_quantity),
          min_threshold: Number(addForm.min_threshold || 5),
          package_type: addForm.package_type || '',
          datasheet_url: addForm.datasheet_url || '',
          image_url: null,
          is_active: true,
        },
        user.id
      );

      setIsAddOpen(false);
      setAddForm({
        sku: '',
        name: '',
        description: '',
        total_quantity: 10,
        min_threshold: 5,
        package_type: '',
        datasheet_url: '',
        is_active: true,
      });
      await loadData();
    } catch (err: unknown) {
      setAddError(err instanceof Error ? err.message : 'Failed to register component');
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Component Inventory"
        description="Comprehensive catalogue of electronic components, microcontrollers, passive hardware, and storage locations."
        actions={
          canManageStock && (
            <Button size="sm" onClick={() => setIsAddOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Component
            </Button>
          )
        }
      />

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Filter by SKU, component title, or specifications..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Filter className="h-3.5 w-3.5" />
                Category:
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 text-xs text-muted-foreground ml-1">
                Status:
              </div>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Statuses</option>
                <option value="available">In Stock</option>
                <option value="low_stock">Low Stock</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>

              {(search || selectedCategory !== 'all' || selectedStatus !== 'all') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory('all');
                    setSelectedStatus('all');
                  }}
                  className="text-xs"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Inventory Data Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[140px]">SKU</TableHead>
                <TableHead>Component / Details</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Storage Location</TableHead>
                <TableHead className="text-right">Stock (Avail/Tot)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    Loading laboratory components...
                  </TableCell>
                </TableRow>
              ) : filteredComponents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="p-0">
                    <EmptyState
                      icon={Cpu}
                      title="No components found"
                      description="No electronic components match your current filter criteria. Clear filters to see full catalog."
                      actionLabel="Clear Filters"
                      onAction={() => {
                        setSearch('');
                        setSelectedCategory('all');
                        setSelectedStatus('all');
                      }}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filteredComponents.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {item.sku}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground text-sm">
                        {item.name}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        {item.package_type && (
                          <span className="rounded bg-muted px-1.5 py-0.2 text-[10px] font-mono">
                            {item.package_type}
                          </span>
                        )}
                        {item.datasheet_url && (
                          <a
                            href={item.datasheet_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-primary hover:underline text-[11px]"
                          >
                            Datasheet <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.category?.name || 'Uncategorized'}
                    </TableCell>
                    <TableCell>
                      {item.storage_location ? (
                        <div className="text-xs flex items-center gap-1.5 text-foreground">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span>
                            {item.storage_location.cabinet}, {item.storage_location.shelf}
                            {item.storage_location.bin && ` (${item.storage_location.bin})`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground font-mono">Unassigned</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      <span className="font-bold text-foreground">
                        {item.available_quantity}
                      </span>
                      <span className="text-muted-foreground"> / {item.total_quantity}</span>
                      {item.reserved_quantity > 0 && (
                        <div className="text-[10px] text-amber-600 dark:text-amber-400">
                          ({item.reserved_quantity} reserved)
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={item.status as ComponentStockStatus} type="stock" />
                    </TableCell>
                    <TableCell className="text-right">
                      {canManageStock ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAdjustTarget(item);
                            setAdjustError(null);
                            setAdjustQuantity(1);
                            setAdjustNotes('');
                          }}
                          className="h-8 text-xs"
                        >
                          <SlidersHorizontal className="mr-1 h-3.5 w-3.5" />
                          Adjust
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">
                          View Only
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Stock Adjustment Dialog */}
      <Dialog
        open={Boolean(adjustTarget)}
        onOpenChange={(open) => !open && setAdjustTarget(null)}
      >
        <DialogContent className="sm:max-w-[480px]">
          <form onSubmit={handleStockAdjustment}>
            <DialogHeader>
              <DialogTitle>Adjust Component Stock</DialogTitle>
              <DialogDescription>
                Record an auditable stock adjustment for{' '}
                <strong className="text-foreground">{adjustTarget?.name}</strong> (
                {adjustTarget?.sku}).
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-sm">
              {adjustError && (
                <div className="rounded-md bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                  {adjustError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 rounded-md bg-muted/40 p-3 text-xs">
                <div>
                  <span className="text-muted-foreground">Available Quantity:</span>
                  <div className="font-mono text-base font-bold text-foreground">
                    {adjustTarget?.available_quantity} units
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Minimum Threshold:</span>
                  <div className="font-mono text-base font-bold text-foreground">
                    {adjustTarget?.min_threshold} units
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adjust-type">Adjustment Action</Label>
                <select
                  id="adjust-type"
                  value={adjustType}
                  onChange={(e) =>
                    setAdjustType(
                      e.target.value as StockAdjustmentFormValues['adjustment_type']
                    )
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="stock_in">Stock In (Shipment / Restock)</option>
                  <option value="stock_out">Stock Out (Lab Usage / Write-off)</option>
                  <option value="audit_adjustment">Audit Correction (Cycle Count)</option>
                  <option value="damaged_loss">Damaged / Defective Loss</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adjust-qty">Quantity</Label>
                <Input
                  id="adjust-qty"
                  type="number"
                  min="1"
                  value={adjustQuantity}
                  onChange={(e) => setAdjustQuantity(Math.max(1, parseInt(e.target.value) || 0))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adjust-notes">Audit Notes (Required)</Label>
                <textarea
                  id="adjust-notes"
                  rows={3}
                  placeholder="Reason for adjustment, PO reference, or audit notes..."
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdjustTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmittingAdjust}>
                {isSubmittingAdjust ? 'Updating...' : 'Commit Adjustment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Register New Component Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <form onSubmit={handleAddComponent}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-primary" />
                Register New Lab Component
              </DialogTitle>
              <DialogDescription>
                Add a new electronic component to the laboratory inventory system.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-4 text-sm">
              {addError && (
                <div className="rounded-md bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                  {addError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="add-sku">SKU Code *</Label>
                  <Input
                    id="add-sku"
                    placeholder="e.g. MCU-RP2040-PICO"
                    value={addForm.sku}
                    onChange={(e) => setAddForm({ ...addForm, sku: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="add-package">Package / Form Factor</Label>
                  <Input
                    id="add-package"
                    placeholder="e.g. DIP-40, SMD, Breakout"
                    value={addForm.package_type || ''}
                    onChange={(e) => setAddForm({ ...addForm, package_type: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="add-name">Component Name *</Label>
                <Input
                  id="add-name"
                  placeholder="e.g. Raspberry Pi Pico Dev Board"
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="add-category">Category</Label>
                  <select
                    id="add-category"
                    value={addForm.category_id || ''}
                    onChange={(e) => setAddForm({ ...addForm, category_id: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="add-location">Storage Location</Label>
                  <select
                    id="add-location"
                    value={addForm.storage_location_id || ''}
                    onChange={(e) =>
                      setAddForm({ ...addForm, storage_location_id: e.target.value })
                    }
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.cabinet}, {l.shelf} ({l.lab_name.split(' ')[0]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="add-total">Initial Stock Quantity *</Label>
                  <Input
                    id="add-total"
                    type="number"
                    min="1"
                    value={addForm.total_quantity}
                    onChange={(e) =>
                      setAddForm({ ...addForm, total_quantity: parseInt(e.target.value) || 0 })
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="add-min">Minimum Threshold</Label>
                  <Input
                    id="add-min"
                    type="number"
                    min="0"
                    value={addForm.min_threshold}
                    onChange={(e) =>
                      setAddForm({ ...addForm, min_threshold: parseInt(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="add-datasheet">Datasheet URL</Label>
                <Input
                  id="add-datasheet"
                  type="url"
                  placeholder="https://..."
                  value={addForm.datasheet_url || ''}
                  onChange={(e) => setAddForm({ ...addForm, datasheet_url: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="add-desc">Technical Description</Label>
                <textarea
                  id="add-desc"
                  rows={2}
                  placeholder="Key electrical characteristics, clock speeds, pinouts..."
                  value={addForm.description || ''}
                  onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                  className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmittingAdd}>
                {isSubmittingAdd ? 'Saving...' : 'Add Component'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
