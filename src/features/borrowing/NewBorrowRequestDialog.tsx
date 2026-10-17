import React, { useState, useEffect, useCallback } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2, Loader2, Package, Search, AlertTriangle } from 'lucide-react';
import { borrowRequestSchema, type BorrowRequestFormValues } from '@/schemas/borrowing';
import { borrowingService } from '@/services/borrowing';
import { inventoryService } from '@/services/inventory';
import { useAuth } from '@/hooks/useAuth';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import type { ComponentWithRelations } from '@/types/inventory';

interface NewBorrowRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/** Minimum date for the return date picker: tomorrow */
function tomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0]!;
}

export const NewBorrowRequestDialog: React.FC<NewBorrowRequestDialogProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const { user, profile } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [components, setComponents] = useState<ComponentWithRelations[]>([]);
  const [loadingComponents, setLoadingComponents] = useState(false);
  const [componentSearch, setComponentSearch] = useState('');

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BorrowRequestFormValues>({
    resolver: zodResolver(borrowRequestSchema),
    defaultValues: {
      purpose:              '',
      project_name:         '',
      course_code:          '',
      expected_return_date: tomorrowDateString(),
      notes:                '',
      items:                [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  // Load available active components
  const loadComponents = useCallback(async () => {
    setLoadingComponents(true);
    try {
      const result = await inventoryService.fetchComponents({
        search:       componentSearch || undefined,
        availability: 'in_stock',
        pageSize:     50,
        sortBy:       'name',
        sortOrder:    'asc',
      });
      setComponents(result.data.filter((c) => c.is_active));
    } catch {
      // Non-fatal — student may still type component IDs
    } finally {
      setLoadingComponents(false);
    }
  }, [componentSearch]);

  useEffect(() => {
    if (open) {
      loadComponents();
      reset({
        purpose:              '',
        project_name:         '',
        course_code:          '',
        expected_return_date: tomorrowDateString(),
        notes:                '',
        items:                [],
      });
      setServerError(null);
    }
  }, [open, reset, loadComponents]);

  // Add a component to the request
  const handleAddComponent = (componentId: string) => {
    const comp = components.find((c) => c.id === componentId);
    if (!comp) return;

    // Prevent duplicates
    const alreadyAdded = fields.some((f) => f.component_id === componentId);
    if (alreadyAdded) {
      toast.info('Already added', {
        description: `${comp.sku} is already in your request.`,
      });
      return;
    }

    append({ component_id: componentId, quantity_requested: 1 });
  };

  const onSubmit = async (values: BorrowRequestFormValues) => {
    if (!user?.id) {
      toast.error('Not authenticated');
      return;
    }

    setIsSubmitting(true);
    setServerError(null);
    try {
      await borrowingService.createBorrowRequest(
        {
          purpose:              values.purpose,
          project_name:         values.project_name ?? null,
          course_code:          values.course_code  ?? null,
          expected_return_date: values.expected_return_date,
          notes:                values.notes ?? null,
          items:                values.items,
        },
        user.id
      );

      toast.success('Request Submitted', {
        description: 'Your borrow request has been submitted for staff review.',
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit request.';
      setServerError(msg);
      toast.error('Submission Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get component info for a field by ID
  const getComponent = (id: string) => components.find((c) => c.id === id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <Package className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold">New Borrow Request</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Submit a hardware loan request. Lab staff will review and approve your request.
          </DialogDescription>
        </DialogHeader>

        {profile && (
          <div className="p-2.5 rounded-md bg-muted/40 border border-border text-xs text-muted-foreground flex items-center gap-2">
            <span className="font-medium text-foreground">{profile.full_name}</span>
            <span>•</span>
            <span>{profile.email}</span>
            {profile.student_or_staff_id && (
              <>
                <span>•</span>
                <span className="font-mono">{profile.student_or_staff_id}</span>
              </>
            )}
          </div>
        )}

        {serverError && (
          <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1">
          {/* Purpose */}
          <div className="space-y-1.5">
            <Label htmlFor="br-purpose" className="text-xs font-semibold">
              Borrowing Purpose <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="br-purpose"
              rows={2}
              placeholder="e.g. Final year project — autonomous vehicle prototype, ELEC4021 Lab 3..."
              {...register('purpose')}
            />
            {errors.purpose && (
              <p className="text-xs text-destructive">{errors.purpose.message}</p>
            )}
          </div>

          {/* Project & Course Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="br-project" className="text-xs font-semibold">
                Project Name
              </Label>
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
              <Label htmlFor="br-course" className="text-xs font-semibold">
                Course Code
              </Label>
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

          {/* Return Date */}
          <div className="space-y-1.5">
            <Label htmlFor="br-date" className="text-xs font-semibold">
              Expected Return Date <span className="text-destructive">*</span>
            </Label>
            <Input
              id="br-date"
              type="date"
              min={tomorrowDateString()}
              {...register('expected_return_date')}
              className="max-w-[200px]"
            />
            {errors.expected_return_date && (
              <p className="text-xs text-destructive">{errors.expected_return_date.message}</p>
            )}
          </div>

          {/* Component Selection */}
          <div className="space-y-2 p-3.5 rounded-lg border border-border bg-muted/20">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">
                Components <span className="text-destructive">*</span>
              </Label>
              {fields.length > 0 && (
                <Badge variant="outline" className="font-mono text-xs">
                  {fields.length} {fields.length === 1 ? 'item' : 'items'}
                </Badge>
              )}
            </div>

            {/* Component picker */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search available components..."
                  value={componentSearch}
                  onChange={(e) => setComponentSearch(e.target.value)}
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </div>

            {/* Component selector dropdown */}
            {!loadingComponents && components.length > 0 && (
              <Select onValueChange={handleAddComponent}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select a component to add..." />
                </SelectTrigger>
                <SelectContent>
                  {components.map((comp) => (
                    <SelectItem key={comp.id} value={comp.id}>
                      <span className="font-mono text-[11px] mr-2">{comp.sku}</span>
                      <span>{comp.name}</span>
                      <span className="ml-2 text-muted-foreground text-[11px]">
                        ({comp.available_quantity} available)
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {loadingComponents && (
              <p className="text-xs text-muted-foreground">Loading available components...</p>
            )}

            {/* Selected items list */}
            {fields.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-3 border border-dashed border-border rounded-md">
                No components selected. Use the dropdown above to add components.
              </p>
            ) : (
              <div className="space-y-2 mt-1">
                {fields.map((field, index) => {
                  const comp = getComponent(field.component_id);
                  return (
                    <div
                      key={field.id}
                      className="flex items-center gap-2 p-2.5 rounded-md border border-border bg-card"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                            {comp?.sku ?? field.component_id.slice(0, 8)}
                          </span>
                          {comp && (
                            <span className="text-xs text-foreground truncate">
                              {comp.name}
                            </span>
                          )}
                        </div>
                        {comp && (
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {comp.available_quantity} available • {comp.unit_of_measurement}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Label className="text-xs sr-only">Quantity</Label>
                        <Input
                          type="number"
                          min={1}
                          max={comp?.available_quantity ?? 100}
                          className="w-20 h-8 font-mono text-xs text-center"
                          {...register(`items.${index}.quantity_requested`, {
                            valueAsNumber: true,
                          })}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => remove(index)}
                          title="Remove component"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {errors.items?.[index]?.quantity_requested && (
                        <p className="text-xs text-destructive w-full">
                          {errors.items[index].quantity_requested?.message}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {errors.items && typeof errors.items.message === 'string' && (
              <p className="text-xs text-destructive">{errors.items.message}</p>
            )}

            {/* Manual add button if no components loaded */}
            {!loadingComponents && components.length === 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8 gap-1.5"
                onClick={() =>
                  append({ component_id: '', quantity_requested: 1 })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Component Manually
              </Button>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="br-notes" className="text-xs font-semibold">
              Additional Notes
            </Label>
            <Textarea
              id="br-notes"
              rows={2}
              placeholder="Any other information for the lab staff..."
              {...register('notes')}
            />
          </div>

          <DialogFooter className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting || fields.length === 0}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit Request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default NewBorrowRequestDialog;
