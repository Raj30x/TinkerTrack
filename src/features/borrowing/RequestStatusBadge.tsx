import React from 'react';
import { Badge } from '@/components/ui/badge';
import type { BorrowStatus } from '@/types/borrowing';

interface RequestStatusBadgeProps {
  status: BorrowStatus;
  overdue?: boolean;
  className?: string;
}

const STATUS_CONFIG: Record<
  BorrowStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending',
    className:
      'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  },
  approved: {
    label: 'Approved',
    className:
      'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  },
  fulfilled: { label: 'Fulfilled', className: 'bg-muted text-foreground' },
  issued: {
    label: 'Issued',
    className:
      'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20',
  },
  partially_returned: {
    label: 'Partial Return',
    className:
      'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  },
  returned: {
    label: 'Returned',
    className:
      'bg-slate-500/10 text-slate-600 dark:text-slate-300 dark:bg-slate-500/20 border-slate-500/20',
  },
  rejected: {
    label: 'Rejected',
    className:
      'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
  },
  cancelled: {
    label: 'Cancelled',
    className:
      'bg-zinc-500/10 text-zinc-500 dark:text-zinc-400 border-zinc-500/20',
  },
};

export const RequestStatusBadge: React.FC<RequestStatusBadgeProps> = ({
  status,
  overdue = false,
  className = '',
}) => {
  const config = STATUS_CONFIG[status] ?? {
    label: status,
    className: 'bg-muted text-muted-foreground border-border',
  };

  if (overdue && (status === 'approved' || status === 'issued' || status === 'partially_returned')) {
    return (
      <Badge
        className={`bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30 text-[11px] font-semibold ${className}`}
      >
        Overdue
      </Badge>
    );
  }

  return (
    <Badge className={`${config.className} text-[11px] font-medium ${className}`}>
      {config.label}
    </Badge>
  );
};

export default RequestStatusBadge;
