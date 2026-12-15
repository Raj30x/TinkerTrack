import { displayDeadline, loanDay, STUDENT_LOAN_DAYS } from '@/lib/loanDates';
import React, { useState, useEffect, useRef } from 'react';
import { errorMessage } from '@/lib/errorMessage';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Plus,
  Minus,
  Trash2,
  Loader2,
  Package,
  Search,
  AlertTriangle,
  ShoppingCart,
  X,
  ChevronRight,
  CheckCircle2,
  Cpu,
} from 'lucide-react';
import { makeBorrowRequestSchema, MAX_REQUEST_QUANTITY, type BorrowRequestFormValues } from '@/schemas/borrowing';
import { borrowingService } from '@/services/borrowing';
import { inventoryService } from '@/services/inventory';
import { useAuth } from '@/hooks/useAuth';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import type { ComponentWithRelations } from '@/types/inventory';

interface NewBorrowRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  initialComponent?: ComponentWithRelations;
}

const steps = ['Components', 'Details', 'Review'];

function StepBar({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0 mb-5">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <React.Fragment key={label}>
            <div className="flex flex-col items-center gap-1">
              <div
                className={[
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all',
                  done
                    ? 'bg-primary border-primary text-primary-foreground'
                    : active
                    ? 'border-primary text-primary bg-primary/10'
                    : 'border-border text-muted-foreground bg-muted/40',
                ].join(' ')}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
              </div>
              <span
                className={[
                  'text-xs font-semibold tracking-wide',
                  active ? 'text-primary' : done ? 'text-foreground' : 'text-muted-foreground',
                ].join(' ')}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={[
                  'flex-1 h-0.5 mb-4 mx-1 transition-all',
                  done ? 'bg-primary' : 'bg-border',
                ].join(' ')}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Quantity stepper ─────────────────────────────────────────────────────────
function QuantityStepper({
  value,
  name,
  min = 1,
  max = 100,
  onChange,
}: {
  value: number;
  name: string;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-0 border border-border rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label={`Decrease quantity for ${name}`}
        disabled={value <= min}
        className="px-2.5 py-1.5 hover:bg-muted disabled:opacity-40 transition-colors text-foreground"
      >
        <Minus className="h-3 w-3" />
      </button>
      <span className="w-10 text-center text-sm font-mono font-semibold text-foreground bg-muted/40 py-1.5 select-none">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label={`Increase quantity for ${name}`}
        disabled={value >= max}
        className="px-2.5 py-1.5 hover:bg-muted disabled:opacity-40 transition-colors text-foreground"
      >
        <Plus className="h-3 w-3" />
      </button>
    </div>
  );
}

// ─── Main dialog ─────────────────────────────────────────────────────────────
export const NewBorrowRequestDialog: React.FC<NewBorrowRequestDialogProps> = ({
  open,
  onOpenChange,
  onSuccess,
  initialComponent,
}) => {
  const { user, profile, role } = useAuth();
  const student = role === 'student';

  // Multi-step state
  const [step, setStep] = useState(0); // 0 = Components, 1 = Details, 2 = Review

  // Server / loading state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Component catalog state
  const [components, setComponents] = useState<ComponentWithRelations[]>([]);
  const [loadingComponents, setLoadingComponents] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const submission = useRef<{ key: string; id: string } | null>(null);
  const [selectedComponents, setSelectedComponents] = useState<Record<string, ComponentWithRelations>>({});
  const [componentSearch, setComponentSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    trigger,
    formState: { errors },
  } = useForm<BorrowRequestFormValues>({
    resolver: (values, context, options) => {
      const returnable = values.items.some(item => !getComponent(item.component_id)?.is_consumable);
      return zodResolver(makeBorrowRequestSchema(student, returnable))(values, context, options);
    },
    defaultValues: {
      purpose: '',
      project_name: '',
      course_code: '',
      expected_return_date: loanDay(1),
      notes: '',
      items: [],
    },
  });

  const { fields, append, remove, update } = useFieldArray({ control, name: 'items' });
  const watchedItems = watch('items');

  // ── Load available components ──
  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoadingComponents(true);
    setCatalogError(null);
    const timer = setTimeout(() => {
      inventoryService.fetchComponents({
        search: componentSearch || undefined,
        availability: 'in_stock',
        pageSize: 40,
        sortBy: 'name',
        sortOrder: 'asc',
      }).then(result => {
        if (current) setComponents(result.data.filter(c => c.is_active));
      }).catch(error => {
        if (current) setCatalogError(errorMessage(error, 'Could not load components.'));
      }).finally(() => {
        if (current) setLoadingComponents(false);
      });
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [open, componentSearch, searchAttempt]);

  // Reset fully on open
  useEffect(() => {
    if (open) {
      submission.current = null;
      setSelectedComponents(initialComponent ? { [initialComponent.id]: initialComponent } : {});
      setStep(0);
      setServerError(null);
      setComponentSearch('');
      setShowDropdown(false);
      reset({
        purpose: '',
        project_name: '',
        course_code: '',
        expected_return_date: loanDay(1),
        notes: '',
        items: initialComponent ? [{ component_id: initialComponent.id, quantity_requested: 1 }] : [],
      });
    }
  }, [open, reset, initialComponent]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        searchRef.current &&
        !searchRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Add component from dropdown ──
  const handleAddComponent = (comp: ComponentWithRelations) => {
    setSelectedComponents(previous => ({ ...previous, [comp.id]: comp }));
    const existing = fields.findIndex((f) => f.component_id === comp.id);
    if (existing !== -1) {
      // bump quantity instead of duplicating
      const cur = watchedItems[existing]?.quantity_requested ?? 1;
      const max = Math.min(comp.available_quantity, MAX_REQUEST_QUANTITY);
      update(existing, {
        component_id: comp.id,
        quantity_requested: Math.min(cur + 1, max),
      });
      toast.info(`${comp.name} quantity updated`);
    } else {
      append({ component_id: comp.id, quantity_requested: 1 });
    }
    setComponentSearch('');
    setShowDropdown(false);
    searchRef.current?.focus();
  };

  // ── Quantity change from cart ──
  const handleQtyChange = (index: number, qty: number) => {
    update(index, {
      component_id: fields[index]!.component_id,
      quantity_requested: qty,
    });
  };

  // ── Step navigation ──
  const goNext = async () => {
    if (step === 0) {
      if (fields.length === 0) {
        toast.error('Add at least one component');
        return;
      }
      if (await trigger('items')) setStep(1);
    } else if (step === 1) {
      const ok = await trigger(['purpose', 'project_name', 'course_code', 'expected_return_date', 'notes']);
      if (ok) setStep(2);
    }
  };
  const goBack = () => setStep((s) => Math.max(0, s - 1));

  const getComponent = (id: string) => components.find((c) => c.id === id) ?? selectedComponents[id];

  const needsReturn = fields.some(item => !getComponent(item.component_id)?.is_consumable);

  // Filter dropdown list — exclude already-added
  const filteredComponents = components.filter(
    (c) =>
      !fields.some((f) => f.component_id === c.id) &&
      (componentSearch === '' ||
        c.name.toLowerCase().includes(componentSearch.toLowerCase()) ||
        c.sku.toLowerCase().includes(componentSearch.toLowerCase()) ||
        (c.category?.name ?? '').toLowerCase().includes(componentSearch.toLowerCase()))
  );

  // ── Submit ──
  const onSubmit = async (values: BorrowRequestFormValues) => {
    if (!user?.id) { toast.error('Not authenticated'); return; }
    setIsSubmitting(true);
    setServerError(null);
    try {
      const input = {
        purpose: values.purpose,
        project_name: values.project_name ?? null,
        course_code: values.course_code ?? null,
        expected_return_date: needsReturn ? values.expected_return_date : null,
        notes: values.notes ?? null,
        items: values.items,
      };
      const key = JSON.stringify([user.id, input]);
      if (submission.current?.key !== key) {
        submission.current = { key, id: crypto.randomUUID() };
      }
      await borrowingService.createBorrowRequest(input, submission.current.id);
      toast.success('Request Submitted', {
        description: 'Your borrow request has been submitted for staff review.',
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = errorMessage(err, 'Failed to submit request.');
      setServerError(msg);
      toast.error('Submission Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalItems = fields.length;
  const totalUnits = watchedItems.reduce((s, i) => s + (i?.quantity_requested ?? 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-hidden flex flex-col p-0 gap-0">

        {/* ── Header ── */}
        <DialogHeader className="px-5 pt-5 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5 text-primary">
            <div className="p-1.5 rounded-lg bg-primary/10">
              <Package className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">New Borrow Request</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Submit a hardware loan — lab staff will review and approve.
              </DialogDescription>
            </div>
          </div>

          {/* User chip */}
          {profile && (
            <div className="mt-3 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-muted/50 border border-border text-xs text-muted-foreground">
              <div className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-primary font-bold text-xs">
                {profile.full_name?.charAt(0).toUpperCase()}
              </div>
              <span className="font-medium text-foreground">{profile.full_name}</span>
              <span className="text-muted-foreground/60">•</span>
              <span>{profile.email}</span>
              {profile.student_or_staff_id && (
                <>
                  <span className="text-muted-foreground/60">•</span>
                  <span className="font-mono">{profile.student_or_staff_id}</span>
                </>
              )}
            </div>
          )}
        </DialogHeader>

        {/* ── Step Bar ── */}
        <div className="px-5 pt-4 shrink-0">
          <StepBar current={step} />
        </div>

        {/* ── Error banner ── */}
        {serverError && (
          <div className="mx-5 mb-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-start gap-2 shrink-0">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          <form onSubmit={handleSubmit(onSubmit)}>

            {/* ════════════ STEP 0 — Component picker ════════════ */}
            {step === 0 && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Search and add the components you need. Adjust quantities using the{' '}
                  <strong className="text-foreground">+/−</strong> buttons.
                </p>

                {/* Search box */}
                <div className="relative">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      ref={searchRef}
                      placeholder="Search by name, SKU, or category..."
                      value={componentSearch}
                      onChange={(e) => {
                        setComponentSearch(e.target.value);
                        setShowDropdown(true);
                      }}
                      onFocus={() => setShowDropdown(true)}
                      className="pl-9 h-10"
                    />
                    {componentSearch && (
                      <button
                        type="button"
                        onClick={() => { setComponentSearch(''); setShowDropdown(false); }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Dropdown results */}
                  {showDropdown && (
                    <div
                      ref={dropdownRef}
                      className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-xl shadow-xl overflow-hidden"
                    >
                      {loadingComponents ? (
                        <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Searching components...
                        </div>
                      ) : catalogError ? (
                        <div className="px-4 py-3 text-xs" role="alert">
                          {catalogError}
                          <Button type="button" variant="ghost" size="action" onClick={() => setSearchAttempt(n => n + 1)}>Retry</Button>
                        </div>
                      ) : filteredComponents.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-muted-foreground">
                          {componentSearch ? 'No matching components found.' : 'No available components.'}
                        </div>
                      ) : (
                        <ul className="max-h-56 overflow-y-auto divide-y divide-border">
                          {filteredComponents.slice(0, 12).map((comp) => (
                            <li key={comp.id}>
                              <button
                                type="button"
                                className="w-full text-left px-4 py-2.5 hover:bg-primary/5 transition-colors flex items-center gap-3 group"
                                onClick={() => handleAddComponent(comp)}
                              >
                                <div className="p-1.5 rounded-md bg-muted/60 text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors shrink-0">
                                  <Cpu className="h-3.5 w-3.5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-foreground truncate">{comp.name}</span>
                                    <span className="text-xs font-mono text-muted-foreground shrink-0">{comp.sku}</span>
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    {comp.category && (
                                      <span className="text-xs text-muted-foreground">{comp.category.name}</span>
                                    )}
                                    <span
                                      className={[
                                        'text-xs font-semibold',
                                        comp.available_quantity > 5
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : comp.available_quantity > 0
                                          ? 'text-amber-600 dark:text-amber-400'
                                          : 'text-destructive',
                                      ].join(' ')}
                                    >
                                      {comp.available_quantity} available
                                    </span>
                                  </div>
                                </div>
                                <Plus className="h-4 w-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                {/* Cart */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <ShoppingCart className="h-3.5 w-3.5 text-primary" />
                      Request Cart
                    </div>
                    {totalItems > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs font-mono">
                          {totalItems} {totalItems === 1 ? 'component' : 'components'}
                        </Badge>
                        <Badge variant="outline" className="text-xs font-mono text-primary border-primary/30">
                          {totalUnits} units total
                        </Badge>
                      </div>
                    )}
                  </div>

                  {fields.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-10 border-2 border-dashed border-border rounded-xl text-muted-foreground">
                      <ShoppingCart className="h-8 w-8 opacity-30" />
                      <p className="text-xs text-center">
                        Your cart is empty.<br />Search above to add components.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
                      {fields.map((field, index) => {
                        const comp = getComponent(field.component_id);
                        const qty = watchedItems[index]?.quantity_requested ?? 1;
                        const max = comp?.available_quantity ?? 100;
                        return (
                          <div
                            key={field.id}
                            className="flex items-center gap-3 p-3 bg-card hover:bg-muted/30 transition-colors"
                          >
                            {/* Icon */}
                            <div className="p-2 rounded-lg bg-primary/8 text-primary shrink-0">
                              <Cpu className="h-4 w-4" />
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-foreground truncate">
                                  {comp?.name ?? field.component_id.slice(0, 8)}{comp?.is_consumable && ' · Consumable'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                {comp?.sku && (
                                  <span className="text-xs font-mono text-muted-foreground">{comp.sku}</span>
                                )}
                                {comp && (
                                  <span className={[
                                    'text-xs font-semibold',
                                    max > 5 ? 'text-emerald-600 dark:text-emerald-400' :
                                    max > 0 ? 'text-amber-600 dark:text-amber-400' :
                                    'text-destructive',
                                  ].join(' ')}>
                                    {max} available
                                  </span>
                                )}
                                {comp?.unit_of_measurement && (
                                  <span className="text-xs text-muted-foreground">· {comp.unit_of_measurement}</span>
                                )}
                              </div>
                              {errors.items?.[index]?.quantity_requested && (
                                <p className="text-xs text-destructive mt-0.5">
                                  {errors.items[index].quantity_requested?.message}
                                </p>
                              )}
                            </div>

                            {/* Stepper */}
                            <QuantityStepper
                              name={comp?.name ?? "component"}
                              value={qty}
                              min={1}
                              max={Math.min(max, MAX_REQUEST_QUANTITY)}
                              onChange={(v) => handleQtyChange(index, v)}
                            />

                            {/* Remove */}
                            <button
                              type="button"
                              onClick={() => remove(index)}
                              className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                              aria-label={`Remove ${comp?.name ?? "component"}`}
                              title="Remove"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {errors.items && typeof errors.items.message === 'string' && (
                    <p className="text-xs text-destructive">{errors.items.message}</p>
                  )}
                </div>
              </div>
            )}

            {/* ════════════ STEP 1 — Details ════════════ */}
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Tell lab staff why you need these components and when you'll return them.
                </p>

                {/* Purpose */}
                <div className="space-y-1.5">
                  <Label htmlFor="br-purpose" className="text-base font-semibold">
                    Borrowing Purpose <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="br-purpose"
                    rows={3}
                    placeholder="e.g. Final year project — autonomous vehicle prototype, ELEC4021 Lab 3..."
                    className="resize-none"
                    {...register('purpose')}
                  />
                  {errors.purpose && (
                    <p className="text-xs text-destructive">{errors.purpose.message}</p>
                  )}
                </div>

                {/* Project & Course */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="br-project" className="text-base font-semibold">Project Name</Label>
                    <Input
                      id="br-project"
                      placeholder="e.g. Autonomous Vehicle Prototype"
                      {...register('project_name')}
                    />
                    {errors.project_name && (
                      <p className="text-xs text-destructive">{errors.project_name.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="br-course" className="text-xs font-semibold">Course Code</Label>
                    <Input
                      id="br-course"
                      placeholder="e.g. ELEC4021"
                      className="font-mono uppercase"
                      {...register('course_code')}
                    />
                    {errors.course_code && (
                      <p className="text-xs text-destructive">{errors.course_code.message}</p>
                    )}
                  </div>
                </div>

                {/* Return date */}
                {needsReturn && <div className="space-y-1.5">
                  <Label htmlFor="br-date" className="text-xs font-semibold">
                    Expected Return Date <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="br-date"
                    type="date"
                    min={loanDay(1)}
                    max={student ? loanDay(STUDENT_LOAN_DAYS) : undefined}
                    aria-describedby={student ? 'loan-limit' : undefined}
                    {...register('expected_return_date')}
                    className="max-w-[200px]"
                  />
                  {student && (
                    <p id="loan-limit" className="text-sm text-muted-foreground">
                      Up to {STUDENT_LOAN_DAYS} days from submission. Latest return: <strong className="text-foreground">{displayDeadline(loanDay(STUDENT_LOAN_DAYS))}</strong>
                    </p>
                  )}
                  {errors.expected_return_date && (
                    <p className="text-xs text-destructive">{errors.expected_return_date.message}</p>
                  )}
                </div>}

                {/* Notes */}
                <div className="space-y-1.5">
                  <Label htmlFor="br-notes" className="text-xs font-semibold">Additional Notes</Label>
                  <Textarea
                    id="br-notes"
                    rows={2}
                    placeholder="Any other information for the lab staff..."
                    className="resize-none"
                    {...register('notes')}
                  />
                </div>
              </div>
            )}

            {/* ════════════ STEP 2 — Review ════════════ */}
            {step === 2 && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Review your request before submitting. Once submitted, lab staff will process it.
                </p>

                {/* Summary cards */}
                <div className="rounded-xl border border-border overflow-hidden">
                  {/* Components */}
                  <div className="px-4 py-3 bg-muted/30 border-b border-border">
                    <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <ShoppingCart className="h-3.5 w-3.5 text-primary" />
                      {totalItems} Component{totalItems !== 1 ? 's' : ''} · {totalUnits} units
                    </p>
                  </div>
                  <div className="divide-y divide-border">
                    {fields.map((field, index) => {
                      const comp = getComponent(field.component_id);
                      const qty = watchedItems[index]?.quantity_requested ?? 1;
                      return (
                        <div key={field.id} className="flex items-center gap-3 px-4 py-2.5 bg-card">
                          <Cpu className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="text-xs font-semibold text-foreground">{comp?.name ?? field.component_id}</span>
                            {comp?.sku && (
                              <span className="ml-2 text-xs font-mono text-muted-foreground">{comp.sku}</span>
                            )}
                          </div>
                          <Badge variant="secondary" className="font-mono text-xs shrink-0">
                            ×{qty}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>

                  {/* Request details */}
                  <div className="px-4 py-3 bg-muted/30 border-t border-border space-y-1.5">
                    <ReviewRow label="Purpose" value={watch('purpose')} />
                    {watch('project_name') && <ReviewRow label="Project" value={watch('project_name')!} />}
                    {watch('course_code') && <ReviewRow label="Course" value={watch('course_code')!} mono />}
                    <ReviewRow label="Return by" value={needsReturn ? displayDeadline(watch('expected_return_date')) : 'No return required'} />
                    {watch('notes') && <ReviewRow label="Notes" value={watch('notes')!} />}
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* ── Footer ── */}
        <div className="px-5 py-4 border-t border-border shrink-0 flex items-center justify-between gap-3 bg-card">
          <Button
            type="button"
            variant="ghost"
            size="action"
            onClick={step === 0 ? () => onOpenChange(false) : goBack}
            disabled={isSubmitting}
          >
            {step === 0 ? 'Cancel' : '← Back'}
          </Button>

          <div className="flex items-center gap-2">
            {/* Cart mini-summary always visible in footer */}
            {step !== 0 && totalItems > 0 && (
              <span className="text-xs text-muted-foreground hidden sm:inline">
                {totalItems} component{totalItems !== 1 ? 's' : ''} · {totalUnits} units
              </span>
            )}

            {step < 2 ? (
              <Button
                type="button"
                size="action"
                onClick={goNext}
                disabled={step === 0 && fields.length === 0}
                className="gap-1.5"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="action"
                disabled={isSubmitting}
                onClick={handleSubmit(onSubmit)}
                className="gap-1.5"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Request
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NewBorrowRequestDialog;

// ─── Review row helper ────────────────────────────────────────────────────────
function ReviewRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-2 text-base [overflow-wrap:anywhere]">
      <span className="text-muted-foreground w-24 shrink-0">{label}</span>
      <span className={['font-medium text-foreground', mono ? 'font-mono' : ''].join(' ')}>{value}</span>
    </div>
  );
}
