import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Shield,
  UserCheck,
  Search,
  Loader2,
  RefreshCw,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  GraduationCap,
  Wrench,
  BadgeCheck,
  Mail,
  IdCard,
  Building2,
  CalendarDays,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/auth';
import type { Profile, UserRole, AccessRequest } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

// ── helpers ───────────────────────────────────────────────────────────────
const ROLE_LABEL: Record<string, string> = {
  student: 'Student',
  lab_assistant: 'Lab assistant',
  faculty: 'Faculty',
  admin: 'Administrator',
};
const roleLabel = (r: string) => ROLE_LABEL[r] ?? r.replace('_', ' ');

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

type RoleFilter = 'all' | UserRole;
type TabKey = 'roster' | 'requests';

// ── small pieces ──────────────────────────────────────────────────────────
const Avatar: React.FC<{ name: string }> = ({ name }) => (
  <span
    aria-hidden
    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground"
  >
    {name.trim().charAt(0).toUpperCase() || '?'}
  </span>
);

const RequestStatusBadge: React.FC<{ status: AccessRequest['status'] }> = ({ status }) => {
  if (status === 'pending')
    return (
      <Badge variant="outline" className="gap-1 border-amber-500/50 bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-400">
        <Clock className="h-3 w-3" aria-hidden /> Needs your review
      </Badge>
    );
  if (status === 'approved')
    return (
      <Badge variant="outline" className="gap-1 border-emerald-500/50 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3" aria-hidden /> Approved
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1 border-destructive/50 bg-destructive/10 text-xs font-semibold text-destructive">
      <XCircle className="h-3 w-3" aria-hidden /> Rejected
    </Badge>
  );
};

// ════════════════════════════════════════════════════════════════════════════
export const UsersPage: React.FC = () => {
  const { user: currentUser, isAdmin } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingRequests, setIsLoadingRequests] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [tab, setTab] = useState<TabKey>('roster');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await authService.fetchAllProfiles();
      setProfiles(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to retrieve user directory.';
      toast.error('Could not load users', { description: message });
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadAccessRequests = useCallback(async () => {
    setIsLoadingRequests(true);
    try {
      const data = await authService.fetchAccessRequests();
      setAccessRequests((data || []) as AccessRequest[]);
    } catch {
      // Table may not be populated yet
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadProfiles(), loadAccessRequests()]);
  }, [loadProfiles, loadAccessRequests]);

  useEffect(() => {
    if (isAdmin) {
      refreshAll();
    } else {
      setIsLoading(false);
    }
  }, [isAdmin, refreshAll]);

  const handleRoleChange = async (userId: string, targetRole: UserRole) => {
    if (userId === currentUser?.id && targetRole !== 'admin') {
      toast.error('You cannot change your own role', {
        description: 'Removing your own Administrator role would lock you out of the lab system.',
      });
      return;
    }

    setUpdatingUserId(userId);
    try {
      const updated = await authService.updateUserRole(userId, targetRole);
      setProfiles((prev) =>
        prev.map((p) => (p.id === userId ? { ...p, role: updated.role, updated_at: updated.updated_at } : p))
      );
      toast.success('Role updated', {
        description: `This person is now a ${roleLabel(targetRole).toLowerCase()}.`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'The database rejected the role change.';
      toast.error('Role was not changed', { description: message });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleApproveRequest = async (requestId: string) => {
    setProcessingRequestId(requestId);
    try {
      await authService.approveAccessRequest(requestId);
      toast.success('Request approved', {
        description: 'The account now has the requested role.',
      });
      await refreshAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to approve request.';
      toast.error('Could not approve request', { description: msg });
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    setProcessingRequestId(requestId);
    try {
      await authService.rejectAccessRequest(requestId);
      toast.info('Request rejected', {
        description: 'The request was marked as rejected.',
      });
      await loadAccessRequests();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reject request.';
      toast.error('Could not reject request', { description: msg });
    } finally {
      setProcessingRequestId(null);
    }
  };

  // ── derived data ────────────────────────────────────────────────────────
  const filteredProfiles = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return profiles.filter((p) => {
      const matchesSearch =
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        (p.department && p.department.toLowerCase().includes(q)) ||
        (p.student_or_staff_id && p.student_or_staff_id.toLowerCase().includes(q));
      return matchesSearch && (roleFilter === 'all' || p.role === roleFilter);
    });
  }, [profiles, searchQuery, roleFilter]);

  const pendingRequests = accessRequests.filter((r) => r.status === 'pending');
  // pending first so the admin sees what needs a decision at the top
  const sortedRequests = useMemo(
    () => [...accessRequests].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending')),
    [accessRequests]
  );

  const counts = useMemo(
    () => ({
      all: profiles.length,
      student: profiles.filter((p) => p.role === 'student').length,
      lab_assistant: profiles.filter((p) => p.role === 'lab_assistant').length,
      faculty: profiles.filter((p) => p.role === 'faculty').length,
      admin: profiles.filter((p) => p.role === 'admin').length,
    }),
    [profiles]
  );

  const getRoleBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'destructive';
      case 'lab_assistant':
        return 'secondary';
      case 'faculty':
        return 'outline';
      case 'student':
      default:
        return 'success';
    }
  };

  const busy = isLoading || isLoadingRequests;
  const filtersActive = roleFilter !== 'all' || searchQuery.trim() !== '';
  const clearFilters = () => {
    setRoleFilter('all');
    setSearchQuery('');
  };

  // role picker, shared by the mobile cards and the desktop table
  const RolePicker = ({ p }: { p: Profile }) => {
    const isSelf = p.id === currentUser?.id;
    const updating = updatingUserId === p.id;
    return (
      <div>
        <div className="flex items-center gap-2">
          <select
            aria-label={`Change role for ${p.full_name}`}
            disabled={updating}
            value={p.role}
            onChange={(e) => handleRoleChange(p.id, e.target.value as UserRole)}
            className={`h-11 w-full cursor-pointer rounded-lg border border-border bg-background px-3 text-base text-foreground disabled:opacity-50 md:h-9 md:w-auto md:text-sm ${focusRing}`}
          >
            <option value="student">Student</option>
            <option value="lab_assistant">Lab assistant</option>
            <option value="faculty">Faculty</option>
            <option value="admin">Administrator</option>
          </select>
          {updating && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-label="Saving" />}
        </div>
        {isSelf && <p className="mt-1 text-xs text-muted-foreground md:text-right">Your own role is locked in.</p>}
      </div>
    );
  };

  const roleChips: { key: RoleFilter; label: string; icon: React.ElementType }[] = [
    { key: 'all', label: 'Everyone', icon: Users },
    { key: 'student', label: 'Students', icon: GraduationCap },
    { key: 'lab_assistant', label: 'Lab assistants', icon: Wrench },
    { key: 'faculty', label: 'Faculty', icon: BadgeCheck },
    { key: 'admin', label: 'Admins', icon: Shield },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Users &amp; Roles</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400">
              <Lock className="h-3 w-3" aria-hidden />Admins only
            </span>
          </div>
          <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
            Manage lab accounts, assign roles, and review access requests from faculty and lab assistants.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={refreshAll}
          disabled={busy}
          className="h-9 w-full shrink-0 gap-1.5 rounded-full text-xs sm:w-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden />
          {busy ? 'Updating…' : 'Refresh'}
        </Button>
      </div>

      {/* ── Not an admin ───────────────────────────────────────────────── */}
      {!isAdmin && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Lock className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-3 text-base font-semibold text-foreground">This page is for administrators</p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              Ask a lab administrator if you need your role changed.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ── Needs attention ────────────────────────────────────────────── */}
      {isAdmin && pendingRequests.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
            <FileText className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-foreground">
              {pendingRequests.length} {pendingRequests.length === 1 ? 'person is' : 'people are'} waiting for access
            </p>
            <p className="text-sm text-muted-foreground">Review their details, then approve or reject.</p>
          </div>
          <Button onClick={() => setTab('requests')} className="h-11 w-full gap-2 sm:w-auto">
            Review requests <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      )}

      {/* ── Tabs ───────────────────────────────────────────────────────── */}
      {isAdmin && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)} className="space-y-4">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 bg-muted p-1 sm:inline-grid sm:w-auto">
            <TabsTrigger value="roster" className="min-h-[44px] gap-2 text-sm">
              <Users className="h-4 w-4" aria-hidden />
              <span>All users</span>
              <Badge variant="secondary" className="px-1.5 py-0 text-xs">{profiles.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="requests" className="min-h-[44px] gap-2 text-sm">
              <FileText className="h-4 w-4" aria-hidden />
              <span>Access requests</span>
              {pendingRequests.length > 0 && (
                <Badge variant="destructive" className="px-1.5 py-0 text-xs font-bold">{pendingRequests.length} new</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* ── Tab 1: everyone ─────────────────────────────────────────── */}
          <TabsContent value="roster" className="space-y-4">
            <Card className="border-border bg-card">
              <CardHeader className="space-y-4 pb-3">
                <div>
                  <CardTitle className="text-lg font-semibold">All users</CardTitle>
                  <CardDescription className="text-sm">
                    Use the box in each row to change what someone is allowed to do.
                  </CardDescription>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    type="search"
                    aria-label="Search users"
                    placeholder="Search by name, email, ID or department"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-11 rounded-full pl-10 text-base sm:text-sm"
                  />
                </div>

                {/* role filter chips — scroll sideways on phones */}
                <div role="group" aria-label="Filter by role" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {roleChips.map(({ key, label, icon: Icon }) => {
                    const active = roleFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRoleFilter(key)}
                        className={[
                          'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition',
                          active
                            ? 'border-foreground bg-foreground text-background'
                            : 'border-border bg-background text-foreground hover:bg-muted',
                          focusRing,
                        ].join(' ')}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                        {label}
                        <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? 'bg-background/20' : 'bg-muted'}`}>
                          {counts[key]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </CardHeader>

              <CardContent className="pt-0">
                {isLoading ? (
                  <div className="flex min-h-[240px] flex-col items-center justify-center gap-2" role="status">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
                    <p className="text-sm text-muted-foreground">Loading users…</p>
                  </div>
                ) : filteredProfiles.length === 0 ? (
                  <div className="flex min-h-[200px] flex-col items-center justify-center p-6 text-center">
                    <Users className="mb-2 h-8 w-8 text-muted-foreground/50" aria-hidden />
                    <p className="text-base font-medium text-foreground">
                      {profiles.length === 0 ? 'No accounts yet' : 'No one matches your search'}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {profiles.length === 0 ? 'People appear here after they sign up.' : 'Try a different word or show everyone.'}
                    </p>
                    {filtersActive && (
                      <Button variant="outline" onClick={clearFilters} className="mt-3 h-10 rounded-full px-4">
                        Show everyone
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
                      Showing {filteredProfiles.length} of {profiles.length} {profiles.length === 1 ? 'person' : 'people'}
                    </p>

                    {/* Mobile: one card per person */}
                    <ul className="space-y-3 md:hidden">
                      {filteredProfiles.map((p) => {
                        const isSelf = p.id === currentUser?.id;
                        return (
                          <li key={p.id} className="rounded-2xl border border-border bg-background p-4">
                            <div className="flex items-start gap-3">
                              <Avatar name={p.full_name} />
                              <div className="min-w-0 flex-1">
                                <p className="flex flex-wrap items-center gap-1.5 text-base font-semibold text-foreground">
                                  {p.full_name}
                                  {isSelf && <Badge variant="outline" className="px-1.5 py-0 text-xs">You</Badge>}
                                </p>
                                <p className="flex items-center gap-1.5 break-all text-sm text-muted-foreground">
                                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden /> {p.email}
                                </p>
                              </div>
                              <Badge variant={getRoleBadgeVariant(p.role)} className="shrink-0 text-xs">{roleLabel(p.role)}</Badge>
                            </div>

                            <dl className="mt-3 grid grid-cols-1 gap-1.5 text-sm text-muted-foreground">
                              <div className="flex items-center gap-2">
                                <IdCard className="h-4 w-4 shrink-0" aria-hidden />
                                <dt className="sr-only">ID</dt>
                                <dd>{p.student_or_staff_id || 'No ID on file'}</dd>
                              </div>
                              <div className="flex items-center gap-2">
                                <Building2 className="h-4 w-4 shrink-0" aria-hidden />
                                <dt className="sr-only">Department</dt>
                                <dd>{p.department || 'General lab'}</dd>
                              </div>
                              <div className="flex items-center gap-2">
                                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                                <dt className="sr-only">Joined</dt>
                                <dd>Joined {fmtDate(p.created_at)}</dd>
                              </div>
                            </dl>

                            <div className="mt-3 border-t border-border pt-3">
                              <p className="mb-1.5 text-sm font-medium text-foreground">Change role</p>
                              <RolePicker p={p} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {/* Desktop: table */}
                    <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-sm font-semibold">Person</TableHead>
                            <TableHead className="text-sm font-semibold">ID and department</TableHead>
                            <TableHead className="text-sm font-semibold">Role now</TableHead>
                            <TableHead className="text-sm font-semibold">Joined</TableHead>
                            <TableHead className="text-right text-sm font-semibold">Change role</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredProfiles.map((p) => {
                            const isSelf = p.id === currentUser?.id;
                            return (
                              <TableRow key={p.id}>
                                <TableCell className="py-3">
                                  <div className="flex items-center gap-3">
                                    <Avatar name={p.full_name} />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                        {p.full_name}
                                        {isSelf && <Badge variant="outline" className="px-1.5 py-0 text-xs">You</Badge>}
                                      </div>
                                      <div className="text-sm text-muted-foreground">{p.email}</div>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="py-3 text-sm">
                                  <div className="text-foreground">{p.student_or_staff_id || 'No ID on file'}</div>
                                  <div className="text-muted-foreground">{p.department || 'General lab'}</div>
                                </TableCell>
                                <TableCell className="py-3">
                                  <Badge variant={getRoleBadgeVariant(p.role)} className="text-xs">{roleLabel(p.role)}</Badge>
                                </TableCell>
                                <TableCell className="py-3 text-sm text-muted-foreground">{fmtDate(p.created_at)}</TableCell>
                                <TableCell className="py-3">
                                  <div className="flex justify-end"><RolePicker p={p} /></div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Tab 2: access requests ──────────────────────────────────── */}
          <TabsContent value="requests" className="space-y-4">
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-semibold">Access requests</CardTitle>
                <CardDescription className="text-sm">
                  People asking to become faculty or lab staff. Check their details, then approve or reject.
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0">
                {isLoadingRequests ? (
                  <div className="flex min-h-[180px] flex-col items-center justify-center gap-2" role="status">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
                    <p className="text-sm text-muted-foreground">Loading requests…</p>
                  </div>
                ) : accessRequests.length === 0 ? (
                  <div className="flex min-h-[160px] flex-col items-center justify-center p-6 text-center">
                    <Clock className="mb-2 h-8 w-8 text-muted-foreground/50" aria-hidden />
                    <p className="text-base font-medium text-foreground">No requests yet</p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      When someone asks for faculty or lab staff access while signing up, it will show up here.
                    </p>
                  </div>
                ) : (
                  <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {sortedRequests.map((req) => {
                      const isProcessing = processingRequestId === req.id;
                      const isPending = req.status === 'pending';
                      return (
                        <li
                          key={req.id}
                          className={`flex flex-col rounded-2xl border bg-background p-4 ${
                            isPending ? 'border-amber-500/50' : 'border-border'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <Avatar name={req.full_name} />
                            <div className="min-w-0 flex-1">
                              <p className="text-base font-semibold text-foreground">{req.full_name}</p>
                              <p className="break-all text-sm text-muted-foreground">{req.email}</p>
                              {req.staff_or_employee_id && (
                                <p className="text-sm text-muted-foreground">ID: {req.staff_or_employee_id}</p>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <RequestStatusBadge status={req.status} />
                            <Badge variant={req.requested_role === 'faculty' ? 'outline' : 'secondary'} className="text-xs">
                              Wants: {roleLabel(req.requested_role)}
                            </Badge>
                          </div>

                          <dl className="mt-3 space-y-2 text-sm">
                            <div>
                              <dt className="font-medium text-foreground">Department</dt>
                              <dd className="text-muted-foreground">{req.department || 'Not given'}</dd>
                            </div>
                            <div>
                              <dt className="font-medium text-foreground">Why they need access</dt>
                              <dd className="whitespace-pre-line leading-relaxed text-muted-foreground">{req.reason || 'No reason given'}</dd>
                            </div>
                            <div className="text-xs text-muted-foreground">Sent {fmtDate(req.created_at)}</div>
                          </dl>

                          <div className="mt-4 border-t border-border pt-3">
                            {isPending ? (
                              <div className="grid grid-cols-2 gap-2">
                                <Button
                                  disabled={isProcessing}
                                  onClick={() => handleApproveRequest(req.id)}
                                  className="h-11 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                                >
                                  {isProcessing ? (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-label="Working" />
                                  ) : (
                                    <>
                                      <CheckCircle2 className="h-4 w-4" aria-hidden /> Approve
                                    </>
                                  )}
                                </Button>
                                <Button
                                  variant="outline"
                                  disabled={isProcessing}
                                  onClick={() => handleRejectRequest(req.id)}
                                  className="h-11 gap-1.5 border-destructive/50 text-destructive hover:bg-destructive/10"
                                >
                                  <XCircle className="h-4 w-4" aria-hidden /> Reject
                                </Button>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">This request has already been decided.</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* ── What each role can do ──────────────────────────────────────── */}
      <Card className="border-border bg-muted/20">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Shield className="h-4 w-4 text-primary" aria-hidden /> What each role can do
          </CardTitle>
          <CardDescription className="text-sm">Check this before you change someone’s role.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
          {[
            { icon: 'text-emerald-600', title: 'Student', text: 'Browse the catalog, request components and track their own loans. Cannot change stock.' },
            { icon: 'text-blue-600', title: 'Lab assistant', text: 'Manage inventory, process eligible requests, and issue and receive equipment.' },
            { icon: 'text-destructive', title: 'Administrator', text: 'Change user roles, manage system settings and view audit logs.' },
          ].map((r) => (
            <div key={r.title} className="space-y-1 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <UserCheck className={`h-4 w-4 ${r.icon}`} aria-hidden />
                {r.title}
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{r.text}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default UsersPage;