import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Shuffle, AlertCircle } from 'lucide-react';
import {
  updateRetailRoutingSchema,
  type UpdateRetailRoutingFormData,
} from '../schemas/banking.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { SectionRoutingResponseDto } from '@/generated/api/model';

interface RetailRoutingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  currentParentId?: string;
  availableSections: SectionRoutingResponseDto[];
}

export const RetailRoutingDialog: React.FC<RetailRoutingDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  currentParentId,
  availableSections,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Filter out RETAIL from allowed parents
  const validParents = availableSections.filter((s) => s.section.code !== 'RETAIL');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateRetailRoutingFormData>({
    resolver: zodResolver(updateRetailRoutingSchema),
    defaultValues: {
      parentSectionId: currentParentId || '',
      reason: '',
    },
  });

  React.useEffect(() => {
    reset({
      parentSectionId: currentParentId || (validParents[0]?.section.id || ''),
      reason: '',
    });
    setErrorMessage(null);
  }, [currentParentId, isOpen, reset]);

  if (!isOpen) return null;

  const onSubmit = async (data: UpdateRetailRoutingFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: '/api/v1/payment-routing/retail',
        method: 'PUT',
        data: {
          parentSectionId: data.parentSectionId,
          reason: data.reason?.trim() || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.errors)
          ? err.response.data.errors.join(', ')
          : 'Failed to update retail parent section');
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <Shuffle size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Change Retail Parent Section</h2>
              <p className="text-xs text-slate-500">
                Route retail checkout tender through a service section
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="text-xs text-slate-600 space-y-1">
            <p>
              Retail sales are classified as Retail in financial and sales reporting, but retail bank transfer and card transactions route to this parent section&apos;s bank accounts and terminals.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Select Parent Section <span className="text-rose-500">*</span>
            </label>
            <select
              {...register('parentSectionId')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              {validParents.map((sec) => (
                <option key={sec.section.id} value={sec.section.id}>
                  {sec.section.name} ({sec.section.code})
                </option>
              ))}
            </select>
            {errors.parentSectionId && (
              <p className="mt-1 text-xs text-rose-600">{errors.parentSectionId.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason / Justification
            </label>
            <textarea
              {...register('reason')}
              rows={2}
              placeholder="e.g. Retail sales relocated to Gents reception counter..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-rose-600">{errors.reason.message}</p>
            )}
            <p className="mt-1 text-[11px] text-slate-400">
              This reason will be recorded immutably in the Retail Payment Routing audit history.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              {isSubmitting ? 'Updating...' : 'Update Retail Parent'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};