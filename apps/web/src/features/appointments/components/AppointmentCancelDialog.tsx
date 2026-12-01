import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, AlertTriangle } from 'lucide-react';
import {
  cancelAppointmentSchema,
  type CancelAppointmentFormData,
} from '../schemas/appointment.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Button } from '@/components/ui/button';
import type { AppointmentResponseDto } from '@/generated/api/model';

interface AppointmentCancelDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  appointment?: AppointmentResponseDto | null;
}

export const AppointmentCancelDialog: React.FC<AppointmentCancelDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  appointment,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancelAppointmentFormData>({
    resolver: zodResolver(cancelAppointmentSchema),
    defaultValues: { reason: '' },
  });

  React.useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      reset({ reason: '' });
    }
  }, [isOpen, reset]);

  if (!isOpen || !appointment) return null;

  const onSubmit = async (data: CancelAppointmentFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await customAxiosInstance({
        url: `/api/v1/appointments/${appointment.id}/cancel`,
        method: 'POST',
        data: { reason: data.reason },
      });
      invalidateQueriesByDomain({ appointments: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to cancel appointment. Please try again.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2 text-rose-600">
            <AlertTriangle size={18} />
            <h3 className="font-semibold text-slate-900">Cancel Appointment</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
            <p className="font-semibold">
              Cancel Appointment {appointment.appointmentNumber}
            </p>
            <p className="mt-1">
              Customer: <span className="font-medium">{appointment.customer?.fullName}</span>
            </p>
            <p className="mt-0.5">
              Scheduled: {new Date(appointment.startTime).toLocaleString()}
            </p>
          </div>

          {errorMessage && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              {errorMessage}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cancellation Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              {...register('reason')}
              rows={3}
              placeholder="Provide a reason (e.g. Customer requested cancellation due to personal reasons)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-rose-500">{errors.reason.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Back
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};