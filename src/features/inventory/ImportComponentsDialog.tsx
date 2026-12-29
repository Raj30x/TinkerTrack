import { useState } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { inventoryService } from '@/services/inventory';
import { createComponentCsvTemplate, createComponentTemplate, readComponentCsv, readComponentWorkbook, type ImportRow } from './componentWorkbook';

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'The operation failed. Please try again.';
}

export function ImportComponentsDialog({ onImported }: { onImported: () => void }) {
  const [format, setFormat] = useState<'CSV' | 'Excel'>('Excel');
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [results, setResults] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = rows.filter((row) => row.values && !results[row.number]);

  async function downloadTemplate(extension: 'csv' | 'xlsx') {
    try {
      const content = extension === 'csv' ? createComponentCsvTemplate() : await createComponentTemplate();
      const url = URL.createObjectURL(new Blob([content], {
        type: extension === 'csv' ? 'text/csv;charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tinkertrack-components-template.' + extension;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function preview(file: File) {
    setRows([]);
    setResults({});
    setError('');
    if (!/\.(xlsx|csv)$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
      setError('Choose a .xlsx or .csv file up to 2 MB.');
      return;
    }
    setBusy(true);
    try {
      const isCsv = /\.csv$/i.test(file.name);
      setFormat(isCsv ? 'CSV' : 'Excel');
      setRows(isCsv ? await readComponentCsv(await file.text()) : await readComponentWorkbook(await file.arrayBuffer()));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function importRows() {
    setBusy(true);
    let created = 0;
    try {
      for (const row of ready) {
        if (!row.values) continue;
        const { initial_quantity, ...values } = row.values;
        let result: string;
        try {
          const component = await inventoryService.createComponent({ ...values, initial_quantity: 0 });
          created++;
          result = 'Imported';
          if (initial_quantity > 0) {
            try {
              await inventoryService.recordStockReceipt({
                componentId: component.id,
                quantity: initial_quantity,
                reference: format + ' component import',
              });
            } catch (err) {
              result = 'Component imported. Check stock history before recording the starting quantity: ' + errorMessage(err);
            }
          }
        } catch (err) {
          result = 'Failed: ' + errorMessage(err);
        }
        setResults((previous) => ({ ...previous, [row.number]: result }));
      }
    } finally {
      setBusy(false);
      if (created) onImported();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="min-h-11 gap-2">
          <FileUp size={16} aria-hidden="true" /> Import Excel or CSV
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import components from Excel or CSV</DialogTitle>
          <DialogDescription>
            Replace the example row in the template, then upload up to 500 components. Existing SKUs are never overwritten.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void downloadTemplate('xlsx')}>
            Download Excel template
          </Button>
          <Button type="button" variant="outline" onClick={() => void downloadTemplate('csv')}>
            Download CSV template
          </Button>
        </div>
        <div className="space-y-1">
          <Label htmlFor="component-workbook">Component import file</Label>
          <Input id="component-workbook" type="file" accept=".xlsx,.csv" disabled={busy} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void preview(file);
          }} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {rows.length > 0 && (
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead><tr><th>Row</th><th>SKU</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.number} className="border-t">
                    <td className="py-2 pr-3">{row.number}</td>
                    <td className="pr-3">{row.sku || '—'}</td>
                    <td>{results[row.number] ?? row.error ?? 'Ready'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <Button type="button" disabled={busy || !ready.length} onClick={() => void importRows()}>
            {busy ? 'Working…' : 'Import ' + ready.length + ' rows'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
