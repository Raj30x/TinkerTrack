import { supabase, isSupabaseConfigured } from './supabase';
import { INITIAL_BORROW_REQUESTS, INITIAL_COMPONENTS } from './mockData';
import type { BorrowRequestWithDetails, RequestFilters, BorrowRequestStatus } from '@/types/inventory';
import type { BorrowRequestFormValues } from '@/schemas/borrowing';

const memoryRequests: BorrowRequestWithDetails[] = [...INITIAL_BORROW_REQUESTS];

// Dynamic client reference for flexible schema queries
const db = supabase as any; // eslint-disable-line @typescript-eslint/no-explicit-any

export const borrowingService = {
  /**
   * Fetch borrow requests
   */
  async getRequests(filters: RequestFilters = {}): Promise<{
    data: BorrowRequestWithDetails[];
    total: number;
  }> {
    if (isSupabaseConfigured) {
      let query = db.from('borrow_requests').select(
        `
        *,
        student:user_profiles!borrow_requests_student_id_fkey(id, full_name, email, student_id, department),
        approver:user_profiles!borrow_requests_approved_by_fkey(id, full_name, email),
        items:borrow_request_items(
          *,
          component:components(id, sku, name, available_quantity, package_type)
        )
      `,
        { count: 'exact' }
      );

      if (filters.status && filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }
      if (filters.studentId) {
        query = query.eq('student_id', filters.studentId);
      }
      if (filters.search) {
        query = query.or(
          `request_number.ilike.%${filters.search}%,purpose.ilike.%${filters.search}%`
        );
      }

      const sortBy = filters.sortBy || 'requested_at';
      const ascending = filters.sortOrder === 'asc';
      query = query.order(sortBy, { ascending });

      const page = filters.page || 1;
      const pageSize = filters.pageSize || 10;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, count, error } = await query;
      if (error) throw new Error(error.message);

      return {
        data: (data as unknown as BorrowRequestWithDetails[]) || [],
        total: count || 0,
      };
    }

    let filtered = [...memoryRequests];

    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter((r) => r.status === filters.status);
    }
    if (filters.studentId) {
      filtered = filtered.filter((r) => r.student_id === filters.studentId);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.request_number.toLowerCase().includes(q) ||
          r.purpose.toLowerCase().includes(q) ||
          (r.project_name && r.project_name.toLowerCase().includes(q))
      );
    }

    const total = filtered.length;
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 10;
    const from = (page - 1) * pageSize;
    const paged = filtered.slice(from, from + pageSize);

    return {
      data: paged,
      total,
    };
  },

  /**
   * Submit a new student borrow request
   */
  async createRequest(
    values: BorrowRequestFormValues,
    studentId: string
  ): Promise<BorrowRequestWithDetails> {
    if (isSupabaseConfigured) {
      const requestNumber = `REQ-${new Date().getFullYear()}-${String(
        Math.floor(Math.random() * 90000) + 10000
      )}`;

      const { data: request, error: reqError } = await db
        .from('borrow_requests')
        .insert({
          request_number: requestNumber,
          student_id: studentId,
          purpose: values.purpose,
          project_name: values.project_name || null,
          course_code: values.course_code || null,
          expected_return_date: values.expected_return_date,
          notes: values.notes || null,
          status: 'pending',
        })
        .select()
        .single();

      if (reqError) throw new Error(reqError.message);
      const reqRow = request as any; // eslint-disable-line @typescript-eslint/no-explicit-any

      const itemsToInsert = values.items.map((item) => ({
        request_id: reqRow.id,
        component_id: item.component_id,
        quantity_requested: item.quantity_requested,
        quantity_approved: 0,
        quantity_issued: 0,
        quantity_returned: 0,
        status: 'pending' as const,
      }));

      const { error: itemsError } = await db
        .from('borrow_request_items')
        .insert(itemsToInsert);

      if (itemsError) throw new Error(itemsError.message);

      const { data: fullRequest } = await db
        .from('borrow_requests')
        .select(
          `
          *,
          student:user_profiles!borrow_requests_student_id_fkey(id, full_name, email, student_id, department),
          approver:user_profiles!borrow_requests_approved_by_fkey(id, full_name, email),
          items:borrow_request_items(
            *,
            component:components(id, sku, name, available_quantity, package_type)
          )
        `
        )
        .eq('id', reqRow.id)
        .single();

      return fullRequest as unknown as BorrowRequestWithDetails;
    }

    const newRequestId = `r5050000-0000-0000-0000-${String(Date.now()).slice(-12)}`;
    const requestNumber = `REQ-${new Date().getFullYear()}-${String(
      Math.floor(Math.random() * 90000) + 10000
    )}`;

    const items = values.items.map((it, idx) => {
      const comp = INITIAL_COMPONENTS.find((c) => c.id === it.component_id);
      return {
        id: `i6060000-0000-0000-${String(idx + 1).padStart(4, '0')}-${String(Date.now()).slice(-8)}`,
        request_id: newRequestId,
        component_id: it.component_id,
        quantity_requested: it.quantity_requested,
        quantity_approved: 0,
        quantity_issued: 0,
        quantity_returned: 0,
        status: 'pending' as const,
        notes: null,
        component: {
          id: it.component_id,
          sku: comp ? comp.sku : 'SKU-UNKNOWN',
          name: comp ? comp.name : 'Unknown Component',
          available_quantity: comp ? comp.available_quantity : 0,
          package_type: comp ? comp.package_type : null,
        },
      };
    });

    const newRequest: BorrowRequestWithDetails = {
      id: newRequestId,
      request_number: requestNumber,
      student_id: studentId,
      purpose: values.purpose,
      project_name: values.project_name || null,
      course_code: values.course_code || null,
      status: 'pending',
      requested_at: new Date().toISOString(),
      approved_by: null,
      approved_at: null,
      expected_return_date: values.expected_return_date,
      actual_return_date: null,
      notes: values.notes || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      student: {
        id: studentId,
        full_name: 'Current User',
        email: 'user@university.edu',
        student_id: 'EN-2026-001',
        department: 'Electrical Engineering',
      },
      approver: null,
      items,
    };

    memoryRequests.unshift(newRequest);
    return newRequest;
  },

  /**
   * Update request status (approve, issue, return, reject)
   */
  async updateStatus(
    requestId: string,
    status: BorrowRequestStatus,
    approverId: string,
    notes?: string
  ): Promise<BorrowRequestWithDetails> {
    if (isSupabaseConfigured) {
      // In Supabase, approval and stock movements are processed via database functions for atomicity
      if (status === 'approved') {
        const { error } = await db.rpc('approve_borrow_request', {
          p_request_id: requestId,
          p_approver_id: approverId,
          p_notes: notes,
        });
        if (error) throw new Error(error.message);
      } else if (status === 'issued') {
        const { error } = await db.rpc('issue_borrow_request', {
          p_request_id: requestId,
          p_issuer_id: approverId,
          p_notes: notes,
        });
        if (error) throw new Error(error.message);
      } else if (status === 'returned') {
        const { error } = await db.rpc('return_borrow_request', {
          p_request_id: requestId,
          p_receiver_id: approverId,
          p_notes: notes,
        });
        if (error) throw new Error(error.message);
      } else {
        const { error } = await db
          .from('borrow_requests')
          .update({
            status,
            notes: notes || undefined,
            updated_at: new Date().toISOString(),
          })
          .eq('id', requestId);
        if (error) throw new Error(error.message);
      }

      const { data, error: fetchErr } = await db
        .from('borrow_requests')
        .select(
          `
          *,
          student:user_profiles!borrow_requests_student_id_fkey(id, full_name, email, student_id, department),
          approver:user_profiles!borrow_requests_approved_by_fkey(id, full_name, email),
          items:borrow_request_items(
            *,
            component:components(id, sku, name, available_quantity, package_type)
          )
        `
        )
        .eq('id', requestId)
        .single();

      if (fetchErr) throw new Error(fetchErr.message);
      return data as unknown as BorrowRequestWithDetails;
    }

    const idx = memoryRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) throw new Error('Request not found');

    const req = memoryRequests[idx]!;
    const updated: BorrowRequestWithDetails = {
      ...req,
      status,
      approved_by: status === 'approved' ? approverId : req.approved_by,
      approved_at: status === 'approved' ? new Date().toISOString() : req.approved_at,
      actual_return_date: status === 'returned' ? new Date().toISOString() : req.actual_return_date,
      notes: notes || req.notes,
      updated_at: new Date().toISOString(),
      items: req.items.map((item) => ({
        ...item,
        status,
        quantity_approved: status === 'approved' ? item.quantity_requested : item.quantity_approved,
        quantity_issued: status === 'issued' ? item.quantity_requested : item.quantity_issued,
        quantity_returned: status === 'returned' ? item.quantity_requested : item.quantity_returned,
      })),
    };

    memoryRequests[idx] = updated;
    return updated;
  },
};
