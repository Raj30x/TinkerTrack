import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
    full_name: z.string().trim().min(2, 'Full name is required').max(100),
    student_id: z.string().trim().max(30).optional().nullable(),
    department: z.string().trim().max(100).optional().nullable(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  student_or_staff_id: z.string().trim().max(30).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
});

export type ProfileUpdateFormValues = z.infer<typeof profileUpdateSchema>;

export const studentRegisterSchema = registerSchema;
export type StudentRegisterFormValues = RegisterFormValues;

export const accessRequestSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().optional(),
  confirmPassword: z.string().optional(),
  requested_role: z.enum(['faculty', 'lab_assistant'], {
    error: 'Please select an authorized role',
  }),
  department: z.string().trim().min(2, 'Department is required').max(100),
  staff_or_employee_id: z.string().trim().min(2, 'Faculty/Staff ID is required').max(50),
  reason: z.string().trim().min(10, 'Please provide at least 10 characters justifying your laboratory access request').max(500),
});

export const staffRegistrationSchema = accessRequestSchema.superRefine((values, ctx) => {
  if (values.requested_role !== 'faculty') return;
  const password = registerSchema.shape.password.safeParse(values.password ?? '');
  if (!password.success) {
    ctx.addIssue({ code: 'custom', path: ['password'], message: password.error.issues[0]?.message ?? 'Enter a password.' });
  }
  if (values.password !== values.confirmPassword) {
    ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' });
  }
});

export type AccessRequestFormValues = z.infer<typeof accessRequestSchema>;

