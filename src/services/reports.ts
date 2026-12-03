/**
 * Reports & Audit Service — Phase 7
 *
 * Provides data-fetching for all administrative reports, audit history,
 * and the dashboard metrics panel. All queries respect RLS policies.
 * No privileged credentials are ever exposed to the browser.
 */
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { TransactionType } from '@/types/database.types';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DashboardMetrics {
  /** COUNT of components WHERE is_active = true */
  active_component_types: number;
  /** SUM(quantity_on_hand) for all active components */
  total_physical_units: number;
  /** SUM(available_quantity) for all active components */
  total_available_units: number;
  /** SUM(quantity_reserved) for all active components */
  total_reserved_units: number;
  /** COUNT of active components where 0 < available_qty <= min_threshold */
  low_stock_count: number;
  /** COUNT of active components where available_qty <= 0 */
  out_of_stock_count: number;
  /** COUNT of borrow_requests WHERE status = 'pending' */
  pending_requests: number;
  /** COUNT of borrow_requests WHERE status IN ('issued', 'partially_returned') */
  issued_items: number;
  /** COUNT of issued/partial requests WHERE return date < today */
  overdue_items: number;
  /** ISO timestamp of when metrics were computed */
  generated_at: string;
}

export interface InventoryByCategoryRow {
  category_name: string;
  component_count: number;
  total_physical: number;
  total_available: number;
  total_reserved: number;
  low_stock_count: number;
}

export interface TransactionReportRow {
  id: string;
  transaction_number: string;
  component_name: string;
  component_sku: string;
  transaction_type: TransactionType;
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  performed_by_name: string | null;
  notes: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  table_name: string;
  record_id: string;
  action: string;
  performed_by: string | null;
  performed_by_name: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export interface BorrowingReportRow {
  id: string;
  request_number: string;
  requester_name: string;
  requester_email: string;
  status: string;
  purpose: string;
  expected_return_date: string | null;
  actual_return_date: string | null;
  created_at: string;
  component_summary: string;
}

export interface LowStockReportRow {
  id: string;
  sku: string;
  name: string;
  category_name: string | null;
  available_quantity: number;
  min_threshold: number;
  total_physical: number;
  reserved: number;
}

export interface ReportDateRange {
  from: string;  // ISO date string
  to: string;    // ISO date string
}

// ─── Service ─────────────────────────────────────────────────────────────────

/** Read until the server returns an empty page, including when it caps page size. */
export async function readReportRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  limit = Infinity,
) {
  const rows: T[] = [];
  while (rows.length < limit) {
    const from = rows.length;
    const { data, error } = await page(from, Math.min(from + 499, limit - 1));
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
  }
  return rows;
}

export const reportsService = {
  /**
   * Fetch all live dashboard metrics via a single SECURITY DEFINER RPC.
   * Avoids multiple round-trips and prevents excessive unbounded queries.
   */
  async fetchDashboardMetrics(): Promise<DashboardMetrics> {
    if (!isSupabaseConfigured) {
      return {
        active_component_types: 0,
        total_physical_units: 0,
        total_available_units: 0,
        total_reserved_units: 0,
        low_stock_count: 0,
        out_of_stock_count: 0,
        pending_requests: 0,
        issued_items: 0,
        overdue_items: 0,
        generated_at: new Date().toISOString(),
      };
    }

    const { data, error } = await supabase.rpc('get_dashboard_metrics');
    if (error) throw error;
    return data as DashboardMetrics;
  },

  /**
   * Inventory grouped by category — used in the Category Summary report.
   * Bounded by active components only.
   */
  async fetchInventoryByCategory(): Promise<InventoryByCategoryRow[]> {
    if (!isSupabaseConfigured) return [];

    const query = supabase
      .from('components')
      .select(
        `
        category_id,
        available_quantity,
        quantity_on_hand,
        quantity_reserved,
        min_threshold,
        is_active,
        category:categories(name)
      `
      )
      .eq('is_active', true)
      .order('category_id', { ascending: true }).order('id');
    const data = await readReportRows((from, to) => query.range(from, to));

    // Group in-memory — avoids a raw SQL GROUP BY that bypasses RLS
    type RawRow = {
      category_id: string | null;
      available_quantity: number;
      quantity_on_hand: number;
      quantity_reserved: number;
      min_threshold: number;
      is_active: boolean;
      category: { name: string } | null;
    };

    const grouped: Record<string, InventoryByCategoryRow> = {};

    for (const row of (data || []) as unknown as RawRow[]) {
      const cat = row.category_id ?? '__uncategorized__';
      const catName = row.category?.name ?? 'Uncategorized';
      if (!grouped[cat]) {
        grouped[cat] = {
          category_name: catName,
          component_count: 0,
          total_physical: 0,
          total_available: 0,
          total_reserved: 0,
          low_stock_count: 0,
        };
      }
      grouped[cat].component_count += 1;
      grouped[cat].total_physical += row.quantity_on_hand;
      grouped[cat].total_available += row.available_quantity;
      grouped[cat].total_reserved += row.quantity_reserved;
      if (row.available_quantity > 0 && row.available_quantity <= row.min_threshold) {
        grouped[cat].low_stock_count += 1;
      }
    }

    return Object.values(grouped).sort((a, b) =>
      a.category_name.localeCompare(b.category_name)
    );
  },

  /**
   * Components that are at or below their min_threshold (low stock).
   * Returns at most 200 rows to prevent unbounded queries.
   */
  async fetchLowStockComponents(allRows = false): Promise<LowStockReportRow[]> {
    if (!isSupabaseConfigured) return [];

    const query = supabase
      .from('components')
      .select(
        `
        id, sku, name,
        available_quantity,
        quantity_on_hand,
        quantity_reserved,
        min_threshold,
        category:categories(name)
      `
      )
      .eq('is_active', true)
      .gt('min_threshold', 0)
      .order('available_quantity', { ascending: true })
      .order('id');
    const data = await readReportRows((from, to) => query.range(from, to), allRows ? Infinity : 200);

    type RawRow = {
      id: string;
      sku: string;
      name: string;
      available_quantity: number;
      quantity_on_hand: number;
      quantity_reserved: number;
      min_threshold: number;
      category: { name: string } | null;
    };

    return ((data || []) as unknown as RawRow[])
      .filter((r) => r.available_quantity <= r.min_threshold)
      .map((r) => ({
        id: r.id,
        sku: r.sku,
        name: r.name,
        category_name: r.category?.name ?? null,
        available_quantity: r.available_quantity,
        min_threshold: r.min_threshold,
        total_physical: r.quantity_on_hand,
        reserved: r.quantity_reserved,
      }));
  },

  /**
   * Inventory transaction history with optional date range and type filters.
   * Limited to 500 rows per query; sorted newest-first.
   */
  async fetchTransactionHistory(
    options: {
      dateRange?: ReportDateRange;
      transactionType?: TransactionType | 'all';
      limit?: number;
      allRows?: boolean;
    } = {}
  ): Promise<TransactionReportRow[]> {
    if (!isSupabaseConfigured) return [];

    const limit = Math.min(options.limit ?? 200, 500);

    let query = supabase
      .from('inventory_transactions')
      .select(
        `
        id,
        transaction_number,
        transaction_type,
        quantity,
        previous_quantity,
        new_quantity,
        notes,
        created_at,
        component:components(sku, name),
        performer:profiles!inventory_transactions_performed_by_fkey(full_name)
      `
      )
      .order('created_at', { ascending: false })
      .order('id');

    if (options.transactionType && options.transactionType !== 'all') {
      query = query.eq('transaction_type', options.transactionType);
    }

    if (options.dateRange) {
      query = query
        .gte('created_at', options.dateRange.from + 'T00:00:00.000Z')
        .lt('created_at', new Date(Date.parse(options.dateRange.to) + 86400000).toISOString());
    }

    const data = await readReportRows((from, to) => query.range(from, to), options.allRows ? Infinity : limit);

    type RawTx = {
      id: string;
      transaction_number: string;
      transaction_type: TransactionType;
      quantity: number;
      previous_quantity: number;
      new_quantity: number;
      notes: string | null;
      created_at: string;
      component: { sku: string; name: string } | null;
      performer: { full_name: string } | null;
    };

    return ((data || []) as unknown as RawTx[]).map((t) => ({
      id: t.id,
      transaction_number: t.transaction_number,
      component_name: t.component?.name ?? 'Unknown',
      component_sku: t.component?.sku ?? '—',
      transaction_type: t.transaction_type,
      quantity: t.quantity,
      previous_quantity: t.previous_quantity,
      new_quantity: t.new_quantity,
      performed_by_name: t.performer?.full_name ?? null,
      notes: t.notes,
      created_at: t.created_at,
    }));
  },

  /**
   * Audit log history with optional date range, action, and table filters.
   * Restricted to admin/lab_assistant via RLS.
   * Limited to 300 rows per query.
   */
  async fetchAuditLogs(
    options: {
      dateRange?: ReportDateRange;
      action?: string;
      tableName?: string;
      limit?: number;
      allRows?: boolean;
    } = {}
  ): Promise<AuditLogRow[]> {
    if (!isSupabaseConfigured) return [];

    const limit = Math.min(options.limit ?? 200, 300);

    let query = supabase
      .from('audit_logs')
      .select(
        `
        id, table_name, record_id, action, performed_by,
        old_data, new_data, created_at,
        performer:profiles!audit_logs_performed_by_fkey(full_name)
      `
      )
      .order('created_at', { ascending: false })
      .order('id');

    if (options.tableName && options.tableName !== 'all') {
      query = query.eq('table_name', options.tableName);
    }

    if (options.action && options.action !== 'all') {
      query = query.eq('action', options.action);
    }

    if (options.dateRange) {
      query = query
        .gte('created_at', options.dateRange.from + 'T00:00:00.000Z')
        .lt('created_at', new Date(Date.parse(options.dateRange.to) + 86400000).toISOString());
    }

    const data = await readReportRows((from, to) => query.range(from, to), options.allRows ? Infinity : limit);

    type RawLog = {
      id: string;
      table_name: string;
      record_id: string;
      action: string;
      performed_by: string | null;
      old_data: Record<string, unknown> | null;
      new_data: Record<string, unknown> | null;
      created_at: string;
      performer: { full_name: string } | null;
    };

    return ((data || []) as unknown as RawLog[]).map((l) => ({
      id: l.id,
      table_name: l.table_name,
      record_id: l.record_id,
      action: l.action,
      performed_by: l.performed_by,
      performed_by_name: l.performer?.full_name ?? null,
      old_data: l.old_data,
      new_data: l.new_data,
      created_at: l.created_at,
    }));
  },

  /**
   * Borrowing requests report with joined requester details and item summary.
   * Supports status filter and date range.
   */
  async fetchBorrowingReport(
    options: {
      status?: string;
      dateRange?: ReportDateRange;
      limit?: number;
      allRows?: boolean;
    } = {}
  ): Promise<BorrowingReportRow[]> {
    if (!isSupabaseConfigured) return [];

    const limit = Math.min(options.limit ?? 200, 500);

    let query = supabase
      .from('borrow_requests')
      .select(
        `
        id, request_number, status, purpose,
        expected_return_date, actual_return_date, created_at,
        requester:profiles!borrow_requests_user_id_fkey(full_name, email),
        items:borrow_request_items(
          quantity_requested, quantity_issued, quantity_consumed, quantity_returned,
          component:components(name, sku)
        )
      `
      )
      .order('created_at', { ascending: false })
      .order('id');

    if (options.status && options.status !== 'all') {
      query = query.eq('status', options.status);
    }

    if (options.dateRange) {
      query = query
        .gte('created_at', options.dateRange.from + 'T00:00:00.000Z')
        .lt('created_at', new Date(Date.parse(options.dateRange.to) + 86400000).toISOString());
    }

    const data = await readReportRows((from, to) => query.range(from, to), options.allRows ? Infinity : limit);

    type RawItem = {
      quantity_consumed: number;
      quantity_requested: number;
      quantity_issued: number;
      quantity_returned: number;
      component: { name: string; sku: string } | null;
    };

    type RawReq = {
      id: string;
      request_number: string;
      status: string;
      purpose: string;
      expected_return_date: string | null;
      actual_return_date: string | null;
      created_at: string;
      requester: { full_name: string; email: string } | null;
      items: RawItem[];
    };

    return ((data || []) as unknown as RawReq[]).map((r) => {
      const summary = r.items
        .map(
          (i) =>
            `${i.component?.name ?? 'Unknown'} (${i.quantity_requested} req` +
            (i.quantity_issued ? `, ${i.quantity_issued} issued` : '') +
            (i.quantity_consumed ? `, ${i.quantity_consumed} consumed` : '') +
            (i.quantity_returned ? `, ${i.quantity_returned} returned` : '') +
            ')'
        )
        .join('; ');

      return {
        id: r.id,
        request_number: r.request_number,
        requester_name: r.requester?.full_name ?? '—',
        requester_email: r.requester?.email ?? '—',
        status: r.status,
        purpose: r.purpose,
        expected_return_date: r.expected_return_date,
        actual_return_date: r.actual_return_date,
        created_at: r.created_at,
        component_summary: summary || '—',
      };
    });
  },
};

// ─── CSV Export Utilities ─────────────────────────────────────────────────────

/**
 * Escape and sanitize a CSV field value.
 * Protects against CSV formula injection (CWE-1236) by prepending a single quote
 * if a string value begins with formula triggers (=, +, -, @, \t, \r) unless
 * it represents a standard numeric value.
 */
function csvEscape(val: unknown): string {
  if (val == null) return '';
  let s = String(val);
  if (
    typeof val === 'string' &&
    /^[=+\-@\t\r]/.test(s) &&
    (s.startsWith('=') || s.startsWith('@') || isNaN(Number(s)))
  ) {
    s = `'${s}`;
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/** Convert an array of objects to a CSV string */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const first = rows[0] as Record<string, unknown>;
  const headers = Object.keys(first);
  const lines = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => csvEscape(row[h])).join(',')),
  ];
  return lines.join('\n');
}

/** Trigger a browser file download for a CSV string */
export function downloadCsv(csvString: string, filename: string): void {
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default reportsService;
