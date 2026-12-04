import { safeWebUrl } from '@/utils/urls';
import { z } from 'zod';

export const componentSchema = z.object({
  sku: z
    .string()
    .min(2, 'SKU must be at least 2 characters')
    .max(50, 'SKU cannot exceed 50 characters')
    .regex(/^[A-Za-z0-9-_./]+$/, 'SKU can only contain alphanumeric characters, hyphens, underscores, dots, and slashes')
    .transform((val) => val.toUpperCase().trim()),
  name: z
    .string()
    .min(2, 'Component name is required (min 2 characters)')
    .max(150, 'Component name cannot exceed 150 characters')
    .trim(),
  category_id: z
    .string()
    .guid('Please select a valid category')
    .optional()
    .nullable()
    .or(z.literal('')),
  storage_location_id: z
    .string()
    .guid('Please select a valid storage location')
    .optional()
    .nullable()
    .or(z.literal('')),
  storage_location: z.string().max(200).optional().nullable(),
  min_threshold: z.coerce
    .number({ error: 'Minimum threshold must be a number' })
    .int('Threshold must be a whole integer')
    .nonnegative('Minimum threshold cannot be negative')
    .default(5),
  manufacturer: z.string().max(100).optional().nullable(),
  manufacturer_part_number: z.string().max(100).optional().nullable(),
  package_type: z.string().max(100).optional().nullable(),
  is_consumable: z.boolean().optional(),
  unit_of_measurement: z.string().max(20).default('pcs'),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters').optional().nullable(),
  datasheet_url: z
    .string()
    .trim()
    .refine(value => Boolean(safeWebUrl(value)), 'Must be a valid HTTP or HTTPS URL')
    .optional()
    .nullable()
    .or(z.literal('')),
  image_url: z
    .string()
    .trim()
    .refine(value => Boolean(safeWebUrl(value)), 'Must be a valid HTTP or HTTPS URL')
    .optional()
    .nullable()
    .or(z.literal('')),
  is_active: z.boolean().default(true),
  initial_quantity: z.coerce
    .number({ error: 'Initial quantity must be a number' })
    .int('Initial quantity must be an integer')
    .nonnegative('Initial quantity cannot be negative')
    .optional()
    .default(0),
  total_quantity: z.coerce.number().int().nonnegative().optional(),
});

export type ComponentFormValues = z.infer<typeof componentSchema>;

export const stockReceiptSchema = z.object({
  component_id: z.string().guid('Please select a valid component'),
  quantity: z.coerce
    .number({ error: 'Received quantity must be a number' })
    .int('Quantity must be a whole integer')
    .positive('Quantity received must be greater than zero'),
  reference: z
    .string()
    .max(100, 'Reference or supplier note cannot exceed 100 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .max(500, 'Receipt notes cannot exceed 500 characters')
    .trim()
    .optional()
    .or(z.literal('')),
});

export type StockReceiptFormValues = z.infer<typeof stockReceiptSchema>;

export const stockAdjustmentSchema = z
  .object({
    component_id: z.string().guid('Please select a valid component'),
    adjustment_type: z.enum(['audit_adjustment', 'stock_in', 'stock_out', 'damaged_loss'], {
      error: 'Please select a valid adjustment classification',
    }),
    adjustment_quantity: z.coerce
      .number({ error: 'Adjustment quantity must be a number' })
      .int('Adjustment quantity must be an integer')
      .optional(),
    quantity: z.coerce
      .number({ error: 'Quantity must be a number' })
      .int('Quantity must be an integer')
      .positive('Quantity must be greater than zero')
      .optional(),
    reason: z
      .string()
      .max(200, 'Reason cannot exceed 200 characters')
      .trim()
      .optional()
      .or(z.literal('')),
    notes: z
      .string()
      .max(500, 'Notes cannot exceed 500 characters')
      .trim()
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.adjustment_quantity !== undefined) {
        return data.adjustment_quantity !== 0;
      }
      if (data.quantity !== undefined) {
        return data.quantity > 0;
      }
      return false;
    },
    {
      message: 'Adjustment quantity cannot be zero',
      path: ['adjustment_quantity'],
    }
  )
  .refine(
    (data) => {
      const text = (data.reason || data.notes || '').trim();
      return text.length >= 3;
    },
    {
      message: 'A justified reason or audit note of at least 3 characters is required',
      path: ['reason'],
    }
  );

export type StockAdjustmentFormValues = z.infer<typeof stockAdjustmentSchema>;
