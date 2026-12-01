import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, ArrowDownRight, ArrowUpRight, ShieldAlert, AlertCircle, Vault } from 'lucide-react';
import {
  recordCashMovementSchema,
  type RecordCashMovementFormData,
} from '../schemas/cash-drawer.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';

interface CashMovementDialogProps {
  isOpen: boolean;
  initialType?: 'CASH_IN' | 'CASH_OUT' | 'CASH_DROP';
  availableCash: number;
  onClose: () => void;
  onSuccess: () => void;
}

export const CashMovementDialog: React.FC<CashMovementDialogProps> = ({
  isOpen,
  initialType = 'CASH_IN',
  availableCash,
  onClose,
  onSuccess,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const canCashIn = usePermission('cash_drawer.record_cash_in');
  const canCashOut = usePermission('cash_drawer.record_cash_out');
  const canCashDrop = usePermission('cash_drawer.cash_drop');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<RecordCashMovementFormData>({
    resolver: zodResolver(recordCashMovementSchema),
    defaultValues: {
      type: initialType,
      amount: undefined,
      reason: '',
      reference: '',
    },
  });

  const selectedType = watch('type');
  const enteredAmount = watch('amount') || 0;

  React.useEffect(() => {
    if (isOpen) {
      reset({
        type: initialType,
        amount: undefined,
        reason: '',
        reference: '',
      });
      setErrorMessage(null);
    }
  }, [isOpen, initialType, reset]);

  if (!isOpen) return null;

  const isExcessWithdrawal =
    (selectedType === 'CASH_OUT' || selectedType === 'CASH_DROP') &&
    Number(enteredAmount) > availableCash;

  const onSubmit = async (data: RecordCashMovementFormData) => {
    if (isExcessWithdrawal) {
      setErrorMessage(
        `Cannot withdraw LKR ${Number(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. Drawer only has LKR ${availableCash.toLocaleString('en-US', { minimumFractionDigits: 2 })} available.`,
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      // Generate client-side idempotency key to prevent double posting on laggy network
      const idempotencyKey = `mov-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      await customAxiosInstance({
        url: '/api/v1/cash-drawer/movements',
        method: 'POST',
        data: {
          type: data.type,
          amount: Number(data.amount),
          reason: data.reason.trim(),
          reference: data.reference?.trim() || undefined,
          idempotencyKey,
        },
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to record cash movement. Please try again.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movement-dialog-title"
    >
      <div className="relative w-full max-w-lg rounded-xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="movement-dialog-title" className="text-lg font-semibold text-slate-900">
              Record Cash Drawer Movement
            </h2>
            <p className="text-xs text-slate-500">
              Current available physical cash in drawer: <span className="font-semibold text-slate-900">LKR {availableCash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Movement Type Tabs */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Movement Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!canCashIn}
                onClick={() => setValue('type', 'CASH_IN')}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border text-xs font-medium transition-all ${
                  selectedType === 'CASH_IN'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm'
                    : !canCashIn
                    ? 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ArrowDownRight size={20} className="mb-1 text-emerald-600" />
                <span>Cash In (+)</span>
                <span className="text-[10px] text-slate-400 font-normal">Add to drawer</span>
              </button>

              <button
                type="button"
                disabled={!canCashOut}
                onClick={() => setValue('type', 'CASH_OUT')}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border text-xs font-medium transition-all ${
                  selectedType === 'CASH_OUT'
                    ? 'border-amber-600 bg-amber-50 text-amber-800 shadow-sm'
                    : !canCashOut
                    ? 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ArrowUpRight size={20} className="mb-1 text-amber-600" />
                <span>Cash Out (-)</span>
                <span className="text-[10px] text-slate-400 font-normal">Petty cash/payout</span>
              </button>

              <button
                type="button"
                disabled={!canCashDrop}
                onClick={() => setValue('type', 'CASH_DROP')}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border text-xs font-medium transition-all ${
                  selectedType === 'CASH_DROP'
                    ? 'border-purple-600 bg-purple-50 text-purple-800 shadow-sm'
                    : !canCashDrop
                    ? 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Vault size={20} className="mb-1 text-purple-600" />
                <span>Safe Drop (-)</span>
                <span className="text-[10px] text-slate-400 font-normal">Transfer to safe</span>
              </button>
            </div>
          </div>

          {/* Overdraw Warning */}
          {isExcessWithdrawal && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-700">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Overdraw Protection Alert</p>
                <p>
                  Attempted withdrawal of LKR {Number(enteredAmount).toFixed(2)} exceeds available drawer cash of LKR {availableCash.toFixed(2)}.
                </p>
              </div>
            </div>
          )}

          {/* Amount Input */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Amount (LKR) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-sm font-semibold text-slate-400">
                LKR
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                {...register('amount')}
                className="w-full rounded-lg border border-slate-300 pl-14 pr-3 py-2 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
            {errors.amount && (
              <p className="mt-1 text-xs text-red-600">{errors.amount.message}</p>
            )}
          </div>

          {/* Reason Input */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Reason / Justification <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder={
                selectedType === 'CASH_IN'
                  ? 'e.g. Additional coin roll change added from safe'
                  : selectedType === 'CASH_OUT'
                  ? 'e.g. Courier payment / urgent salon supplies'
                  : 'e.g. Mid-day safe drop deposit'
              }
              {...register('reason')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
            )}
          </div>

          {/* Reference Input */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              External Reference <span className="text-xs text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Receipt #, Envelope ID, Safe Drop Voucher #"
              {...register('reference')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            {errors.reference && (
              <p className="mt-1 text-xs text-red-600">{errors.reference.message}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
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
              disabled={isSubmitting || isExcessWithdrawal}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-medium rounded-xl shadow-xs"
            >
              {isSubmitting
                ? 'Recording...'
                : selectedType === 'CASH_IN'
                ? 'Record Cash In (+)'
                : selectedType === 'CASH_OUT'
                ? 'Record Cash Out (-)'
                : 'Confirm Safe Drop (-)'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};