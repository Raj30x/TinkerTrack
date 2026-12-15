export const STUDENT_LOAN_DAYS = 14;

const dayKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});
const readable = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});

// India observes a fixed UTC+05:30 offset year-round.
export function campusDay(value: string | number = Date.now()) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dayKey.format(date) : '';
}

export function loanDay(offset: number) {
  return campusDay(Date.now() + offset * 86400000);
}

export function displayDeadline(value?: string | null) {
  return value && campusDay(value) ? readable.format(new Date(value)) : 'No deadline';
}

export function deadlineLabel(value: string) {
  const day = campusDay(value);
  if (!day) return 'No deadline';
  if (day < campusDay()) return 'Overdue';
  if (day === campusDay()) return 'Due today';
  if (day === loanDay(1)) return 'Due tomorrow';
  return 'Due';
}
