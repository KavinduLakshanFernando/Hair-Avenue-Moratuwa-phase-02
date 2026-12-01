import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { KeyRound, X, AlertTriangle, CheckCircle2, ShieldAlert, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useManagerPinControllerGetStatus,
  useManagerPinControllerEnroll,
  useManagerPinControllerChange,
} from '@/generated/api/manager-approval-pin/manager-approval-pin';

interface ManagerPinManagementDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ManagerPinManagementDialog: React.FC<ManagerPinManagementDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen) return null;

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [currentPin, setCurrentPin] = React.useState('');
  const [newPin, setNewPin] = React.useState('');
  const [confirmPin, setConfirmPin] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const { data: statusData, isLoading: isStatusLoading, refetch: refetchStatus } = useManagerPinControllerGetStatus();
  const status = (statusData as any)?.data || statusData;

  const enrollMutation = useManagerPinControllerEnroll();
  const changeMutation = useManagerPinControllerChange();

  const resetForm = () => {
    setCurrentPassword('');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setErrorMessage('Current login password is required for security re-authentication.');
      return;
    }

    if (!/^\d{4,8}$/.test(newPin)) {
      setErrorMessage('Approval PIN must be between 4 and 8 digits (numeric only).');
      return;
    }

    if (newPin !== confirmPin) {
      setErrorMessage('New PIN and confirmation PIN do not match.');
      return;
    }

    try {
      if (status?.isEnrolled) {
        if (!currentPin) {
          setErrorMessage('Current approval PIN is required to change PIN.');
          return;
        }
        await changeMutation.mutateAsync({
          data: {
            currentPassword,
            currentPin,
            newPin,
            confirmPin,
          },
        });
        setSuccessMessage('Approval PIN updated successfully.');
      } else {
        await enrollMutation.mutateAsync({
          data: {
            currentPassword,
            newPin,
            confirmPin,
          },
        });
        setSuccessMessage('Approval PIN enrolled successfully.');
      }

      await refetchStatus();
      onSuccess?.();
      setTimeout(() => {
        handleClose();
      }, 1500);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Operation failed';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  const isSubmitting = enrollMutation.isPending || changeMutation.isPending;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#70204F] text-white shadow-xs">
              <KeyRound size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">Manager Approval PIN</h2>
              <p className="text-xs text-slate-400">
                {status?.isEnrolled ? 'Update your private authorization PIN' : 'Enroll your private authorization PIN'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Status Banner */}
          {isStatusLoading ? (
            <div className="p-4 text-center text-xs text-slate-500">Checking PIN enrollment status...</div>
          ) : status?.isLocked ? (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2.5">
              <ShieldAlert size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-semibold">PIN Temporarily Locked</strong>
                <span>
                  Your approval PIN is locked until{' '}
                  {status.lockedUntil ? new Date(status.lockedUntil).toLocaleTimeString() : '15 minutes'}{' '}
                  due to 5 consecutive failed attempts.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${status?.isEnrolled ? 'bg-emerald-500' : 'bg-amber-500'}`}
                />
                <span className="font-semibold text-slate-700">
                  {status?.isEnrolled ? 'Approval PIN Configured' : 'No PIN Configured'}
                </span>
              </div>
              {status?.lastChangedAt && (
                <span className="text-[11px] text-slate-500">
                  Last changed: {new Date(status.lastChangedAt).toLocaleDateString()}
                </span>
              )}
            </div>
          )}

          {/* Feedback messages */}
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Security Notice */}
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
            <Lock size={14} className="text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold block">Security Guidelines:</span>
              <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                <li>Approval PIN must be 4–8 digits numeric.</li>
                <li>Never share your PIN; each manager is independently accountable.</li>
                <li>Your login password is required to verify your identity.</li>
              </ul>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Login Password Re-authentication */}
            <div>
              <label htmlFor="manager-login-password" className="block text-xs font-semibold text-slate-700 mb-1">
                Current Login Password *
              </label>
              <input
                id="manager-login-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your system login password"
                disabled={isSubmitting || status?.isLocked}
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            {/* Current PIN (if changing) */}
            {status?.isEnrolled && (
              <div>
                <label htmlFor="current-manager-pin" className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Approval PIN *
                </label>
                <input
                  id="current-manager-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter your current 4-8 digit PIN"
                  disabled={isSubmitting || status?.isLocked}
                  required
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
            )}

            {/* New PIN */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-manager-pin" className="block text-xs font-semibold text-slate-700 mb-1">
                  New Approval PIN *
                </label>
                <input
                  id="new-manager-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="4-8 digits"
                  disabled={isSubmitting || status?.isLocked}
                  required
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div>
                <label htmlFor="confirm-manager-pin" className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm PIN *
                </label>
                <input
                  id="confirm-manager-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Re-enter PIN"
                  disabled={isSubmitting || status?.isLocked}
                  required
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting || status?.isLocked}
                className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-semibold rounded-xl shadow-xs"
              >
                {isSubmitting
                  ? 'Saving...'
                  : status?.isEnrolled
                  ? 'Update Approval PIN'
                  : 'Enroll Approval PIN'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};