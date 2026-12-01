import { z } from 'zod';

export const createServiceSchema = z.object({
  serviceCode: z
    .string()
    .min(2, 'Service code must be at least 2 characters')
    .max(30, 'Service code cannot exceed 30 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'Only alphanumeric characters, dashes, and underscores allowed')
    .transform((v) => v.toUpperCase()),
  name: z
    .string()
    .min(2, 'Service name must be at least 2 characters')
    .max(100, 'Service name cannot exceed 100 characters'),
  description: z
    .string()
    .max(500, 'Description cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a valid number' })
    .min(0, 'Service price must be a non-negative amount'),
  durationMinutes: z.coerce
    .number({ invalid_type_error: 'Duration must be an integer number of minutes' })
    .int('Duration must be a whole number')
    .min(1, 'Duration must be at least 1 minute')
    .optional()
    .or(z.literal(0))
    .or(z.nan()),
  sectionId: z.string().min(1, 'Business section is required'),
  categoryId: z.string().min(1, 'Service category is required'),
  imageUrl: z.string().url('Invalid image URL').optional().or(z.literal('')),
});

export type CreateServiceFormData = z.infer<typeof createServiceSchema>;

export const updateServiceSchema = z.object({
  name: z
    .string()
    .min(2, 'Service name must be at least 2 characters')
    .max(100, 'Service name cannot exceed 100 characters'),
  description: z
    .string()
    .max(500, 'Description cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
  durationMinutes: z.coerce
    .number({ invalid_type_error: 'Duration must be an integer number of minutes' })
    .int('Duration must be a whole number')
    .min(1, 'Duration must be at least 1 minute')
    .optional()
    .or(z.literal(0))
    .or(z.nan()),
  categoryId: z.string().min(1, 'Category is required'),
  imageUrl: z.string().url('Invalid image URL').optional().or(z.literal('')),
});

export type UpdateServiceFormData = z.infer<typeof updateServiceSchema>;

export const servicePriceSchema = z.object({
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a valid number' })
    .min(0, 'Price must be non-negative'),
  reason: z
    .string()
    .max(255, 'Reason cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
});

export type ServicePriceFormData = z.infer<typeof servicePriceSchema>;

export const serviceStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z
    .string()
    .max(255, 'Reason cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
});

export type ServiceStatusFormData = z.infer<typeof serviceStatusSchema>;

export const createCategorySchema = z.object({
  sectionId: z.string().min(1, 'Section is required'),
  name: z
    .string()
    .min(2, 'Category name must be at least 2 characters')
    .max(100, 'Category name cannot exceed 100 characters'),
  description: z
    .string()
    .max(255, 'Description cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
});

export type CreateCategoryFormData = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z.object({
  name: z
    .string()
    .min(2, 'Category name must be at least 2 characters')
    .max(100, 'Category name cannot exceed 100 characters'),
  description: z
    .string()
    .max(255, 'Description cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
});

export type UpdateCategoryFormData = z.infer<typeof updateCategorySchema>;

export const updateSectionSchema = z.object({
  name: z
    .string()
    .min(2, 'Section name must be at least 2 characters')
    .max(100, 'Section name cannot exceed 100 characters'),
  description: z
    .string()
    .max(255, 'Description cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
});

export type UpdateSectionFormData = z.infer<typeof updateSectionSchema>;

