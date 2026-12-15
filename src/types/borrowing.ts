/**
 * Borrowing Domain Types — Phase 6
 *
 * Canonical types for borrow requests, items, and workflow operations.
 * Derived from database.types.ts Row definitions.
 */
import { campusDay } from '@/lib/loanDates';
import type { Database, BorrowStatus } from './database.types';

export type { BorrowStatus };

// ─── Raw DB Row Types ─────────────────────────────────────────────────────────

export type BorrowRequestRow = Database['public']['Tables']['borrow_requests']['Row'];
export type BorrowRequestInsert = Database['public']['Tables']['borrow_requests']['Insert'];
export type BorrowRequestItemRow = Database['public']['Tables']['borrow_request_items']['Row'];
export type BorrowRequestItemInsert = Database['public']['Tables']['borrow_request_items']['Insert'];

// ─── Enriched / Joined Types ──────────────────────────────────────────────────

/** Lightweight component reference attached to a borrow item */
export interface BorrowItemComponent {
  id: string;
  sku: string;
  name: string;
  unit_of_measurement: string;
  available_quantity: number;
  quantity_on_hand: number;
  quantity_reserved: number;
  is_active: boolean;
}

/** A borrow request line item with its component info joined */
export interface BorrowRequestItemWithComponent extends BorrowRequestItemRow {
  component: BorrowItemComponent | null;
}

/** Minimal requester profile attached to a borrow request */
export interface BorrowRequesterProfile {
  id: string;
  full_name: string;
  email: string;
  role: string;
  student_or_staff_id: string | null;
  department: string | null;
}

/** Staff reviewer / approver profile reference */
export interface BorrowReviewerProfile {
  id: string;
  full_name: string;
  role: string;
}

/**
 * Full borrow request with joined items and profiles.
 * Used in detail dialogs and staff review views.
 */
export interface BorrowRequestWithDetails extends BorrowRequestRow {
  items: BorrowRequestItemWithComponent[];
  requester: BorrowRequesterProfile | Pick<BorrowRequesterProfile, 'full_name' | 'student_or_staff_id'> | null;
  reviewer: BorrowReviewerProfile | null;
}

// ─── Filter / Query Params ────────────────────────────────────────────────────

export type BorrowRequestStatusFilter =
  | 'on_loan'
  | 'due_today'
  | 'overdue'
  | 'all'
  | 'pending'
  | 'approved'
  | 'fulfilled'
  | 'issued'
  | 'partially_returned'
  | 'returned'
  | 'rejected'
  | 'cancelled';

export interface BorrowRequestFilterParams {
  statusFilter?: BorrowRequestStatusFilter;
  borrowerSearch?: string;
  userId?: string;         // restrict to a specific user (student own view)
  page?: number;
  pageSize?: number;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedBorrowRequests {
  data: BorrowRequestWithDetails[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ─── Operation Inputs ─────────────────────────────────────────────────────────

export interface CreateBorrowRequestInput {
  purpose: string;
  project_name?: string | null;
  course_code?: string | null;
  expected_return_date: string | null;  // ISO date string
  notes?: string | null;
  items: Array<{
    component_id: string;
    quantity_requested: number;
  }>;
}

export interface ApproveRequestInput {
  request_id: string;
  notes?: string | null;
}

export interface RejectRequestInput {
  request_id: string;
  reason: string;
}

export interface IssueRequestInput {
  request_id: string;
  notes?: string | null;
}

export interface ReturnRequestInput {
  request_id: string;
  notes?: string | null;
}

export interface PartialReturnInput {
  request_id: string;
  item_id: string;
  return_qty: number;
  notes?: string | null;
}

// ─── Workflow Helpers ─────────────────────────────────────────────────────────

/**
 * Defines valid forward transitions from each status.
 * Used to enforce consistent state machine logic on the frontend.
 */
export const BORROW_STATUS_TRANSITIONS: Record<BorrowStatus, BorrowStatus[]> = {
  pending:            ['approved', 'rejected', 'cancelled'],
  approved:           ['fulfilled', 'issued', 'rejected', 'cancelled'],
  issued:             ['returned', 'partially_returned'],
  partially_returned: ['returned'],
  fulfilled:          [],
  returned:           [],
  rejected:           [],
  cancelled:          [],
};

/** Returns true if the transition from `from` → `to` is valid */
export function isValidStatusTransition(from: BorrowStatus, to: BorrowStatus): boolean {
  return BORROW_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Returns true when a request has any outstanding (un-returned) items */
export function hasOutstandingItems(request: BorrowRequestWithDetails): boolean {
  return request.items.some(
    (item) => item.quantity_issued > item.quantity_returned
  );
}

/** Returns true when all items in a request have been returned */
export function isFullyReturned(request: BorrowRequestWithDetails): boolean {
  return (
    request.items.length > 0 &&
    request.items.every((item) => item.quantity_returned >= item.quantity_issued)
  );
}

/**
 * Calculates whether a borrow request is overdue.
 * A request is overdue if it's in an active state (approved, issued,
 * or partially_returned) and its required_date is in the past.
 */
export function isBorrowRequestOverdue(request: BorrowRequestRow): boolean {
  const activeStatuses: BorrowStatus[] = ['approved', 'issued', 'partially_returned'];
  if (!activeStatuses.includes(request.status)) return false;
  const returnDate = request.required_date ?? request.expected_return_date;
  if (!returnDate) return false;
  const deadline = campusDay(returnDate);
  return !!deadline && deadline < campusDay();
}

/** Returns the count of outstanding (un-returned) units across all items */
export function outstandingUnitCount(request: BorrowRequestWithDetails): number {
  return request.items.reduce(
    (sum, item) => sum + Math.max(0, item.quantity_issued - item.quantity_returned),
    0
  );
}

/** Human-readable label for each borrow status */
export const BORROW_STATUS_LABELS: Record<BorrowStatus, string> = {
  pending:            'Pending Review',
  approved:           'Approved',
  fulfilled:          'Fulfilled',
  issued:             'Issued / On Loan',
  partially_returned: 'Partially Returned',
  returned:           'Returned',
  rejected:           'Rejected',
  cancelled:          'Cancelled',
};
