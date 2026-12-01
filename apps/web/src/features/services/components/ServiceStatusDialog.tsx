import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, AlertTriangle, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  serviceStatusSchema,
  type ServiceStatusFormData,
} from '../schemas/services.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { ServiceResponseDto } from '@/generated/api/model';

interface ServiceStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  service: ServiceResponseDto | null;
}

export const ServiceStatusDialog: React.FC<ServiceStatusDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  service,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const isActivating = !service?.isActive;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ServiceStatusFormData>({
    resolver: zodResolver(serviceStatusSchema),
    defaultValues: {
      isActive: isActivating,
      reason: '',
    },
  });

  React.useEffect(() => {
    if (service) {
      reset({
        isActive: !service.isActive,
        reason: '',
      });
    }
    setErrorMessage(null);
  }, [service, reset, isOpen]);

  if (!isOpen || !service) return null;

  const onSubmit = async (data: ServiceStatusFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/services/${service.id}/status`,
        method: 'PATCH',
        data: {
          isActive: isActivating,
          reason: data.reason ? data.reason.trim() : undefined,
        },
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (Array.isArray(err.response?.data?.message)
          ? err.response.data.message.join(', ')
          : 'Failed to update service status');
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 animate-in fade-in-50">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                isActivating ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
              }`}
            >
              {isActivating ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isActivating ? 'Activate Service' : 'Deactivate Service'}
              </h2>
              <p className="text-xs text-slate-500 font-mono">{service.serviceCode} — {service.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div
            className={`rounded-lg p-3.5 text-xs leading-relaxed ${
              isActivating
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                : 'bg-rose-50 text-rose-800 border border-rose-100'
            }`}
          >
            {isActivating ? (
              <p>
                Activating this service will make it available for appointment scheduling, client consultations,
                and cashier billing in the {service.section.name}.
              </p>
            ) : (
              <p>
                Deactivating this service will immediately prevent it from being selected in new appointments or
                pos invoices. Existing historical sales and invoices will remain completely unaffected and preserved.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason for Status Change
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Discontinued temporarily, seasonal menu change..."
              {...register('reason')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-hidden"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-rose-500">{errors.reason.message}</p>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className={
                isActivating
                  ? 'bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }
            >
              {isSubmitting
                ? 'Processing...'
                : isActivating
                ? 'Activate Service'
                : 'Deactivate Service'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};