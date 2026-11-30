/**
 * Borrowing Service — Phase 6
 *
 * All operations are governed by PostgreSQL Row Level Security.
 * Workflow mutations (approve, issue, return, reject) call SECURITY DEFINER
 * stored procedures — the client never writes quantities or statuses directly.
 */
import { queryClient } from '@/lib/queryClient';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type {
  BorrowRequestWithDetails,
  BorrowRequestFilterParams,
  PaginatedBorrowRequests,
  CreateBorrowRequestInput,
  ApproveRequestInput,
  RejectRequestInput,
  IssueRequestInput,
  ReturnRequestInput,
  PartialReturnInput,
} from '@/types/borrowing';

// ─── Select fragment re-used across fetch queries ────────────────────────────
const REQUEST_SELECT = `
  *,
  items:borrow_request_items (
    *,
    component:components (
      id,
      sku,
      name,
      unit_of_measurement,
      available_quantity,
      quantity_on_hand,
      quantity_reserved,
      is_active
    )
  ),
  requester:profiles!borrow_requests_user_id_fkey (
    id,
    full_name,
    email,
    role,
    student_or_staff_id,
    department
  ),
  reviewer:profiles!borrow_requests_approved_by_fkey (
    id,
    full_name,
    role
  )
` as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Extracts a user-readable message from a Supabase/PostgreSQL error */
function extractErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    // Supabase RPC errors surface in `message` — may include the PG EXCEPTION text
    const e = err as Record<string, unknown>;
    const msg = (e.message as string) ?? '';
    // Strip internal Postgres prefix noise if present
    const match = msg.match(/SQLSTATE\s+\w+:\s*(.+)/) ?? msg.match(/ERROR:\s*(.+)/);
    return match ? (match[1] ?? msg).trim() : msg;
  }
  return String(err);
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const borrowingService = {
  /**
   * Fetch paginated borrow requests visible to the current user.
   * Students see only their own; staff see all.
   */
  async fetchBorrowRequests(
    params: BorrowRequestFilterParams = {}
  ): Promise<PaginatedBorrowRequests> {
    if (!isSupabaseConfigured) {
      return { data: [], count: 0, page: 1, pageSize: 10, totalPages: 0 };
    }

    const page     = Math.max(1, params.page     ?? 1);
    const pageSize = Math.max(1, params.pageSize ?? 10);
    const from     = (page - 1) * pageSize;
    const to       = from + pageSize - 1;

    let query = supabase
      .from('borrow_requests')
      .select(REQUEST_SELECT, { count: 'exact' });

    // Status filter
    if (params.statusFilter && params.statusFilter !== 'all') {
      query = query.eq('status', params.statusFilter);
    }

    // Restrict to a specific user (student self-view)
    if (params.userId) {
      query = query.eq('user_id', params.userId);
    }

    // Sort newest first by default
    const order = params.sortOrder ?? 'desc';
    query = query.order('created_at', { ascending: order === 'asc' });

    query = query.range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;

    return {
      data:       (data ?? []) as unknown as BorrowRequestWithDetails[],
      count:      count ?? 0,
      page,
      pageSize,
      totalPages: Math.ceil((count ?? 0) / pageSize),
    };
  },

  /** Fetch a single borrow request with all details */
  async fetchBorrowRequestById(id: string): Promise<BorrowRequestWithDetails | null> {
    if (!isSupabaseConfigured) return null;

    const { data, error } = await supabase
      .from('borrow_requests')
      .select(REQUEST_SELECT)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw error;
    }

    return data as unknown as BorrowRequestWithDetails;
  },

  /**
   * Create a new borrow request (student action).
   * Inserts the header and all line items in sequence.
   * RLS enforces: user_id = auth.uid(), status = 'pending'.
   */
  async createBorrowRequest(
    input: CreateBorrowRequestInput,
    userId: string
  ): Promise<BorrowRequestWithDetails> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    if (!input.items || input.items.length === 0) {
      throw new Error('At least one component must be included in the request.');
    }

    // Insert the request header
    const { data: header, error: headerErr } = await supabase
      .from('borrow_requests')
      .insert({
        user_id:              userId,
        student_id:           userId,
        purpose:              input.purpose.trim(),
        project_name:         input.project_name?.trim() || null,
        course_code:          input.course_code?.trim()  || null,
        required_date:        input.expected_return_date,
        expected_return_date: input.expected_return_date,
        notes:                input.notes?.trim() || null,
        status:               'pending',
      })
      .select('id, request_number')
      .single();

    if (headerErr) throw headerErr;

    // Insert line items
    const itemRows = input.items.map((item) => ({
      request_id:         header.id,
      component_id:       item.component_id,
      quantity_requested: item.quantity_requested,
    }));

    const { error: itemsErr } = await supabase
      .from('borrow_request_items')
      .insert(itemRows);

    if (itemsErr) {
      // Best-effort cleanup of the orphaned header
      await supabase.from('borrow_requests').delete().eq('id', header.id);
      throw itemsErr;
    }

    // Return the full enriched request
    const full = await this.fetchBorrowRequestById(header.id);
    if (!full) throw new Error('Failed to retrieve created request.');
    return full;
  },

  /**
   * Cancel a pending request (student self-cancellation).
   * RLS `borrow_requests_cancel_student` enforces the owner + pending constraint.
   */
  async cancelBorrowRequest(requestId: string): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { error } = await supabase
      .from('borrow_requests')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'pending');

    if (error) throw error;
  },

  // ─── Staff Workflow Operations ─────────────────────────────────────────────

  /**
   * Approve a pending request — atomically reserves component stock.
   * Calls `approve_borrow_request` SECURITY DEFINER RPC.
   */
  async approveBorrowRequest(input: ApproveRequestInput, approverId: string): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase.rpc('approve_borrow_request', {
      p_request_id:  input.request_id,
      p_approver_id: approverId,
      p_notes:       input.notes ?? null,
    });

    if (error) {
      throw new Error(extractErrorMessage(error));
    }

    // RPC returns JSONB — check for success flag
    const result = data as Record<string, unknown> | null;
    if (result && result['success'] === false) {
      throw new Error(String(result['error'] ?? 'Approval failed.'));
    }
    void queryClient.invalidateQueries({ queryKey: ['borrowing-reminders'] });
  },

  /**
   * Reject a pending or approved request — releases any reserved stock.
   * Calls `reject_borrow_request` SECURITY DEFINER RPC.
   */
  async rejectBorrowRequest(input: RejectRequestInput, rejectorId: string): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase.rpc('reject_borrow_request', {
      p_request_id:  input.request_id,
      p_rejector_id: rejectorId,
      p_reason:      input.reason ?? null,
    });

    if (error) {
      throw new Error(extractErrorMessage(error));
    }

    const result = data as Record<string, unknown> | null;
    if (result && result['success'] === false) {
      throw new Error(String(result['error'] ?? 'Rejection failed.'));
    }
    void queryClient.invalidateQueries({ queryKey: ['borrowing-reminders'] });
  },

  /**
   * Issue an approved request — converts reserved to issued, decrements stock.
   * Calls `issue_borrow_request` SECURITY DEFINER RPC.
   */
  async issueBorrowRequest(input: IssueRequestInput, issuerId: string): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase.rpc('issue_borrow_request', {
      p_request_id: input.request_id,
      p_issuer_id:  issuerId,
      p_notes:      input.notes ?? null,
    });

    if (error) {
      throw new Error(extractErrorMessage(error));
    }

    const result = data as Record<string, unknown> | null;
    if (result && result['success'] === false) {
      throw new Error(String(result['error'] ?? 'Issuance failed.'));
    }
    void queryClient.invalidateQueries({ queryKey: ['borrowing-reminders'] });
  },

  /**
   * Full return of an issued request — restores all outstanding stock.
   * Calls `return_borrow_request` SECURITY DEFINER RPC.
   */
  async returnBorrowRequest(input: ReturnRequestInput, receiverId: string): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const { data, error } = await supabase.rpc('return_borrow_request', {
      p_request_id:  input.request_id,
      p_receiver_id: receiverId,
      p_notes:       input.notes ?? null,
    });

    if (error) {
      throw new Error(extractErrorMessage(error));
    }

    const result = data as Record<string, unknown> | null;
    if (result && result['success'] === false) {
      throw new Error(String(result['error'] ?? 'Return failed.'));
    }
    void queryClient.invalidateQueries({ queryKey: ['borrowing-reminders'] });
  },

  /**
   * Partial return of a specific item within an issued request.
   * Calls `partial_return_borrow_request` SECURITY DEFINER RPC.
   */
  async partialReturnItem(input: PartialReturnInput, receiverId: string): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    if (input.return_qty <= 0) {
      throw new Error('Return quantity must be greater than zero.');
    }

    const { data, error } = await supabase.rpc('partial_return_borrow_request', {
      p_request_id:  input.request_id,
      p_item_id:     input.item_id,
      p_return_qty:  input.return_qty,
      p_receiver_id: receiverId,
      p_notes:       input.notes ?? null,
    });

    if (error) {
      throw new Error(extractErrorMessage(error));
    }

    const result = data as Record<string, unknown> | null;
    if (result && result['success'] === false) {
      throw new Error(String(result['error'] ?? 'Partial return failed.'));
    }
    void queryClient.invalidateQueries({ queryKey: ['borrowing-reminders'] });
  },
};

export default borrowingService;
