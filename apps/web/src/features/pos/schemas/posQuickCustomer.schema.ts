import { z } from 'zod';
import { customerSchema } from '@/features/customers/schemas/customer.schema';

export const posQuickCustomerSchema = z.object({
  fullName: customerSchema.shape.fullName,
  mobileNumber: customerSchema.shape.mobileNumber,
});

export type PosQuickCustomerFormData = z.infer<typeof posQuickCustomerSchema>;