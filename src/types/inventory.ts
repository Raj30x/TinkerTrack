import type { Database } from './database.types';

export type ComponentStockStatus =
  | 'available'
  | 'low_stock'
  | 'out_of_stock'
  | 'discontinued';

export type ComponentRow = Database['public']['Tables']['components']['Row'];
export type ComponentInsert = Database['public']['Tables']['components']['Insert'];
export type ComponentUpdate = Database['public']['Tables']['components']['Update'];

export type CategoryRow = Database['public']['Tables']['categories']['Row'];
export type StorageLocationRow = Database['public']['Tables']['storage_locations']['Row'];
export type InventoryTransactionRow = Database['public']['Tables']['inventory_transactions']['Row'];

export interface ComponentWithRelations extends ComponentRow {
  category?: Pick<CategoryRow, 'id' | 'name' | 'slug'> | null;
  storage_location_rel?: Pick<StorageLocationRow, 'id' | 'lab_name' | 'cabinet' | 'shelf' | 'bin' | 'description'> | null;
}

/**
 * Calculates standardized component stock status.
 *
 * Rules:
 * - 'discontinued': Component deactivated (is_active = false)
 * - 'out_of_stock': Physical stock <= 0 or available stock <= 0
 * - 'low_stock': Physical stock <= min_threshold or available stock <= min_threshold
 * - 'available': Active, in-stock, and exceeding minimum threshold
 */
export function calculateComponentStockStatus(
  component: Pick<ComponentRow, 'is_active' | 'quantity_on_hand' | 'available_quantity' | 'min_threshold'>
): ComponentStockStatus {
  if (!component.is_active) {
    return 'discontinued';
  }
  if (component.quantity_on_hand <= 0 || component.available_quantity <= 0) {
    return 'out_of_stock';
  }
  if (
    component.quantity_on_hand <= component.min_threshold ||
    component.available_quantity <= component.min_threshold
  ) {
    return 'low_stock';
  }
  return 'available';
}

export interface InventoryFilterParams {
  activeOnly?: boolean;
  search?: string;
  categoryId?: string;
  availability?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'inactive';
  lowStockOnly?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: 'name' | 'sku' | 'quantity_on_hand' | 'available_quantity' | 'created_at';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StockReceiptInput {
  componentId: string;
  quantity: number;
  reference?: string;
  notes?: string;
}

export interface StockAdjustmentInput {
  componentId: string;
  adjustmentQuantity: number;
  reason: string;
  notes?: string;
  transactionType?: 'audit_adjustment' | 'stock_in' | 'stock_out' | 'damaged_loss';
}

export interface InventorySummaryMetrics {
  totalComponents: number;
  activeComponents: number;
  totalQuantityOnHand: number;
  totalQuantityReserved: number;
  totalAvailableQuantity: number;
  lowStockCount: number;
  outOfStockCount: number;
}
