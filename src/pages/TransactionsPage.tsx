import React, { useEffect, useState } from 'react';
import { History, ArrowUpRight, ArrowDownLeft, ShieldCheck, Search, Filter } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { inventoryService } from '@/services/inventory';
import { formatDate } from '@/lib/utils';
import type { InventoryTransactionWithDetails } from '@/types/inventory';

export const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<InventoryTransactionWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    async function loadTransactions() {
      try {
        setIsLoading(true);
        const data = await inventoryService.getTransactions();
        setTransactions(data);
      } catch (err) {
        console.error('Failed to load transaction history', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadTransactions();
  }, []);

  const filtered = transactions.filter((t) => {
    const matchesSearch =
      search === '' ||
      t.transaction_number.toLowerCase().includes(search.toLowerCase()) ||
      (t.component?.name && t.component.name.toLowerCase().includes(search.toLowerCase())) ||
      (t.component?.sku && t.component.sku.toLowerCase().includes(search.toLowerCase())) ||
      (t.notes && t.notes.toLowerCase().includes(search.toLowerCase()));

    const matchesType = typeFilter === 'all' || t.transaction_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const getTransactionBadge = (type: string) => {
    switch (type) {
      case 'stock_in':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">
            <ArrowDownLeft className="h-3 w-3 text-emerald-600" />
            Stock In
          </span>
        );
      case 'stock_out':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300">
            <ArrowUpRight className="h-3 w-3 text-rose-600" />
            Stock Out
          </span>
        );
      case 'borrow_issued':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300">
            <ArrowUpRight className="h-3 w-3 text-amber-600" />
            Borrow Issued
          </span>
        );
      case 'borrow_returned':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300">
            <ArrowDownLeft className="h-3 w-3 text-indigo-600" />
            Borrow Returned
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 capitalize font-mono">
            {type.replace('_', ' ')}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit & Transaction History"
        description="Immutable audit trail of component acquisitions, student loans, write-offs, and stock level adjustments."
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search transaction #, SKU, or audit notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Filter className="h-3 w-3" /> Type:
              </span>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Movement Types</option>
                <option value="stock_in">Stock In</option>
                <option value="stock_out">Stock Out</option>
                <option value="borrow_issued">Borrow Issued</option>
                <option value="borrow_returned">Borrow Returned</option>
                <option value="audit_adjustment">Audit Correction</option>
                <option value="damaged_loss">Damaged Loss</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[140px]">TXN Number</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Component / SKU</TableHead>
                <TableHead>Movement Type</TableHead>
                <TableHead className="text-right">Qty Delta</TableHead>
                <TableHead className="text-right">Stock Level</TableHead>
                <TableHead>Audit Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    Loading audit trail...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="p-0">
                    <EmptyState
                      icon={History}
                      title="No transactions logged"
                      description="No inventory movement records match your search query."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((txn) => (
                  <TableRow key={txn.id}>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {txn.transaction_number}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(txn.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-xs text-foreground">
                        {txn.component?.name || 'Component'}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {txn.component?.sku}
                      </div>
                    </TableCell>
                    <TableCell>{getTransactionBadge(txn.transaction_type)}</TableCell>
                    <TableCell className="text-right font-mono text-xs font-bold">
                      {txn.transaction_type === 'stock_in' ||
                      txn.transaction_type === 'borrow_returned' ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +{txn.quantity}
                        </span>
                      ) : (
                        <span className="text-rose-600 dark:text-rose-400">
                          -{txn.quantity}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground whitespace-nowrap">
                      <span>{txn.previous_quantity}</span>
                      <span className="mx-1">→</span>
                      <span className="font-semibold text-foreground">{txn.new_quantity}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[280px]">
                      <div className="line-clamp-2">{txn.notes || '—'}</div>
                      {txn.performer && (
                        <div className="text-[10px] text-muted-foreground/80 flex items-center gap-1 mt-0.5">
                          <ShieldCheck className="h-3 w-3 text-primary" />
                          <span>{txn.performer.full_name}</span>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
