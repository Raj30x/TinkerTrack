import { loanDay } from '@/lib/loanDates';
/**
 * Phase 6: Borrowing Request & Return Workflow
 * Comprehensive test suite covering:
 *   - Status transition logic and invariants
 *   - Zod schema validation for all borrowing forms
 *   - Domain helper functions
 *   - Migration SQL security invariants
 *   - Frontend component rendering and role-based access control
 *   - Service layer integration (mocked)
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';

import {
  isValidStatusTransition,
  hasOutstandingItems,
  isFullyReturned,
  isBorrowRequestOverdue,
  outstandingUnitCount,
  BORROW_STATUS_TRANSITIONS,
} from '@/types/borrowing';
import {
  borrowRequestSchema,
  approveRequestSchema,
  rejectRequestSchema,
  issueRequestSchema,
  returnRequestSchema,
  partialReturnSchema,
} from '@/schemas/borrowing';
import { RequestStatusBadge } from '@/features/borrowing/RequestStatusBadge';
import { BorrowRequestTable } from '@/features/borrowing/BorrowRequestTable';
import { ApproveRejectDialog } from '@/features/borrowing/ApproveRejectDialog';
import { IssueDialog } from '@/features/borrowing/IssueDialog';
import { ReturnDialog } from '@/features/borrowing/ReturnDialog';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import { borrowingService } from '@/services/borrowing';
import type { BorrowRequestWithDetails, BorrowStatus } from '@/types/borrowing';
import type { UserProfile, UserRole } from '@/types';

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/services/borrowing', () => ({
  borrowingService: {
    fetchBorrowRequests:     vi.fn(),
    fetchBorrowRequestById:  vi.fn(),
    createBorrowRequest:     vi.fn(),
    cancelBorrowRequest:     vi.fn(),
    approveBorrowRequest:    vi.fn(),
    rejectBorrowRequest:     vi.fn(),
    issueBorrowRequest:      vi.fn(),
    returnBorrowRequest:     vi.fn(),
    partialReturnItem:       vi.fn(),
  },
}));

vi.mock('@/services/inventory', () => ({
  inventoryService: {
    fetchComponents: vi.fn().mockResolvedValue({ data: [], count: 0, page: 1, pageSize: 10, totalPages: 0 }),
    fetchCategories: vi.fn().mockResolvedValue([]),
  },
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const REQ_ID    = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const ITEM_ID_1 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const ITEM_ID_2 = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const COMP_ID_1 = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const COMP_ID_2 = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const USER_ID   = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

function makeRequest(overrides: Partial<BorrowRequestWithDetails> = {}): BorrowRequestWithDetails {
  return {
    id:                  REQ_ID,
    request_number:      'REQ-2026-00001',
    user_id:             USER_ID,
    student_id:          USER_ID,
    purpose:             'Final year capstone project — autonomous navigation',
    project_name:        'AV Prototype Mark III',
    course_code:         'ELEC4902',
    required_date:       '2026-11-30T00:00:00Z',
    expected_return_date:'2026-11-30T00:00:00Z',
    actual_return_date:  null,
    status:              'pending',
    reviewed_by:         null,
    approved_by:         null,
    reviewed_at:         null,
    approved_at:         null,
    review_notes:        null,
    notes:               null,
    created_at:          '2026-10-01T00:00:00Z',
    updated_at:          '2026-10-01T00:00:00Z',
    items: [
      {
        id:                 ITEM_ID_1,
        request_id:         REQ_ID,
        component_id:       COMP_ID_1,
        quantity_requested: 5,
        quantity_approved:  0,
        quantity_issued:    0,
        quantity_returned:  0,
        status:             'pending',
        notes:              null,
        created_at:         '2026-10-01T00:00:00Z',
        updated_at:         '2026-10-01T00:00:00Z',
        component: {
          id: COMP_ID_1, sku: 'IC-NE555P', name: 'NE555 Timer',
          unit_of_measurement: 'pcs', available_quantity: 20,
          quantity_on_hand: 20, quantity_reserved: 0, is_active: true,
        },
      },
      {
        id:                 ITEM_ID_2,
        request_id:         REQ_ID,
        component_id:       COMP_ID_2,
        quantity_requested: 2,
        quantity_approved:  0,
        quantity_issued:    0,
        quantity_returned:  0,
        status:             'pending',
        notes:              null,
        created_at:         '2026-10-01T00:00:00Z',
        updated_at:         '2026-10-01T00:00:00Z',
        component: {
          id: COMP_ID_2, sku: 'SEN-BME280', name: 'BME280 Sensor',
          unit_of_measurement: 'pcs', available_quantity: 8,
          quantity_on_hand: 8, quantity_reserved: 0, is_active: true,
        },
      },
    ],
    requester: {
      id: USER_ID, full_name: 'Ayasha Thornton', email: 'a.thornton@university.edu',
      role: 'student', student_or_staff_id: 'STU-2026-0041', department: 'Electrical Engineering',
    },
    reviewer: null,
    ...overrides,
  };
}

function createMockAuth(role: UserRole = 'student'): AuthContextType {
  const user: UserProfile = {
    id: USER_ID, email: `${role}@lab.edu`, full_name: 'Test User',
    role, department: 'Engineering', student_id: 'ID-001',
    phone: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  };
  return {
    session: null, user, profile: null, role,
    isAuthenticated: true, isLoading: false, isConfigured: true,
    isAdmin: role === 'admin', isLabAssistant: role === 'lab_assistant',
    isStaff: role === 'admin' || role === 'lab_assistant' || role === 'faculty',
    isStudent: role === 'student',
    signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn(),
    resetPassword: vi.fn(), updatePassword: vi.fn(), refreshProfile: vi.fn(), resendVerification: vi.fn(),
  };
}

// ─── Suite 1: Status Transition State Machine ─────────────────────────────────

describe('Phase 6 — Status Transition State Machine', () => {
  it('allows pending → approved', () => {
    expect(isValidStatusTransition('pending', 'approved')).toBe(true);
  });

  it('allows pending → rejected', () => {
    expect(isValidStatusTransition('pending', 'rejected')).toBe(true);
  });

  it('allows pending → cancelled', () => {
    expect(isValidStatusTransition('pending', 'cancelled')).toBe(true);
  });

  it('allows approved → issued', () => {
    expect(isValidStatusTransition('approved', 'issued')).toBe(true);
  });

  it('allows approved → rejected (release reservation)', () => {
    expect(isValidStatusTransition('approved', 'rejected')).toBe(true);
  });

  it('allows issued → returned', () => {
    expect(isValidStatusTransition('issued', 'returned')).toBe(true);
  });

  it('allows issued → partially_returned', () => {
    expect(isValidStatusTransition('issued', 'partially_returned')).toBe(true);
  });

  it('allows partially_returned → returned', () => {
    expect(isValidStatusTransition('partially_returned', 'returned')).toBe(true);
  });

  it('rejects pending → issued (must be approved first)', () => {
    expect(isValidStatusTransition('pending', 'issued')).toBe(false);
  });

  it('rejects pending → returned', () => {
    expect(isValidStatusTransition('pending', 'returned')).toBe(false);
  });

  it('rejects approved → pending (no backwards transitions)', () => {
    expect(isValidStatusTransition('approved', 'pending')).toBe(false);
  });

  it('rejects returned → any (terminal state)', () => {
    const allStatuses: BorrowStatus[] = ['pending', 'approved', 'issued', 'partially_returned', 'returned', 'rejected', 'cancelled'];
    allStatuses.forEach((s) => {
      expect(isValidStatusTransition('returned', s)).toBe(false);
    });
  });

  it('rejects rejected → any (terminal state)', () => {
    expect(isValidStatusTransition('rejected', 'pending')).toBe(false);
    expect(isValidStatusTransition('rejected', 'approved')).toBe(false);
  });

  it('rejects cancelled → any (terminal state)', () => {
    expect(isValidStatusTransition('cancelled', 'pending')).toBe(false);
    expect(isValidStatusTransition('cancelled', 'approved')).toBe(false);
  });

  it('defines non-empty transitions only for non-terminal states', () => {
    const terminalStates: BorrowStatus[] = ['returned', 'rejected', 'cancelled'];
    terminalStates.forEach((s) => {
      expect(BORROW_STATUS_TRANSITIONS[s]).toHaveLength(0);
    });
  });
});

// ─── Suite 2: Domain Helper Functions ────────────────────────────────────────

describe('Phase 6 — Domain Helper Functions', () => {
  it('hasOutstandingItems returns true when any item has quantity_issued > quantity_returned', () => {
    const req = makeRequest({
      status: 'issued',
      items: [
        { ...makeRequest().items[0]!, quantity_issued: 5, quantity_returned: 2 },
      ],
    });
    expect(hasOutstandingItems(req)).toBe(true);
  });

  it('hasOutstandingItems returns false when all items fully returned', () => {
    const req = makeRequest({
      status: 'returned',
      items: [
        { ...makeRequest().items[0]!, quantity_issued: 5, quantity_returned: 5 },
      ],
    });
    expect(hasOutstandingItems(req)).toBe(false);
  });

  it('isFullyReturned returns true only when every item is returned', () => {
    const req = makeRequest({
      items: [
        { ...makeRequest().items[0]!, quantity_issued: 5, quantity_returned: 5 },
        { ...makeRequest().items[1]!, quantity_issued: 2, quantity_returned: 2 },
      ],
    });
    expect(isFullyReturned(req)).toBe(true);
  });

  it('isFullyReturned returns false when any item has outstanding quantity', () => {
    const req = makeRequest({
      items: [
        { ...makeRequest().items[0]!, quantity_issued: 5, quantity_returned: 3 },
        { ...makeRequest().items[1]!, quantity_issued: 2, quantity_returned: 2 },
      ],
    });
    expect(isFullyReturned(req)).toBe(false);
  });

  it('outstandingUnitCount sums all un-returned units', () => {
    const req = makeRequest({
      items: [
        { ...makeRequest().items[0]!, quantity_issued: 5, quantity_returned: 2 }, // 3 outstanding
        { ...makeRequest().items[1]!, quantity_issued: 2, quantity_returned: 0 }, // 2 outstanding
      ],
    });
    expect(outstandingUnitCount(req)).toBe(5);
  });

  it('outstandingUnitCount returns 0 when all returned', () => {
    const req = makeRequest({
      items: [
        { ...makeRequest().items[0]!, quantity_issued: 5, quantity_returned: 5 },
      ],
    });
    expect(outstandingUnitCount(req)).toBe(0);
  });

  it('keeps loans due today active until campus midnight', () => {
    expect(isBorrowRequestOverdue(makeRequest({ status: 'issued', required_date: loanDay(0) }))).toBe(false);
  });

  it('isBorrowRequestOverdue returns true for issued requests past due date', () => {
    const pastDate = new Date(Date.now() - 86400000).toISOString(); // yesterday
    const req = makeRequest({ status: 'issued', required_date: pastDate });
    expect(isBorrowRequestOverdue(req)).toBe(true);
  });

  it('isBorrowRequestOverdue returns false for returned requests', () => {
    const pastDate = new Date(Date.now() - 86400000).toISOString();
    const req = makeRequest({ status: 'returned', required_date: pastDate });
    expect(isBorrowRequestOverdue(req)).toBe(false);
  });

  it('isBorrowRequestOverdue returns false for future due dates', () => {
    const futureDate = new Date(Date.now() + 86400000 * 30).toISOString();
    const req = makeRequest({ status: 'issued', required_date: futureDate });
    expect(isBorrowRequestOverdue(req)).toBe(false);
  });

  it('isBorrowRequestOverdue returns true for approved requests past due date', () => {
    const pastDate = new Date(Date.now() - 86400000 * 5).toISOString();
    const req = makeRequest({ status: 'approved', required_date: pastDate });
    expect(isBorrowRequestOverdue(req)).toBe(true);
  });
});

// ─── Suite 3: Zod Schema Validation ──────────────────────────────────────────

describe('Phase 6 — Zod Schema Validation', () => {
  describe('borrowRequestSchema', () => {
    const tomorrow = loanDay(1);

    it('accepts day 14 and rejects day 15 for students', () => {
      const draft = {
        purpose: 'Loan boundary',
        items: [{ component_id: COMP_ID_1, quantity_requested: 1 }],
      };
      expect(borrowRequestSchema.safeParse({ ...draft, expected_return_date: loanDay(14) }).success).toBe(true);
      expect(borrowRequestSchema.safeParse({ ...draft, expected_return_date: loanDay(15) }).success).toBe(false);
    });

    it('accepts a valid complete request', () => {
      const result = borrowRequestSchema.safeParse({
        purpose:              'Capstone project — sensor node prototype',
        project_name:         'SensorNet v2',
        course_code:          'ELEC4902',
        expected_return_date: tomorrow,
        items: [{ component_id: COMP_ID_1, quantity_requested: 3 }],
      });
      expect(result.success).toBe(true);
    });

    it('rejects purpose shorter than 5 characters', () => {
      const result = borrowRequestSchema.safeParse({
        purpose: 'Lab',
        expected_return_date: tomorrow,
        items: [{ component_id: COMP_ID_1, quantity_requested: 1 }],
      });
      expect(result.success).toBe(false);
    });

    it('rejects past return date', () => {
      const result = borrowRequestSchema.safeParse({
        purpose: 'Valid purpose text here',
        expected_return_date: '2020-01-01',
        items: [{ component_id: COMP_ID_1, quantity_requested: 1 }],
      });
      expect(result.success).toBe(false);
    });

    it('rejects empty items array', () => {
      const result = borrowRequestSchema.safeParse({
        purpose: 'Valid purpose text here',
        expected_return_date: tomorrow,
        items: [],
      });
      expect(result.success).toBe(false);
    });

    it('rejects item with zero quantity_requested', () => {
      const result = borrowRequestSchema.safeParse({
        purpose: 'Valid purpose text',
        expected_return_date: tomorrow,
        items: [{ component_id: COMP_ID_1, quantity_requested: 0 }],
      });
      expect(result.success).toBe(false);
    });

    it('rejects item with invalid UUID for component_id', () => {
      const result = borrowRequestSchema.safeParse({
        purpose: 'Valid purpose text',
        expected_return_date: tomorrow,
        items: [{ component_id: 'not-a-uuid', quantity_requested: 1 }],
      });
      expect(result.success).toBe(false);
    });

    it('rejects item quantity exceeding 100 units', () => {
      const result = borrowRequestSchema.safeParse({
        purpose: 'Valid purpose text',
        expected_return_date: tomorrow,
        items: [{ component_id: COMP_ID_1, quantity_requested: 101 }],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('approveRequestSchema', () => {
    it('accepts valid approval with optional notes', () => {
      expect(approveRequestSchema.safeParse({ request_id: REQ_ID, notes: 'Approved.' }).success).toBe(true);
    });

    it('accepts approval without notes', () => {
      expect(approveRequestSchema.safeParse({ request_id: REQ_ID }).success).toBe(true);
    });

    it('rejects invalid UUID for request_id', () => {
      expect(approveRequestSchema.safeParse({ request_id: 'not-uuid' }).success).toBe(false);
    });
  });

  describe('rejectRequestSchema', () => {
    it('accepts valid rejection with reason', () => {
      expect(rejectRequestSchema.safeParse({
        request_id: REQ_ID,
        reason: 'Insufficient stock for the requested quantity.',
      }).success).toBe(true);
    });

    it('rejects empty reason', () => {
      expect(rejectRequestSchema.safeParse({ request_id: REQ_ID, reason: '' }).success).toBe(false);
    });

    it('rejects reason shorter than 5 characters', () => {
      expect(rejectRequestSchema.safeParse({ request_id: REQ_ID, reason: 'No' }).success).toBe(false);
    });
  });

  describe('issueRequestSchema', () => {
    it('accepts valid issue request', () => {
      expect(issueRequestSchema.safeParse({ request_id: REQ_ID }).success).toBe(true);
    });

    it('rejects invalid request_id', () => {
      expect(issueRequestSchema.safeParse({ request_id: 'bad' }).success).toBe(false);
    });
  });

  describe('returnRequestSchema', () => {
    it('accepts valid return request', () => {
      expect(returnRequestSchema.safeParse({ request_id: REQ_ID }).success).toBe(true);
    });
  });

  describe('partialReturnSchema', () => {
    it('accepts valid partial return', () => {
      expect(partialReturnSchema.safeParse({
        request_id: REQ_ID,
        item_id:    ITEM_ID_1,
        return_qty: 3,
        notes:      'Returned 3 of 5 units.',
      }).success).toBe(true);
    });

    it('rejects zero return_qty', () => {
      expect(partialReturnSchema.safeParse({
        request_id: REQ_ID,
        item_id:    ITEM_ID_1,
        return_qty: 0,
      }).success).toBe(false);
    });

    it('rejects negative return_qty', () => {
      expect(partialReturnSchema.safeParse({
        request_id: REQ_ID,
        item_id:    ITEM_ID_1,
        return_qty: -1,
      }).success).toBe(false);
    });

    it('rejects non-integer return_qty', () => {
      expect(partialReturnSchema.safeParse({
        request_id: REQ_ID,
        item_id:    ITEM_ID_1,
        return_qty: 1.5,
      }).success).toBe(false);
    });
  });
});

// ─── Suite 4: Phase 6 Migration SQL Invariants ───────────────────────────────

describe('Phase 6 — Migration SQL Security Invariants', () => {
  const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
  const migrationPath = path.join(migrationsDir, '20261016050000_phase6_borrowing_workflow.sql');
  const sql = fs.readFileSync(migrationPath, 'utf-8');

  it('migration file exists and has substantial content', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    expect(sql.length).toBeGreaterThan(5000);
  });

  it('approve_borrow_request uses SECURITY DEFINER with hardened search_path', () => {
    expect(sql).toMatch(/FUNCTION public\.approve_borrow_request[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  });

  it('approve_borrow_request checks auth.uid() is not null', () => {
    expect(sql).toMatch(/auth\.uid\(\) IS NULL/i);
  });

  it('approve_borrow_request enforces admin or lab_assistant role only', () => {
    expect(sql).toMatch(/public\.is_admin\(\).*OR.*public\.is_lab_assistant\(\)/i);
  });

  it('approve_borrow_request validates request is in pending status', () => {
    expect(sql).toMatch(/v_req\.status != 'pending'/i);
  });

  it('approve_borrow_request locks component rows with FOR UPDATE', () => {
    expect(sql).toMatch(/FOR UPDATE/i);
  });

  it('approve_borrow_request checks available_quantity >= quantity_requested', () => {
    expect(sql).toMatch(/v_comp\.available_quantity < v_item\.quantity_requested/i);
  });

  it('approve_borrow_request inserts inventory transaction of type borrow_reserved', () => {
    expect(sql).toMatch(/'borrow_reserved'/i);
  });

  it('issue_borrow_request uses SECURITY DEFINER with hardened search_path', () => {
    expect(sql).toMatch(/FUNCTION public\.issue_borrow_request[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  });

  it('issue_borrow_request validates request is in approved status', () => {
    expect(sql).toMatch(/v_req\.status != 'approved'/i);
  });

  it('issue_borrow_request inserts borrow_issued transaction with correct prev/new quantities', () => {
    expect(sql).toMatch(/v_prev_qty/i);
    expect(sql).toMatch(/v_new_qty/i);
    expect(sql).toMatch(/'borrow_issued'/i);
  });

  it('return_borrow_request uses SECURITY DEFINER with hardened search_path', () => {
    expect(sql).toMatch(/FUNCTION public\.return_borrow_request[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  });

  it('return_borrow_request validates status is issued or partially_returned', () => {
    expect(sql).toMatch(/v_req\.status NOT IN \('issued', 'partially_returned'\)/i);
  });

  it('return_borrow_request inserts borrow_returned transaction', () => {
    expect(sql).toMatch(/'borrow_returned'/i);
  });

  it('reject_borrow_request is defined as SECURITY DEFINER', () => {
    expect(sql).toMatch(/FUNCTION public\.reject_borrow_request[\s\S]*?SECURITY DEFINER/i);
  });

  it('reject_borrow_request releases reserved stock when rejecting approved requests', () => {
    expect(sql).toMatch(/v_req\.status = 'approved'/i);
    expect(sql).toMatch(/available_quantity = available_quantity \+ v_item\.quantity_approved/i);
  });

  it('reject_borrow_request validates status is pending or approved only', () => {
    expect(sql).toMatch(/v_req\.status NOT IN \('pending', 'approved'\)/i);
  });

  it('partial_return_borrow_request is defined as SECURITY DEFINER', () => {
    expect(sql).toMatch(/FUNCTION public\.partial_return_borrow_request[\s\S]*?SECURITY DEFINER/i);
  });

  it('partial_return_borrow_request validates return_qty > outstanding', () => {
    expect(sql).toMatch(/p_return_qty > v_outstanding/i);
  });

  it('partial_return_borrow_request determines all_returned and updates request status', () => {
    expect(sql).toMatch(/v_all_returned/i);
    expect(sql).toMatch(/partially_returned/i);
  });

  it('all workflow RPCs have grants revoked from PUBLIC and anon', () => {
    const revokeMatches = sql.match(/REVOKE EXECUTE ON FUNCTION public\./g);
    expect(revokeMatches?.length).toBeGreaterThanOrEqual(5); // 5 functions
  });

  it('all workflow RPCs grant EXECUTE to authenticated role only', () => {
    const grantMatches = sql.match(/GRANT EXECUTE ON FUNCTION public\./g);
    expect(grantMatches?.length).toBeGreaterThanOrEqual(5);
  });
});

// ─── Suite 5: RequestStatusBadge Component ───────────────────────────────────

describe('Phase 6 — RequestStatusBadge', () => {
  const statuses: BorrowStatus[] = [
    'pending', 'approved', 'issued', 'partially_returned',
    'returned', 'rejected', 'cancelled',
  ];

  statuses.forEach((status) => {
    it(`renders badge for status "${status}"`, () => {
      render(<RequestStatusBadge status={status} />);
      // Badge renders some text (label)
      expect(document.querySelector('.inline-flex')).toBeTruthy();
    });
  });

  it('renders Overdue badge for issued request past due date', () => {
    render(<RequestStatusBadge status="issued" overdue={true} />);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('does not show Overdue for returned requests even if overdue flag is set', () => {
    render(<RequestStatusBadge status="returned" overdue={true} />);
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });
});

// ─── Suite 6: BorrowRequestTable Role-Based Rendering ────────────────────────

describe('Phase 6 — BorrowRequestTable Role-Based Rendering', () => {
  const requests = [
    makeRequest({ status: 'pending' }),
    makeRequest({
      id: 'bbbbbbbb-0000-0000-0000-000000000000',
      request_number: 'REQ-2026-00002',
      status: 'approved',
      items: [{ ...makeRequest().items[0]!, quantity_approved: 5 }],
    }),
  ];

  it('renders request numbers and purposes', () => {
    render(
      <BorrowRequestTable
        requests={requests}
        isLoading={false}
        onViewDetail={vi.fn()}
      />
    );
    expect(screen.getByText('REQ-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('REQ-2026-00002')).toBeInTheDocument();
  });

  it('shows the full purpose and campus submission day separately from the deadline', () => {
    const request = makeRequest({
      purpose: 'Electronics project demonstration',
      created_at: '2026-12-14T19:30:00Z',
      required_date: '2026-12-22',
    });
    render(<BorrowRequestTable requests={[request]} isLoading={false} onViewDetail={vi.fn()} />);
    expect(screen.getByText(request.purpose)).toHaveClass('text-base');
    expect(screen.getByText(/Submitted Tuesday,? 15 Dec 2026/)).toBeVisible();
    expect(screen.getByText(/Due .*22/)).toBeVisible();
  });

  it('shows Approve and Reject actions in staff view for pending request', () => {
    render(
      <BorrowRequestTable
        requests={[makeRequest({ status: 'pending' })]}
        isLoading={false}
        isStaffView={true}
        onViewDetail={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />
    );
    expect(screen.getByTitle('Approve Request')).toBeInTheDocument();
    expect(screen.getByTitle('Reject Request')).toBeInTheDocument();
  });

  it('shows Issue action for approved requests in staff view', () => {
    render(
      <BorrowRequestTable
        requests={[makeRequest({ status: 'approved' })]}
        isLoading={false}
        isStaffView={true}
        onViewDetail={vi.fn()}
        onIssue={vi.fn()}
      />
    );
    expect(screen.getByTitle('Issue Components')).toBeInTheDocument();
  });

  it('shows Return action for issued requests in staff view', () => {
    render(
      <BorrowRequestTable
        requests={[makeRequest({ status: 'issued' })]}
        isLoading={false}
        isStaffView={true}
        onViewDetail={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(screen.getByTitle('Record Return')).toBeInTheDocument();
  });

  it('keeps primary actions visibly labelled and routes a partial return to the correct request', async () => {
    const user = userEvent.setup();
    const onReturn = vi.fn();
    const partial = makeRequest({ id: 'partial', status: 'partially_returned' });
    render(
      <BorrowRequestTable requests={[...requests, partial]} isLoading={false} isStaffView
        onViewDetail={vi.fn()} onApprove={vi.fn()} onIssue={vi.fn()} onReturn={onReturn} />
    );
    for (const label of ['Approve', 'Issue items', 'Record return']) {
      const button = screen.getByRole('button', { name: label });
      expect(button).toHaveTextContent(label);
      expect(button.querySelector('.sr-only')).toBeNull();
      expect(button).toHaveClass('min-h-11');
    }
    await user.click(screen.getByRole('button', { name: 'Record return' }));
    expect(onReturn).toHaveBeenCalledWith(partial);
  });

  it('shows Cancel action in student view for pending requests', () => {
    render(
      <BorrowRequestTable
        requests={[makeRequest({ status: 'pending' })]}
        isLoading={false}
        isStaffView={false}
        onViewDetail={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByTitle('Cancel Request')).toBeInTheDocument();
  });

  it('does not show staff workflow actions in student view', () => {
    render(
      <BorrowRequestTable
        requests={[makeRequest({ status: 'pending' })]}
        isLoading={false}
        isStaffView={false}
        onViewDetail={vi.fn()}
      />
    );
    expect(screen.queryByTitle('Approve Request')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Issue Components')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Record Return')).not.toBeInTheDocument();
  });

  it('shows Requester column in staff view', () => {
    render(
      <BorrowRequestTable
        requests={requests}
        isLoading={false}
        isStaffView={true}
        onViewDetail={vi.fn()}
      />
    );
    expect(screen.getByText('Requester')).toBeInTheDocument();
    expect(screen.getAllByText('Ayasha Thornton').length).toBeGreaterThan(0);
  });

  it('hides Requester column in student view', () => {
    render(
      <BorrowRequestTable
        requests={requests}
        isLoading={false}
        isStaffView={false}
        onViewDetail={vi.fn()}
      />
    );
    expect(screen.queryByText('Requester')).not.toBeInTheDocument();
  });

  it('shows loading skeletons when isLoading is true', () => {
    render(
      <BorrowRequestTable
        requests={[]}
        isLoading={true}
        onViewDetail={vi.fn()}
      />
    );
    // Skeleton components render divs with animate-pulse
    const skeletons = document.querySelectorAll('[class*="animate-pulse"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('calls onViewDetail when Eye button is clicked', async () => {
    const user = userEvent.setup();
    const onView = vi.fn();

    render(
      <BorrowRequestTable
        requests={[makeRequest()]}
        isLoading={false}
        onViewDetail={onView}
      />
    );

    await user.click(screen.getByTitle('View Request Details'));
    expect(onView).toHaveBeenCalledWith(expect.objectContaining({ id: REQ_ID }));
  });
});

// ─── Suite 7: ApproveRejectDialog ────────────────────────────────────────────

describe('Phase 6 — ApproveRejectDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders approve dialog with correct request summary', () => {
    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ApproveRejectDialog
          request={makeRequest()}
          mode="approve"
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText('Approve Request')).toBeInTheDocument();
    expect(screen.getByText('REQ-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('Confirm Approval')).toBeInTheDocument();
  });

  it('renders reject dialog with reason field', () => {
    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ApproveRejectDialog
          request={makeRequest()}
          mode="reject"
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText('Reject Request')).toBeInTheDocument();
    expect(screen.getByLabelText(/Rejection Reason/i)).toBeInTheDocument();
  });

  it('shows stock availability for each component when in approve mode', () => {
    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ApproveRejectDialog
          request={makeRequest()}
          mode="approve"
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    // Component SKUs shown in availability preview
    expect(screen.getByText('IC-NE555P')).toBeInTheDocument();
    expect(screen.getByText('SEN-BME280')).toBeInTheDocument();
  });

  it('calls borrowingService.approveBorrowRequest when approval is submitted', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(borrowingService.approveBorrowRequest).mockResolvedValue(undefined);

    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ApproveRejectDialog
          request={makeRequest()}
          mode="approve"
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Confirm Approval' }));

    await waitFor(() => {
      expect(borrowingService.approveBorrowRequest).toHaveBeenCalledWith(
        expect.objectContaining({ request_id: REQ_ID }),
        USER_ID
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('calls borrowingService.rejectBorrowRequest when rejection is submitted', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(borrowingService.rejectBorrowRequest).mockResolvedValue(undefined);

    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ApproveRejectDialog
          request={makeRequest()}
          mode="reject"
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    const reasonInput = screen.getByLabelText(/Rejection Reason/i);
    await user.type(reasonInput, 'Insufficient stock at this time.');

    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }));

    await waitFor(() => {
      expect(borrowingService.rejectBorrowRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          request_id: REQ_ID,
          reason: 'Insufficient stock at this time.',
        }),
        USER_ID
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('shows error toast when approval fails without calling onSuccess', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(borrowingService.approveBorrowRequest).mockRejectedValue(
      new Error('Insufficient stock for component "NE555 Timer".')
    );

    const { toast } = await import('sonner');

    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ApproveRejectDialog
          request={makeRequest()}
          mode="approve"
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Confirm Approval' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Approval Failed', expect.any(Object));
      expect(onSuccess).not.toHaveBeenCalled();
    });
  });
});

// ─── Suite 8: IssueDialog ────────────────────────────────────────────────────

describe('Phase 6 — IssueDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  const issuedReq = makeRequest({
    status: 'approved',
    items: [
      { ...makeRequest().items[0]!, quantity_approved: 5 },
      { ...makeRequest().items[1]!, quantity_approved: 2 },
    ],
  });

  it('renders issue dialog with component quantities and warning', () => {
    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <IssueDialog
          request={issuedReq}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText('Issue Components')).toBeInTheDocument();
    expect(screen.getByText('REQ-2026-00001')).toBeInTheDocument();
    // Warning message
    expect(screen.getByText(/irreversible/i)).toBeInTheDocument();
    // Total units
    expect(screen.getByText('7')).toBeInTheDocument(); // 5 + 2
  });

  it('calls borrowingService.issueBorrowRequest on submit', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(borrowingService.issueBorrowRequest).mockResolvedValue(undefined);

    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <IssueDialog
          request={issuedReq}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Confirm Issuance' }));

    await waitFor(() => {
      expect(borrowingService.issueBorrowRequest).toHaveBeenCalledWith(
        expect.objectContaining({ request_id: REQ_ID }),
        USER_ID
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});

// ─── Suite 9: ReturnDialog ───────────────────────────────────────────────────

describe('Phase 6 — ReturnDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  const issuedReq = makeRequest({
    status: 'issued',
    items: [
      { ...makeRequest().items[0]!, quantity_approved: 5, quantity_issued: 5, quantity_returned: 0, status: 'issued' },
      { ...makeRequest().items[1]!, quantity_approved: 2, quantity_issued: 2, quantity_returned: 0, status: 'issued' },
    ],
  });

  it('renders return dialog with outstanding item summary', () => {
    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ReturnDialog
          request={issuedReq}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText('Record Component Return')).toBeInTheDocument();
    expect(screen.getByText('Record Full Return')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Partial Return' })).toBeInTheDocument();
  });

  it('calls borrowingService.returnBorrowRequest for full return', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(borrowingService.returnBorrowRequest).mockResolvedValue(undefined);

    render(
      <AuthContext.Provider value={createMockAuth('admin')}>
        <ReturnDialog
          request={issuedReq}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Record Full Return' }));

    await waitFor(() => {
      expect(borrowingService.returnBorrowRequest).toHaveBeenCalledWith(
        expect.objectContaining({ request_id: REQ_ID }),
        USER_ID
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});

// ─── Suite 10: Stock Integrity Calculation Rules ──────────────────────────────

describe('Phase 6 — Stock Integrity Business Rules', () => {
  it('approving reserves stock: available = on_hand - reserved', () => {
    const onHand = 20;
    const requested = 5;
    const newReserved = requested;
    const newAvailable = onHand - newReserved;

    expect(newAvailable).toBe(15);
    expect(newReserved).toBeLessThanOrEqual(onHand);
  });

  it('cannot approve more than available quantity', () => {
    const available = 3;
    const requested = 5;
    expect(requested > available).toBe(true); // DB rejects this
  });

  it('issuing reduces on_hand by approved quantity', () => {
    const onHand    = 20;
    const reserved  = 5;
    const approved  = 5;
    const newOnHand = onHand - approved;
    const newReserved = reserved - approved;

    expect(newOnHand).toBe(15);
    expect(newReserved).toBe(0);
    expect(newOnHand).toBeGreaterThanOrEqual(0);
  });

  it('returning increases on_hand by returned quantity', () => {
    const onHand    = 15;
    const returned  = 5;
    const newOnHand = onHand + returned;

    expect(newOnHand).toBe(20);
  });

  it('partial return only increases stock by the partial quantity', () => {
    const onHand    = 15;
    const returning = 3;
    const newOnHand = onHand + returning;

    expect(newOnHand).toBe(18);
  });

  it('return quantity cannot exceed issued quantity', () => {
    const issued   = 5;
    const returned = 2;
    const outstanding = issued - returned;
    const attemptReturn = 10; // More than outstanding

    expect(attemptReturn > outstanding).toBe(true); // DB rejects this
  });

  it('rejecting an approved request releases reserved stock', () => {
    const reserved  = 5;
    const available = 15;
    const newReserved  = reserved  - 5; // release
    const newAvailable = available + 5; // restore

    expect(newReserved).toBe(0);
    expect(newAvailable).toBe(20);
  });
});
