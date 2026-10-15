import { z } from 'zod';

export const borrowRequestItemSchema = z.object({
  component_id: z.string().uuid('Invalid component ID'),
  quantity_requested: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be an integer')
    .positive('Quantity must be at least 1')
    .max(50, 'Cannot request more than 50 units in a single request item'),
});

export const borrowRequestSchema = z.object({
  purpose: z
    .string()
    .min(5, 'Purpose must be at least 5 characters')
    .max(500, 'Purpose cannot exceed 500 characters')
    .trim(),
  project_name: z.string().max(100).optional().nullable(),
  course_code: z.string().max(20).optional().nullable(),
  expected_return_date: z.string().refine((date) => {
    const d = new Date(date);
    return !isNaN(d.getTime()) && d > new Date();
  }, 'Expected return date must be in the future'),
  notes: z.string().max(500).optional().nullable(),
  items: z
    .array(borrowRequestItemSchema)
    .min(1, 'At least one component must be selected for the request'),
});

export type BorrowRequestFormValues = z.infer<typeof borrowRequestSchema>;

export const approveRequestSchema = z.object({
  request_id: z.string().uuid('Invalid request ID'),
  notes: z.string().max(500).optional(),
});

export type ApproveRequestFormValues = z.infer<typeof approveRequestSchema>;
