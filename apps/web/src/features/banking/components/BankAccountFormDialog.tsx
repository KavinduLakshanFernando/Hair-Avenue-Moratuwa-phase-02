import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Building2, AlertCircle } from 'lucide-react';
import {
  createBankAccountSchema,
  updateBankAccountSchema,
  type CreateBankAccountFormData,
  type UpdateBankAccountFormData,
} from '../schemas/banking.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { BankAccountResponseDto } from '@/generated/api/model';

interface BankAccountFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  bankAccount: BankAccountResponseDto | null;
}

export const BankAccountFormDialog: React.FC<BankAccountFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  bankAccount,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const isEditing = Boolean(bankAccount);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateBankAccountFormData | UpdateBankAccountFormData>({
    resolver: zodResolver(isEditing ? updateBankAccountSchema : createBankAccountSchema),
    defaultValues: {
      accountAlias: '',
      bankName: '',
      accountNumber: '',
      accountHolderName: '',
      branch: '',
      notes: '',
    },
  });

  React.useEffect(() => {
    if (bankAccount) {
      reset({
        accountAlias: bankAccount.accountAlias,
        bankName: bankAccount.bankName,
        accountNumber: '',
        accountHolderName: bankAccount.accountHolderName,
        branch: typeof bankAccount.branch === 'string' ? bankAccount.branch : '',
        notes: typeof bankAccount.notes === 'string' ? bankAccount.notes : '',
      });
    } else {
      reset({
        accountAlias: '',
        bankName: '',
        accountNumber: '',
        accountHolderName: '',
        branch: '',
        notes: '',
      });
    }
    setErrorMessage(null);
  }, [bankAccount, reset, isOpen]);

  if (!isOpen) return null;

  const onSubmit = async (data: CreateBankAccountFormData | UpdateBankAccountFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isEditing && bankAccount) {
        const payload: Record<string, any> = {
          accountAlias: data.accountAlias,
          bankName: data.bankName,
          accountHolderName: data.accountHolderName,
          branch: data.branch || undefined,
          notes: data.notes || undefined,
        };
        if (data.accountNumber && data.accountNumber.trim()) {
          payload.accountNumber = data.accountNumber.trim();
        }
        await customAxiosInstance({
          url: `/api/v1/bank-accounts/${bankAccount.id}`,
          method: 'PATCH',
          data: payload,
        });
      } else {
        await customAxiosInstance({
          url: `/api/v1/bank-accounts`,
          method: 'POST',
          data: {
            ...data,
            branch: data.branch || undefined,
            notes: data.notes || undefined,
          },
        });
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.errors)
          ? err.response.data.errors.join(', ')
          : 'Failed to save bank account');
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {isEditing ? 'Edit Bank Account' : 'Add Bank Account'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `Editing: ${bankAccount?.accountAlias}`
                  : 'Register a business bank account for salon tender routing'}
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Account Alias <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('accountAlias')}
                placeholder="e.g. Commercial Bank - Main Ops"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.accountAlias && (
                <p className="mt-1 text-xs text-rose-600">{errors.accountAlias.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bank Name <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('bankName')}
                placeholder="e.g. Commercial Bank of Ceylon"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.bankName && (
                <p className="mt-1 text-xs text-rose-600">{errors.bankName.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Account Number {isEditing ? '(leave blank to keep current)' : <span className="text-rose-500">*</span>}
              </label>
              <input
                {...register('accountNumber')}
                placeholder={isEditing ? bankAccount?.accountNumberMasked : 'e.g. 100012345678'}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.accountNumber && (
                <p className="mt-1 text-xs text-rose-600">{errors.accountNumber.message}</p>
              )}
              {isEditing && (
                <p className="mt-1 text-[11px] text-slate-400">Current: {bankAccount?.accountNumberMasked}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Branch
              </label>
              <input
                {...register('branch')}
                placeholder="e.g. Kollupitiya Branch"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.branch && (
                <p className="mt-1 text-xs text-rose-600">{errors.branch.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Account Holder Name <span className="text-rose-500">*</span>
            </label>
            <input
              {...register('accountHolderName')}
              placeholder="e.g. Hair Avenue (Pvt) Ltd"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.accountHolderName && (
              <p className="mt-1 text-xs text-rose-600">{errors.accountHolderName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="Operational instructions or notes..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.notes && (
              <p className="mt-1 text-xs text-rose-600">{errors.notes.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs">
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Bank Account'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};