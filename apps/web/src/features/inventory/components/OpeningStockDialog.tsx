import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Layers, AlertCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  openingStockSchema,
  type OpeningStockFormData,
} from '../schemas/inventory.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import type { ProductResponseDto } from '@/generated/api/model';

interface OpeningStockDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product: ProductResponseDto | null;
}

export const OpeningStockDialog: React.FC<OpeningStockDialogProps> = ({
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
    formState: { errors },
  } = useForm<OpeningStockFormData>({
    resolver: zodResolver(openingStockSchema) as any,
    defaultValues: {
      productId: product?.id || '',
      quantity: 0,
      unitCost: product?.costPrice ?? 0,
      reason: 'Initial salon inventory count at system onboarding',
    },
  });

  React.useEffect(() => {
    if (product) {
      reset({
        productId: product.id,
        quantity: 0,
        unitCost: product.costPrice ?? 0,
        reason: 'Initial salon inventory count at system onboarding',
      });
    }
    setErrorMessage(null);
  }, [product, reset, isOpen]);

  if (!isOpen || !product) return null;

  const onSubmit = async (data: OpeningStockFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: '/api/v1/inventory/opening-stock',
        method: 'POST',
        data: {
          productId: product.id,
          quantity: Number(data.quantity),
          unitCost: !isNaN(Number(data.unitCost)) && Number(data.unitCost) > 0 ? Number(data.unitCost) : undefined,
          reason: (data.reason || 'Opening stock registration').trim(),
        },
      });

      invalidateQueriesByDomain({ inventory: true, products: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to register opening stock. Ensure no movements already exist for this product.';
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
            <Layers className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-800">Register Opening Stock</h2>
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

          <div className="rounded-lg bg-amber-50 p-3 border border-amber-200 flex items-start gap-2.5">
            <Info className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 leading-relaxed">
              <strong>One-time initialization:</strong> Opening stock establishes the starting inventory quantity for a newly registered SKU. Subsequent stock updates must use <em>Stock Adjustments</em> or <em>Goods Receiving</em>.
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Target Product</p>
            <p className="text-sm font-semibold text-slate-800 mt-0.5">{product.name}</p>
            <p className="text-xs text-slate-500 font-mono mt-0.5">SKU: {product.sku}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Counted Quantity <span className="text-red-500">*</span>
              </label>
              <input
                {...register('quantity')}
                type="number"
                min="0"
                step="1"
                placeholder="25"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 font-mono font-bold focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-red-600">{errors.quantity.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Unit Cost (LKR)
              </label>
              <input
                {...register('unitCost')}
                type="number"
                min="0"
                step="0.01"
                placeholder="2800.00"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 font-mono focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Audit Reference / Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              {...register('reason')}
              rows={2}
              placeholder="e.g. Initial inventory intake at salon go-live"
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
              {isSubmitting ? 'Posting...' : 'Initialize Stock'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};