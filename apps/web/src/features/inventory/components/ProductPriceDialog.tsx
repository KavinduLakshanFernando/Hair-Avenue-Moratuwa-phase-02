import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, DollarSign, AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  productPriceSchema,
  type ProductPriceFormData,
} from '../schemas/inventory.schema';
import { customAxiosInstance } from '@/lib/axios';
import type { ProductResponseDto } from '@/generated/api/model';

interface ProductPriceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product: ProductResponseDto | null;
}

export const ProductPriceDialog: React.FC<ProductPriceDialogProps> = ({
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
    formState: { errors },
  } = useForm<ProductPriceFormData>({
    resolver: zodResolver(productPriceSchema),
    defaultValues: {
      sellingPrice: product?.sellingPrice || 0,
      reason: '',
    },
  });

  const enteredPrice = watch('sellingPrice');
  const currentPrice = product?.sellingPrice || 0;
  const priceDiff = (Number(enteredPrice) || 0) - currentPrice;

  React.useEffect(() => {
    if (product) {
      reset({
        sellingPrice: product.sellingPrice,
        reason: '',
      });
    }
    setErrorMessage(null);
  }, [product, reset, isOpen]);

  if (!isOpen || !product) return null;

  const onSubmit = async (data: ProductPriceFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/products/${product.id}/price`,
        method: 'PATCH',
        data: {
          sellingPrice: Number(data.sellingPrice),
          reason: data.reason.trim(),
        },
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to update price. Please provide valid justification.';
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-800">Change Retail Price</h2>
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
              <span className="text-xs text-slate-500 font-medium block">Current Price</span>
              <span className="text-base font-bold text-slate-800 font-mono">
                LKR {product.sellingPrice.toFixed(2)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                New Price (LKR) <span className="text-red-500">*</span>
              </label>
              <input
                {...register('sellingPrice')}
                type="number"
                step="0.01"
                min="0.01"
                placeholder="4800.00"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 font-mono font-bold focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              />
              {errors.sellingPrice && (
                <p className="mt-1 text-xs text-red-600">{errors.sellingPrice.message}</p>
              )}
            </div>
          </div>

          {priceDiff !== 0 && (
            <div className="flex items-center gap-2 text-xs font-medium px-2 py-1.5 rounded-lg bg-slate-100 text-slate-700">
              <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
              <span>Net Variance:</span>
              <span
                className={`font-mono font-bold ${
                  priceDiff > 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {priceDiff > 0 ? `+LKR ${priceDiff.toFixed(2)}` : `-LKR ${Math.abs(priceDiff).toFixed(2)}`}
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Mandatory Price Change Justification <span className="text-red-500">*</span>
            </label>
            <textarea
              {...register('reason')}
              rows={3}
              placeholder="e.g. Supplier Q4 price adjustment effective November 1st"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 resize-none"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
            )}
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
              {isSubmitting ? 'Updating...' : 'Confirm Price'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};