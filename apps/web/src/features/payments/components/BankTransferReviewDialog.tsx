import * as React from 'react';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  FileText,
  Building2,
  Calendar,
  ExternalLink,
  Ban,
  Clock,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useAuth } from '@/features/auth/context/AuthContext';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import {
  usePaymentsControllerGetBankTransferById,
  usePaymentsControllerApproveBankTransfer,
  usePaymentsControllerRejectBankTransfer,
} from '@/generated/api/payments-settlement/payments-settlement';
import { PaymentReceiptDialog } from './PaymentReceiptDialog';
import type { PaymentReceiptResponseDto } from '@/generated/api/model';
import { API_BASE_URL } from '@/lib/axios';

interface BankTransferReviewDialogProps {
  paymentId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const BankTransferReviewDialog: React.FC<BankTransferReviewDialogProps> = ({
  paymentId,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen || !paymentId) return null;

  const { user: currentUser } = useAuth();
  const canApprove = usePermission('payments.approve_bank_transfer');
  const canReject = usePermission('payments.reject_bank_transfer');
  const canViewEvidence = usePermission('payments.view_bank_evidence');

  const [mode, setMode] = React.useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [managerPin, setManagerPin] = React.useState('');
  const [attestationChecked, setAttestationChecked] = React.useState(false);
  const [rejectionReason, setRejectionReason] = React.useState('');
  const [reviewNotes, setReviewNotes] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [generatedReceipt, setGeneratedReceipt] = React.useState<PaymentReceiptResponseDto | null>(null);

  const {
    data: paymentData,
    isLoading: isPaymentLoading,
    refetch: refetchPayment,
  } = usePaymentsControllerGetBankTransferById(paymentId, {
    query: {
      enabled: Boolean(paymentId),
    },
  });

  const payment = (paymentData as any)?.data || paymentData;

  const approveMutation = usePaymentsControllerApproveBankTransfer();
  const rejectMutation = usePaymentsControllerRejectBankTransfer();

  // Maker-checker invariant check:
  const isSubmitter = Boolean(
    currentUser &&
      payment &&
      (currentUser.id === payment.createdById || currentUser.id === payment.createdBy?.id),
  );

  const resetForm = () => {
    setManagerPin('');
    setAttestationChecked(false);
    setRejectionReason('');
    setReviewNotes('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (isSubmitter) {
      setErrorMessage('Maker-checker invariant: You cannot approve a transfer you submitted.');
      return;
    }

    if (!attestationChecked) {
      setErrorMessage('You must confirm independent bank portal verification before approving.');
      return;
    }

    if (!/^\d{4,8}$/.test(managerPin)) {
      setErrorMessage('Please enter your 4-8 digit numeric manager approval PIN.');
      return;
    }

    try {
      const res = await approveMutation.mutateAsync({
        paymentId,
        data: {
          approvalPin: managerPin,
          bankVerifiedAccountChecked: true,
          verificationNotes: reviewNotes.trim() || undefined,
        },
      });

      const updatedPayment = (res as any)?.data || res;
      setSuccessMessage(`Bank transfer ${updatedPayment.paymentNumber} approved successfully!`);

      if (updatedPayment.receipt) {
        setGeneratedReceipt(updatedPayment.receipt);
      }

      await refetchPayment();
      onSuccess?.();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Approval failed';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (isSubmitter) {
      setErrorMessage('Maker-checker invariant: You cannot reject a transfer you submitted.');
      return;
    }

    if (!rejectionReason.trim() || rejectionReason.trim().length < 5) {
      setErrorMessage('A detailed rejection reason (minimum 5 characters) is mandatory.');
      return;
    }

    if (!/^\d{4,8}$/.test(managerPin)) {
      setErrorMessage('Please enter your 4-8 digit numeric manager approval PIN.');
      return;
    }

    try {
      const res = await rejectMutation.mutateAsync({
        paymentId,
        data: {
          approvalPin: managerPin,
          rejectionReason: rejectionReason.trim(),
        },
      });

      const updatedPayment = (res as any)?.data || res;
      setSuccessMessage(`Bank transfer ${updatedPayment.paymentNumber} rejected.`);
      await refetchPayment();
      onSuccess?.();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Rejection failed';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  const isSubmitting = approveMutation.isPending || rejectMutation.isPending;

  return (
    <>
      <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto overscroll-contain">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-[#70204F] text-white shadow-xs">
                <Building2 size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold">Bank Transfer Verification</h2>
                  {payment && (
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold">
                      {payment.paymentNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Independent manager bank verification, slip audit & private PIN authorization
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

          {/* Loading or Content */}
          {isPaymentLoading ? (
            <div className="p-12 text-center text-slate-500 text-xs">
              <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-slate-900 border-r-transparent mb-2" />
              <p>Loading bank transfer details...</p>
            </div>
          ) : !payment ? (
            <div className="p-8 text-center text-rose-600 text-xs">Unable to load bank payment details.</div>
          ) : (
            <div className="p-6 space-y-5">
              {/* Financial & Status Header */}
              <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 font-medium">Transfer Amount</span>
                  <div className="font-mono text-base font-bold text-slate-900 mt-0.5">
                    LKR {Number(payment.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-0.5 font-mono">
                    Ref: {payment.bankTransferRef || 'N/A'}
                  </span>
                </div>

                <div>
                  <span className="text-slate-500 font-medium">Destination Account</span>
                  <div className="font-semibold text-slate-900 truncate mt-0.5">
                    {payment.bankAccount?.bankName || '—'}
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-0.5 font-mono">
                    {payment.bankAccount?.accountNumberMasked || '****'} {payment.bankAccount?.accountAlias ? `(${payment.bankAccount.accountAlias})` : ''}
                  </span>
                </div>

                <div>
                  <span className="text-slate-500 font-medium">Verification Status</span>
                  <div className="mt-1">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                        payment.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : payment.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {payment.status === 'CONFIRMED' ? (
                        <CheckCircle2 size={12} />
                      ) : payment.status === 'REJECTED' ? (
                        <Ban size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      <span>{payment.status}</span>
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    {payment.invoiceNumber || (payment.invoice?.invoiceNumber ? `Invoice #${payment.invoice.invoiceNumber}` : '—')}
                  </span>
                </div>
              </div>

              {/* Feedback messages */}
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                  {generatedReceipt && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setGeneratedReceipt(generatedReceipt)}
                      className="h-7 text-xs gap-1 font-semibold"
                    >
                      <Printer size={12} />
                      <span>Print Receipt</span>
                    </Button>
                  )}
                </div>
              )}

              {/* Maker-Checker Violation Banner */}
              {isSubmitter && payment.status === 'PENDING' && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <ShieldAlert size={15} />
                    <span>Maker-Checker Invariant Enforced</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-800/90">
                    You recorded this bank transfer payment as the cashier. To ensure audit integrity and fraud
                    prevention, an independent manager must log in and verify receipt of funds.
                  </p>
                </div>
              )}

              {/* Transfer Details Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50/50 p-4 rounded-xl border border-slate-200">
                <div className="space-y-1">
                  <span className="text-slate-400 font-medium">Customer</span>
                  <p className="font-semibold text-slate-800">
                    {payment.customer?.fullName || payment.invoice?.customer?.fullName || 'Walk-in Customer'}
                  </p>
                  {(payment.customer?.mobileNumber || payment.invoice?.customer?.phone || payment.invoice?.customer?.mobileNumber) && (
                    <p className="text-[11px] text-slate-500 font-mono">
                      {payment.customer?.mobileNumber || payment.invoice?.customer?.phone || payment.invoice?.customer?.mobileNumber}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 font-medium">Payment Submission</span>
                  <p className="font-semibold text-slate-800">
                    Recorded by: {payment.createdBy?.username || '—'}
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Calendar size={11} />
                    <span>{new Date(payment.createdAt).toLocaleString()}</span>
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 font-medium">Customer Transfer Date</span>
                  <p className="font-mono text-slate-800">
                    {payment.bankTransferDate
                      ? new Date(payment.bankTransferDate).toLocaleDateString()
                      : 'Not recorded'}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 font-medium">Cashier Submission Notes</span>
                  <p className="text-slate-700 italic">{payment.notes || 'No notes provided'}</p>
                </div>
              </div>

              {/* Evidence Attachment Section */}
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-indigo-600" />
                    <span className="text-xs font-bold text-slate-800">Supporting Deposit Slip Evidence</span>
                  </div>
                  {payment.evidence ? (
                    <span className="text-[11px] font-mono text-slate-500">
                      {payment.evidence.originalName} ({(payment.evidence.fileSize / 1024).toFixed(1)} KB)
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">No slip attached</span>
                  )}
                </div>

                {payment.evidence && canViewEvidence && (
                  <div className="pt-2 flex items-center gap-3">
                    <a
                      href={`${API_BASE_URL}/api/v1/payments/bank-transfers/${payment.id}/evidence`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition-colors"
                    >
                      <ExternalLink size={13} />
                      <span>Open Evidence Slip in New Tab</span>
                    </a>
                    <span className="text-[11px] text-slate-400">
                      Private document securely served to authorized personnel only.
                    </span>
                  </div>
                )}
              </div>

              {/* Previous Verification Record (if already CONFIRMED or REJECTED) */}
              {payment.status !== 'PENDING' && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-1 ${
                    payment.status === 'CONFIRMED'
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-rose-50/70 border-rose-200 text-rose-950'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {payment.status === 'CONFIRMED' ? (
                      <CheckCircle2 size={15} className="text-emerald-600" />
                    ) : (
                      <Ban size={15} className="text-rose-600" />
                    )}
                    <span>
                      {payment.status === 'CONFIRMED' ? 'Approved & Confirmed' : 'Payment Rejected'}
                    </span>
                  </div>
                  <p className="text-[11px]">
                    Verified by: <strong>{payment.bankVerifiedBy?.username || 'Manager'}</strong> on{' '}
                    {payment.bankVerifiedAt ? new Date(payment.bankVerifiedAt).toLocaleString() : 'N/A'}
                  </p>
                  {payment.bankRejectionReason && (
                    <p className="text-[11px] font-semibold text-rose-800">
                      Reason: {payment.bankRejectionReason}
                    </p>
                  )}
                </div>
              )}

              {/* Action Tabs for PENDING state */}
              {payment.status === 'PENDING' && !isSubmitter && (
                <div className="space-y-4 pt-2 border-t border-slate-200">
                  <div className="flex border-b border-slate-200">
                    <button
                      type="button"
                      onClick={() => setMode('APPROVE')}
                      className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
                        mode === 'APPROVE'
                          ? 'border-emerald-600 text-emerald-700'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <ShieldCheck size={14} />
                      <span>Approve Bank Transfer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('REJECT')}
                      className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
                        mode === 'REJECT'
                          ? 'border-rose-600 text-rose-700'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Ban size={14} />
                      <span>Reject Bank Transfer</span>
                    </button>
                  </div>

                  {/* APPROVAL MODE */}
                  {mode === 'APPROVE' && (
                    <form onSubmit={handleApprove} className="space-y-4">
                      {/* Attestation Checkbox */}
                      <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={attestationChecked}
                            onChange={(e) => setAttestationChecked(e.target.checked)}
                            required
                            disabled={isSubmitting || !canApprove}
                            className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="text-xs text-slate-700 leading-snug">
                            <strong>Mandatory Verification Attestation:</strong> I attest that I have independently logged
                            into the destination bank account portal or inspected official bank statements, and confirmed
                            unencumbered receipt of <strong>LKR {Number(payment.amount).toFixed(2)}</strong> under reference{' '}
                            <strong>{payment.bankTransferRef || 'N/A'}</strong>.
                          </span>
                        </label>
                      </div>

                      {/* Manager Private Approval PIN */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="approve-manager-pin" className="block text-xs font-semibold text-slate-700 mb-1">
                            Private Manager Approval PIN *
                          </label>
                          <input
                            id="approve-manager-pin"
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            value={managerPin}
                            onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, ''))}
                            placeholder="4-8 digit numeric PIN"
                            required
                            disabled={isSubmitting || !canApprove}
                            className="w-full px-3 py-2 text-sm font-mono tracking-widest bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                          />
                        </div>

                        <div>
                          <label htmlFor="approve-review-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                            Verification Notes (Optional)
                          </label>
                          <input
                            id="approve-review-notes"
                            type="text"
                            value={reviewNotes}
                            onChange={(e) => setReviewNotes(e.target.value)}
                            placeholder="e.g. Verified via Commercial Bank online"
                            disabled={isSubmitting || !canApprove}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                          />
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-3 pt-2">
                        <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isSubmitting || !attestationChecked || !canApprove}
                          className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-semibold rounded-xl shadow-xs"
                        >
                          {isSubmitting ? 'Verifying...' : 'Approve & Settle Payment'}
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* REJECTION MODE */}
                  {mode === 'REJECT' && (
                    <form onSubmit={handleReject} className="space-y-4">
                      {/* Reason */}
                      <div>
                        <label htmlFor="reject-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                          Rejection Reason (Mandatory, min 5 chars) *
                        </label>
                        <textarea
                          id="reject-reason"
                          rows={2}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="e.g. Reference not found on bank statement after 24 hours"
                          required
                          disabled={isSubmitting || !canReject}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />
                      </div>

                      {/* Manager Private Approval PIN */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="reject-manager-pin" className="block text-xs font-semibold text-slate-700 mb-1">
                            Private Manager Approval PIN *
                          </label>
                          <input
                            id="reject-manager-pin"
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            value={managerPin}
                            onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, ''))}
                            placeholder="4-8 digit numeric PIN"
                            required
                            disabled={isSubmitting || !canReject}
                            className="w-full px-3 py-2 text-sm font-mono tracking-widest bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                          />
                        </div>

                        <div>
                          <label htmlFor="reject-review-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                            Audit Notes (Optional)
                          </label>
                          <input
                            id="reject-review-notes"
                            type="text"
                            value={reviewNotes}
                            onChange={(e) => setReviewNotes(e.target.value)}
                            placeholder="Internal memo"
                            disabled={isSubmitting || !canReject}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                          />
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-3 pt-2">
                        <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isSubmitting || !rejectionReason.trim() || !canReject}
                          className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                        >
                          {isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      </AppModalPortal>

      {/* Official Receipt Dialog if generated */}
      {generatedReceipt && (
        <PaymentReceiptDialog
          receipt={generatedReceipt}
          onClose={() => setGeneratedReceipt(null)}
        />
      )}
    </>
  );
};
