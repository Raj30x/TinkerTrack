import { supabase } from '@/lib/supabase';
import type { BorrowRequestWithDetails } from '@/types/borrowing';

export type ReminderRole = 'student' | 'lab_assistant';
type ReminderRequest = Pick<BorrowRequestWithDetails, 'id' | 'request_number' | 'status' | 'required_date' | 'expected_return_date'> & {
  requester: { full_name: string } | null;
  items: { quantity_approved: number; quantity_issued: number; quantity_returned: number }[];
};

const labCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function borrowingReminder(request: ReminderRequest, role: ReminderRole, today: string, tomorrow: string) {
  const pickup = request.status === 'approved';
  if (pickup && role !== 'student') return null;
  if (!pickup && request.status !== 'issued' && request.status !== 'partially_returned') return null;
  const quantity = request.items.reduce((sum, item) => sum + Math.max(0, pickup
    ? item.quantity_approved - item.quantity_issued
    : item.quantity_issued - item.quantity_returned), 0);
  if (!quantity) return null;
  const deadline = request.required_date || request.expected_return_date;
  const date = deadline ? labCalendar.format(new Date(deadline)) : '';
  if (!pickup && (!date || date > tomorrow || (role === 'lab_assistant' && date >= today))) return null;

  const title = pickup ? 'Ready for pickup' : date < today ? 'Overdue' : date === today ? 'Due today' : 'Due tomorrow';
  return { id: request.id, number: request.request_number, title, date, quantity,
    borrower: role === 'lab_assistant' ? request.requester?.full_name : null };
}

export async function fetchBorrowingReminders(role: ReminderRole, userId: string) {
  const now = Date.now();
  const today = labCalendar.format(now);
  const tomorrow = labCalendar.format(now + 86400000);
  const reminders = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    let query = supabase.from('borrow_requests')
      .select('id,request_number,status,expected_return_date,required_date,requester:profiles!borrow_requests_user_id_fkey(full_name),items:borrow_request_items(quantity_approved,quantity_issued,quantity_returned)')
      .in('status', role === 'student' ? ['approved', 'issued', 'partially_returned'] : ['issued', 'partially_returned']);
    if (role === 'student') query = query.eq('user_id', userId);
    const { data, error } = await query.order('id').range(offset, offset + pageSize - 1);
    if (error) throw error;
    const rows = (data ?? []) as unknown as ReminderRequest[];
    for (const row of rows) {
      const reminder = borrowingReminder(row, role, today, tomorrow);
      if (reminder) reminders.push(reminder);
    }
    if (rows.length < pageSize) break;
  }
  return reminders.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.number.localeCompare(b.number));
}
