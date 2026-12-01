import { z } from 'zod';

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(50, 'Role name cannot exceed 50 characters')
    .regex(
      /^[A-Z0-9_]+$/,
      'Role name must contain only uppercase letters, numbers, and underscores (e.g. SENIOR_STYLIST)',
    ),
  description: z.string().max(255, 'Description cannot exceed 255 characters').optional(),
  permissions: z.array(z.string()).default([]),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(50, 'Role name cannot exceed 50 characters')
    .regex(
      /^[A-Z0-9_]+$/,
      'Role name must contain only uppercase letters, numbers, and underscores',
    )
    .optional(),
  description: z.string().max(255, 'Description cannot exceed 255 characters').optional(),
});

export const assignRolePermissionsSchema = z.object({
  permissions: z.array(z.string()),
});

export type CreateRoleFormData = z.infer<typeof createRoleSchema>;
export type UpdateRoleFormData = z.infer<typeof updateRoleSchema>;
export type AssignRolePermissionsFormData = z.infer<typeof assignRolePermissionsSchema>;

