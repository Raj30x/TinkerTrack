export * from './database.types';
export * from './inventory';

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
  role: 'admin' | 'lab_assistant' | 'faculty' | 'student' | 'member';
  department: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'lab_assistant' | 'faculty' | 'student' | 'member';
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

export interface AccessRequest {
  id: string;
  full_name: string;
  email: string;
  requested_role: 'faculty' | 'lab_assistant';
  department: string | null;
  staff_or_employee_id: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}
