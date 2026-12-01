import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { EmployeeResponseDto } from '@/generated/api/model';

interface EmployeeStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee: EmployeeResponseDto | null;
}

export const EmployeeStatusDialog: React.FC<EmployeeStatusDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employee,
}) => {
  const [reason, setReason] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setReason('');
      setErrorMessage(null);
    }
  }, [isOpen]);

  if (!isOpen || !employee) return null;

  const willBeActive = !employee.isActive;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await customAxiosInstance({
        url: `/api/v1/employees/${employee.id}/status`,
        method: 'PATCH',
        data: {
          isActive: willBeActive,
          reason: reason.trim() || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to update status');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            {willBeActive ? (
              <CheckCircle2 size={18} className="text-emerald-600" />
            ) : (
              <XCircle size={18} className="text-amber-600" />
            )}
            <h2 className="text-base font-semibold text-slate-900">
              {willBeActive ? 'Activate Employee' : 'Deactivate / Suspend Staff'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to {willBeActive ? 'activate' : 'deactivate'}{' '}
            <strong>{employee.fullName}</strong> ({employee.employeeCode})?
            {!willBeActive &&
              ' Inactive employees cannot perform salon services or be selected in new appointments.'}
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Operational Reason (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Extended medical leave / Resignation"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={willBeActive ? 'default' : 'destructive'}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Updating...'
                : willBeActive
                  ? 'Activate'
                  : 'Deactivate'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};