import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, CreditCard, AlertCircle } from 'lucide-react';
import {
  createCardTerminalSchema,
  updateCardTerminalSchema,
  type CreateCardTerminalFormData,
  type UpdateCardTerminalFormData,
} from '../schemas/banking.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { CardTerminalResponseDto, BankAccountResponseDto } from '@/generated/api/model';

interface CardTerminalFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  terminal: CardTerminalResponseDto | null;
}

export const CardTerminalFormDialog: React.FC<CardTerminalFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  terminal,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountResponseDto[]>([]);
  const isEditing = Boolean(terminal);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateCardTerminalFormData | UpdateCardTerminalFormData>({
    resolver: zodResolver(isEditing ? updateCardTerminalSchema : createCardTerminalSchema),
    defaultValues: {
      terminalCode: '',
      terminalName: '',
      provider: '',
      tid: '',
      model: '',
      serialNumber: '',
      settlementBankAccountId: '',
      notes: '',
    },
  });

  // Fetch active bank accounts for the settlement dropdown
  React.useEffect(() => {
    if (!isOpen) return;
    const fetchBanks = async () => {
      try {
        const res = await customAxiosInstance<{ data: BankAccountResponseDto[] }>({
          url: '/api/v1/bank-accounts',
          method: 'GET',
          params: { limit: 100 },
        });
        setBankAccounts(res.data || []);
      } catch (e) {
        console.error('Failed to load bank accounts for settlement dropdown', e);
      }
    };
    fetchBanks();
  }, [isOpen]);

  React.useEffect(() => {
    if (terminal) {
      reset({
        terminalCode: terminal.terminalCode,
        terminalName: terminal.terminalName,
        provider: terminal.provider,
        tid: typeof terminal.tid === 'string' ? terminal.tid : '',
        model: typeof terminal.model === 'string' ? terminal.model : '',
        serialNumber: typeof terminal.serialNumber === 'string' ? terminal.serialNumber : '',
        settlementBankAccountId:
          typeof terminal.settlementBankAccountId === 'string'
            ? terminal.settlementBankAccountId
            : '',
        notes: typeof terminal.notes === 'string' ? terminal.notes : '',
      });
    } else {
      reset({
        terminalCode: '',
        terminalName: '',
        provider: '',
        tid: '',
        model: '',
        serialNumber: '',
        settlementBankAccountId: '',
        notes: '',
      });
    }
    setErrorMessage(null);
  }, [terminal, reset, isOpen]);

  if (!isOpen) return null;

  const onSubmit = async (data: CreateCardTerminalFormData | UpdateCardTerminalFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const payload: Record<string, any> = {
        terminalName: data.terminalName,
        provider: data.provider,
        tid: data.tid || undefined,
        model: data.model || undefined,
        serialNumber: data.serialNumber || undefined,
        settlementBankAccountId: data.settlementBankAccountId || undefined,
        notes: data.notes || undefined,
      };

      if (isEditing && terminal) {
        await customAxiosInstance({
          url: `/api/v1/card-terminals/${terminal.id}`,
          method: 'PATCH',
          data: payload,
        });
      } else {
        const createData = data as CreateCardTerminalFormData;
        await customAxiosInstance({
          url: `/api/v1/card-terminals`,
          method: 'POST',
          data: {
            ...payload,
            terminalCode: createData.terminalCode.trim(),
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
          : 'Failed to save card terminal');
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
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <CreditCard size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {isEditing ? 'Edit Card Terminal' : 'Register Card Terminal'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `Editing: ${terminal?.terminalCode}`
                  : 'Register a physical POS payment machine'}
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
                Terminal Code <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('terminalCode')}
                disabled={isEditing}
                placeholder="e.g. TERM-GENTS-01"
                className={`w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isEditing ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
                }`}
              />
              {'terminalCode' in errors && errors.terminalCode && (
                <p className="mt-1 text-xs text-rose-600">{errors.terminalCode.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Terminal Name <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('terminalName')}
                placeholder="e.g. Gents Section Terminal A"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.terminalName && (
                <p className="mt-1 text-xs text-rose-600">{errors.terminalName.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Provider / Merchant Bank <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('provider')}
                placeholder="e.g. Commercial Bank / Sampath Bank"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.provider && (
                <p className="mt-1 text-xs text-rose-600">{errors.provider.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Terminal ID (TID)
              </label>
              <input
                {...register('tid')}
                placeholder="e.g. TID-98214"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.tid && (
                <p className="mt-1 text-xs text-rose-600">{errors.tid.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hardware Model
              </label>
              <input
                {...register('model')}
                placeholder="e.g. Pax A920 Pro / Verifone V200t"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.model && (
                <p className="mt-1 text-xs text-rose-600">{errors.model.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Serial Number
              </label>
              <input
                {...register('serialNumber')}
                placeholder="e.g. SN-88219401"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.serialNumber && (
                <p className="mt-1 text-xs text-rose-600">{errors.serialNumber.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Settlement Bank Account
            </label>
            <select
              {...register('settlementBankAccountId')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value="">None / Unlinked</option>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.accountAlias} ({b.bankName} - {b.accountNumberMasked})
                  {!b.isActive ? ' [Inactive]' : ''}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-400">
              Card receipts settled through this terminal deposit into this bank account.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="Physical location, maintenance history, or SIM details..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Register Terminal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};