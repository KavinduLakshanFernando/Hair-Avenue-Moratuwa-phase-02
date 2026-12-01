import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { UserCog, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { InvoiceLineResponseDto } from '@/generated/api/model';
import { getEmployeeDisplayName } from '../utils/posEmployeeAssignment';
import { useAllEmployeesList } from '../hooks/useAllEmployeesList';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import { customAxiosInstance } from '@/lib/axios';
import { getInvoicesControllerFindByIdQueryKey } from '@/generated/api/invoices-pos/invoices-pos';

interface ChangeInvoiceLineEmployeeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string;
  invoiceNumber: string;
  line: InvoiceLineResponseDto;
}

export const ChangeInvoiceLineEmployeeDialog: React.FC<ChangeInvoiceLineEmployeeDialogProps> = ({
  isOpen,
  onClose,
  invoiceId,
  invoiceNumber,
  line,
}) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const [employeeId, setEmployeeId] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const {
    data: allEmployees = [],
    isLoading: employeesLoading,
    isError: employeesLoadError,
    refetch: refetchEmployees,
  } = useAllEmployeesList(isOpen);

  React.useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setEmployeeId('');
      setReason('');
      setSubmitting(false);
      setFormError(null);
    }
  }, [isOpen]);

  const eligible = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    return allEmployees
      .filter((emp) => emp.id !== line.performerId)
      .filter((emp) => {
        if (!needle) return true;
        const hay = [
          emp.fullName,
          emp.displayName ?? '',
          emp.nameWithInitials ?? '',
          emp.employeeCode ?? '',
          emp.designation?.name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(needle);
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return getEmployeeDisplayName(a).localeCompare(getEmployeeDisplayName(b), undefined, {
          sensitivity: 'base',
        });
      });
  }, [allEmployees, line.performerId, search]);

  const canSubmit = Boolean(employeeId && reason.trim().length >= 5 && !submitting);

  const handleConfirm = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/invoices/${invoiceId}/lines/${line.id}/employee`,
        method: 'PATCH',
        data: {
          employeeId,
          expectedPerformerId: line.performerId,
          reason: reason.trim(),
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getInvoicesControllerFindByIdQueryKey(invoiceId),
      });
      onClose();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Could not update employee assignment';
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        className="fixed inset-0 z-[210] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#70204F] text-white shadow-xs">
                <UserCog size={16} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Change assigned employee</h3>
                <p className="font-mono text-xs text-slate-500">{invoiceNumber}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase text-slate-500">Service</p>
              <p className="font-semibold text-slate-900">{line.serviceName}</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase text-slate-500">Current employee</p>
              <p className="text-slate-800">{line.performerName || 'Unassigned'}</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="emp-search" className="text-[10px] font-semibold uppercase text-slate-500">
                New employee
              </label>
              <input
                id="emp-search"
                value={search}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
                placeholder="Search by name, code, or designation"
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/30"
                autoComplete="off"
              />
              {!employeesLoading && allEmployees.length > 0 ? (
                <p className="text-[10px] text-slate-500">
                  {eligible.length} of {allEmployees.length} employees shown
                </p>
              ) : null}
              <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200">
                {employeesLoading ? (
                  <p className="p-3 text-center text-slate-400">Loading all employees…</p>
                ) : employeesLoadError ? (
                  <div className="space-y-2 p-3 text-center">
                    <p className="text-slate-600">Could not load employees.</p>
                    <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => void refetchEmployees()}>
                      Retry
                    </Button>
                  </div>
                ) : eligible.length === 0 ? (
                  <p className="p-3 text-center text-slate-400">
                    {allEmployees.length === 0
                      ? 'No employees in the system.'
                      : 'No matching employees. Clear search or pick another name.'}
                  </p>
                ) : (
                  <ul role="listbox" aria-label="Select new employee">
                    {eligible.map((emp) => {
                      const selected = emp.id === employeeId;
                      const label = getEmployeeDisplayName(emp);
                      return (
                        <li key={emp.id} role="presentation">
                          <button
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => setEmployeeId(emp.id)}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors',
                              selected
                                ? 'bg-[#70204F]/10 font-semibold text-[#70204F]'
                                : 'hover:bg-slate-50 text-slate-800',
                              !emp.isActive && 'opacity-75',
                            )}
                          >
                            <span className="min-w-0 truncate">
                              {label}
                              {!emp.isActive ? (
                                <span className="ml-1 font-normal text-slate-500">(inactive)</span>
                              ) : null}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-slate-500">{emp.employeeCode}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {formError ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
                {formError}
              </p>
            ) : null}

            <div className="space-y-2">
              <label htmlFor="corr-reason" className="text-[10px] font-semibold uppercase text-slate-500">
                Reason for change <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="corr-reason"
                value={reason}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)}
                placeholder="Explain why the employee attribution is being corrected"
                className="min-h-[72px] w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/30"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs" disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!canSubmit}
              onClick={() => void handleConfirm()}
              className="bg-[#70204F] text-xs text-white hover:bg-[#5C1B42]"
            >
              {submitting ? 'Saving…' : 'Confirm employee change'}
            </Button>
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};