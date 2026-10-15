import React, { useEffect, useState, useMemo } from 'react';
import {
  ClipboardList,
  Plus,
  CheckCircle2,
  PackageOpen,
  RotateCcw,
  User,
  Calendar,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { borrowingService } from '@/services/borrowing';
import { inventoryService } from '@/services/inventory';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, formatShortDate } from '@/lib/utils';
import type {
  BorrowRequestWithDetails,
  ComponentWithRelations,
  BorrowRequestStatus,
} from '@/types/inventory';

export const RequestsPage: React.FC = () => {
  const { user, canApproveRequests } = useAuth();
  const [requests, setRequests] = useState<BorrowRequestWithDetails[]>([]);
  const [availableComponents, setAvailableComponents] = useState<ComponentWithRelations[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // New Request Modal state
  const [isNewRequestOpen, setIsNewRequestOpen] = useState(false);
  const [purpose, setPurpose] = useState('');
  const [projectName, setProjectName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [requestNotes, setRequestNotes] = useState('');
  const [selectedItems, setSelectedItems] = useState<
    Array<{ componentId: string; quantity: number }>
  >([]);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  // Status Action Modal state
  const [activeActionRequest, setActiveActionRequest] = useState<BorrowRequestWithDetails | null>(
    null
  );
  const [targetStatus, setTargetStatus] = useState<BorrowRequestStatus | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [reqRes, compRes] = await Promise.all([
        borrowingService.getRequests(),
        inventoryService.getComponents(),
      ]);
      setRequests(reqRes.data);
      setAvailableComponents(compRes.data.filter((c) => c.available_quantity > 0));
    } catch (err) {
      console.error('Failed to load borrowing requests', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter requests
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchesSearch =
        search === '' ||
        r.request_number.toLowerCase().includes(search.toLowerCase()) ||
        r.purpose.toLowerCase().includes(search.toLowerCase()) ||
        (r.project_name && r.project_name.toLowerCase().includes(search.toLowerCase())) ||
        (r.student?.full_name &&
          r.student.full_name.toLowerCase().includes(search.toLowerCase()));

      return matchesStatus && matchesSearch;
    });
  }, [requests, statusFilter, search]);

  // Handle adding an item to new request draft
  const handleAddItem = (componentId: string) => {
    if (selectedItems.some((i) => i.componentId === componentId)) return;
    setSelectedItems([...selectedItems, { componentId, quantity: 1 }]);
  };

  const handleUpdateItemQty = (componentId: string, quantity: number) => {
    setSelectedItems(
      selectedItems.map((i) =>
        i.componentId === componentId ? { ...i, quantity: Math.max(1, quantity) } : i
      )
    );
  };

  const handleRemoveItem = (componentId: string) => {
    setSelectedItems(selectedItems.filter((i) => i.componentId !== componentId));
  };

  // Submit New Request
  const handleSubmitNewRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setRequestError(null);

    if (selectedItems.length === 0) {
      setRequestError('Please select at least one component to request.');
      return;
    }

    if (!purpose.trim()) {
      setRequestError('Purpose of borrowing is required.');
      return;
    }

    if (!returnDate) {
      setRequestError('Expected return date is required.');
      return;
    }

    const targetDate = new Date(returnDate);
    if (targetDate <= new Date()) {
      setRequestError('Expected return date must be in the future.');
      return;
    }

    try {
      setIsSubmittingRequest(true);
      await borrowingService.createRequest(
        {
          purpose,
          project_name: projectName || null,
          course_code: courseCode || null,
          expected_return_date: new Date(returnDate).toISOString(),
          notes: requestNotes || null,
          items: selectedItems.map((i) => ({
            component_id: i.componentId,
            quantity_requested: i.quantity,
          })),
        },
        user.id
      );

      setIsNewRequestOpen(false);
      setPurpose('');
      setProjectName('');
      setCourseCode('');
      setReturnDate('');
      setRequestNotes('');
      setSelectedItems([]);
      await loadData();
    } catch (err: unknown) {
      setRequestError(err instanceof Error ? err.message : 'Failed to submit borrow request');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  // Submit Status Transition (Approve / Issue / Return)
  const handleStatusTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeActionRequest || !targetStatus || !user) return;
    setActionError(null);

    try {
      setIsSubmittingAction(true);
      await borrowingService.updateStatus(
        activeActionRequest.id,
        targetStatus,
        user.id,
        actionNotes
      );
      setActiveActionRequest(null);
      setTargetStatus(null);
      setActionNotes('');
      await loadData();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to update request status');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Borrowing Requests"
        description="Track student laboratory loan requests, authorizations, hardware issuance, and component returns."
        actions={
          <Button size="sm" onClick={() => setIsNewRequestOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Borrow Request
          </Button>
        }
      />

      {/* Filter Tabs */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All Requests' },
                { id: 'pending', label: 'Pending Approval' },
                { id: 'approved', label: 'Approved (Reserved)' },
                { id: 'issued', label: 'Currently Issued' },
                { id: 'returned', label: 'Returned' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-64">
              <Input
                placeholder="Search request #, student, or project..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Requests Data Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[130px]">Request #</TableHead>
                <TableHead>Student / Project</TableHead>
                <TableHead>Requested Items</TableHead>
                <TableHead>Expected Return</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    Loading requests...
                  </TableCell>
                </TableRow>
              ) : filteredRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState
                      icon={ClipboardList}
                      title="No requests match the filter"
                      description="There are currently no borrowing requests in this category. Students can submit requests for hardware components."
                      actionLabel="Create Request"
                      onAction={() => setIsNewRequestOpen(true)}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filteredRequests.map((req) => (
                  <TableRow key={req.id}>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {req.request_number}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground text-xs">
                        {req.project_name || req.purpose}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {req.student?.full_name || 'Student'}
                        </span>
                        {req.course_code && (
                          <span className="rounded bg-muted px-1.5 font-mono text-[10px]">
                            {req.course_code}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {req.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center gap-1.5 text-xs text-foreground"
                          >
                            <span className="font-mono font-semibold text-primary">
                              {it.quantity_requested}x
                            </span>
                            <span className="truncate max-w-[200px]">
                              {it.component?.name || 'Component'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <div className="flex items-center gap-1 text-foreground">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {formatShortDate(req.expected_return_date)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Requested {formatDate(req.requested_at)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={req.status} type="request" />
                    </TableCell>
                    <TableCell className="text-right">
                      {/* Role-governed actions */}
                      <div className="flex items-center justify-end gap-1.5">
                        {canApproveRequests && req.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => {
                              setActiveActionRequest(req);
                              setTargetStatus('approved');
                              setActionError(null);
                              setActionNotes('');
                            }}
                            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                            Approve
                          </Button>
                        )}

                        {canApproveRequests && req.status === 'approved' && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => {
                              setActiveActionRequest(req);
                              setTargetStatus('issued');
                              setActionError(null);
                              setActionNotes('');
                            }}
                            className="h-8 text-xs bg-amber-600 hover:bg-amber-700"
                          >
                            <PackageOpen className="mr-1 h-3.5 w-3.5" />
                            Issue
                          </Button>
                        )}

                        {canApproveRequests && req.status === 'issued' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setActiveActionRequest(req);
                              setTargetStatus('returned');
                              setActionError(null);
                              setActionNotes('');
                            }}
                            className="h-8 text-xs"
                          >
                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                            Return
                          </Button>
                        )}

                        {!canApproveRequests && (
                          <span className="text-xs text-muted-foreground font-mono">
                            {req.status === 'pending' ? 'Under Review' : 'Active Loan'}
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* New Borrow Request Modal */}
      <Dialog open={isNewRequestOpen} onOpenChange={setIsNewRequestOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <form onSubmit={handleSubmitNewRequest}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-primary" />
                Submit Borrow Request
              </DialogTitle>
              <DialogDescription>
                Request laboratory components for academic coursework or senior capstone projects.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-sm">
              {requestError && (
                <div className="rounded-md bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                  {requestError}
                </div>
              )}

              {/* Component Selector */}
              <div className="space-y-2">
                <Label>Select Components to Borrow</Label>
                <div className="flex gap-2">
                  <select
                    id="component-select"
                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAddItem(e.target.value);
                        e.target.value = '';
                      }
                    }}
                  >
                    <option value="" disabled>
                      -- Choose a component from catalog --
                    </option>
                    {availableComponents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.sku}) — {c.available_quantity} available
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Items List */}
                <div className="rounded-md border border-border bg-muted/20 p-2.5 space-y-2 max-h-40 overflow-y-auto">
                  {selectedItems.length === 0 ? (
                    <div className="text-center py-3 text-xs text-muted-foreground">
                      No components added yet. Select components from the dropdown above.
                    </div>
                  ) : (
                    selectedItems.map((item) => {
                      const comp = availableComponents.find((c) => c.id === item.componentId);
                      return (
                        <div
                          key={item.componentId}
                          className="flex items-center justify-between rounded bg-card p-2 text-xs border border-border"
                        >
                          <div>
                            <div className="font-medium text-foreground">{comp?.name}</div>
                            <div className="font-mono text-[10px] text-muted-foreground">
                              {comp?.sku} (Max: {comp?.available_quantity})
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">Qty:</span>
                            <Input
                              type="number"
                              min="1"
                              max={comp?.available_quantity || 1}
                              value={item.quantity}
                              onChange={(e) =>
                                handleUpdateItemQty(
                                  item.componentId,
                                  parseInt(e.target.value) || 1
                                )
                              }
                              className="h-7 w-16 text-xs text-center"
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveItem(item.componentId)}
                              className="h-7 px-2 text-rose-600 hover:text-rose-700"
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="req-project">Project / Experiment Name</Label>
                  <Input
                    id="req-project"
                    placeholder="e.g. AgriSense IoT Node"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="req-course">Course Code</Label>
                  <Input
                    id="req-course"
                    placeholder="e.g. ECE-499"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="req-purpose">Borrowing Purpose *</Label>
                <textarea
                  id="req-purpose"
                  rows={2}
                  placeholder="Explain how components will be used in the lab..."
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="req-returndate">Expected Return Date *</Label>
                <Input
                  id="req-returndate"
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsNewRequestOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmittingRequest}>
                {isSubmittingRequest ? 'Submitting...' : 'Submit Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Action Confirmation Modal (Approve / Issue / Return) */}
      <Dialog
        open={Boolean(activeActionRequest)}
        onOpenChange={(open) => !open && setActiveActionRequest(null)}
      >
        <DialogContent className="sm:max-w-[480px]">
          <form onSubmit={handleStatusTransition}>
            <DialogHeader>
              <DialogTitle className="capitalize">
                Confirm {targetStatus} for {activeActionRequest?.request_number}
              </DialogTitle>
              <DialogDescription>
                {targetStatus === 'approved' &&
                  'Approving will reserve the requested component quantities in inventory.'}
                {targetStatus === 'issued' &&
                  'Issuing will confirm hardware handover to the student.'}
                {targetStatus === 'returned' &&
                  'Returning will restore available component quantities back to stock.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-sm">
              {actionError && (
                <div className="rounded-md bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200">
                  {actionError}
                </div>
              )}

              <div className="rounded-md bg-muted/40 p-3 text-xs space-y-1.5">
                <div className="text-muted-foreground">Components involved:</div>
                {activeActionRequest?.items.map((it) => (
                  <div key={it.id} className="font-mono font-medium text-foreground">
                    • {it.quantity_requested}x {it.component.name} ({it.component.sku})
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <Label htmlFor="action-notes">Staff Action Notes</Label>
                <textarea
                  id="action-notes"
                  rows={3}
                  placeholder="Verification notes, serial numbers checked, condition upon return..."
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveActionRequest(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmittingAction}>
                {isSubmittingAction ? 'Processing...' : `Confirm ${targetStatus}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
