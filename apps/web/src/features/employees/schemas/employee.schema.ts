import { z } from 'zod';

export const VALID_SECTIONS = ['GENTS', 'LADIES', 'WEDDINGS'] as const;

export const createEmployeeSchema = z.object({
  employeeCode: z
    .string()
    .max(30, 'Employee code cannot exceed 30 characters')
    .optional()
    .or(z.literal('')),
  memberNo: z
    .number()
    .int('Member number must be an integer')
    .positive('Member number must be positive')
    .optional()
    .nullable(),
  fullName: z
    .string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
  nameWithInitials: z
    .string()
    .max(100, 'Name with initials cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  displayName: z
    .string()
    .max(50, 'Display name cannot exceed 50 characters')
    .optional()
    .or(z.literal('')),
  nic: z
    .string()
    .max(20, 'NIC cannot exceed 20 characters')
    .optional()
    .or(z.literal('')),
  phone: z
    .string()
    .max(20, 'Phone number cannot exceed 20 characters')
    .refine(
      (val) => !val || /^(?:\+94|94|0)?(?:7\d{8}|[1-9]\d{8})$/.test(val),
      'Please enter a valid phone number (e.g. 0771234567 or +94771234567)',
    )
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .email('Please enter a valid email address')
    .optional()
    .or(z.literal('')),
  address: z
    .string()
    .max(255, 'Address cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
  joinDate: z.string().min(1, 'Join date is required'),
  exitDate: z.string().optional().or(z.literal('')),
  designationId: z.string().optional().or(z.literal('')),
  assignedSections: z.array(z.enum(VALID_SECTIONS)),
  notes: z
    .string()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
});

export type CreateEmployeeFormData = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = z.object({
  memberNo: z
    .number()
    .int('Member number must be an integer')
    .positive('Member number must be positive')
    .optional()
    .nullable(),
  fullName: z
    .string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
  nameWithInitials: z
    .string()
    .max(100, 'Name with initials cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  displayName: z
    .string()
    .max(50, 'Display name cannot exceed 50 characters')
    .optional()
    .or(z.literal('')),
  nic: z
    .string()
    .max(20, 'NIC cannot exceed 20 characters')
    .optional()
    .or(z.literal('')),
  phone: z
    .string()
    .max(20, 'Phone number cannot exceed 20 characters')
    .refine(
      (val) => !val || /^(?:\+94|94|0)?(?:7\d{8}|[1-9]\d{8})$/.test(val),
      'Please enter a valid phone number (e.g. 0771234567 or +94771234567)',
    )
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .email('Please enter a valid email address')
    .optional()
    .or(z.literal('')),
  address: z
    .string()
    .max(255, 'Address cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
  joinDate: z.string().min(1, 'Join date is required'),
  exitDate: z.string().optional().or(z.literal('')),
  designationId: z.string().optional().or(z.literal('')),
  designationChangeReason: z
    .string()
    .max(255, 'Reason cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
  assignedSections: z.array(z.enum(VALID_SECTIONS)),
  notes: z
    .string()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
});

export type UpdateEmployeeFormData = z.infer<typeof updateEmployeeSchema>;

export const designationSchema = z.object({
  name: z
    .string()
    .min(2, 'Designation name must be at least 2 characters')
    .max(50, 'Designation name cannot exceed 50 characters'),
  description: z
    .string()
    .max(255, 'Description cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
  canPerformServices: z.boolean().default(false),
});

export type DesignationFormData = z.infer<typeof designationSchema>;

