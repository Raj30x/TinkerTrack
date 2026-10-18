import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  ClipboardList,
  Users,
  FileBarChart,
  ArrowRight,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Package,
  PackageCheck,
  PackageMinus,
  AlertTriangle,
  RefreshCw,
  Loader2,
  TrendingDown,
  BarChart3,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { MetricCard } from '@/components/common/MetricCard';
import { reportsService, type DashboardMetrics } from '@/services/reports';

// ─── Metric definitions ───────────────────────────────────────────────────────

const METRIC_DEFINITIONS = {
  active_component_types:
    'Total distinct component types (SKUs) that are marked active in the catalog.',
  total_physical_units:
    'Sum of all physical units on-hand across every active component type.',
  total_available_units:
    'Sum of units currently available to be borrowed (not reserved or issued).',
  total_reserved_units:
    'Sum of units reserved against approved borrow requests awaiting physical issuance.',
  low_stock_count:
    'Active components where available quantity is above zero but at or below the configured minimum threshold.',
  pending_requests:
    'Borrow requests submitted by students that are awaiting staff review and approval.',
  issued_items:
    'Borrow requests currently in the "issued" or "partially returned" state — hardware is out of the lab.',
  overdue_items:
    'Issued or partially returned requests whose required return date has passed.',
};

// ─── Component ────────────────────────────────────────────────────────────────

export const DashboardPage: React.FC = () => {
  const { user, profile, isAdmin, isStaff, role } = useAuth();
  const userName = user?.full_name || profile?.full_name || 'Laboratory Member';

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    if (!isStaff) return;
    setIsLoadingMetrics(true);
    setMetricsError(null);
    try {
      const data = await reportsService.fetchDashboardMetrics();
      setMetrics(data);
    } catch (err: unknown) {
      setMetricsError(err instanceof Error ? err.message : 'Failed to load metrics.');
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const getRoleLabel = () => {
    switch (role) {
      case 'admin':
        return 'Administrator';
      case 'lab_assistant':
        return 'Lab Assistant';
      case 'faculty':
        return 'Faculty Member';
      case 'student':
      default:
        return 'Lab Member';
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 pb-5 border-b border-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Electronics Lab Overview
            </h1>
            <Badge variant="outline" className="font-mono text-xs capitalize">
              {getRoleLabel()}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome back, <span className="font-medium text-foreground">{userName}</span>
            {profile?.department ? ` • ${profile.department}` : ''}.
          </p>
        </div>
        {isStaff && (
          <Button
            variant="outline"
            size="sm"
            onClick={loadMetrics}
            disabled={isLoadingMetrics}
            className="text-xs self-start sm:self-center"
          >
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${isLoadingMetrics ? 'animate-spin' : ''}`} />
            Refresh Metrics
          </Button>
        )}
      </div>

      {/* Live Dashboard Metrics — Staff Only */}
      {isStaff && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live Laboratory Metrics
            </h2>
            {metrics?.generated_at && (
              <span className="text-[10px] text-muted-foreground font-mono">
                Updated {new Date(metrics.generated_at).toLocaleTimeString()}
              </span>
            )}
          </div>

          {isLoadingMetrics && !metrics && (
            <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-xs font-mono">Querying database metrics…</span>
            </div>
          )}

          {metricsError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              <span className="font-semibold">Metrics unavailable:</span> {metricsError}
            </div>
          )}

          {metrics && (
            <>
              {/* Row 1: Inventory metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-3">
                <MetricCard
                  title="Active Component Types"
                  value={metrics.active_component_types.toLocaleString()}
                  description={METRIC_DEFINITIONS.active_component_types}
                  icon={Cpu}
                  highlight="default"
                />
                <MetricCard
                  title="Total Physical Units"
                  value={metrics.total_physical_units.toLocaleString()}
                  description={METRIC_DEFINITIONS.total_physical_units}
                  icon={Package}
                  highlight="default"
                />
                <MetricCard
                  title="Available Units"
                  value={metrics.total_available_units.toLocaleString()}
                  description={METRIC_DEFINITIONS.total_available_units}
                  icon={PackageCheck}
                  highlight="success"
                />
                <MetricCard
                  title="Reserved Units"
                  value={metrics.total_reserved_units.toLocaleString()}
                  description={METRIC_DEFINITIONS.total_reserved_units}
                  icon={PackageMinus}
                  highlight={metrics.total_reserved_units > 0 ? 'warning' : 'default'}
                />
              </div>

              {/* Row 2: Operational metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricCard
                  title="Low Stock"
                  value={metrics.low_stock_count.toLocaleString()}
                  description={METRIC_DEFINITIONS.low_stock_count}
                  icon={TrendingDown}
                  highlight={metrics.low_stock_count > 0 ? 'warning' : 'default'}
                />
                <MetricCard
                  title="Pending Requests"
                  value={metrics.pending_requests.toLocaleString()}
                  description={METRIC_DEFINITIONS.pending_requests}
                  icon={ClipboardList}
                  highlight={metrics.pending_requests > 0 ? 'warning' : 'default'}
                />
                <MetricCard
                  title="Currently Issued"
                  value={metrics.issued_items.toLocaleString()}
                  description={METRIC_DEFINITIONS.issued_items}
                  icon={BarChart3}
                  highlight={metrics.issued_items > 0 ? 'default' : 'default'}
                />
                <MetricCard
                  title="Overdue Returns"
                  value={metrics.overdue_items.toLocaleString()}
                  description={METRIC_DEFINITIONS.overdue_items}
                  icon={AlertTriangle}
                  highlight={metrics.overdue_items > 0 ? 'danger' : 'default'}
                />
              </div>
            </>
          )}
        </section>
      )}

      {/* Core Laboratory Modules — Role-based */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
          Available Modules
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Component Catalog — All Users */}
          <Card className="hover:border-primary/40 transition-colors flex flex-col justify-between">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Component Inventory</CardTitle>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <Cpu className="h-4 w-4" />
                </div>
              </div>
              <CardDescription className="text-xs">
                Browse catalog components, verify available quantities, and check storage bin coordinates.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full text-xs">
                <Link to="/inventory">
                  Open Catalog <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Borrowing Requests — All Users */}
          <Card className="hover:border-primary/40 transition-colors flex flex-col justify-between">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">
                  {isStaff ? 'Borrowing Requests & Queue' : 'Borrowing Requests'}
                </CardTitle>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <ClipboardList className="h-4 w-4" />
                </div>
              </div>
              <CardDescription className="text-xs">
                {isStaff
                  ? 'Review pending loan requests, approve hardware, issue components, and record returns.'
                  : 'Submit component loan requests for lab projects and track approval status.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full text-xs">
                <Link to="/borrowing">
                  {isStaff ? 'Manage Requests' : 'View My Requests'}{' '}
                  <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* User Directory — Admin Only */}
          {isAdmin && (
            <Card className="hover:border-primary/40 transition-colors flex flex-col justify-between">
              <CardHeader className="p-5 pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">User Management</CardTitle>
                  <div className="rounded-md bg-primary/10 p-2 text-primary">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <CardDescription className="text-xs">
                  Administer user directory, assign access roles, and manage permissions.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <Button asChild variant="outline" size="sm" className="w-full text-xs">
                  <Link to="/users">
                    Manage Users <ArrowRight className="ml-1 h-3 w-3" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Reports & Audit — Staff Only */}
          {isStaff && (
            <Card className="hover:border-primary/40 transition-colors flex flex-col justify-between">
              <CardHeader className="p-5 pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Reports & Audit</CardTitle>
                  <div className="rounded-md bg-primary/10 p-2 text-primary">
                    <FileBarChart className="h-4 w-4" />
                  </div>
                </div>
                <CardDescription className="text-xs">
                  Audit logs, immutable transaction histories, and hardware utilization records.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <Button asChild variant="outline" size="sm" className="w-full text-xs">
                  <Link to="/reports">
                    View Reports <ArrowRight className="ml-1 h-3 w-3" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Role-Specific Information Panel */}
      {!isStaff ? (
        /* Regular User / Student Guide */
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                Laboratory Hardware Borrowing Guidelines
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Follow these simple steps when requesting electronic components for coursework or research.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  step: '1',
                  title: 'Browse Catalog',
                  desc: 'Explore available sensors, ICs, dev boards, and verify in-stock quantities.',
                },
                {
                  step: '2',
                  title: 'Submit Request',
                  desc: 'Add components to a single borrow request with your project purpose and expected return date.',
                },
                {
                  step: '3',
                  title: 'Collect Hardware',
                  desc: 'Once approved by staff, collect your components from the laboratory counter.',
                },
                {
                  step: '4',
                  title: 'Return on Time',
                  desc: 'Return hardware on or before your return date to keep your borrowing privileges active.',
                },
              ].map(({ step, title, desc }) => (
                <div key={step} className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-mono text-[11px]">
                      {step}
                    </span>
                    <span>{title}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Staff / Admin Quick Reference */
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                Staff Quick Reference & Operations
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Key operational responsibilities for laboratory staff and administrators.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Request Approval</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Review student borrowing requests. Approvals automatically reserve physical stock.
                </p>
              </div>

              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Layers className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                  <span>Hardware Issuance</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Physically hand over hardware and issue in system to update physical inventory levels.
                </p>
              </div>

              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Stock Returns</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Process full or partial returns to restore components back to active catalog stock.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DashboardPage;
