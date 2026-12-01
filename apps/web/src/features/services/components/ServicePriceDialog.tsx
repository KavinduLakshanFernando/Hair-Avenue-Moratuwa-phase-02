import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, DollarSign, AlertCircle, ArrowRight } from 'lucide-react';
import {
  servicePriceSchema,
  type ServicePriceFormData,
} from '../schemas/services.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { formatCurrency } from './ServicesCatalogTable';
import type { ServiceResponseDto } from '@/generated/api/model';

interface ServicePriceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  service: ServiceResponseDto | null;
}

export const ServicePriceDialog: React.FC<ServicePriceDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  service,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ServicePriceFormData>({
    resolver: zodResolver(servicePriceSchema),
    defaultValues: {
      price: service?.price || 0,
      reason: '',
    },
  });

  const enteredPrice = watch('price');
  const currentPrice = service?.price || 0;
  const difference = (Number(enteredPrice) || 0) - currentPrice;

  React.useEffect(() => {
    if (service) {
      reset({
        price: service.price,
        reason: '',
      });
    }
    setErrorMessage(null);
  }, [service, reset, isOpen]);

  if (!isOpen || !service) return null;

  const onSubmit = async (data: ServicePriceFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/services/${service.id}/price`,
        method: 'PATCH',
        data: {
          price: Number(data.price),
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
          : 'Failed to adjust service price');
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
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Adjust Service Price</h2>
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

          {/* Current vs New Comparison */}
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 flex items-center justify-between">
            <div>
              <span className="block text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Current Price</span>
              <span className="text-base font-bold text-slate-700">{formatCurrency(currentPrice)}</span>
            </div>

            <ArrowRight className="h-4 w-4 text-slate-400" />

            <div className="text-right">
              <span className="block text-[11px] text-slate-400 uppercase tracking-wider font-semibold">New Price</span>
              <span className="text-base font-bold text-emerald-700">
                {formatCurrency(Number(enteredPrice) || 0)}
              </span>
            </div>
          </div>

          {difference !== 0 && (
            <div className="text-xs text-right font-medium">
              <span className="text-slate-500">Difference: </span>
              <span className={difference > 0 ? 'text-emerald-600' : 'text-rose-600'}>
                {difference > 0 ? `+${formatCurrency(difference)}` : formatCurrency(difference)}
              </span>
            </div>
          )}

          {/* New Price Input */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              New Base Price (LKR) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-semibold text-slate-400">Rs.</span>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="2500.00"
                {...register('price')}
                className="w-full rounded-lg border border-slate-200 pl-10 pr-3 py-2 text-sm font-semibold focus:border-amber-500 focus:outline-hidden"
              />
            </div>
            {errors.price && (
              <p className="mt-1 text-xs text-rose-500">{errors.price.message}</p>
            )}
          </div>

          {/* Revision Reason */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Price Revision Reason / Justification
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Annual management price revision, increased supplier costs..."
              {...register('reason')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-amber-500 focus:outline-hidden"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              This reason will be recorded in the immutable financial audit log.
            </p>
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
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              {isSubmitting ? 'Updating...' : 'Confirm Price Revision'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};