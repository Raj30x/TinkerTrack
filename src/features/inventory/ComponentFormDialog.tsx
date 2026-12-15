import type { z } from 'zod';
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PlusCircle, Edit3, Loader2 } from 'lucide-react';
import type { ComponentWithRelations, CategoryRow, StorageLocationRow } from '@/types/inventory';
import { componentSchema, type ComponentFormValues } from '@/schemas/inventory';
import { inventoryService } from '@/services/inventory';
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
import { toast } from 'sonner';

interface ComponentFormDialogProps {
  component?: ComponentWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const ComponentFormDialog: React.FC<ComponentFormDialogProps> = ({
  component,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const isEditMode = Boolean(component);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [locations, setLocations] = useState<StorageLocationRow[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof componentSchema>, unknown, ComponentFormValues>({
    resolver: zodResolver(componentSchema),
    defaultValues: {
      sku: '',
      name: '',
      category_id: '',
      storage_location_id: '',
      storage_location: '',
      min_threshold: 5,
      manufacturer: '',
      manufacturer_part_number: '',
      package_type: '',
      unit_of_measurement: 'pcs',
      description: '',
      datasheet_url: '',
      image_url: '',
      is_consumable: false, is_active: true,
      initial_quantity: 0,
    },
  });

  const categoryId = watch('category_id');
  const locationId = watch('storage_location_id');
  const isActive = watch('is_active');

  useEffect(() => {
    if (open) {
      setServerError(null);
      // Load categories and locations from database
      Promise.all([
        inventoryService.fetchCategories(),
        inventoryService.fetchStorageLocations(),
      ])
        .then(([cats, locs]) => {
          setCategories(cats);
          setLocations(locs);
        })
        .catch((err) => console.error('Failed to load select options:', err));

      if (component) {
        reset({
          sku: component.sku,
          name: component.name,
          category_id: component.category_id || '',
          storage_location_id: component.storage_location_id || '',
          storage_location: component.storage_location || '',
          min_threshold: component.min_threshold ?? 5,
          manufacturer: component.manufacturer || '',
          manufacturer_part_number: component.manufacturer_part_number || '',
          package_type: component.package_type || '',
          is_consumable: component.is_consumable ?? false,
          unit_of_measurement: component.unit_of_measurement || 'pcs',
          description: component.description || '',
          datasheet_url: component.datasheet_url || '',
          image_url: component.image_url || '',
          is_active: component.is_active ?? true,
          initial_quantity: 0,
        });
      } else {
        reset({
          sku: '',
          name: '',
          category_id: '',
          storage_location_id: '',
          storage_location: '',
          min_threshold: 5,
          manufacturer: '',
          manufacturer_part_number: '',
          package_type: '',
          unit_of_measurement: 'pcs',
          description: '',
          datasheet_url: '',
          image_url: '',
          is_consumable: false, is_active: true,
          initial_quantity: 0,
        });
      }
    }
  }, [open, component, reset]);

  const onSubmit = async (values: ComponentFormValues) => {
    setIsSubmitting(true);
    setServerError(null);
    try {
      let savedComponent: ComponentWithRelations;
      if (isEditMode && component) {
        savedComponent = await inventoryService.updateComponent(component.id, values);
        toast.success('Component Updated', {
          description: `Catalog specifications for ${savedComponent.sku} updated successfully.`,
        });
      } else {
        savedComponent = await inventoryService.createComponent(values);
        toast.success('Component Cataloged', {
          description: `New component ${savedComponent.sku} (${savedComponent.name}) added to laboratory inventory.`,
        });
      }
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Database operation failed.';
      setServerError(message);
      toast.error('Component Operation Failed', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            {isEditMode ? <Edit3 className="h-5 w-5" /> : <PlusCircle className="h-5 w-5" />}
            <DialogTitle className="text-lg font-bold">
              {isEditMode ? `Edit Component: ${component?.sku}` : 'Catalog New Electronic Component'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {isEditMode
              ? 'Update technical specifications, storage bins, manufacturer info, or threshold settings.'
              : 'Add a component to the inventory catalog.'}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1">
          {/* Section: Core Identification */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="comp-sku" className="text-xs font-semibold">
                SKU / Component Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="comp-sku"
                placeholder="e.g. IC-NE555P"
                className="font-mono uppercase text-sm"
                {...register('sku')}
              />
              {errors.sku && <p className="text-xs text-destructive">{errors.sku.message}</p>}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="comp-name" className="text-xs font-semibold">
                Component Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="comp-name"
                placeholder="e.g. NE555 Precision Timer IC"
                {...register('name')}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
          </div>

          {/* Section: Category & Storage Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Category</Label>
              <Select
                value={categoryId || 'none'}
                onValueChange={(val) => setValue('category_id', val === 'none' ? '' : val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">-- Uncategorized --</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.category_id && (
                <p className="text-xs text-destructive">{errors.category_id.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Laboratory Storage Location</Label>
              <Select
                value={locationId || 'none'}
                onValueChange={(val) => {
                  setValue('storage_location_id', val === 'none' ? '' : val);
                  if (val !== 'none') {
                    const selected = locations.find((l) => l.id === val);
                    if (selected) {
                      setValue(
                        'storage_location',
                        `${selected.cabinet} / ${selected.shelf}${selected.bin ? ` / ${selected.bin}` : ''}`
                      );
                    }
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Storage Bin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">-- Unassigned Location --</SelectItem>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.lab_name} - {loc.cabinet} / {loc.shelf} {loc.bin ? `(${loc.bin})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.storage_location_id && (
                <p className="text-xs text-destructive">{errors.storage_location_id.message}</p>
              )}
            </div>
          </div>

          {/* Section: Manufacturer Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="comp-mfg" className="text-xs font-semibold">
                Manufacturer
              </Label>
              <Input
                id="comp-mfg"
                placeholder="e.g. Texas Instruments, Vishay, STMicroelectronics"
                {...register('manufacturer')}
              />
              {errors.manufacturer && (
                <p className="text-xs text-destructive">{errors.manufacturer.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="comp-mpn" className="text-xs font-semibold">
                Manufacturer Part Number (MPN)
              </Label>
              <Input
                id="comp-mpn"
                placeholder="e.g. NE555P, CRCW0805, 2N3904"
                className="font-mono text-sm"
                {...register('manufacturer_part_number')}
              />
              {errors.manufacturer_part_number && (
                <p className="text-xs text-destructive">{errors.manufacturer_part_number.message}</p>
              )}
            </div>
          </div>

          {/* Section: Package Type & Units & Threshold */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="comp-package" className="text-xs font-semibold">
                Package / Footprint
              </Label>
              <Input
                id="comp-package"
                placeholder="e.g. DIP-8, SMD 0805, TO-220"
                {...register('package_type')}
              />
              {errors.package_type && (
                <p className="text-xs text-destructive">{errors.package_type.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="comp-uom" className="text-xs font-semibold">
                Unit of Measure
              </Label>
              <Input
                id="comp-uom"
                placeholder="e.g. pcs, meters, reels"
                {...register('unit_of_measurement')}
              />
              {errors.unit_of_measurement && (
                <p className="text-xs text-destructive">{errors.unit_of_measurement.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="comp-threshold" className="text-xs font-semibold">
                Low Stock Threshold <span className="text-destructive">*</span>
              </Label>
              <Input
                id="comp-threshold"
                type="number"
                min="0"
                step="1"
                placeholder="e.g. 5"
                className="font-mono"
                {...register('min_threshold', { valueAsNumber: true })}
              />
              {errors.min_threshold && (
                <p className="text-xs text-destructive">{errors.min_threshold.message}</p>
              )}
            </div>
          </div>

          {/* Initial Quantity (Only in Create Mode) */}
          {!isEditMode && (
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <div className="space-y-1.5">
                <Label htmlFor="comp-initial-qty" className="text-xs font-semibold">
                  Initial Physical Stock Quantity (Optional)
                </Label>
                <Input
                  id="comp-initial-qty"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  className="font-mono max-w-[200px]"
                  {...register('initial_quantity', { valueAsNumber: true })}
                />
                <p className="text-[11px] text-muted-foreground">
                  If set greater than 0, an initial stock receipt ledger entry will be logged automatically.
                </p>
                {errors.initial_quantity && (
                  <p className="text-xs text-destructive">{errors.initial_quantity.message}</p>
                )}
              </div>
            </div>
          )}

          {/* Datasheet URL */}
          <div className="space-y-1.5">
            <Label htmlFor="comp-datasheet" className="text-xs font-semibold">
              Technical Datasheet URL
            </Label>
            <Input
              id="comp-datasheet"
              type="url"
              placeholder="https://www.ti.com/lit/ds/symlink/ne555.pdf"
              {...register('datasheet_url')}
            />
            {errors.datasheet_url && (
              <p className="text-xs text-destructive">{errors.datasheet_url.message}</p>
            )}
          </div>

          {/* Technical Description */}
          <div className="space-y-1.5">
            <Label htmlFor="comp-desc" className="text-xs font-semibold">
              Component Description & Laboratory Notes
            </Label>
            <Textarea
              id="comp-desc"
              rows={3}
              placeholder="Operational voltage ranges, pin configuration hints, circuit usage recommendations..."
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" {...register('is_consumable')} />
            Consumable (no return required)
          </label>

          {/* Active Status Checkbox */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="comp-active"
              className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary"
              checked={isActive}
              onChange={(e) => setValue('is_active', e.target.checked)}
            />
            <Label htmlFor="comp-active" className="text-xs font-medium cursor-pointer">
              Active in laboratory catalog (uncheck to deactivate and prevent student borrowing)
            </Label>
          </div>

          <DialogFooter className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="action"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="action" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditMode ? 'Save Changes' : 'Create Component'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ComponentFormDialog;
