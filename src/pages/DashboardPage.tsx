import React from 'react';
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
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';

export const DashboardPage: React.FC = () => {
  const { user, profile, isAdmin, isStaff, role } = useAuth();
  const userName = user?.full_name || profile?.full_name || 'Laboratory Member';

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
      </div>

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
              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-mono text-[11px]">
                    1
                  </span>
                  <span>Browse Catalog</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Explore available sensors, ICs, dev boards, and verify in-stock quantities.
                </p>
              </div>

              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-mono text-[11px]">
                    2
                  </span>
                  <span>Submit Request</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Add components to a single borrow request with your project purpose and expected return date.
                </p>
              </div>

              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-mono text-[11px]">
                    3
                  </span>
                  <span>Collect Hardware</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Once approved by staff, collect your components from the laboratory counter.
                </p>
              </div>

              <div className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-mono text-[11px]">
                    4
                  </span>
                  <span>Return on Time</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Return hardware on or before your return date to keep your borrowing privileges active.
                </p>
              </div>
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
