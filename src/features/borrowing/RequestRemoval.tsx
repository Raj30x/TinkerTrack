import { SubmittedDate } from '@/features/borrowing/SubmittedDate';
import { useQuery } from '@tanstack/react-query';
import { RemovalButton } from '@/components/common/RemovalButton';
import { Button } from '@/components/ui/button';
import { borrowingService } from '@/services/borrowing';
import { RequestStatusBadge } from './RequestStatusBadge';

interface RequestRemovalProps {
  request: { id: string; request_number: string };
  onRemoved: () => void;
}

export function RequestRemoval({ request, onRemoved }: RequestRemovalProps) {
  return (
    <RemovalButton action="Remove request" subject={request.request_number}
      description="This hides the request from the borrower and staff. Pending requests are cancelled. An audit record is retained."
      onConfirm={() => borrowingService.removeRequest(request.id)}
      onSuccess={onRemoved} />
  );
}

export function FacultyRequestQueue({ userId }: { userId: string }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['faculty-request-queue', userId],
    queryFn: borrowingService.facultyQueue,
    gcTime: 0,
  });

  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Student requests</h2>
      <p className="text-sm text-muted-foreground">Only pending, rejected and cancelled requests can be removed.</p>
      {isLoading && <p role="status">Loading requests…</p>}
      {isError && <p role="alert">Could not load student requests. <Button variant="outline" size="action" onClick={() => refetch()}>Retry</Button></p>}
      {data?.length === 0 && <p className="mt-4 text-sm">No student requests to remove.</p>}
      <ul className="mt-3 divide-y">
        {data?.map(request => (
          <li key={request.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <div className="min-w-0 basis-48 grow break-words">
              <p className="text-base font-semibold">{request.purpose}</p>
              <p className="text-base font-semibold">{request.requester_name}</p>
              <p className="font-mono text-xs">{request.request_number}</p>
              <SubmittedDate value={request.created_at} />
            </div>
            <RequestStatusBadge status={request.status} />
            <RequestRemoval request={request} onRemoved={refetch} />
          </li>
        ))}
      </ul>
    </section>
  );
}
