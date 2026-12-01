import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, CreditCard, AlertCircle, Star } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type {
  SectionRoutingResponseDto,
  CardTerminalResponseDto,
} from '@/generated/api/model';

interface SectionTerminalAssignmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  section: SectionRoutingResponseDto | null;
}

export const SectionTerminalAssignmentDialog: React.FC<SectionTerminalAssignmentDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  section,
}) => {
  const [availableTerminals, setAvailableTerminals] = React.useState<CardTerminalResponseDto[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [defaultId, setDefaultId] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Fetch all active terminals
  React.useEffect(() => {
    if (!isOpen) return;
    const fetchTerminals = async () => {
      try {
        const res = await customAxiosInstance<{ data: CardTerminalResponseDto[] }>({
          url: '/api/v1/card-terminals',
          method: 'GET',
          params: { isActive: 'true', limit: 100 },
        });
        setAvailableTerminals(res.data || []);
      } catch (e) {
        console.error('Failed to load card terminals', e);
      }
    };
    fetchTerminals();
  }, [isOpen]);

  // Sync initial selection from section
  React.useEffect(() => {
    if (section) {
      const ids = (section.cardTerminals || []).map((t) => t.id);
      const def = section.defaultCardTerminal as { id: string } | null | undefined;
      setSelectedIds(ids);
      setDefaultId(def?.id || (ids.length > 0 ? ids[0] : undefined));
    } else {
      setSelectedIds([]);
      setDefaultId(undefined);
    }
    setErrorMessage(null);
  }, [section, isOpen]);

  if (!isOpen || !section) return null;

  const handleToggleTerminal = (id: string) => {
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
        url: `/api/v1/payment-routing/sections/${section.section.id}/card-terminals`,
        method: 'PUT',
        data: {
          cardTerminalIds: selectedIds,
          defaultCardTerminalId: defaultId || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.errors)
          ? err.response.data.errors.join(', ')
          : 'Failed to update section card terminals');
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
                Card Terminals for {section.section.name}
              </h2>
              <p className="text-xs text-slate-500">
                Assign POS card terminals for credit/debit card payments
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
            Check the physical terminals stationed in <strong>{section.section.name}</strong>. Select the radio button to designate the default terminal for card checkouts.
          </p>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {availableTerminals.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No active card terminals found. Register terminals in the Card Terminals tab first.
              </div>
            ) : (
              availableTerminals.map((terminal) => {
                const isSelected = selectedIds.includes(terminal.id);
                const isDefault = defaultId === terminal.id;

                return (
                  <div
                    key={terminal.id}
                    className={`flex items-center justify-between p-3.5 transition-colors ${
                      isSelected ? 'bg-indigo-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleTerminal(terminal.id)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-900 font-mono">
                          {terminal.terminalCode} — {terminal.terminalName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {terminal.provider} {typeof terminal.tid === 'string' && terminal.tid ? `• TID: ${terminal.tid}` : ''}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <button
                        type="button"
                        onClick={() => setDefaultId(terminal.id)}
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