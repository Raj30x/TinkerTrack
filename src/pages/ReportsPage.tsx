import { displayDeadline } from '@/lib/loanDates';
import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  RefreshCw,
  Search,
  Loader2,
  BookOpen,
  Package,
  AlertTriangle,
  ArrowLeftRight,
  ClipboardList,
  CheckCircle2,
  Shield,
  BarChart3,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/hooks/useAuth';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import {
  reportsService,
  toCsv,
  downloadCsv,
  type InventoryByCategoryRow,
  type TransactionReportRow,
  type AuditLogRow,
  type BorrowingReportRow,
  type LowStockReportRow,
  type ReportDateRange,
} from '@/services/reports';
import type { TransactionType } from '@/types/database.types';
import { toast } from 'sonner';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function txTypeBadge(type: TransactionType) {
  const map: Record<string, { label: string; cls: string }> = {
    stock_in:          { label: 'Stock In',       cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40' },
    stock_out:         { label: 'Stock Out',      cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40' },
    audit_adjustment:  { label: 'Adjustment',     cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40' },
    borrow_reserved:   { label: 'Reserved',       cls: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/40' },
    borrow_issued:     { label: 'Issued',          cls: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/40' },
    borrow_returned:   { label: 'Returned',       cls: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/40' },
    damaged_loss:      { label: 'Damage/Loss',    cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40' },
  };
  const m = map[type] ?? { label: type, cls: 'bg-muted text-foreground border-border' };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium border ${m.cls} font-mono`}>
      {m.label}
    </span>
  );
}

function auditActionBadge(action: string) {
  const dangerActions = ['COMPONENT_DEACTIVATED', 'ROLE_CHANGE', 'BOOTSTRAP_FIRST_ADMIN'];
  const successActions = ['COMPONENT_CREATED', 'COMPONENT_ACTIVATED'];
  const cls = dangerActions.includes(action)
    ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40'
    : successActions.includes(action)
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
    : 'bg-muted text-muted-foreground border-border';

  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium border ${cls} font-mono uppercase`}>
      {action.replace(/_/g, ' ')}
    </span>
  );
}

// ─── Date range helper ────────────────────────────────────────────────────────

function today(): string {
  return new Date().toISOString().split('T')[0]!;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0]!;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const ReportsPage: React.FC = () => {
  const { isAdmin, isStaff } = useAuth();

  // ── Inventory By Category ─────────────────────────────────────────────────
  const [categoryData, setCategoryData] = useState<InventoryByCategoryRow[]>([]);
  const [isCategoryLoading, setIsCategoryLoading] = useState(false);

  // ── Low Stock ─────────────────────────────────────────────────────────────
  const [lowStockData, setLowStockData] = useState<LowStockReportRow[]>([]);
  const [isLowStockLoading, setIsLowStockLoading] = useState(false);
  const [lowStockSearch, setLowStockSearch] = useState('');

  // ── Transaction History ───────────────────────────────────────────────────
  const [txData, setTxData] = useState<TransactionReportRow[]>([]);
  const [isTxLoading, setIsTxLoading] = useState(false);
  const [txSearch, setTxSearch] = useState('');
  const [txType, setTxType] = useState<TransactionType | 'all'>('all');
  const [txDateRange, setTxDateRange] = useState<ReportDateRange>({ from: daysAgo(30), to: today() });

  // ── Borrowing Reports ─────────────────────────────────────────────────────
  const [borrowData, setBorrowData] = useState<BorrowingReportRow[]>([]);
  const [isBorrowLoading, setIsBorrowLoading] = useState(false);
  const [borrowStatus, setBorrowStatus] = useState<string>('all');
  const [borrowSearch, setBorrowSearch] = useState('');
  const [borrowDateRange, setBorrowDateRange] = useState<ReportDateRange>({ from: daysAgo(90), to: today() });

  // ── Audit Logs ────────────────────────────────────────────────────────────
  const [auditData, setAuditData] = useState<AuditLogRow[]>([]);
  const [isAuditLoading, setIsAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditTable, setAuditTable] = useState<string>('all');
  const [auditDateRange, setAuditDateRange] = useState<ReportDateRange>({ from: daysAgo(30), to: today() });

  // ── Loaders ───────────────────────────────────────────────────────────────

  const loadCategory = useCallback(async () => {
    setIsCategoryLoading(true);
    try {
      setCategoryData(await reportsService.fetchInventoryByCategory());
    } catch (e: unknown) {
      toast.error('Failed to load category report', { description: e instanceof Error ? e.message : undefined });
    } finally { setIsCategoryLoading(false); }
  }, []);

  const loadLowStock = useCallback(async () => {
    setIsLowStockLoading(true);
    try {
      setLowStockData(await reportsService.fetchLowStockComponents());
    } catch (e: unknown) {
      toast.error('Failed to load low-stock report', { description: e instanceof Error ? e.message : undefined });
    } finally { setIsLowStockLoading(false); }
  }, []);

  const loadTransactions = useCallback(async () => {
    setIsTxLoading(true);
    try {
      setTxData(await reportsService.fetchTransactionHistory({ transactionType: txType, dateRange: txDateRange }));
    } catch (e: unknown) {
      toast.error('Failed to load transaction history', { description: e instanceof Error ? e.message : undefined });
    } finally { setIsTxLoading(false); }
  }, [txType, txDateRange]);

  const loadBorrowing = useCallback(async () => {
    setIsBorrowLoading(true);
    try {
      setBorrowData(await reportsService.fetchBorrowingReport({ status: borrowStatus, dateRange: borrowDateRange }));
    } catch (e: unknown) {
      toast.error('Failed to load borrowing report', { description: e instanceof Error ? e.message : undefined });
    } finally { setIsBorrowLoading(false); }
  }, [borrowStatus, borrowDateRange]);

  const loadAudit = useCallback(async () => {
    if (!isAdmin) return;
    setIsAuditLoading(true);
    try {
      setAuditData(await reportsService.fetchAuditLogs({ tableName: auditTable, dateRange: auditDateRange }));
    } catch (e: unknown) {
      toast.error('Failed to load audit log', { description: e instanceof Error ? e.message : undefined });
    } finally { setIsAuditLoading(false); }
  }, [isAdmin, auditTable, auditDateRange]);

  useEffect(() => { loadCategory(); loadLowStock(); }, [loadCategory, loadLowStock]);
  useEffect(() => { loadTransactions(); }, [loadTransactions]);
  useEffect(() => { loadBorrowing(); }, [loadBorrowing]);
  useEffect(() => { loadAudit(); }, [loadAudit]);

  const [isExporting, setIsExporting] = useState(false);
  const runExport = async (exportRows: () => Promise<void>) => {
    setIsExporting(true);
    try {
      await exportRows();
    } catch (err) {
      toast.error('CSV export failed', { description: err instanceof Error ? err.message : 'Please retry the export.' });
    } finally {
      setIsExporting(false);
    }
  };

  // ── CSV exports ───────────────────────────────────────────────────────────

  const exportInventoryByCategory = async () => {
    const rows = (await reportsService.fetchInventoryByCategory()).map((r) => ({
      Category: r.category_name,
      'Component Count': r.component_count,
      'Total Physical Units': r.total_physical,
      'Available Units': r.total_available,
      'Reserved Units': r.total_reserved,
      'Low Stock Count': r.low_stock_count,
    }));
    downloadCsv(toCsv(rows as unknown as Record<string, unknown>[]), `inventory-by-category-${today()}.csv`);
    toast.success('CSV exported', { description: `${rows.length} rows exported.` });
  };

  const exportLowStock = async () => {
    const visible = (await reportsService.fetchLowStockComponents(true)).filter(matchesLowStock);
    const rows = visible.map((r) => ({
      SKU: r.sku,
      Name: r.name,
      Category: r.category_name ?? 'Uncategorized',
      'Available Qty': r.available_quantity,
      'Min Threshold': r.min_threshold,
      'Total Physical': r.total_physical,
      Reserved: r.reserved,
    }));
    downloadCsv(toCsv(rows as unknown as Record<string, unknown>[]), `low-stock-${today()}.csv`);
    toast.success('CSV exported', { description: `${rows.length} rows exported.` });
  };

  const exportTransactions = async () => {
    const visible = (await reportsService.fetchTransactionHistory({ allRows: true, transactionType: txType, dateRange: txDateRange })).filter(matchesTx);
    const rows = visible.map((r) => ({
      'Txn #': r.transaction_number,
      Component: r.component_name,
      SKU: r.component_sku,
      Type: r.transaction_type,
      Qty: r.quantity,
      'Prev Qty': r.previous_quantity,
      'New Qty': r.new_quantity,
      'Performed By': r.performed_by_name ?? '—',
      Notes: r.notes ?? '',
      Date: fmtDateTime(r.created_at),
    }));
    downloadCsv(toCsv(rows as unknown as Record<string, unknown>[]), `transactions-${today()}.csv`);
    toast.success('CSV exported', { description: `${rows.length} rows exported.` });
  };

  const exportBorrowing = async () => {
    const visible = (await reportsService.fetchBorrowingReport({ allRows: true, status: borrowStatus, dateRange: borrowDateRange })).filter(matchesBorrow);
    const rows = visible.map((r) => ({
      'Request #': r.request_number,
      Requester: r.requester_name,
      Email: r.requester_email,
      Status: r.status,
      Purpose: r.purpose,
      'Expected Return': r.expected_return_date,
      'Actual Return': r.actual_return_date ?? '',
      Components: r.component_summary,
      Submitted: fmtDateTime(r.created_at),
    }));
    downloadCsv(toCsv(rows as unknown as Record<string, unknown>[]), `borrowing-report-${today()}.csv`);
    toast.success('CSV exported', { description: `${rows.length} rows exported.` });
  };

  const exportAudit = async () => {
    const visible = (await reportsService.fetchAuditLogs({ allRows: true, tableName: auditTable, dateRange: auditDateRange })).filter(matchesAudit);
    const rows = visible.map((r) => ({
      Table: r.table_name,
      'Record ID': r.record_id,
      Action: r.action,
      'Performed By': r.performed_by_name ?? r.performed_by ?? '—',
      'Old Data': r.old_data ? JSON.stringify(r.old_data) : '',
      'New Data': r.new_data ? JSON.stringify(r.new_data) : '',
      Timestamp: fmtDateTime(r.created_at),
    }));
    downloadCsv(toCsv(rows as unknown as Record<string, unknown>[]), `audit-log-${today()}.csv`);
    toast.success('CSV exported', { description: `${rows.length} rows exported.` });
  };

  // ── Client-side filtering ─────────────────────────────────────────────────

  const matchesLowStock = (r: LowStockReportRow) => {
    const q = lowStockSearch.toLowerCase();
    return !q || r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q) ||
      (r.category_name?.toLowerCase().includes(q) ?? false);
  };
  const filteredLowStock = lowStockData.filter(matchesLowStock);

  const matchesTx = (r: TransactionReportRow) => {
    const q = txSearch.toLowerCase();
    return !q || r.component_name.toLowerCase().includes(q) ||
      r.component_sku.toLowerCase().includes(q) ||
      (r.performed_by_name?.toLowerCase().includes(q) ?? false);
  };
  const filteredTx = txData.filter(matchesTx);

  const matchesBorrow = (r: BorrowingReportRow) => {
    const q = borrowSearch.toLowerCase();
    return !q || r.request_number.toLowerCase().includes(q) ||
      r.requester_name.toLowerCase().includes(q) ||
      r.purpose?.toLowerCase().includes(q) ||
      r.requester_email.toLowerCase().includes(q) ||
      r.component_summary.toLowerCase().includes(q);
  };
  const filteredBorrow = borrowData.filter(matchesBorrow);

  const matchesAudit = (r: AuditLogRow) => {
    const q = auditSearch.toLowerCase();
    return !q || r.action.toLowerCase().includes(q) ||
      r.table_name.toLowerCase().includes(q) ||
      (r.performed_by_name?.toLowerCase().includes(q) ?? false) ||
      r.record_id.toLowerCase().includes(q);
  };
  const filteredAudit = auditData.filter(matchesAudit);

  if (!isStaff) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Reports &amp; Audit Logs
          </h1>
          <p className="text-sm text-muted-foreground">
            Access to reports and audit history is restricted to laboratory staff.
          </p>
        </div>
        <EmptyState
          icon={Shield}
          title="Access Restricted"
          description="Ask a lab administrator if you need access to reports."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="workspace-page-heading font-display text-2xl font-bold tracking-tight sm:text-3xl">Reports &amp; Audit</h1>

      {/* Tabbed Reports */}
      <Tabs defaultValue="category" className="space-y-4">
        <div className="overflow-x-auto">
          <TabsList className="bg-muted inline-flex">
            <TabsTrigger value="category" className="flex items-center gap-1.5 text-xs">
              <BarChart3 className="h-3.5 w-3.5" /> Category Summary
            </TabsTrigger>
            <TabsTrigger value="low_stock" className="flex items-center gap-1.5 text-xs">
              <AlertTriangle className="h-3.5 w-3.5" /> Low Stock
              {lowStockData.length > 0 && (
                <Badge variant="destructive" className="ml-1 text-xs px-1.5 py-0">
                  {lowStockData.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="transactions" className="flex items-center gap-1.5 text-xs">
              <ArrowLeftRight className="h-3.5 w-3.5" /> Transactions
            </TabsTrigger>
            <TabsTrigger value="borrowing" className="flex items-center gap-1.5 text-xs">
              <ClipboardList className="h-3.5 w-3.5" /> Borrowing
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="audit" className="flex items-center gap-1.5 text-xs">
                <Shield className="h-3.5 w-3.5" /> Audit Log
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* ── Tab 1: Inventory by Category ───────────────────────────────── */}
        <TabsContent value="category" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Package className="h-4 w-4 text-primary" />
                    Inventory by Category
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Active component types grouped by category with stock aggregates.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-xs" onClick={loadCategory} disabled={isCategoryLoading}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isCategoryLoading ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => void runExport(exportInventoryByCategory)} disabled={isExporting}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {isCategoryLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-xs font-mono">Loading category data…</span>
                </div>
              ) : categoryData.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No category data"
                  description="No active components found in the inventory."
                />
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Category</TableHead>
                        <TableHead className="text-xs text-right">Components</TableHead>
                        <TableHead className="text-xs text-right">Physical Units</TableHead>
                        <TableHead className="text-xs text-right">Available</TableHead>
                        <TableHead className="text-xs text-right">Reserved</TableHead>
                        <TableHead className="text-xs text-right">Low Stock</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {categoryData.map((row) => (
                        <TableRow key={row.category_name}>
                          <TableCell className="py-2.5 text-xs font-medium">{row.category_name}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono">{row.component_count}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono">{row.total_physical.toLocaleString()}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono text-emerald-600 dark:text-emerald-400">
                            {row.total_available.toLocaleString()}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono">{row.total_reserved.toLocaleString()}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right">
                            {row.low_stock_count > 0 ? (
                              <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 text-xs font-mono">
                                {row.low_stock_count}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground font-mono">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 2: Low Stock ──────────────────────────────────────────────── */}
        <TabsContent value="low_stock" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Low Stock Components
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Active components at or below their minimum threshold. Requires restocking.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-xs" onClick={loadLowStock} disabled={isLowStockLoading}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isLowStockLoading ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => void runExport(exportLowStock)} disabled={isExporting}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                  </Button>
                </div>
              </div>
              <div className="relative mt-2 w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Filter by name or SKU…"
                  value={lowStockSearch}
                  onChange={(e) => setLowStockSearch(e.target.value)}
                  className="pl-8 text-xs h-9"
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {isLowStockLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-xs font-mono">Scanning stock levels…</span>
                </div>
              ) : filteredLowStock.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title={lowStockSearch ? 'No matching components' : 'All components sufficiently stocked'}
                  description={lowStockSearch ? 'Try adjusting your search.' : 'No active components are at or below their minimum threshold.'}
                />
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">SKU</TableHead>
                        <TableHead className="text-xs">Component</TableHead>
                        <TableHead className="text-xs">Category</TableHead>
                        <TableHead className="text-xs text-right">Available</TableHead>
                        <TableHead className="text-xs text-right">Min Threshold</TableHead>
                        <TableHead className="text-xs text-right">Physical</TableHead>
                        <TableHead className="text-xs text-right">Reserved</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLowStock.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">{r.sku}</TableCell>
                          <TableCell className="py-2.5 text-xs font-medium">{r.name}</TableCell>
                          <TableCell className="py-2.5 text-xs text-muted-foreground">{r.category_name ?? '—'}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono">
                            <span className={r.available_quantity === 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                              {r.available_quantity}
                            </span>
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono text-muted-foreground">{r.min_threshold}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono">{r.total_physical}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono">{r.reserved}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 3: Transaction History ────────────────────────────────────── */}
        <TabsContent value="transactions" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <ArrowLeftRight className="h-4 w-4 text-primary" />
                    Inventory Transaction History
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Immutable stock movements: receipts, adjustments, loans, and returns.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-xs" onClick={loadTransactions} disabled={isTxLoading}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isTxLoading ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => void runExport(exportTransactions)} disabled={isExporting}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                  </Button>
                </div>
              </div>
              {/* Filters */}
              <div className="flex flex-wrap gap-2 mt-2">
                <div className="relative w-48">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Filter component / user…"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    className="pl-8 text-xs h-9"
                  />
                </div>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as TransactionType | 'all')}
                  className="rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="all">All Types</option>
                  <option value="stock_in">Stock In</option>
                  <option value="stock_out">Stock Out</option>
                  <option value="audit_adjustment">Adjustment</option>
                  <option value="borrow_reserved">Reserved</option>
                  <option value="borrow_issued">Issued</option>
                  <option value="borrow_returned">Returned</option>
                  <option value="damaged_loss">Damage/Loss</option>
                </select>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="date"
                    value={txDateRange.from}
                    onChange={(e) => setTxDateRange((p) => ({ ...p, from: e.target.value }))}
                    className="text-xs h-9 w-36"
                  />
                  <span className="text-xs text-muted-foreground">→</span>
                  <Input
                    type="date"
                    value={txDateRange.to}
                    onChange={(e) => setTxDateRange((p) => ({ ...p, to: e.target.value }))}
                    className="text-xs h-9 w-36"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {isTxLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-xs font-mono">Loading transactions…</span>
                </div>
              ) : filteredTx.length === 0 ? (
                <EmptyState icon={ArrowLeftRight} title="No transactions found" description="Adjust the date range or type filter to see results." />
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Txn #</TableHead>
                        <TableHead className="text-xs">Component</TableHead>
                        <TableHead className="text-xs">Type</TableHead>
                        <TableHead className="text-xs text-right">Qty</TableHead>
                        <TableHead className="text-xs text-right">Prev → New</TableHead>
                        <TableHead className="text-xs">Performed By</TableHead>
                        <TableHead className="text-xs">Notes</TableHead>
                        <TableHead className="text-xs">Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTx.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">{r.transaction_number}</TableCell>
                          <TableCell className="py-2.5 text-xs">
                            <div className="font-medium">{r.component_name}</div>
                            <div className="text-xs text-muted-foreground font-mono">{r.component_sku}</div>
                          </TableCell>
                          <TableCell className="py-2.5">{txTypeBadge(r.transaction_type)}</TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono font-semibold">
                            {r.quantity > 0 ? `+${r.quantity}` : r.quantity}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-right font-mono text-muted-foreground">
                            {r.previous_quantity} → {r.new_quantity}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-muted-foreground">{r.performed_by_name ?? '—'}</TableCell>
                          <TableCell className="py-2.5 text-xs text-muted-foreground max-w-[180px] truncate" title={r.notes ?? ''}>
                            {r.notes || '—'}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-muted-foreground font-mono whitespace-nowrap">
                            {fmtDateTime(r.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 4: Borrowing Reports ──────────────────────────────────────── */}
        <TabsContent value="borrowing" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    Borrowing Lifecycle Report
                  </CardTitle>
                  <CardDescription className="text-xs">
                    All borrow requests: pending, issued, returned, and overdue.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-xs" onClick={loadBorrowing} disabled={isBorrowLoading}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isBorrowLoading ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => void runExport(exportBorrowing)} disabled={isExporting}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                  </Button>
                </div>
              </div>
              {/* Filters */}
              <div className="flex flex-wrap gap-2 mt-2">
                <div className="relative w-48">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Filter requester / request…"
                    value={borrowSearch}
                    onChange={(e) => setBorrowSearch(e.target.value)}
                    className="pl-8 text-xs h-9"
                  />
                </div>
                <select
                  value={borrowStatus}
                  onChange={(e) => setBorrowStatus(e.target.value)}
                  className="rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="issued">Issued</option>
                  <option value="fulfilled">Fulfilled</option>
                  <option value="partially_returned">Partially Returned</option>
                  <option value="returned">Returned</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <div className="flex items-center gap-1.5">
                  <Input type="date" value={borrowDateRange.from}
                    onChange={(e) => setBorrowDateRange((p) => ({ ...p, from: e.target.value }))}
                    className="text-xs h-9 w-36" />
                  <span className="text-xs text-muted-foreground">→</span>
                  <Input type="date" value={borrowDateRange.to}
                    onChange={(e) => setBorrowDateRange((p) => ({ ...p, to: e.target.value }))}
                    className="text-xs h-9 w-36" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {isBorrowLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-xs font-mono">Loading borrowing data…</span>
                </div>
              ) : filteredBorrow.length === 0 ? (
                <EmptyState icon={ClipboardList} title="No borrowing records found" description="Adjust the status filter or date range to see results." />
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Purpose &amp; request #</TableHead>
                        <TableHead className="text-xs">Requester</TableHead>
                        <TableHead className="text-xs">Status</TableHead>
                        <TableHead className="text-xs">Components</TableHead>
                        <TableHead className="text-xs">Expected Return</TableHead>
                        <TableHead className="text-xs">Actual Return</TableHead>
                        <TableHead className="text-xs">Submitted</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredBorrow.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="min-w-48 py-2.5">
                            <p className="text-base font-semibold [overflow-wrap:anywhere]">{r.purpose}</p>
                            <p className="font-mono text-xs">{r.request_number}</p>
                          </TableCell>
                          <TableCell className="py-2.5 text-xs">
                            <div className="text-base font-semibold">{r.requester_name}</div>
                            <div className="text-xs text-muted-foreground font-mono">{r.requester_email}</div>
                          </TableCell>
                          <TableCell className="py-2.5">
                            <StatusBadge status={r.status} type="request" />
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-muted-foreground max-w-[200px] truncate" title={r.component_summary}>
                            {r.component_summary}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs font-mono">{r.expected_return_date ? displayDeadline(r.expected_return_date) : '—'}</TableCell>
                          <TableCell className="py-2.5 text-xs font-mono text-muted-foreground">
                            {r.actual_return_date ? fmtDate(r.actual_return_date) : '—'}
                          </TableCell>
                          <TableCell className="min-w-44 py-2.5"><SubmittedDate value={r.created_at} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 5: Audit Log (Admin Only) ────────────────────────────────── */}
        {isAdmin && (
          <TabsContent value="audit" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" />
                      Immutable Audit Log
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Server-recorded events: role changes, component lifecycle, stock adjustments.
                      Records are write-protected — students cannot modify or delete entries.
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="text-xs" onClick={loadAudit} disabled={isAuditLoading}>
                      <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isAuditLoading ? 'animate-spin' : ''}`} /> Refresh
                    </Button>
                    <Button variant="outline" size="sm" className="text-xs" onClick={() => void runExport(exportAudit)} disabled={isExporting}>
                      <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                    </Button>
                  </div>
                </div>
                {/* Filters */}
                <div className="flex flex-wrap gap-2 mt-2">
                  <div className="relative w-48">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      type="search"
                      placeholder="Filter action / table / user…"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      className="pl-8 text-xs h-9"
                    />
                  </div>
                  <select
                    value={auditTable}
                    onChange={(e) => setAuditTable(e.target.value)}
                    className="rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="all">All Tables</option>
                    <option value="profiles">profiles</option>
                    <option value="components">components</option>
                    <option value="borrow_requests">borrow_requests</option>
                    <option value="inventory_transactions">inventory_transactions</option>
                  </select>
                  <div className="flex items-center gap-1.5">
                    <Input type="date" value={auditDateRange.from}
                      onChange={(e) => setAuditDateRange((p) => ({ ...p, from: e.target.value }))}
                      className="text-xs h-9 w-36" />
                    <span className="text-xs text-muted-foreground">→</span>
                    <Input type="date" value={auditDateRange.to}
                      onChange={(e) => setAuditDateRange((p) => ({ ...p, to: e.target.value }))}
                      className="text-xs h-9 w-36" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {isAuditLoading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-xs font-mono">Loading audit records…</span>
                  </div>
                ) : filteredAudit.length === 0 ? (
                  <EmptyState icon={Shield} title="No audit records found" description="Adjust the table filter or date range to see audit events." />
                ) : (
                  <div className="overflow-x-auto rounded-md border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Timestamp</TableHead>
                          <TableHead className="text-xs">Action</TableHead>
                          <TableHead className="text-xs">Table</TableHead>
                          <TableHead className="text-xs">Record ID</TableHead>
                          <TableHead className="text-xs">Performed By</TableHead>
                          <TableHead className="text-xs">Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAudit.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell className="py-2.5 text-xs font-mono text-muted-foreground whitespace-nowrap">
                              {fmtDateTime(r.created_at)}
                            </TableCell>
                            <TableCell className="py-2.5">{auditActionBadge(r.action)}</TableCell>
                            <TableCell className="py-2.5 text-xs font-mono text-muted-foreground">{r.table_name}</TableCell>
                            <TableCell className="py-2.5 font-mono text-xs text-muted-foreground max-w-[120px] truncate" title={r.record_id}>
                              {r.record_id.substring(0, 8)}…
                            </TableCell>
                            <TableCell className="py-2.5 text-xs">{r.performed_by_name ?? r.performed_by?.substring(0, 8) ?? '—'}</TableCell>
                            <TableCell className="py-2.5 text-xs text-muted-foreground max-w-[220px]">
                              {r.new_data ? (
                                <details className="cursor-pointer">
                                  <summary className="text-xs font-mono underline decoration-dotted">View data</summary>
                                  <pre className="mt-1 text-xs bg-muted/40 rounded p-1.5 whitespace-pre-wrap break-all max-h-32 overflow-auto">
                                    {JSON.stringify(r.new_data, null, 2)}
                                  </pre>
                                </details>
                              ) : '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};

export default ReportsPage;
