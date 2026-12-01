import { z } from 'zod';

export const createUserSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username cannot exceed 50 characters')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Only letters, numbers, hyphens, dots, and underscores allowed'),
  email: z.string().email('Please enter a valid email address'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Must contain at least one lowercase letter')
    .regex(/[\d\W]/, 'Must contain at least one digit or symbol'),
  roles: z.array(z.string()).min(1, 'Please select at least one role'),
  employeeId: z.string().optional().or(z.literal('')),
});

export type CreateUserFormData = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().email('Please enter a valid email address'),
});

export type UpdateUserFormData = z.infer<typeof updateUserSchema>;

export const adminResetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Must contain at least one lowercase letter')
      .regex(/[\d\W]/, 'Must contain at least one digit or symbol'),
    confirmPassword: z.string().min(1, 'Please confirm the new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type AdminResetPasswordFormData = z.infer<typeof adminResetPasswordSchema>;

export const assignRolesSchema = z.object({
  roleCodes: z.array(z.string()).min(1, 'Select at least one role'),
});

export type AssignRolesFormData = z.infer<typeof assignRolesSchema>;

