import { z } from 'zod';

export const createBankAccountSchema = z.object({
  accountAlias: z
    .string()
    .trim()
    .min(2, 'Account alias must be at least 2 characters')
    .max(100, 'Account alias cannot exceed 100 characters'),
  bankName: z
    .string()
    .trim()
    .min(2, 'Bank name must be at least 2 characters')
    .max(100, 'Bank name cannot exceed 100 characters'),
  accountNumber: z
    .string()
    .trim()
    .min(4, 'Account number must be at least 4 characters')
    .max(50, 'Account number cannot exceed 50 characters'),
  accountHolderName: z
    .string()
    .trim()
    .min(2, 'Account holder name must be at least 2 characters')
    .max(150, 'Account holder name cannot exceed 150 characters'),
  branch: z
    .string()
    .trim()
    .max(100, 'Branch cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
});

export type CreateBankAccountFormData = z.infer<typeof createBankAccountSchema>;

export const updateBankAccountSchema = z.object({
  accountAlias: z
    .string()
    .trim()
    .min(2, 'Account alias must be at least 2 characters')
    .max(100, 'Account alias cannot exceed 100 characters')
    .optional(),
  bankName: z
    .string()
    .trim()
    .min(2, 'Bank name must be at least 2 characters')
    .max(100, 'Bank name cannot exceed 100 characters')
    .optional(),
  accountNumber: z
    .string()
    .trim()
    .min(4, 'Account number must be at least 4 characters')
    .max(50, 'Account number cannot exceed 50 characters')
    .optional()
    .or(z.literal('')),
  accountHolderName: z
    .string()
    .trim()
    .min(2, 'Account holder name must be at least 2 characters')
    .max(150, 'Account holder name cannot exceed 150 characters')
    .optional(),
  branch: z
    .string()
    .trim()
    .max(100, 'Branch cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
});

export type UpdateBankAccountFormData = z.infer<typeof updateBankAccountSchema>;

export const createCardTerminalSchema = z.object({
  terminalCode: z
    .string()
    .trim()
    .min(2, 'Terminal code must be at least 2 characters')
    .max(50, 'Terminal code cannot exceed 50 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'Terminal code can only contain alphanumeric characters, hyphens, and underscores'),
  terminalName: z
    .string()
    .trim()
    .min(2, 'Terminal name must be at least 2 characters')
    .max(100, 'Terminal name cannot exceed 100 characters'),
  provider: z
    .string()
    .trim()
    .min(2, 'Provider must be at least 2 characters')
    .max(100, 'Provider cannot exceed 100 characters'),
  tid: z
    .string()
    .trim()
    .max(50, 'TID cannot exceed 50 characters')
    .optional()
    .or(z.literal('')),
  model: z
    .string()
    .trim()
    .max(100, 'Model cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  serialNumber: z
    .string()
    .trim()
    .max(100, 'Serial number cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  settlementBankAccountId: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
});

export type CreateCardTerminalFormData = z.infer<typeof createCardTerminalSchema>;

export const updateCardTerminalSchema = z.object({
  terminalName: z
    .string()
    .trim()
    .min(2, 'Terminal name must be at least 2 characters')
    .max(100, 'Terminal name cannot exceed 100 characters')
    .optional(),
  provider: z
    .string()
    .trim()
    .min(2, 'Provider must be at least 2 characters')
    .max(100, 'Provider cannot exceed 100 characters')
    .optional(),
  tid: z
    .string()
    .trim()
    .max(50, 'TID cannot exceed 50 characters')
    .optional()
    .or(z.literal('')),
  model: z
    .string()
    .trim()
    .max(100, 'Model cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  serialNumber: z
    .string()
    .trim()
    .max(100, 'Serial number cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
  settlementBankAccountId: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
});

export type UpdateCardTerminalFormData = z.infer<typeof updateCardTerminalSchema>;

export const updateRetailRoutingSchema = z.object({
  parentSectionId: z
    .string()
    .min(1, 'Please select a parent section'),
  reason: z
    .string()
    .trim()
    .max(255, 'Reason cannot exceed 255 characters')
    .optional()
    .or(z.literal('')),
});

export type UpdateRetailRoutingFormData = z.infer<typeof updateRetailRoutingSchema>;
