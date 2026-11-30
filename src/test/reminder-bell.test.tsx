import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { Header } from '@/components/layout/Header';
import { fetchBorrowingReminders } from '@/services/reminders';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, role: 'student', user: { id: 'student-1' } }),
}));
vi.mock('@/services/reminders', () => ({ fetchBorrowingReminders: vi.fn() }));

it('opens student reminders beside the theme control and clears the badge after return', async () => {
  const client = new QueryClient();
  vi.mocked(fetchBorrowingReminders).mockResolvedValue([{
    id: 'loan', number: 'BR-1', title: 'Due today', quantity: 1, date: '2026-11-30', borrower: null,
  }]);
  render(<QueryClientProvider client={client}><MemoryRouter><Header onMenuClick={() => {}} /></MemoryRouter></QueryClientProvider>);
  const bell = await screen.findByRole('button', { name: 'Borrowing reminders, 1 active' });
  expect(bell.nextElementSibling).toBe(screen.getByRole('button', { name: /switch to .* mode/i }));
  fireEvent.click(bell);
  expect(await screen.findByText('Due today')).toBeVisible();
  expect(fetchBorrowingReminders).toHaveBeenCalledWith('student', 'student-1');
  vi.mocked(fetchBorrowingReminders).mockResolvedValue([]);
  await client.invalidateQueries({ queryKey: ['borrowing-reminders'] });
  await waitFor(() => expect(screen.getByText('You’re all caught up.')).toBeVisible());
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.getByRole('button', { name: 'Borrowing reminders' })).toBeVisible();
});
