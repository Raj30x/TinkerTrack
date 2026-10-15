import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  AlertTriangle,
  ClipboardList,
  ArrowRight,
  PlusCircle,
  PackageCheck,
  Building2,
  Clock,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { MetricCard } from '@/components/common/MetricCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { inventoryService } from '@/services/inventory';
import { borrowingService } from '@/services/borrowing';
import { useAuth } from '@/hooks/useAuth';
import { formatDate } from '@/lib/utils';
import type {
  LabInventoryMetrics,
  BorrowRequestWithDetails,
  InventoryTransactionWithDetails,
} from '@/types/inventory';

export const DashboardPage: React.FC = () => {
  const { role, canManageStock, isStudent } = useAuth();
  const [metrics, setMetrics] = useState<LabInventoryMetrics | null>(null);
  const [recentRequests, setRecentRequests] = useState<BorrowRequestWithDetails[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<
    InventoryTransactionWithDetails[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        setIsLoading(true);
        const [m, r, t] = await Promise.all([
          inventoryService.getMetrics(),
          borrowingService.getRequests({ pageSize: 5 }),
          inventoryService.getTransactions(),
        ]);
        setMetrics(m);
        setRecentRequests(r.data);
        setRecentTransactions(t.slice(0, 5));
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadDashboard();
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Electronics Lab Overview"
        description="Real-time component inventory status, active student loan requests, and auditable movements."
        actions={
          <div className="flex items-center gap-2">
            {canManageStock && (
              <Button asChild size="sm" variant="outline">
                <Link to="/inventory">
                  <PlusCircle className="mr-1.5 h-4 w-4" />
                  Manage Inventory
                </Link>
              </Button>
            )}
            <Button asChild size="sm">
              <Link to="/requests">
                <ClipboardList className="mr-1.5 h-4 w-4" />
                {isStudent ? 'Request Component' : 'Review Requests'}
              </Link>
            </Button>
          </div>
        }
      />

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Catalog SKUs"
          value={isLoading ? '—' : metrics?.totalComponents ?? 0}
          description="Registered lab components"
          icon={Cpu}
        />
        <MetricCard
          title="Low Stock Alerts"
          value={isLoading ? '—' : metrics?.lowStockCount ?? 0}
          description="At or below minimum threshold"
          icon={AlertTriangle}
          highlight={metrics?.lowStockCount ? 'warning' : 'default'}
        />
        <MetricCard
          title="Pending Borrow Approvals"
          value={isLoading ? '—' : metrics?.pendingApprovalCount ?? 0}
          description="Awaiting staff authorization"
          icon={Clock}
          highlight={metrics?.pendingApprovalCount ? 'warning' : 'default'}
        />
        <MetricCard
          title="Active Hardware Loans"
          value={isLoading ? '—' : metrics?.activeBorrowRequests ?? 0}
          description="Currently issued to students"
          icon={PackageCheck}
          highlight="success"
        />
      </div>

      {/* Operational Highlights Split View */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Student Borrowing Requests */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold">
                Recent Borrow Requests
              </CardTitle>
              <CardDescription>
                Component reservations and student checkouts
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/requests" className="flex items-center gap-1">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Req #</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRequests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                      No borrow requests recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  recentRequests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {req.request_number}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-xs">
                        <span className="font-medium text-foreground">
                          {req.project_name || req.purpose}
                        </span>
                        {req.student && (
                          <div className="text-[11px] text-muted-foreground">
                            {req.student.full_name} ({req.student.student_id || 'ID N/A'})
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(req.requested_at)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={req.status} type="request" />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Recent Auditable Transactions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold">
                Stock Movement Log
              </CardTitle>
              <CardDescription>
                Auditable transaction history and stock changes
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/transactions" className="flex items-center gap-1">
                View audit <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>TXN #</TableHead>
                  <TableHead>Component</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                      No stock transactions recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  recentTransactions.map((txn) => (
                    <TableRow key={txn.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {txn.transaction_number}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">
                          {txn.component?.name || 'Component'}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {txn.component?.sku}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs capitalize">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-mono">
                          {txn.transaction_type.replace('_', ' ')}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold">
                        {txn.transaction_type === 'stock_in' ||
                        txn.transaction_type === 'borrow_returned'
                          ? `+${txn.quantity}`
                          : `-${txn.quantity}`}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Lab Facilities & Operational Quick Notice */}
      <Card className="border-border bg-muted/20">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-md bg-primary/10 p-2 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-foreground">
                Institutional Laboratory Guidelines
              </h4>
              <p className="mt-0.5 text-xs text-muted-foreground">
                All components must be scanned and registered before loan handover. Maximum borrowing period is 14 days for standard coursework, or 30 days for senior capstone projects.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-border bg-card px-2.5 py-1 text-xs font-mono text-muted-foreground">
              Role: <strong className="text-foreground capitalize">{role.replace('_', ' ')}</strong>
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
