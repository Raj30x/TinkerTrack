import type {
  UserRole,
  ComponentStockStatus,
  BorrowRequestStatus,
  TransactionType,
  Database,
} from './database';

export type UserProfile = Database['public']['Tables']['user_profiles']['Row'];
export type Category = Database['public']['Tables']['categories']['Row'];
export type StorageLocation = Database['public']['Tables']['storage_locations']['Row'];
export type ComponentRow = Database['public']['Tables']['components']['Row'];
export type BorrowRequestRow = Database['public']['Tables']['borrow_requests']['Row'];
export type BorrowRequestItemRow = Database['public']['Tables']['borrow_request_items']['Row'];
export type InventoryTransactionRow = Database['public']['Tables']['inventory_transactions']['Row'];
export type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

/**
 * Enhanced Component with joined Category and Storage Location
 */
export interface ComponentWithRelations extends ComponentRow {
  category?: Category | null;
  storage_location?: StorageLocation | null;
  status: ComponentStockStatus;
}

/**
 * Enhanced Borrow Request with student details and requested items
 */
export interface BorrowRequestWithDetails extends BorrowRequestRow {
  student?: Pick<UserProfile, 'id' | 'full_name' | 'email' | 'student_id' | 'department'> | null;
  approver?: Pick<UserProfile, 'id' | 'full_name' | 'email'> | null;
  items: Array<
    BorrowRequestItemRow & {
      component: Pick<ComponentRow, 'id' | 'sku' | 'name' | 'available_quantity' | 'package_type'>;
    }
  >;
}

/**
 * Enhanced Transaction with component and user info
 */
export interface InventoryTransactionWithDetails extends InventoryTransactionRow {
  component?: Pick<ComponentRow, 'id' | 'sku' | 'name'> | null;
  performer?: Pick<UserProfile, 'id' | 'full_name' | 'email' | 'role'> | null;
}

/**
 * Inventory Overview / Dashboard Metrics
 */
export interface LabInventoryMetrics {
  totalComponents: number;
  totalUniqueSKUs: number;
  lowStockCount: number;
  outOfStockCount: number;
  activeBorrowRequests: number;
  pendingApprovalCount: number;
  overdueReturnsCount: number;
  totalTransactionsToday: number;
}

/**
 * Filter and search criteria for Components
 */
export interface ComponentFilters {
  search?: string;
  categoryId?: string;
  locationId?: string;
  status?: ComponentStockStatus | 'all';
  sortBy?: 'name' | 'sku' | 'available_quantity' | 'created_at';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

/**
 * Filter criteria for Requests
 */
export interface RequestFilters {
  search?: string;
  status?: BorrowRequestStatus | 'all';
  studentId?: string;
  sortBy?: 'requested_at' | 'expected_return_date' | 'request_number';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export type { UserRole, ComponentStockStatus, BorrowRequestStatus, TransactionType };
