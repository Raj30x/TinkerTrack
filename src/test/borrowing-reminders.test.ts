import { describe, expect, it } from 'vitest';
import { borrowingReminder } from '@/services/reminders';

const request = {
  id: 'loan', request_number: 'BR-1', status: 'issued' as const,
  expected_return_date: '2026-12-01', required_date: '2026-12-01',
  requester: { full_name: 'Student A' },
  items: [{ quantity_approved: 5, quantity_issued: 5, quantity_returned: 2 }],
};
const today = '2026-11-30';
const tomorrow = '2026-12-01';

describe('borrowing reminders', () => {
  it('shows approved units ready for student pickup only', () => {
    const pickup = { ...request, status: 'approved' as const, items: [{ quantity_approved: 3, quantity_issued: 0, quantity_returned: 0 }] };
    expect(borrowingReminder(pickup, 'student', today, tomorrow)).toMatchObject({ title: 'Ready for pickup', quantity: 3 });
    expect(borrowingReminder(pickup, 'lab_assistant', today, tomorrow)).toBeNull();
  });

  it.each([
    ['2026-11-29', 'Overdue'], [today, 'Due today'], [tomorrow, 'Due tomorrow'],
  ])('uses calendar days and remaining quantities for %s', (date, title) => {
    const loan = { ...request, status: 'partially_returned' as const, required_date: date };
    expect(borrowingReminder(loan, 'student', today, tomorrow)).toMatchObject({ title, quantity: 3 });
    const staff = borrowingReminder(loan, 'lab_assistant', today, tomorrow);
    if (title === 'Overdue') expect(staff).toMatchObject({ borrower: 'Student A', quantity: 3 });
    else expect(staff).toBeNull();
  });

  it('clears settled loans even if their status still says issued', () => {
    const loan = { ...request, required_date: '2026-11-29', items: [{ quantity_approved: 5, quantity_issued: 5, quantity_returned: 5 }] };
    for (const role of ['student', 'lab_assistant'] as const) {
      expect(borrowingReminder(loan, role, today, tomorrow)).toBeNull();
    }
  });

  it('omits distant due dates and closed requests', () => {
    expect(borrowingReminder({ ...request, required_date: '2026-12-02' }, 'student', today, tomorrow)).toBeNull();
    expect(borrowingReminder({ ...request, status: 'cancelled' }, 'student', today, tomorrow)).toBeNull();
  });
});
