import { z } from 'zod';

export const componentSchema = z.object({
  sku: z
    .string()
    .min(3, 'SKU must be at least 3 characters')
    .max(50, 'SKU cannot exceed 50 characters')
    .regex(/^[A-Z0-9-_.]+$/i, 'SKU can only contain alphanumeric characters, hyphens, underscores, and dots')
    .transform((val) => val.toUpperCase().trim()),
  name: z
    .string()
    .min(2, 'Component name is required')
    .max(150, 'Component name cannot exceed 150 characters')
    .trim(),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters').optional().nullable(),
  category_id: z.string().uuid('Please select a valid category').optional().nullable(),
  manufacturer: z.string().max(100).optional().nullable(),
  manufacturer_part_number: z.string().max(100).optional().nullable(),
  unit_of_measurement: z.string().max(20).default('pcs'),
  storage_location: z.string().max(200).optional().nullable(),
  storage_location_id: z.string().uuid('Please select a valid storage location').optional().nullable(),
  quantity_on_hand: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be an integer')
    .nonnegative('Quantity cannot be negative')
    .optional(),
  total_quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be an integer')
    .nonnegative('Quantity cannot be negative'),
  min_threshold: z
    .number({ invalid_type_error: 'Minimum threshold must be a number' })
    .int('Threshold must be an integer')
    .nonnegative('Minimum threshold cannot be negative')
    .default(5),
  package_type: z.string().max(50).optional().nullable(),
  datasheet_url: z
    .string()
    .url('Must be a valid URL')
    .optional()
    .nullable()
    .or(z.literal('')),
  image_url: z
    .string()
    .url('Must be a valid URL')
    .optional()
    .nullable()
    .or(z.literal('')),
  is_active: z.boolean().default(true),
});

export type ComponentFormValues = z.infer<typeof componentSchema>;

export const stockAdjustmentSchema = z.object({
  component_id: z.string().uuid('Invalid component ID'),
  adjustment_type: z.enum(['stock_in', 'stock_out', 'audit_adjustment', 'damaged_loss'], {
    errorMap: () => ({ message: 'Please select a valid adjustment type' }),
  }),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be an integer')
    .positive('Quantity must be greater than zero'),
  notes: z
    .string()
    .min(3, 'Audit notes are required (at least 3 characters)')
    .max(500, 'Notes cannot exceed 500 characters')
    .trim(),
});

export type StockAdjustmentFormValues = z.infer<typeof stockAdjustmentSchema>;
