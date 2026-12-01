import { z } from 'zod';

export const GENDER_OPTIONS = ['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED'] as const;

export const customerSchema = z.object({
  fullName: z
    .string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
  mobileNumber: z
    .string()
    .min(7, 'Mobile number must be at least 7 characters')
    .max(25, 'Mobile number cannot exceed 25 characters')
    .regex(
      /^[+0-9\s()-.]+$/,
      'Please enter a valid phone number (e.g. 0771234567 or +94771234567)',
    ),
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
  gender: z.enum(GENDER_OPTIONS).default('UNSPECIFIED'),
  birthDate: z.string().optional().or(z.literal('')),
  notes: z
    .string()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
  reason: z.string().max(255).optional(),
});

export type CustomerFormData = z.infer<typeof customerSchema>;

export const toggleCustomerStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().max(255).optional(),
});

export type ToggleCustomerStatusFormData = z.infer<typeof toggleCustomerStatusSchema>;

