const campusDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long', day: 'numeric', month: 'short', year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export function SubmittedDate({ value }: { value?: string | null }) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time dateTime={value} className="block text-[13px] leading-5 text-muted-foreground">
      Submitted {campusDate.format(date)}
    </time>
  );
}
