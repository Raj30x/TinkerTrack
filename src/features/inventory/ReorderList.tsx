import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { inventoryService } from '@/services/inventory';
import type { ComponentWithRelations } from '@/types/inventory';

const labels = { to_order: 'To order', ordered: 'Ordered', received: 'Received' };

export function ReorderList({ refresh, onReceive }: {
  refresh: number;
  onReceive: (component: ComponentWithRelations) => void;
}) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('all');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ rows: ComponentWithRelations[]; pages: number } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError('');
    inventoryService.fetchReorderList(page, filter).then(data => {
      if (!active) return;
      if (page && page >= data.pages) setPage(Math.max(0, data.pages - 1));
      else setResult(data);
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : 'Could not load the reorder list.');
    });
    return () => { active = false; };
  }, [page, filter, refresh, revision]);

  async function advance(component: ComponentWithRelations) {
    if (component.reorder_status === 'ordered') {
      onReceive(component);
      return;
    }
    setBusy(true);
    try {
      await inventoryService.advanceReorder(component, component.reorder_status === 'to_order' ? 'ordered' : 'to_order');
      setRevision(value => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this reorder.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-3 rounded-lg border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Reorder list</h2>
      <select aria-label="Reorder status" className="rounded border bg-background p-2 text-sm" value={filter}
        onChange={event => { setFilter(event.target.value); setPage(0); }}>
        <option value="all">All low-stock and tracked items</option>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <Button variant="outline" size="action" onClick={() => setRevision(value => value + 1)}>Refresh list</Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!result && !error && <p role="status">Loading reorders…</p>}
    {result?.rows.length === 0 && <p className="text-sm">No components match this list.</p>}
    <ul className="divide-y">
      {result?.rows.map(component => {
        const status = component.reorder_status;
        const canQueue = component.is_active && component.available_quantity <= component.min_threshold;
        return <li key={component.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
          <div className="mr-auto"><strong>{component.name}</strong>
            <p className="text-xs text-muted-foreground">{component.sku} · {component.available_quantity} available</p>
          </div>
          <span>{status ? labels[status] : 'Low stock'}</span>
          {(status === 'ordered' || status === 'to_order' || canQueue) &&
            <Button size="action" disabled={busy} variant="outline" onClick={() => void advance(component)}>
              {status === 'ordered' ? 'Receive stock' : status === 'to_order' ? 'Mark ordered' : 'Add to order list'}
            </Button>}
        </li>;
      })}
    </ul>
    {result && result.pages > 1 && <div className="flex items-center gap-3 text-xs">
      <Button size="action" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
      {page + 1} / {result.pages}
      <Button size="action" variant="outline" disabled={page + 1 >= result.pages} onClick={() => setPage(page + 1)}>Next</Button>
    </div>}
  </div>;
}
