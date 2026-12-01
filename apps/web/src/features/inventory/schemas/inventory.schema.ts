import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z
    .string()
    .min(2, 'SKU must be at least 2 characters')
    .max(50, 'SKU cannot exceed 50 characters')
    .regex(/^[A-Za-z0-9-_.]+$/, 'SKU may only contain letters, numbers, hyphens, dots, and underscores'),
  barcode: z
    .string()
    .max(60, 'Barcode cannot exceed 60 characters')
    .optional()
    .or(z.literal('')),
  name: z
    .string()
    .min(2, 'Product name must be at least 2 characters')
    .max(150, 'Product name cannot exceed 150 characters'),
  categoryId: z.string().uuid('Please select a valid product category'),
  brandId: z.string().uuid('Select a brand from the list').optional().or(z.literal('')),
  brand: z.string().max(100, 'Brand cannot exceed 100 characters').optional().or(z.literal('')),
  variantName: z.string().max(120, 'Variant cannot exceed 120 characters').optional().or(z.literal('')),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters').optional().or(z.literal('')),
  unitOfMeasure: z.string().min(1, 'Unit of measure is required').max(30).default('BOTTLE'),
  sellingPrice: z.coerce.number().min(0.01, 'Selling price must be greater than 0'),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').optional().or(z.nan()),
  minStockLevel: z.coerce.number().int('Min stock level must be an integer').min(0, 'Min stock level cannot be negative').default(5),
  productType: z.enum(['RETAIL', 'SALON_USE']).default('RETAIL'),
  colorCode: z.string().max(30).optional().or(z.literal('')),
  isColorShade: z.boolean().optional().default(false),
}).superRefine((data, ctx) => {
  if (data.productType === 'RETAIL' && !data.brandId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'RETAIL products require a brand',
      path: ['brandId'],
    });
  }
});

export type CreateProductFormData = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.object({
  sku: z
    .string()
    .min(2, 'SKU must be at least 2 characters')
    .max(50, 'SKU cannot exceed 50 characters')
    .regex(/^[A-Za-z0-9-_.]+$/, 'SKU may only contain letters, numbers, hyphens, dots, and underscores')
    .optional(),
  barcode: z
    .string()
    .max(60, 'Barcode cannot exceed 60 characters')
    .optional()
    .or(z.literal('')),
  name: z
    .string()
    .min(2, 'Product name must be at least 2 characters')
    .max(150, 'Product name cannot exceed 150 characters')
    .optional(),
  categoryId: z.string().uuid('Please select a valid product category').optional(),
  brand: z.string().max(100, 'Brand cannot exceed 100 characters').optional().or(z.literal('')),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters').optional().or(z.literal('')),
  unitOfMeasure: z.string().max(30, 'Unit of measure cannot exceed 30 characters').optional().or(z.literal('')),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').optional().or(z.nan()),
  minStockLevel: z.coerce.number().int().min(0).optional(),
  productType: z.enum(['RETAIL', 'SALON_USE']).optional(),
  colorCode: z.string().max(30).optional().or(z.literal('')),
  isColorShade: z.boolean().optional(),
});

export type UpdateProductFormData = z.infer<typeof updateProductSchema>;

export const productPriceSchema = z.object({
  sellingPrice: z.coerce.number().min(0.01, 'Selling price must be greater than 0'),
  reason: z
    .string()
    .min(5, 'Mandatory price update justification must be at least 5 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
});

export type ProductPriceFormData = z.infer<typeof productPriceSchema>;

export const productCategorySchema = z.object({
  name: z
    .string()
    .min(2, 'Category name must be at least 2 characters')
    .max(100, 'Category name cannot exceed 100 characters'),
  description: z.string().max(500, 'Description cannot exceed 500 characters').optional().or(z.literal('')),
});

export type ProductCategoryFormData = z.infer<typeof productCategorySchema>;

export const openingStockSchema = z.object({
  productId: z.string().uuid('Product is required'),
  inventoryType: z.enum(['RETAIL', 'DAY_TO_DAY', 'COLOR_LAB']).default('RETAIL'),
  quantity: z.coerce.number().int('Quantity must be a positive whole number').min(1, 'Quantity must be at least 1 unit'),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative').optional().or(z.nan()),
  batchCode: z.string().max(40).optional().or(z.literal('')),
  expiryDate: z.string().optional().or(z.literal('')),
  branchId: z.string().max(32).default('MAIN'),
  openingDate: z.string().optional(),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional().or(z.literal('')),
  reason: z
    .string()
    .min(5, 'Reason must be at least 5 characters')
    .max(500, 'Reason cannot exceed 500 characters')
    .optional(),
});

export type OpeningStockFormData = z.infer<typeof openingStockSchema>;

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid('Product is required'),
  type: z.enum(['INCREASE', 'DECREASE'], {
    required_error: 'Please select adjustment direction',
  }),
  quantity: z.coerce.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1 unit'),
  reason: z
    .string()
    .min(5, 'Mandatory justification must be at least 5 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional().or(z.literal('')),
});

export type StockAdjustmentFormData = z.infer<typeof stockAdjustmentSchema>;

export const stockCountSchema = z.object({
  productId: z.string().uuid('Product is required'),
  physicalCount: z.coerce.number().int('Counted units must be a whole number').min(0, 'Counted units cannot be negative'),
  reason: z
    .string()
    .min(5, 'Reason must be at least 5 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional().or(z.literal('')),
});

export type StockCountFormData = z.infer<typeof stockCountSchema>;

