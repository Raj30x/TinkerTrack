import { campusDay, loanDay, STUDENT_LOAN_DAYS } from '@/lib/loanDates';
import { z } from 'zod';

export const MAX_REQUEST_QUANTITY = 100;

export const borrowRequestItemSchema = z.object({
  component_id: z.string().guid('Invalid component ID'),
  quantity_requested: z
    .number({ error: 'Quantity must be a number' })
    .int('Quantity must be an integer')
    .positive('Quantity must be at least 1')
    .max(MAX_REQUEST_QUANTITY, 'Cannot request more than 100 units per component'),
});

export const makeBorrowRequestSchema = (student: boolean, needsReturn = true) => z.object({
  purpose: z
    .string()
    .min(5, 'Purpose must be at least 5 characters')
    .max(500, 'Purpose cannot exceed 500 characters')
    .trim(),
  project_name: z.string().max(100, 'Project name too long').trim().optional().nullable(),
  course_code:  z.string().max(20,  'Course code too long').trim().optional().nullable(),
  expected_return_date: z.string().superRefine((value, ctx) => {
    if (!needsReturn) return;
    const day = campusDay(value);
    if (!day || day <= campusDay() || (value.length === 10 && value !== day)) {
      ctx.addIssue({ code: 'custom', message: 'Return date must be in the future' });
    } else if (student && day > loanDay(STUDENT_LOAN_DAYS)) {
      ctx.addIssue({ code: 'custom', message: 'Choose a return date within 14 days of submission.' });
    }
  }),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').trim().optional().nullable(),
  items: z
    .array(borrowRequestItemSchema)
    .min(1, 'At least one component must be selected'),
});

export const borrowRequestSchema = makeBorrowRequestSchema(true);
export type BorrowRequestFormValues = z.infer<typeof borrowRequestSchema>;

export const approveRequestSchema = z.object({
  request_id: z.string().guid('Invalid request ID'),
  notes:      z.string().max(500).trim().optional().nullable(),
});

export type ApproveRequestFormValues = z.infer<typeof approveRequestSchema>;

export const rejectRequestSchema = z.object({
  request_id: z.string().guid('Invalid request ID'),
  reason: z
    .string()
    .min(5, 'Rejection reason must be at least 5 characters')
    .max(500, 'Reason cannot exceed 500 characters')
    .trim(),
});

export type RejectRequestFormValues = z.infer<typeof rejectRequestSchema>;

export const issueRequestSchema = z.object({
  request_id: z.string().guid('Invalid request ID'),
  notes:      z.string().max(500).trim().optional().nullable(),
});

export type IssueRequestFormValues = z.infer<typeof issueRequestSchema>;

export const returnRequestSchema = z.object({
  request_id: z.string().guid('Invalid request ID'),
  notes:      z.string().max(500).trim().optional().nullable(),
});

export type ReturnRequestFormValues = z.infer<typeof returnRequestSchema>;

export const partialReturnSchema = z.object({
  request_id: z.string().guid('Invalid request ID'),
  item_id:    z.string().guid('Invalid item ID'),
  return_qty: z
    .number({ error: 'Return quantity must be a number' })
    .int('Return quantity must be an integer')
    .positive('Return quantity must be greater than zero'),
  notes: z.string().max(500).trim().optional().nullable(),
});

export type PartialReturnFormValues = z.infer<typeof partialReturnSchema>;
