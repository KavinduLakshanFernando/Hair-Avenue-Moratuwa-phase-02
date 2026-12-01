import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, CalendarClock } from 'lucide-react';
import {
  rescheduleAppointmentSchema,
  type RescheduleAppointmentFormData,
} from '../schemas/appointment.schema';
import { customAxiosInstance } from '@/lib/axios';
import {
  formatInSalonDateKey,
  formatSalonTimeInputValue,
  isAppointmentStartInPast,
  salonLocalDateTimeToIso,
} from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import type { AppointmentResponseDto } from '@/generated/api/model';

interface AppointmentRescheduleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  appointment?: AppointmentResponseDto | null;
}

export const AppointmentRescheduleDialog: React.FC<AppointmentRescheduleDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  appointment,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [datePart, setDatePart] = React.useState('');
  const [timePart, setTimePart] = React.useState('');

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<RescheduleAppointmentFormData>({
    resolver: zodResolver(rescheduleAppointmentSchema),
    defaultValues: {
      newStartTime: '',
      newAppointmentDate: '',
      reason: '',
    },
  });

  React.useEffect(() => {
    if (isOpen && appointment) {
      setErrorMessage(null);
      const dateKey = formatInSalonDateKey(appointment.startTime);
      const timeKey = formatSalonTimeInputValue(appointment.startTime);

      setDatePart(dateKey);
      setTimePart(timeKey);
      reset({
        newStartTime: appointment.startTime,
        newAppointmentDate: dateKey,
        reason: '',
      });
    }
  }, [isOpen, appointment, reset]);

  // Combine date and time into ISO string
  React.useEffect(() => {
    if (datePart && timePart) {
      setValue('newStartTime', salonLocalDateTimeToIso(datePart, timePart));
      setValue('newAppointmentDate', datePart);
    }
  }, [datePart, timePart, setValue]);

  if (!isOpen || !appointment) return null;

  const minScheduleDate = formatInSalonDateKey(new Date());
  const minScheduleTime =
    datePart === minScheduleDate ? formatSalonTimeInputValue(new Date()) : undefined;

  const onSubmit = async (data: RescheduleAppointmentFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (isAppointmentStartInPast(data.newStartTime)) {
        setErrorMessage('Rescheduled time cannot be in the past.');
        setIsSubmitting(false);
        return;
      }

      await customAxiosInstance({
        url: `/api/v1/appointments/${appointment.id}/reschedule`,
        method: 'PATCH',
        data: {
          newStartTime: data.newStartTime,
          newAppointmentDate: data.newAppointmentDate || datePart,
          reason: data.reason,
        },
      });
      invalidateQueriesByDomain({ appointments: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to reschedule appointment. Please try again.';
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
          <div className="flex items-center gap-2 text-indigo-600">
            <CalendarClock size={18} />
            <h3 className="font-semibold text-slate-900">Reschedule Appointment</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-xs text-indigo-900 space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Appointment:</span>
              <span>{appointment.appointmentNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Customer:</span>
              <span>{appointment.customer?.fullName}</span>
            </div>
            <div className="flex justify-between">
              <span>Current Time:</span>
              <span>{new Date(appointment.startTime).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Duration:</span>
              <span>{appointment.totalDurationMinutes} mins</span>
            </div>
          </div>

          {errorMessage && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                min={minScheduleDate}
                value={datePart}
                onChange={(e) => {
                  const next = e.target.value;
                  setDatePart(next < minScheduleDate ? minScheduleDate : next);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Start Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                min={minScheduleTime}
                value={timePart}
                onChange={(e) => setTimePart(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
          </div>
          {errors.newStartTime && (
            <p className="text-xs text-rose-500">{errors.newStartTime.message}</p>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason for Rescheduling <span className="text-rose-500">*</span>
            </label>
            <textarea
              {...register('reason')}
              rows={2}
              placeholder="e.g. Client requested 2-hour delay due to traffic..."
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
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Rescheduling...' : 'Confirm Reschedule'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};