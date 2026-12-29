import { ImportComponentsDialog } from './ImportComponentsDialog';
import { ReorderList } from './ReorderList';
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
  ChevronLeft,
  ChevronRight,
  PackageCheck,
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
import { NewBorrowRequestDialog } from '@/features/borrowing/NewBorrowRequestDialog';
import { ComponentDetailDialog } from './ComponentDetailDialog';
import { ComponentFormDialog } from './ComponentFormDialog';
import { StockReceiptDialog } from './StockReceiptDialog';
import { StockAdjustmentDialog } from './StockAdjustmentDialog';
import { DeactivateConfirmDialog } from './DeactivateConfirmDialog';
import { LowStockSummary } from './LowStockSummary';
import { toast } from 'sonner';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

// Quick stock filters. Same values the service already understands.
const AVAILABILITY_CHIPS: { value: string; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Running low' },
  { value: 'out_of_stock', label: 'Out of stock' },
  { value: 'inactive', label: 'Inactive' },
];

export const ComponentCatalog: React.FC = () => {
  const { isAdmin, isLabAssistant, isStudent } = useAuth();
  const [borrowComponent, setBorrowComponent] = useState<ComponentWithRelations | null>(null);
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
  const [showReorders, setShowReorders] = useState(false);
  const [reorderRefresh, setReorderRefresh] = useState(0);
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
        activeOnly: isStudent || undefined,
        search: search.trim() || undefined,
        categoryId: selectedCategory !== 'all' ? selectedCategory : undefined,
        availability:
          selectedAvailability !== 'all' && (!isStudent || selectedAvailability !== 'inactive')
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
      toast.error('Could not load the catalog', { description: message });
    } finally {
      setIsLoading(false);
    }
  }, [search, selectedCategory, selectedAvailability, lowStockOnly, currentPage, pageSize, sortBy, sortOrder, isStudent]);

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
    toast.success('Stock refreshed', { description: 'You are seeing the latest numbers.' });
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
    setReorderRefresh(value => value + 1);
    loadComponents();
    loadMetadata();
  };

  const isFiltered = Boolean(
    search.trim() || selectedCategory !== 'all' || selectedAvailability !== 'all' || lowStockOnly
  );

  const selectCls = 'h-11 text-sm md:h-10';

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="workspace-page-heading flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Component Inventory Catalog</h1>
            <span className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
              {totalCount} {totalCount === 1 ? 'component' : 'components'}
            </span>
          </div>
          <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
            Open component details to see specifications and storage locations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={isLoading}
            className="min-h-11 gap-2 rounded-lg text-sm px-3"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden />
            {isLoading ? 'Updating…' : 'Refresh'}
          </Button>

          {canManage && <ImportComponentsDialog onImported={handleRefresh} />}
          {canManage && (
            <Button onClick={handleOpenCreate} className="min-h-11 gap-2 rounded-lg text-sm px-3 font-semibold">
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Add Component
            </Button>
          )}
        </div>
      </div>

      {/* ── Lab numbers ────────────────────────────────────────────────── */}
      {metrics && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* Component types */}
          <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Component Types</p>
                <p className="mt-2 font-mono text-[28px] font-bold leading-none tracking-tight text-foreground">{isStudent ? metrics.activeComponents : metrics.totalComponents}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">{metrics.activeComponents} active</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground ring-4 ring-muted/30">
                <Boxes className="h-[18px] w-[18px]" aria-hidden />
              </span>
            </div>
          </div>

          {/* Total units */}
          <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Units in Lab</p>
                <p className="mt-2 font-mono text-[28px] font-bold leading-none tracking-tight text-foreground">{metrics.totalQuantityOnHand.toLocaleString()}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">Across all bins</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600 ring-4 ring-blue-50 dark:bg-blue-950/60 dark:text-blue-400 dark:ring-blue-900/30">
                <Package className="h-[18px] w-[18px]" aria-hidden />
              </span>
            </div>
          </div>

          {/* Ready to borrow */}
          <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Ready to Borrow</p>
                <p className="mt-2 font-mono text-[28px] font-bold leading-none tracking-tight text-emerald-600 dark:text-emerald-400">{metrics.totalAvailableQuantity.toLocaleString()}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">{metrics.totalQuantityReserved.toLocaleString()} on loan</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 ring-4 ring-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-900/30">
                <Cpu className="h-[18px] w-[18px]" aria-hidden />
              </span>
            </div>
          </div>

          {/* Low stock — interactive filter */}
          <button
            type="button"
            onClick={handleToggleLowStock}
            aria-pressed={lowStockOnly}
            className={[
              'flex flex-col justify-between rounded-2xl border p-5 text-left shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-150 active:scale-[0.98]',
              metrics.lowStockCount > 0 ? 'border-amber-300 bg-amber-50/60 dark:border-amber-800/60 dark:bg-amber-950/30' : 'border-border/80 bg-card',
              lowStockOnly ? 'ring-2 ring-amber-500 ring-offset-2' : 'hover:border-border hover:shadow-md',
              focusRing,
            ].join(' ')}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Running Low</p>
                <p className={`mt-2 font-mono text-[28px] font-bold leading-none tracking-tight ${metrics.lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
                  {metrics.lowStockCount}
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {metrics.outOfStockCount} out of stock · {lowStockOnly ? 'tap to show all' : 'tap to filter'}
                </p>
              </div>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-4 ${metrics.lowStockCount > 0 ? 'bg-amber-100 text-amber-600 ring-amber-50 dark:bg-amber-950/60 dark:text-amber-400 dark:ring-amber-900/30' : 'bg-muted text-muted-foreground ring-muted/30'}`}>
                <AlertTriangle className="h-[18px] w-[18px]" aria-hidden />
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Staff low-stock alert (unchanged component) */}
      {canManage && <section className="space-y-3">
        <Button variant="outline" aria-expanded={showReorders} onClick={() => setShowReorders(open => !open)}>
          {showReorders ? 'Hide reorder list' : 'Open reorder list'}
        </Button>
        {showReorders && <ReorderList refresh={reorderRefresh} onReceive={handleOpenReceipt} />}
      </section>}
      {canManage && metrics && (
        <LowStockSummary
          lowStockCount={metrics.lowStockCount}
          outOfStockCount={metrics.outOfStockCount}
          isFilterActive={lowStockOnly}
          onToggleFilter={handleToggleLowStock}
        />
      )}

      {/* ── Find parts ─────────────────────────────────────────────────── */}
      <section aria-label="Find components" className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-[0_4px_20px_-2px_rgba(25,28,60,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search components"
            placeholder="Search by name, SKU, manufacturer, or MPN..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="h-12 rounded-full pl-11 text-base"
          />
        </div>

        {/* stock status chips */}
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">Stock level</p>
          <div role="group" aria-label="Filter by stock level" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {AVAILABILITY_CHIPS.filter((chip) => !isStudent || chip.value !== 'inactive').map((chip) => {
              const active = selectedAvailability === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleAvailabilityChange(chip.value)}
                  className={[
                    'inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-sm font-medium transition',
                    active ? 'border-foreground bg-foreground text-background' : 'border-border bg-background text-foreground hover:bg-muted',
                    focusRing,
                  ].join(' ')}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Category</label>
            <Select value={selectedCategory} onValueChange={handleCategoryChange}>
              <SelectTrigger className={selectCls}>
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Sort by</label>
            <div className="flex items-center gap-2">
              <Select
                value={sortBy}
                onValueChange={(val) =>
                  setSortBy(val as 'name' | 'sku' | 'available_quantity' | 'quantity_on_hand')
                }
              >
                <SelectTrigger className={`${selectCls} flex-1`}>
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Name</SelectItem>
                  <SelectItem value="sku">Part number (SKU)</SelectItem>
                  <SelectItem value="available_quantity">Ready to borrow</SelectItem>
                  <SelectItem value="quantity_on_hand">Total in the lab</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                aria-label={`Sort order: ${sortOrder === 'asc' ? 'ascending' : 'descending'}. Tap to reverse.`}
                className="h-11 shrink-0 gap-1.5 px-3 md:h-10"
              >
                <ArrowUpDown className="h-4 w-4" aria-hidden />
                <span className="text-sm">{sortOrder === 'asc' ? 'Low to high' : 'High to low'}</span>
              </Button>
            </div>
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              variant={lowStockOnly ? 'default' : 'outline'}
              className="h-11 w-full gap-2 md:h-10 lg:w-auto"
              aria-pressed={lowStockOnly}
              onClick={handleToggleLowStock}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden />
              Only parts running low
              {metrics && metrics.lowStockCount > 0 && (
                <Badge variant={lowStockOnly ? 'secondary' : 'destructive'} className="px-1.5 text-xs">
                  {metrics.lowStockCount}
                </Badge>
              )}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Showing {components.length} of {totalCount} {totalCount === 1 ? 'part' : 'parts'}
          </p>
          {isFiltered && (
            <Button
              type="button"
              variant="ghost"
              className="h-10 gap-1.5 text-sm text-muted-foreground hover:text-foreground"
              onClick={handleResetFilters}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Clear filters
            </Button>
          )}
        </div>
      </section>

      {/* ── Error ──────────────────────────────────────────────────────── */}
      {queryError && (
        <Card role="alert" className="border-destructive/30 bg-destructive/5">
          <CardContent className="space-y-3 p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-destructive" aria-hidden />
            <h3 className="text-base font-semibold text-foreground">We could not load the catalog</h3>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">{queryError}</p>
            <Button variant="outline" onClick={loadComponents} className="h-10">
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Results ────────────────────────────────────────────────────── */}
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

          {!isLoading && components.length === 0 && (
            <Card className="border-dashed border-border bg-card/60">
              <CardContent className="flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground ring-8 ring-muted/20">
                  {isFiltered ? <Search className="h-6 w-6" aria-hidden /> : <PackageCheck className="h-6 w-6" aria-hidden />}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">
                  {isFiltered ? 'No parts match your search' : 'The catalog is empty'}
                </h3>
                <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                  {isFiltered
                    ? 'Check the spelling, try a shorter word, or clear the filters to see every part.'
                    : 'No components have been added yet. Lab staff can add the first one with the Add component button.'}
                </p>
                {isFiltered && (
                  <Button type="button" variant="outline" className="mt-4 h-11" onClick={handleResetFilters}>
                    Clear filters
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* ── Pagination ───────────────────────────────────────────── */}
          {totalPages > 1 && (
            <nav aria-label="Pagination" className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <label htmlFor="rows-per-page" className="ml-2">Rows per page</label>
                <select
                  id="rows-per-page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className={`h-10 rounded-md border border-input bg-background px-2 text-sm ${focusRing}`}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
                <Button
                  variant="outline"
                  className="h-11 gap-1 sm:h-10"
                  disabled={currentPage <= 1 || isLoading}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                  Previous
                </Button>
                <div className="hidden items-center gap-1 px-1 sm:flex">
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
                        aria-label={`Go to page ${pageNum}`}
                        aria-current={currentPage === pageNum ? 'page' : undefined}
                        className="h-10 w-10 text-sm tabular-nums"
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  className="h-11 gap-1 sm:h-10"
                  disabled={currentPage >= totalPages || isLoading}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </nav>
          )}
        </>
      )}

      {/* Modals & dialogs (unchanged) */}
      <ComponentDetailDialog
        onBorrow={isStudent ? () => { setBorrowComponent(detailComponent); setDetailComponent(null); } : undefined}
        component={detailComponent}
        open={Boolean(detailComponent)}
        onOpenChange={(open) => !open && setDetailComponent(null)}
      />

      {borrowComponent && <NewBorrowRequestDialog open initialComponent={borrowComponent}
        onOpenChange={(open) => !open && setBorrowComponent(null)}
        onSuccess={handleMutationSuccess} />}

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