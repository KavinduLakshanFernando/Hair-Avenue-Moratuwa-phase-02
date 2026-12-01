import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, Building2, AlertCircle, Star } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type {
  SectionRoutingResponseDto,
  BankAccountResponseDto,
} from '@/generated/api/model';

interface SectionBankAssignmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  section: SectionRoutingResponseDto | null;
}

export const SectionBankAssignmentDialog: React.FC<SectionBankAssignmentDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  section,
}) => {
  const [availableAccounts, setAvailableAccounts] = React.useState<BankAccountResponseDto[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [defaultId, setDefaultId] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Fetch all active bank accounts
  React.useEffect(() => {
    if (!isOpen) return;
    const fetchAccounts = async () => {
      try {
        const res = await customAxiosInstance<{ data: BankAccountResponseDto[] }>({
          url: '/api/v1/bank-accounts',
          method: 'GET',
          params: { isActive: 'true', limit: 100 },
        });
        setAvailableAccounts(res.data || []);
      } catch (e) {
        console.error('Failed to load bank accounts', e);
      }
    };
    fetchAccounts();
  }, [isOpen]);

  // Sync initial selection from section
  React.useEffect(() => {
    if (section) {
      const ids = (section.bankAccounts || []).map((b) => b.id);
      const def = section.defaultBankAccount as { id: string } | null | undefined;
      setSelectedIds(ids);
      setDefaultId(def?.id || (ids.length > 0 ? ids[0] : undefined));
    } else {
      setSelectedIds([]);
      setDefaultId(undefined);
    }
    setErrorMessage(null);
  }, [section, isOpen]);

  if (!isOpen || !section) return null;

  const handleToggleAccount = (id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      // If we removed the default, select another or clear
      if (!next.includes(defaultId || '')) {
        setDefaultId(next[0] || undefined);
      }
      return next;
    });
  };

  const handleSave = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/payment-routing/sections/${section.section.id}/bank-accounts`,
        method: 'PUT',
        data: {
          bankAccountIds: selectedIds,
          defaultBankAccountId: defaultId || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.errors)
          ? err.response.data.errors.join(', ')
          : 'Failed to update section bank accounts');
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
                Bank Accounts for {section.section.name}
              </h2>
              <p className="text-xs text-slate-500">
                Assign bank accounts for direct bank deposits and transfers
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

        <div className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <p className="text-xs text-slate-600">
            Check the accounts to enable for <strong>{section.section.name}</strong>. Select the radio button to designate the primary default bank account.
          </p>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {availableAccounts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No active bank accounts found. Register accounts in the Bank Accounts tab first.
              </div>
            ) : (
              availableAccounts.map((account) => {
                const isSelected = selectedIds.includes(account.id);
                const isDefault = defaultId === account.id;

                return (
                  <div
                    key={account.id}
                    className={`flex items-center justify-between p-3.5 transition-colors ${
                      isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleAccount(account.id)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {account.accountAlias}
                        </div>
                        <div className="text-xs text-slate-500">
                          {account.bankName} • {account.accountNumberMasked}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <button
                        type="button"
                        onClick={() => setDefaultId(account.id)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                          isDefault
                            ? 'bg-amber-100 text-amber-800 font-semibold'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <Star
                          size={12}
                          className={isDefault ? 'fill-amber-500 text-amber-500' : 'text-slate-400'}
                        />
                        <span>{isDefault ? 'Default' : 'Set Default'}</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSubmitting}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              {isSubmitting ? 'Saving...' : 'Save Assignments'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};