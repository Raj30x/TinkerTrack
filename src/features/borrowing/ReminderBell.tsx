import { displayDeadline } from '@/lib/loanDates';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { fetchBorrowingReminders, type ReminderRole } from '@/services/reminders';

export function ReminderBell({ role, userId }: { role: ReminderRole; userId: string }) {
  const query = useQuery({
    queryKey: ['borrowing-reminders', role, userId],
    queryFn: () => fetchBorrowingReminders(role, userId),
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const count = query.isError ? 0 : query.data?.length ?? 0;
  const title = role === 'student' ? 'Borrowing reminders' : 'Daily overdue list';

  return (
    <Dialog onOpenChange={open => { if (open) void query.refetch(); }}>
      <DialogTrigger asChild>
        <button type="button" title={title} aria-label={count ? `${title}, ${count} active` : title}
          className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <Bell size={18} aria-hidden="true" />
          {count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 rounded-full bg-primary px-1 text-[12px] font-bold text-primary-foreground">{count > 99 ? '99+' : count}</span>}
        </button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{role === 'student' ? 'Pickups and upcoming or overdue returns.' : 'Loans with outstanding units past their return date.'}</DialogDescription>
        </DialogHeader>
        {query.isError ? <p role="alert">Reminders couldn’t load. <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>
          : query.isPending ? <p role="status">Checking loans…</p>
          : !count ? <p className="text-sm">{role === 'student' ? 'You’re all caught up.' : 'No overdue loans today.'}</p>
          : <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
              {query.data.map(item => <li key={item.id} className="py-3 text-sm">
                <strong>{item.title}</strong>
                <p>{item.number}{item.borrower && ` · ${item.borrower}`}</p>
                <p className="text-muted-foreground">{item.quantity} {item.quantity === 1 ? 'unit' : 'units'} {item.title === 'Ready for pickup' ? 'to collect' : `outstanding · Due ${displayDeadline(item.date)}`}</p>
              </li>)}
            </ul>}
      </DialogContent>
    </Dialog>
  );
}
