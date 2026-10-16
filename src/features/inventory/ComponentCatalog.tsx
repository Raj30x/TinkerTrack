import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  RefreshCw,
  AlertTriangle,
  Package,
  ArrowUpDown,
  RotateCcw,
  Boxes,
  Cpu,
} from 'lucide-react';
import type {
  ComponentWithRelations,
  CategoryRow,
  InventoryFilterParams,
  InventorySummaryMetrics,
} from '@/types/inventory';
import { inventoryService } from '@/services/inventory';
import { useAuth } from '@/hooks/useAuth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ComponentTable } from './ComponentTable';
import { ComponentDetailDialog } from './ComponentDetailDialog';
import { ComponentFormDialog } from './ComponentFormDialog';
import { StockReceiptDialog } from './StockReceiptDialog';
import { StockAdjustmentDialog } from './StockAdjustmentDialog';
import { DeactivateConfirmDialog } from './DeactivateConfirmDialog';
import { LowStockSummary } from './LowStockSummary';
import { toast } from 'sonner';

export const ComponentCatalog: React.FC = () => {
  const { isAdmin, isLabAssistant } = useAuth();
  const canManage = isAdmin || isLabAssistant;

  // Catalog data state
  const [components, setComponents] = useState<ComponentWithRelations[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [metrics, setMetrics] = useState<InventorySummaryMetrics | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [queryError, setQueryError] = useState<string | null>(null);

  // Filters state
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAvailability, setSelectedAvailability] = useState<string>('all');
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [sortBy, setSortBy] = useState<'name' | 'sku' | 'available_quantity' | 'quantity_on_hand'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Dialog states
  const [detailComponent, setDetailComponent] = useState<ComponentWithRelations | null>(null);
  const [formComponent, setFormComponent] = useState<ComponentWithRelations | null>(null);
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [receiptComponent, setReceiptComponent] = useState<ComponentWithRelations | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);
  const [adjustmentComponent, setAdjustmentComponent] = useState<ComponentWithRelations | null>(null);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState<boolean>(false);
  const [deactivateComponent, setDeactivateComponent] = useState<ComponentWithRelations | null>(null);
  const [isDeactivateOpen, setIsDeactivateOpen] = useState<boolean>(false);

  // Load categories and lab metrics
  const loadMetadata = useCallback(async () => {
    try {
      const [cats, mets] = await Promise.all([
        inventoryService.fetchCategories(),
        inventoryService.fetchInventoryMetrics(),
      ]);
      setCategories(cats);
      setMetrics(mets);
    } catch (err) {
      console.error('Failed to load catalog metadata:', err);
    }
  }, []);

  // Fetch catalog components with current filters
  const loadComponents = useCallback(async () => {
    setIsLoading(true);
    setQueryError(null);
    try {
      const params: InventoryFilterParams = {
        search: search.trim() || undefined,
        categoryId: selectedCategory !== 'all' ? selectedCategory : undefined,
        availability:
          selectedAvailability !== 'all'
            ? (selectedAvailability as InventoryFilterParams['availability'])
            : undefined,
        lowStockOnly,
        page: currentPage,
        pageSize,
        sortBy,
        sortOrder,
      };

      const result = await inventoryService.fetchComponents(params);
      setComponents(result.data);
      setTotalCount(result.count);
      setTotalPages(result.totalPages || 1);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to query component catalog.';
      setQueryError(message);
      toast.error('Catalog Query Failed', { description: message });
    } finally {
      setIsLoading(false);
    }
  }, [search, selectedCategory, selectedAvailability, lowStockOnly, currentPage, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadComponents();
  }, [loadComponents]);

  // Reset to first page when filters change
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handleCategoryChange = (val: string) => {
    setSelectedCategory(val);
    setCurrentPage(1);
  };

  const handleAvailabilityChange = (val: string) => {
    setSelectedAvailability(val);
    setCurrentPage(1);
  };

  const handleToggleLowStock = () => {
    setLowStockOnly((prev) => !prev);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedAvailability('all');
    setLowStockOnly(false);
    setCurrentPage(1);
    setSortBy('name');
    setSortOrder('asc');
  };

  const handleRefresh = async () => {
    await Promise.all([loadComponents(), loadMetadata()]);
    toast.success('Inventory Refreshed', { description: 'Catalog stock data synchronized.' });
  };

  // Dialog Open Handlers
  const handleOpenCreate = () => {
    setFormComponent(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (comp: ComponentWithRelations) => {
    setFormComponent(comp);
    setIsFormOpen(true);
  };

  const handleOpenReceipt = (comp: ComponentWithRelations) => {
    setReceiptComponent(comp);
    setIsReceiptOpen(true);
  };

  const handleOpenAdjustment = (comp: ComponentWithRelations) => {
    setAdjustmentComponent(comp);
    setIsAdjustmentOpen(true);
  };

  const handleOpenDeactivate = (comp: ComponentWithRelations) => {
    setDeactivateComponent(comp);
    setIsDeactivateOpen(true);
  };

  const handleMutationSuccess = () => {
    loadComponents();
    loadMetadata();
  };

  const isFiltered = Boolean(
    search.trim() || selectedCategory !== 'all' || selectedAvailability !== 'all' || lowStockOnly
  );

  return (
    <div className="space-y-6">
      {/* Header and Action Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Component Inventory Catalog
            </h1>
            <Badge variant="outline" className="font-mono text-xs">
              {totalCount} Component{totalCount === 1 ? '' : 's'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse laboratory hardware, verify storage bin coordinates, inspect datasheets, and manage live stock levels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
            className="text-xs h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Sync Stock
          </Button>

          {canManage && (
            <Button size="sm" onClick={handleOpenCreate} className="text-xs h-9">
              <Plus className="h-4 w-4 mr-1.5" />
              Add Component
            </Button>
          )}
        </div>
      </div>

      {/* Institutional KPI Summary Metrics Bar */}
      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card className="bg-card shadow-sm border-border">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Total Cataloged SKUs</div>
                <div className="text-2xl font-bold font-mono text-foreground mt-1">
                  {metrics.totalComponents}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {metrics.activeComponents} active in lab crib
                </div>
              </div>
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Boxes className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card shadow-sm border-border">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Physical Units on Hand</div>
                <div className="text-2xl font-bold font-mono text-foreground mt-1">
                  {metrics.totalQuantityOnHand.toLocaleString()}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Across all storage bins
                </div>
              </div>
              <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                <Package className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card shadow-sm border-border">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Available to Borrow</div>
                <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                  {metrics.totalAvailableQuantity.toLocaleString()}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {metrics.totalQuantityReserved.toLocaleString()} currently on loan
                </div>
              </div>
              <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Cpu className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className={`shadow-sm border-border ${metrics.lowStockCount > 0 ? 'bg-amber-500/5 border-amber-500/30' : 'bg-card'}`}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Replenishment Triggers</div>
                <div className={`text-2xl font-bold font-mono mt-1 ${metrics.lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
                  {metrics.lowStockCount}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {metrics.outOfStockCount} out of stock
                </div>
              </div>
              <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${metrics.lowStockCount > 0 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' : 'bg-muted text-muted-foreground'}`}>
                <AlertTriangle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Staff Low-Stock Summary Alert */}
      {canManage && metrics && (
        <LowStockSummary
          lowStockCount={metrics.lowStockCount}
          outOfStockCount={metrics.outOfStockCount}
          isFilterActive={lowStockOnly}
          onToggleFilter={handleToggleLowStock}
        />
      )}

      {/* Search and Filters Bar */}
      <div className="p-4 rounded-lg border border-border bg-card shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Multi-column Search Input */}
          <div className="relative md:col-span-5">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by name, SKU, manufacturer, or MPN..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9 h-9 text-xs sm:text-sm"
            />
          </div>

          {/* Category Filter */}
          <div className="md:col-span-3">
            <Select value={selectedCategory} onValueChange={handleCategoryChange}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Availability Status Filter */}
          <div className="md:col-span-2">
            <Select value={selectedAvailability} onValueChange={handleAvailabilityChange}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Availability" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Availability</SelectItem>
                <SelectItem value="in_stock">In Stock (&gt; 0)</SelectItem>
                <SelectItem value="low_stock">Low Stock (≤ Threshold)</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock (= 0)</SelectItem>
                <SelectItem value="inactive">Inactive Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Sort By & Order Toggle */}
          <div className="md:col-span-2 flex items-center gap-1.5">
            <Select
              value={sortBy}
              onValueChange={(val) =>
                setSortBy(val as 'name' | 'sku' | 'available_quantity' | 'quantity_on_hand')
              }
            >
              <SelectTrigger className="h-9 text-xs flex-1">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Name</SelectItem>
                <SelectItem value="sku">SKU Code</SelectItem>
                <SelectItem value="available_quantity">Available Stock</SelectItem>
                <SelectItem value="quantity_on_hand">Physical Stock</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              title={`Sorting ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
            >
              <ArrowUpDown className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Filter Badges & Quick Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={lowStockOnly ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs gap-1.5"
              onClick={handleToggleLowStock}
            >
              <AlertTriangle className="h-3 w-3" />
              Low Stock Only
              {metrics && metrics.lowStockCount > 0 && (
                <Badge variant={lowStockOnly ? 'secondary' : 'destructive'} className="h-4 px-1.5 text-[10px]">
                  {metrics.lowStockCount}
                </Badge>
              )}
            </Button>

            {isFiltered && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1"
                onClick={handleResetFilters}
              >
                <RotateCcw className="h-3 w-3" />
                Reset Filters
              </Button>
            )}
          </div>

          <div className="text-muted-foreground text-[11px]">
            Showing {components.length} of {totalCount} matching items
          </div>
        </div>
      </div>

      {/* Query Error State */}
      {queryError && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-6 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
            <h3 className="text-sm font-semibold text-foreground">Database Query Error</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">{queryError}</p>
            <Button size="sm" variant="outline" onClick={loadComponents}>
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Component Table */}
      {!queryError && (
        <>
          <ComponentTable
            components={components}
            isLoading={isLoading}
            onViewDetail={(comp) => setDetailComponent(comp)}
            onReceiveStock={handleOpenReceipt}
            onAdjustStock={handleOpenAdjustment}
            onEditComponent={handleOpenEdit}
            onToggleActive={handleOpenDeactivate}
          />

          {/* Empty Results State */}
          {!isLoading && components.length === 0 && (
            <Card className="border-dashed border-border bg-card/60">
              <CardContent className="flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground ring-8 ring-muted/20">
                  <Package className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">
                  No components matched your search
                </h3>
                <p className="mt-1.5 max-w-md text-xs text-muted-foreground leading-relaxed">
                  {isFiltered
                    ? 'Try adjusting your search query, clearing active filters, or toggling off the low-stock constraint.'
                    : 'The laboratory catalog is currently empty. Authorized staff can catalog new components using the Add Component button above.'}
                </p>
                {isFiltered && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4 text-xs"
                    onClick={handleResetFilters}
                  >
                    Clear All Filters
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Page {currentPage} of {totalPages}</span>
                <span>•</span>
                <span>Rows per page:</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={currentPage <= 1 || isLoading}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <div className="flex items-center gap-1 px-1">
                  {Array.from({ length: Math.min(5, totalPages) }).map((_, idx) => {
                    let pageNum = idx + 1;
                    if (totalPages > 5 && currentPage > 3) {
                      pageNum = Math.min(totalPages - 4 + idx, currentPage - 2 + idx);
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? 'default' : 'ghost'}
                        size="icon"
                        className="h-8 w-8 text-xs font-mono"
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={currentPage >= totalPages || isLoading}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modals & Dialogs */}
      <ComponentDetailDialog
        component={detailComponent}
        open={Boolean(detailComponent)}
        onOpenChange={(open) => !open && setDetailComponent(null)}
      />

      <ComponentFormDialog
        component={formComponent}
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        onSuccess={handleMutationSuccess}
      />

      <StockReceiptDialog
        component={receiptComponent}
        open={isReceiptOpen}
        onOpenChange={setIsReceiptOpen}
        onSuccess={handleMutationSuccess}
      />

      <StockAdjustmentDialog
        component={adjustmentComponent}
        open={isAdjustmentOpen}
        onOpenChange={setIsAdjustmentOpen}
        onSuccess={handleMutationSuccess}
      />

      <DeactivateConfirmDialog
        component={deactivateComponent}
        open={isDeactivateOpen}
        onOpenChange={setIsDeactivateOpen}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
};

export default ComponentCatalog;
