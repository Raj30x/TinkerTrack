import React, { useState, useEffect, useCallback } from 'react';
import { Users, Shield, UserCheck, Search, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/auth';
import type { Profile, UserRole } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';

export const UsersPage: React.FC = () => {
  const { user: currentUser, isAdmin } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await authService.fetchAllProfiles();
      setProfiles(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to retrieve user directory.';
      toast.error('Directory Query Failed', { description: message });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadProfiles();
    } else {
      setIsLoading(false);
    }
  }, [isAdmin, loadProfiles]);

  const handleRoleChange = async (userId: string, targetRole: UserRole) => {
    if (userId === currentUser?.id && targetRole !== 'admin') {
      toast.error('Action Restricted', {
        description: 'You cannot revoke your own Administrator role to avoid laboratory lockout.',
      });
      return;
    }

    setUpdatingUserId(userId);
    try {
      const updated = await authService.updateUserRole(userId, targetRole);
      setProfiles((prev) =>
        prev.map((p) => (p.id === userId ? { ...p, role: updated.role, updated_at: updated.updated_at } : p))
      );
      toast.success('User Role Updated', {
        description: `Privileges updated to ${targetRole.replace('_', ' ').toUpperCase()} successfully.`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Role update rejected by database policy.';
      toast.error('Privilege Modification Failed', { description: message });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const filteredProfiles = profiles.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      (p.department && p.department.toLowerCase().includes(q)) ||
      (p.student_or_staff_id && p.student_or_staff_id.toLowerCase().includes(q))
    );
  });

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 pb-5 border-b border-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              User Directory & Role Authorization
            </h1>
            <Badge variant="outline" className="font-mono text-xs uppercase">
              Admin Exclusive
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Audit registered laboratory accounts, assign staff authorizations, and enforce access controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadProfiles}
            disabled={isLoading}
            className="text-xs"
          >
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Roster
          </Button>
        </div>
      </div>

      {/* Directory Content Card */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base font-semibold">Active Member Roster</CardTitle>
              <CardDescription className="text-xs">
                {profiles.length} registered institutional accounts tracked in database.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Filter by name, email, role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 text-xs h-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {isLoading ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground font-mono">
                Querying PostgreSQL profiles table with admin credentials...
              </p>
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center text-center p-6">
              <Users className="h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm font-medium text-foreground">No accounts match search criteria</p>
              <p className="text-xs text-muted-foreground">Try clearing or adjusting your search filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold">Name & Email</TableHead>
                    <TableHead className="text-xs font-semibold">ID & Department</TableHead>
                    <TableHead className="text-xs font-semibold">Current Role</TableHead>
                    <TableHead className="text-xs font-semibold">Registered</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Assign Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProfiles.map((p) => {
                    const isSelf = p.id === currentUser?.id;
                    const isRowUpdating = updatingUserId === p.id;

                    return (
                      <TableRow key={p.id}>
                        <TableCell className="py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold">
                              {p.full_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                {p.full_name}
                                {isSelf && (
                                  <Badge variant="outline" className="text-[9px] px-1 py-0">You</Badge>
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground font-mono">{p.email}</div>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="py-2.5 text-xs">
                          <div className="font-mono text-muted-foreground">
                            {p.student_or_staff_id || '—'}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {p.department || 'General Lab'}
                          </div>
                        </TableCell>

                        <TableCell className="py-2.5">
                          <Badge variant={getRoleBadgeVariant(p.role)} className="font-mono text-[10px] uppercase">
                            {p.role.replace('_', ' ')}
                          </Badge>
                        </TableCell>

                        <TableCell className="py-2.5 text-xs text-muted-foreground font-mono">
                          {new Date(p.created_at).toLocaleDateString()}
                        </TableCell>

                        <TableCell className="py-2.5 text-right">
                          <div className="flex justify-end gap-1">
                            <select
                              aria-label={`Change role for ${p.full_name}`}
                              disabled={isRowUpdating}
                              value={p.role}
                              onChange={(e) => handleRoleChange(p.id, e.target.value as UserRole)}
                              className="rounded border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono cursor-pointer disabled:opacity-50"
                            >
                              <option value="student">Student</option>
                              <option value="lab_assistant">Lab Assistant</option>
                              <option value="faculty">Faculty</option>
                              <option value="admin">Administrator</option>
                            </select>
                            {isRowUpdating && (
                              <Loader2 className="h-4 w-4 animate-spin text-primary self-center ml-1" />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Privileges Reference Card */}
      <Card className="border-border bg-muted/20">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Institutional Role Governance Guidelines
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
          <div className="rounded border border-border bg-card p-3 space-y-1">
            <div className="flex items-center gap-1 font-semibold text-foreground">
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Student</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Catalog browsing, equipment borrowing requests, and personal loan tracking. Zero stock modification.
            </p>
          </div>
          <div className="rounded border border-border bg-card p-3 space-y-1">
            <div className="flex items-center gap-1 font-semibold text-foreground">
              <UserCheck className="h-3.5 w-3.5 text-blue-600" />
              <span>Lab Assistant</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Routine inventory management, processing eligible requests, equipment issuance & return check-in.
            </p>
          </div>
          <div className="rounded border border-border bg-card p-3 space-y-1">
            <div className="flex items-center gap-1 font-semibold text-foreground">
              <UserCheck className="h-3.5 w-3.5 text-destructive" />
              <span>Administrator</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Full laboratory governance, approved user role modifications, system configuration, and audit logs.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default UsersPage;
