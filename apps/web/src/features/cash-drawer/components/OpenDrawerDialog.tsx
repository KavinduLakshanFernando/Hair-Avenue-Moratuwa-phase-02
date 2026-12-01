import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Banknote, AlertCircle, Info } from 'lucide-react';
import {
  openCashDrawerSchema,
  type OpenCashDrawerFormData,
} from '../schemas/cash-drawer.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CashDenominationCounter } from './CashDenominationCounter';
import {
  DEFAULT_CASH_DRAWER_POLICY,
  sumDenominationMap,
  type CashDrawerPolicy,
} from '../constants/cash-drawer-policy';

interface OpenDrawerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const OpenDrawerDialog: React.FC<OpenDrawerDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [policy, setPolicy] = React.useState<CashDrawerPolicy>(DEFAULT_CASH_DRAWER_POLICY);
  const [breakdown, setBreakdown] = React.useState<Record<string, number>>({});
  const [useManualOnly, setUseManualOnly] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<OpenCashDrawerFormData>({
    resolver: zodResolver(openCashDrawerSchema),
    defaultValues: {
      openingCash: DEFAULT_CASH_DRAWER_POLICY.defaultOpeningAmount,
      notes: '',
      openingVarianceReason: '',
    },
  });

  const openingCash = watch('openingCash');
  const denomTotal = sumDenominationMap(breakdown, policy.denominations);

  React.useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        const res = await customAxiosInstance<CashDrawerPolicy>({
          url: '/api/v1/cash-drawer/config',
          method: 'GET',
        });
        const p = (res as any).data ?? res;
        setPolicy(p);
        reset({
          openingCash: p.defaultOpeningAmount,
          notes: '',
          openingVarianceReason: '',
        });
      } catch {
        reset({
          openingCash: DEFAULT_CASH_DRAWER_POLICY.defaultOpeningAmount,
          notes: '',
          openingVarianceReason: '',
        });
      }
      setBreakdown({});
      setUseManualOnly(false);
      setErrorMessage(null);
    })();
  }, [isOpen, reset]);

  React.useEffect(() => {
    if (!useManualOnly && denomTotal > 0) {
      setValue('openingCash', denomTotal);
    }
  }, [denomTotal, useManualOnly, setValue]);

  if (!isOpen) return null;

  const expectedDefault = policy.defaultOpeningAmount;
  const counted = Number(openingCash) || 0;
  const needsVarianceReason = Math.abs(counted - expectedDefault) > 0.009;
  const businessDate = new Date().toLocaleDateString('en-GB', { timeZone: policy.timezone });

  const onSubmit = async (data: OpenCashDrawerFormData) => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      if (needsVarianceReason && (!data.openingVarianceReason || data.openingVarianceReason.trim().length < 5)) {
        setErrorMessage(
          `Counted opening differs from expected ${policy.currency} ${expectedDefault.toLocaleString()}. Provide a reason (min 5 characters).`,
        );
        return;
      }

      await customAxiosInstance({
        url: '/api/v1/cash-drawer/open',
        method: 'POST',
        data: {
          openingCash: Number(data.openingCash),
          notes: data.notes?.trim() || undefined,
          openingVarianceReason: needsVarianceReason ? data.openingVarianceReason?.trim() : undefined,
          denominationBreakdown:
            !useManualOnly && Object.keys(breakdown).length > 0 && Math.abs(denomTotal - Number(data.openingCash)) < 0.01
              ? breakdown
              : undefined,
        },
      });

      invalidateQueriesByDomain({ cashDrawer: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to open cash drawer session. Please try again.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        className="fixed inset-0 z-[200] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="relative flex max-h-[95dvh] w-full max-w-2xl flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl lg:max-w-5xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-8 sm:py-5">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:h-14 sm:w-14">
                <Banknote size={26} />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Open Cash Drawer</h2>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Hair Avanue — Colombo Main · Business date {businessDate}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2.5 text-slate-400 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Close"
            >
              <X size={22} />
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex-1 space-y-5 overflow-y-auto p-5 sm:space-y-6 sm:p-8">
            {errorMessage && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 sm:gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <p className="text-sm font-medium text-slate-500">Cashier</p>
                <p className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">{user?.fullName}</p>
              </div>
              <div className="rounded-xl border-2 border-[#EBDDE8] bg-[#FBF7FA] p-4 sm:p-5">
                <p className="text-sm font-semibold text-slate-600">Expected opening float</p>
                <p className="mt-1.5 font-black font-mono text-[#70204F] text-2xl sm:text-3xl tabular-nums">
                  {policy.currency}{' '}
                  {expectedDefault.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-800">
              <Info size={20} className="mt-0.5 shrink-0" />
              <p>
                Confirm physical cash in the drawer. This session is owned by you until closed (or manager override).
                No automatic carry-forward from yesterday.
              </p>
            </div>

            <CashDenominationCounter
              denominations={policy.denominations}
              currency={policy.currency}
              value={breakdown}
              onChange={(next) => {
                setBreakdown(next);
                setUseManualOnly(false);
              }}
              allowManualFallback
              manualTotal={useManualOnly ? counted : null}
              onManualTotalChange={(v) => {
                setUseManualOnly(v != null);
                if (v != null) setValue('openingCash', v);
              }}
              size="touch"
              showSummaryCard
            />

            <input type="hidden" {...register('openingCash')} />

            {needsVarianceReason && (
              <div>
                <label className="mb-1.5 block text-base font-semibold text-amber-900">
                  Reason for difference from expected float <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register('openingVarianceReason')}
                  className="w-full min-h-[44px] rounded-xl border-2 border-amber-200 px-4 py-2.5 text-base"
                  placeholder="e.g. Safe held only LKR 45,000; manager verified"
                />
                {errors.openingVarianceReason && (
                  <p className="text-xs text-red-600 mt-1">{errors.openingVarianceReason.message}</p>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-base font-semibold text-slate-700">Opening notes (optional)</label>
              <textarea
                rows={2}
                {...register('notes')}
                className="w-full resize-y rounded-xl border-2 border-slate-300 p-3 text-base min-h-[4.5rem]"
              />
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pt-4 sm:flex-row sm:justify-end sm:pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-h-[48px] w-full rounded-xl px-6 text-base font-semibold sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[48px] w-full rounded-xl bg-[#70204F] px-8 text-base font-bold text-white hover:bg-[#5C1B42] sm:w-auto"
              >
                {isSubmitting ? 'Opening…' : 'Confirm & Open Drawer'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </AppModalPortal>
  );
};