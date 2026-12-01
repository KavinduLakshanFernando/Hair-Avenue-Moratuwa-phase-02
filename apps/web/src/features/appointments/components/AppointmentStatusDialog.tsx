import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, RefreshCw } from 'lucide-react';
import {
  changeAppointmentStatusSchema,
  type ChangeAppointmentStatusFormData,
  type AppointmentStatus,
} from '../schemas/appointment.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import type { AppointmentResponseDto } from '@/generated/api/model';

interface AppointmentStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  appointment?: AppointmentResponseDto | null;
}

export const AppointmentStatusDialog: React.FC<AppointmentStatusDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  appointment,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Allowed transitions per status
  const getAllowedTargets = (current: AppointmentStatus | string): AppointmentStatus[] => {
    switch (current) {
      case 'BOOKED':
        return ['CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'] as AppointmentStatus[];
      case 'CONFIRMED':
        return ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'] as AppointmentStatus[];
      case 'CHECKED_IN':
        return ['IN_SERVICE', 'CANCELLED'] as AppointmentStatus[];
      case 'IN_SERVICE':
        return ['COMPLETED', 'CANCELLED'] as AppointmentStatus[];
      default:
        return [];
    }
  };

  const allowedTargets = appointment ? getAllowedTargets(appointment.status) : [];

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ChangeAppointmentStatusFormData>({
    resolver: zodResolver(changeAppointmentStatusSchema),
    defaultValues: {
      status: (allowedTargets[0] || 'CONFIRMED') as any,
      reason: '',
    },
  });

  const selectedStatus = watch('status');

  React.useEffect(() => {
    if (isOpen && appointment) {
      setErrorMessage(null);
      const targets = getAllowedTargets(appointment.status);
      reset({
        status: (targets[0] || appointment.status) as any,
        reason: '',
      });
    }
  }, [isOpen, appointment, reset]);

  if (!isOpen || !appointment) return null;

  const onSubmit = async (data: ChangeAppointmentStatusFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await customAxiosInstance({
        url: `/api/v1/appointments/${appointment.id}/status`,
        method: 'PATCH',
        data: {
          status: data.status,
          reason: data.reason || null,
        },
      });
      invalidateQueriesByDomain({ appointments: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to transition appointment status. Please try again.';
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
          <div className="flex items-center gap-2 text-slate-800">
            <RefreshCw size={18} className="text-slate-600" />
            <h3 className="font-semibold text-slate-900">Update Appointment Status</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-500">Appointment:</span>
              <span className="font-semibold text-slate-900">{appointment.appointmentNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-500">Current Status:</span>
              <AppointmentStatusBadge status={appointment.status} />
            </div>
          </div>

          {errorMessage && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              {errorMessage}
            </div>
          )}

          {allowedTargets.length === 0 ? (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800">
              This appointment is in a terminal status ({appointment.status}) and cannot be transitioned further.
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Transition To Next Status <span className="text-rose-500">*</span>
                </label>
                <select
                  {...register('status')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                >
                  {allowedTargets.map((st) => (
                    <option key={st} value={st}>
                      {st === 'CONFIRMED' && 'CONFIRMED (Client verified)'}
                      {st === 'CHECKED_IN' && 'CHECKED_IN (Client arrived at salon)'}
                      {st === 'IN_SERVICE' && 'IN_SERVICE (Service begun by stylist)'}
                      {st === 'COMPLETED' && 'COMPLETED (Service finished, ready for POS)'}
                      {st === 'CANCELLED' && 'CANCELLED'}
                      {st === 'NO_SHOW' && 'NO_SHOW (Client did not arrive)'}
                    </option>
                  ))}
                </select>
                {errors.status && (
                  <p className="mt-1 text-xs text-rose-500">{errors.status.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason / Operational Note {selectedStatus === 'CANCELLED' && <span className="text-rose-500">*</span>}
                </label>
                <textarea
                  {...register('reason')}
                  rows={2}
                  placeholder="Optional transition note or cashier comment..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Updating...' : 'Update Status'}
                </Button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};