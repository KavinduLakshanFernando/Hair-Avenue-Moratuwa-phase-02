import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Power } from 'lucide-react';
import {
  toggleCustomerStatusSchema,
  type ToggleCustomerStatusFormData,
} from '../schemas/customer.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { CustomerResponseDto } from '@/generated/api/model';

interface CustomerStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  customer?: CustomerResponseDto | null;
}

export const CustomerStatusDialog: React.FC<CustomerStatusDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  customer,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const nextStatus = !customer?.isActive;

  const {
    register,
    handleSubmit,
    reset,
  } = useForm<ToggleCustomerStatusFormData>({
    resolver: zodResolver(toggleCustomerStatusSchema),
    defaultValues: {
      isActive: nextStatus,
      reason: '',
    },
  });

  React.useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      reset({
        isActive: nextStatus,
        reason: '',
      });
    }
  }, [isOpen, nextStatus, reset]);

  if (!isOpen || !customer) return null;

  const onSubmit = async (data: ToggleCustomerStatusFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await customAxiosInstance({
        url: `/api/v1/customers/${customer.id}/status`,
        method: 'PATCH',
        data: {
          isActive: nextStatus,
          reason: data.reason?.trim() || undefined,
        },
      });

      reset();
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to update customer status');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                nextStatus ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              <Power size={16} />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              {nextStatus ? 'Activate Customer' : 'Deactivate Customer'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          {errorMessage && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
            <p>
              Are you sure you want to {nextStatus ? 'activate' : 'deactivate'}{' '}
              <span className="font-semibold text-slate-900">{customer.fullName}</span> (
              <span className="font-mono">{customer.customerCode}</span>)?
            </p>
            {!nextStatus && (
              <p className="mt-1 text-amber-700 font-medium">
                Deactivated customers will not appear in POS checkout lookup. Historical receipts and appointments remain preserved.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Reason for Status Change (Optional)
            </label>
            <input
              type="text"
              {...register('reason')}
              placeholder="e.g. Inactive profile cleanup or customer request"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className={
                nextStatus
                  ? 'bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs'
                  : 'bg-stone-700 hover:bg-stone-800 text-white rounded-xl shadow-xs'
              }
            >
              {isSubmitting
                ? 'Updating...'
                : nextStatus
                ? 'Confirm Activation'
                : 'Confirm Deactivation'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};