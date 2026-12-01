import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, SlidersHorizontal, AlertCircle, ArrowUpRight, ArrowDownRight, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  stockAdjustmentSchema,
  type StockAdjustmentFormData,
} from '../schemas/inventory.schema';
import { customAxiosInstance } from '@/lib/axios';
import type { ProductResponseDto } from '@/generated/api/model';

interface StockAdjustmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product: ProductResponseDto | null;
}

export const StockAdjustmentDialog: React.FC<StockAdjustmentDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  product,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<StockAdjustmentFormData>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      productId: product?.id || '',
      type: 'DECREASE',
      quantity: 1,
      reason: '',
      notes: '',
    },
  });

  const selectedType = watch('type');
  const enteredQty = watch('quantity') || 0;
  const currentStock = product?.currentStock || 0;

  const resultingStock =
    selectedType === 'INCREASE'
      ? currentStock + Number(enteredQty)
      : currentStock - Number(enteredQty);

  const isExcessiveDeduction = selectedType === 'DECREASE' && resultingStock < 0;

  React.useEffect(() => {
    if (product) {
      reset({
        productId: product.id,
        type: 'DECREASE',
        quantity: 1,
        reason: '',
        notes: '',
      });
    }
    setErrorMessage(null);
  }, [product, reset, isOpen]);

  if (!isOpen || !product) return null;

  const onSubmit = async (data: StockAdjustmentFormData) => {
    if (isExcessiveDeduction) {
      setErrorMessage(`Insufficient stock. You cannot decrease by ${data.quantity} when current stock is ${currentStock}.`);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: '/api/v1/inventory/adjustments',
        method: 'POST',
        data: {
          productId: product.id,
          type: data.type,
          quantity: Number(data.quantity),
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
        'Failed to post stock adjustment. Check available stock.';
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
            <SlidersHorizontal className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-800">Manual Stock Adjustment</h2>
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
            <div className="flex items-center justify-between mt-1">
              <div>
                <p className="text-sm font-semibold text-slate-800">{product.name}</p>
                <p className="text-xs text-slate-500 font-mono">SKU: {product.sku}</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Current Balance</span>
                <p className="text-base font-bold font-mono text-slate-800">{product.currentStock} units</p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Adjustment Type <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('type', 'INCREASE')}
                className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-sm font-medium transition-colors ${
                  selectedType === 'INCREASE'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                <span>Increase Stock (+)</span>
              </button>

              <button
                type="button"
                onClick={() => setValue('type', 'DECREASE')}
                className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-sm font-medium transition-colors ${
                  selectedType === 'DECREASE'
                    ? 'border-red-600 bg-red-50 text-red-900 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ArrowDownRight className="h-4 w-4 text-red-600" />
                <span>Decrease Stock (-)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Adjustment Quantity <span className="text-red-500">*</span>
              </label>
              <input
                {...register('quantity')}
                type="number"
                min="1"
                step="1"
                placeholder="1"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 font-mono font-bold focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-red-600">{errors.quantity.message}</p>
              )}
            </div>

            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
              <span className="text-xs text-slate-500 font-medium block">Projected Balance</span>
              <span
                className={`text-lg font-bold font-mono ${
                  isExcessiveDeduction
                    ? 'text-red-600'
                    : 'text-slate-900'
                }`}
              >
                {resultingStock} units
              </span>
            </div>
          </div>

          {isExcessiveDeduction && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
              <ShieldAlert className="h-4 w-4 text-red-600 flex-shrink-0" />
              <span>
                <strong>Negative stock blocked:</strong> Requested deduction exceeds available stock ({currentStock} units).
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Mandatory Adjustment Reason <span className="text-red-500">*</span>
            </label>
            <input
              {...register('reason')}
              type="text"
              placeholder="e.g. Broken bottle during shelf stocking, inventory recount correction"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Internal Audit Notes (Optional)
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="e.g. Authorized by salon manager on duty"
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
            <Button
              type="submit"
              disabled={isSubmitting || isExcessiveDeduction}
              className={selectedType === 'DECREASE' ? 'bg-red-600 hover:bg-red-700' : ''}
            >
              {isSubmitting ? 'Posting...' : 'Post Stock Adjustment'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};