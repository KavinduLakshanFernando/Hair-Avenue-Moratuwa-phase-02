import { z } from 'zod';

export const createAppointmentServiceLineSchema = z.object({
  serviceId: z.string().uuid('Please select a valid service'),
  performerId: z.string().uuid('Please select an eligible hairdresser'),
  durationMinutes: z.number().int().min(5, 'Duration must be at least 5 minutes').optional().nullable(),
  notes: z.string().max(255).optional().nullable(),
});

export const createAppointmentSchema = z.object({
  customerId: z.string().uuid('Please select a customer'),
  sectionId: z.string().uuid('Please select a salon section'),
  appointmentDate: z.string().min(1, 'Please select an appointment date'),
  startTime: z.string().min(1, 'Please select a start time'),
  services: z.array(createAppointmentServiceLineSchema).min(1, 'At least one salon service must be added'),
  notes: z.string().max(500).optional().nullable(),
});

export const rescheduleAppointmentSchema = z.object({
  newStartTime: z.string().min(1, 'Please select a new start time'),
  newAppointmentDate: z.string().optional().nullable(),
  reason: z.string().min(3, 'Please provide a reason for rescheduling'),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().min(3, 'Cancellation reason must be at least 3 characters'),
});

export const changeAppointmentStatusSchema = z.object({
  status: z.enum([
    'BOOKED',
    'CONFIRMED',
    'CHECKED_IN',
    'IN_SERVICE',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ]),
  reason: z.string().optional().nullable(),
});

export type AppointmentStatus =
  | 'BOOKED'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_SERVICE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type CreateAppointmentFormData = z.infer<typeof createAppointmentSchema>;
export type RescheduleAppointmentFormData = z.infer<typeof rescheduleAppointmentSchema>;
export type CancelAppointmentFormData = z.infer<typeof cancelAppointmentSchema>;
export type ChangeAppointmentStatusFormData = z.infer<typeof changeAppointmentStatusSchema>;
