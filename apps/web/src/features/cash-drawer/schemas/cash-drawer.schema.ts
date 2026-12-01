import { z } from 'zod';

export const openCashDrawerSchema = z
  .object({
    openingCash: z.coerce
      .number({ invalid_type_error: 'Opening cash must be a number' })
      .min(0, 'Opening cash float cannot be negative')
      .max(10000000, 'Opening cash cannot exceed LKR 10,000,000'),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes cannot exceed 500 characters')
      .optional()
      .or(z.literal('')),
    openingVarianceReason: z
      .string()
      .trim()
      .max(500, 'Reason cannot exceed 500 characters')
      .optional()
      .or(z.literal('')),
    useDenominationCount: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    // Server enforces variance reason against configured default; client validates when user deviates from expected default field in UI
    if (data.openingVarianceReason && data.openingVarianceReason.length > 0 && data.openingVarianceReason.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Opening variance reason must be at least 5 characters',
        path: ['openingVarianceReason'],
      });
    }
  });

export type OpenCashDrawerFormData = z.infer<typeof openCashDrawerSchema>;

export const recordCashMovementSchema = z.object({
  type: z.enum(['CASH_IN', 'CASH_OUT', 'CASH_DROP'], {
    required_error: 'Please select a movement type',
  }),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .gt(0, 'Amount must be greater than zero')
    .max(10000000, 'Amount cannot exceed LKR 10,000,000'),
  reason: z
    .string()
    .trim()
    .min(3, 'Reason must be at least 3 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
  reference: z
    .string()
    .trim()
    .max(100, 'Reference cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
});

export type RecordCashMovementFormData = z.infer<typeof recordCashMovementSchema>;

export const closeCashDrawerSchema = z.object({
  actualCountedCash: z.coerce
    .number({ invalid_type_error: 'Actual counted cash must be a number' })
    .min(0, 'Actual counted cash cannot be negative')
    .max(50000000, 'Counted cash cannot exceed LKR 50,000,000'),
  closingNotes: z
    .string()
    .trim()
    .max(1000, 'Notes cannot exceed 1000 characters')
    .optional()
    .or(z.literal('')),
  overrideReason: z
    .string()
    .trim()
    .max(500, 'Override reason cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
  varianceExplanation: z
    .string()
    .trim()
    .max(500, 'Variance explanation cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
})
  .superRefine((data, ctx) => {
    if (data.varianceExplanation && data.varianceExplanation.length > 0 && data.varianceExplanation.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Variance explanation must be at least 5 characters',
        path: ['varianceExplanation'],
      });
    }
  });

export type CloseCashDrawerFormData = z.infer<typeof closeCashDrawerSchema>;

