export * from './database.types';

export type ComponentStockStatus =
  | 'available'
  | 'low_stock'
  | 'out_of_stock'
  | 'discontinued';

export type BorrowRequestStatus =
  | 'pending'
  | 'approved'
  | 'issued'
  | 'returned'
  | 'partially_returned'
  | 'rejected'
  | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  student_or_staff_id: string | null;
  role: 'admin' | 'lab_assistant' | 'faculty' | 'student';
  department: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'lab_assistant' | 'faculty' | 'student';
  department: string | null;
  student_id: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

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
