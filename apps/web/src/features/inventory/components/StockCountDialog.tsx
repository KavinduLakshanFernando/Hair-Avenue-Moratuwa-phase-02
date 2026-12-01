import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, ClipboardCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  stockCountSchema,
  type StockCountFormData,
} from '../schemas/inventory.schema';
import { customAxiosInstance } from '@/lib/axios';
import type { ProductResponseDto } from '@/generated/api/model';

interface StockCountDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product: ProductResponseDto | null;
}

export const StockCountDialog: React.FC<StockCountDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  product,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const currentSystemStock = product?.currentStock || 0;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StockCountFormData>({
    resolver: zodResolver(stockCountSchema),
    defaultValues: {
      productId: product?.id || '',
      physicalCount: currentSystemStock,
      reason: 'Periodic physical shelf stock count verification',
      notes: '',
    },
  });

  const physicalCount = watch('physicalCount');
  const variance = (Number(physicalCount) || 0) - currentSystemStock;

  React.useEffect(() => {
    if (product) {
      reset({
        productId: product.id,
        physicalCount: product.currentStock,
        reason: 'Periodic physical shelf stock count verification',
        notes: '',
      });
    }
    setErrorMessage(null);
  }, [product, reset, isOpen]);

  if (!isOpen || !product) return null;

  const onSubmit = async (data: StockCountFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: '/api/v1/inventory/stock-count',
        method: 'POST',
        data: {
          productId: product.id,
          physicalCount: Number(data.physicalCount),
          reason: data.reason.trim(),
          notes: data.notes?.trim() || undefined,
        },
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to record physical count reconciliation.';
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-800">Physical Stock Count Verification</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
              <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Product</p>
            <p className="text-sm font-semibold text-slate-800 mt-0.5">{product.name}</p>
            <p className="text-xs text-slate-500 font-mono mt-0.5">SKU: {product.sku}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 items-center">
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
              <span className="text-xs text-slate-500 font-medium block">System Stock On Record</span>
              <span className="text-base font-bold text-slate-800 font-mono">
                {currentSystemStock} units
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Counted Shelf Units <span className="text-red-500">*</span>
              </label>
              <input
                {...register('physicalCount')}
                type="number"
                min="0"
                step="1"
                placeholder="0"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 font-mono font-bold focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              />
              {errors.physicalCount && (
                <p className="mt-1 text-xs text-red-600">{errors.physicalCount.message}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-100 border border-slate-200">
            <div className="flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-medium text-slate-600">Reconciliation Variance:</span>
            </div>
            <span
              className={`text-sm font-mono font-bold px-2 py-0.5 rounded ${
                variance === 0
                  ? 'bg-slate-200 text-slate-800'
                  : variance > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
              }`}
            >
              {variance === 0
                ? '0 (Exact Match)'
                : variance > 0
                  ? `+${variance} (Surplus)`
                  : `${variance} (Shortage)`}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Audit Justification / Stock Take Reference <span className="text-red-500">*</span>
            </label>
            <input
              {...register('reason')}
              type="text"
              placeholder="e.g. End of month physical inventory verification"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Internal Verification Notes (Optional)
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="e.g. Verified by Stock Keeper and Cashier on Duty"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Recording...' : 'Confirm Count & Reconcile'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};