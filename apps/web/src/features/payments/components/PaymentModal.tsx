import * as React from 'react';
import {
  X,
  CreditCard,
  Banknote,
  AlertTriangle,
  CheckCircle2,
  Lock,
  ArrowRight,
  RefreshCw,
  Clock,
  Building2,
  UploadCloud,
  FileCheck,
  Split,
  Coins,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import {
  usePaymentsControllerGetInvoiceSettlementContext,
  usePaymentsControllerCollectCashPayment,
  usePaymentsControllerInitiateCardPayment,
  usePaymentsControllerConfirmCardPayment,
  usePaymentsControllerCancelCardPayment,
  usePaymentsControllerInitiateBankTransfer,
  usePaymentsControllerUploadBankTransferEvidence,
} from '@/generated/api/payments-settlement/payments-settlement';
import { PaymentReceiptDialog } from './PaymentReceiptDialog';
import type { PaymentReceiptResponseDto, PaymentResponseDto } from '@/generated/api/model';
import { salonInvoicePaymentUiLabel } from '@/features/pos/utils/invoicePaymentStatusDisplay';

interface PaymentModalProps {
  invoiceId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSettlementComplete?: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  invoiceId,
  isOpen,
  onClose,
  onSettlementComplete,
}) => {
  if (!isOpen || !invoiceId) return null;

  const [activeTab, setActiveTab] = React.useState<
    'CASH' | 'CARD' | 'SPLIT' | 'BANK_TRANSFER' | 'HISTORY'
  >('CASH');

  // Form states - Cash
  const [cashAppliedAmount, setCashAppliedAmount] = React.useState<string>('');
  const [cashTendered, setCashTendered] = React.useState<string>('');
  const [cashNotes, setCashNotes] = React.useState<string>('');

  // Form states - Card
  const [selectedTerminalId, setSelectedTerminalId] = React.useState<string>('');
  const [cardAmount, setCardAmount] = React.useState<string>('');
  const [pendingCardPayment, setPendingCardPayment] = React.useState<PaymentResponseDto | null>(null);
  const [terminalTxnRef, setTerminalTxnRef] = React.useState<string>('');
  const [cardAuthCode, setCardAuthCode] = React.useState<string>('');
  const [cardLast4, setCardLast4] = React.useState<string>('');
  const [cardNotes, setCardNotes] = React.useState<string>('');

  // Form states - Split Payment (Cash + Card with dynamic auto-balance)
  const [splitCashAmount, setSplitCashAmount] = React.useState<string>('');
  const [splitCardAmount, setSplitCardAmount] = React.useState<string>('');
  const [splitCashTendered, setSplitCashTendered] = React.useState<string>('');
  const [splitTerminalId, setSplitTerminalId] = React.useState<string>('');
  const [splitTerminalSlipRef, setSplitTerminalSlipRef] = React.useState<string>('');
  const [splitCardAuthCode, setSplitCardAuthCode] = React.useState<string>('');
  const [splitCardLast4, setSplitCardLast4] = React.useState<string>('');
  const [splitNotes, setSplitNotes] = React.useState<string>('');
  const [isSplitSubmitting, setIsSplitSubmitting] = React.useState<boolean>(false);

  // Form states - Bank Transfer
  const [selectedBankAccountId, setSelectedBankAccountId] = React.useState<string>('');
  const [bankAmount, setBankAmount] = React.useState<string>('');
  const [bankTransferRef, setBankTransferRef] = React.useState<string>('');
  const [bankTransferDate, setBankTransferDate] = React.useState<string>(
    new Date().toISOString().split('T')[0],
  );
  const [bankEvidenceFile, setBankEvidenceFile] = React.useState<File | null>(null);
  const [bankNotes, setBankNotes] = React.useState<string>('');

  // Modal receipt view state
  const [selectedReceipt, setSelectedReceipt] = React.useState<PaymentReceiptResponseDto | null>(null);

  // Status message
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  // Context Query
  const {
    data: contextData,
    isLoading: isContextLoading,
    refetch: refetchContext,
  } = usePaymentsControllerGetInvoiceSettlementContext(invoiceId, {
    query: {
      enabled: Boolean(invoiceId),
      staleTime: 5000,
    },
  });

  const context = (contextData as any)?.data || contextData;

  // Mutations
  const collectCashMutation = usePaymentsControllerCollectCashPayment();
  const initiateCardMutation = usePaymentsControllerInitiateCardPayment();
  const confirmCardMutation = usePaymentsControllerConfirmCardPayment();
  const cancelCardMutation = usePaymentsControllerCancelCardPayment();
  const initiateBankMutation = usePaymentsControllerInitiateBankTransfer();
  const uploadEvidenceMutation = usePaymentsControllerUploadBankTransferEvidence();

  const outstandingBalance = Number(context?.outstandingAmount ?? 0);
  const isFullySettled = Boolean(context) && outstandingBalance <= 0;
  const paymentUiLabel = salonInvoicePaymentUiLabel(context?.paymentStatus);

  // Reset defaults when context changes
  React.useEffect(() => {
    if (context) {
      const remaining = Number(context.outstandingAmount || 0);
      if (remaining <= 0) {
        setActiveTab('HISTORY');
      }
      setCashAppliedAmount(remaining.toFixed(2));
      setCashTendered(remaining.toFixed(2));
      setCardAmount(remaining.toFixed(2));
      setBankAmount(remaining.toFixed(2));

      // For split payment: initialize 50/50 balance
      const half = (remaining / 2).toFixed(2);
      const otherHalf = (remaining - parseFloat(half)).toFixed(2);
      setSplitCashAmount(half);
      setSplitCardAmount(otherHalf);
      setSplitCashTendered(half);

      // Select default terminal
      const defaultTerminal = context.eligibleCardTerminals?.find((t: any) => t.isDefault);
      if (defaultTerminal) {
        setSelectedTerminalId(defaultTerminal.id);
        setSplitTerminalId(defaultTerminal.id);
      } else if (context.eligibleCardTerminals?.length > 0) {
        setSelectedTerminalId(context.eligibleCardTerminals[0].id);
        setSplitTerminalId(context.eligibleCardTerminals[0].id);
      }

      // Select default bank account
      if (context.eligibleBankAccounts?.length > 0 && !selectedBankAccountId) {
        setSelectedBankAccountId(context.eligibleBankAccounts[0].id);
      }

      // Check if there's already a PENDING card payment in existingPayments
      const existingPending = context.existingPayments?.find(
        (p: any) => p.status === 'PENDING' && p.method === 'CARD',
      );
      if (existingPending) {
        setPendingCardPayment(existingPending);
        setActiveTab('CARD');
      }
    }
  }, [context]);

  // Computed Change for Cash
  const appliedNum = parseFloat(cashAppliedAmount) || 0;
  const tenderedNum = parseFloat(cashTendered) || 0;
  const cashChange = tenderedNum >= appliedNum ? tenderedNum - appliedNum : 0;

  // Split Payment auto-balancing calculations
  const splitCashNum = parseFloat(splitCashAmount) || 0;
  const splitCardNum = parseFloat(splitCardAmount) || 0;
  const splitTenderedNum = parseFloat(splitCashTendered) || 0;
  const splitCashChange = splitTenderedNum >= splitCashNum ? splitTenderedNum - splitCashNum : 0;
  const splitTotalAllocated = splitCashNum + splitCardNum;
  const splitRemainingDue = Number(context?.outstandingAmount || 0);

  // Auto-balance: Cash portion modified -> Auto-update Card balance
  const handleSplitCashChange = (val: string) => {
    setSplitCashAmount(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && splitRemainingDue > 0) {
      const remainingCard = Math.max(0, splitRemainingDue - parsed);
      setSplitCardAmount(remainingCard.toFixed(2));
    }
  };

  // Auto-balance: Card portion modified -> Auto-update Cash balance
  const handleSplitCardChange = (val: string) => {
    setSplitCardAmount(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && splitRemainingDue > 0) {
      const remainingCash = Math.max(0, splitRemainingDue - parsed);
      setSplitCashAmount(remainingCash.toFixed(2));
    }
  };

  // Quick preset split ratios
  const handleApplySplitPreset = (cashRatio: number) => {
    if (splitRemainingDue <= 0) return;
    const cashVal = (splitRemainingDue * cashRatio).toFixed(2);
    const cardVal = (splitRemainingDue - parseFloat(cashVal)).toFixed(2);
    setSplitCashAmount(cashVal);
    setSplitCardAmount(cardVal);
    setSplitCashTendered(cashVal);
  };

  // Handle Cash Payment Collection
  const handleCollectCash = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (appliedNum <= 0) {
      setErrorMessage('Applied payment amount must be greater than zero.');
      return;
    }

    if (appliedNum > (context?.outstandingAmount || 0)) {
      setErrorMessage(
        `Applied amount (LKR ${appliedNum.toFixed(2)}) cannot exceed outstanding balance (LKR ${context?.outstandingAmount?.toFixed(2)}).`,
      );
      return;
    }

    if (tenderedNum < appliedNum) {
      setErrorMessage('Cash tendered cannot be less than applied payment amount.');
      return;
    }

    try {
      const res = await collectCashMutation.mutateAsync({
        data: {
          invoiceId,
          amount: appliedNum,
          cashTendered: tenderedNum > appliedNum ? tenderedNum : undefined,
          notes: cashNotes.trim() || undefined,
          idempotencyKey: `cash_${invoiceId}_${Date.now()}`,
        },
      });

      const payment = (res as any)?.data || res;
      setSuccessMessage(
        `Cash payment ${payment.paymentNumber} of LKR ${appliedNum.toFixed(2)} collected successfully!`,
      );
      refetchContext();
      onSettlementComplete?.();

      if (payment.receipt) {
        setSelectedReceipt(payment.receipt);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to collect cash payment';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  // Step 1: Initiate Card Payment
  const handleInitiateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const chargeNum = parseFloat(cardAmount) || 0;
    if (chargeNum <= 0) {
      setErrorMessage('Card charge amount must be greater than zero.');
      return;
    }

    if (chargeNum > (context?.outstandingAmount || 0)) {
      setErrorMessage('Card charge amount cannot exceed outstanding balance.');
      return;
    }

    if (!selectedTerminalId) {
      setErrorMessage('Please select an active card terminal.');
      return;
    }

    try {
      const res = await initiateCardMutation.mutateAsync({
        data: {
          invoiceId,
          amount: chargeNum,
          cardTerminalId: selectedTerminalId,
          notes: cardNotes.trim() || undefined,
          idempotencyKey: `card_init_${invoiceId}_${Date.now()}`,
        },
      });

      const payment = (res as any)?.data || res;
      setPendingCardPayment(payment);
      setSuccessMessage(
        `Card charge initiated (${payment.paymentNumber}). Please charge LKR ${chargeNum.toFixed(2)} on the terminal and enter reference.`,
      );
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to initiate card charge';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  // Step 2: Confirm Card Payment
  const handleConfirmCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingCardPayment) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!terminalTxnRef.trim()) {
      setErrorMessage('Terminal transaction slip reference is required.');
      return;
    }

    try {
      const res = await confirmCardMutation.mutateAsync({
        paymentId: pendingCardPayment.id,
        data: {
          terminalTxnRef: terminalTxnRef.trim(),
          cardAuthCode: cardAuthCode.trim() || undefined,
          cardLast4: cardLast4.trim() || undefined,
          notes: cardNotes.trim() || undefined,
        },
      });

      const payment = (res as any)?.data || res;
      setSuccessMessage(`Card payment ${payment.paymentNumber} confirmed successfully!`);
      setPendingCardPayment(null);
      setTerminalTxnRef('');
      setCardAuthCode('');
      setCardLast4('');
      refetchContext();
      onSettlementComplete?.();

      if (payment.receipt) {
        setSelectedReceipt(payment.receipt);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to confirm card payment';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  // Cancel Pending Card Payment
  const handleCancelPendingCard = async () => {
    if (!pendingCardPayment) return;
    try {
      await cancelCardMutation.mutateAsync({
        paymentId: pendingCardPayment.id,
      });
      setPendingCardPayment(null);
      setSuccessMessage('Pending card charge cancelled.');
      refetchContext();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to cancel card payment';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  // Handle Split Payment (Cash + Card) Simultaneous Settlement
  const handleExecuteSplitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const totalDue = Number(context?.outstandingAmount || 0);

    if (splitCashNum <= 0 && splitCardNum <= 0) {
      setErrorMessage('Split payment amounts must be greater than zero.');
      return;
    }

    if (Math.abs(splitTotalAllocated - totalDue) > 0.01) {
      setErrorMessage(
        `Allocated split tender (LKR ${splitTotalAllocated.toFixed(2)}) must equal invoice outstanding balance (LKR ${totalDue.toFixed(2)}).`,
      );
      return;
    }

    if (splitCashNum > 0 && !context?.activeCashDrawerSession?.hasActiveSession) {
      setErrorMessage('Cash settlement requires an active cash drawer session.');
      return;
    }

    if (splitCashNum > 0 && splitTenderedNum < splitCashNum) {
      setErrorMessage('Cash tendered cannot be less than the cash settlement portion.');
      return;
    }

    if (splitCardNum > 0 && !splitTerminalId) {
      setErrorMessage('Please select a card terminal for the card portion.');
      return;
    }

    if (splitCardNum > 0 && !splitTerminalSlipRef.trim()) {
      setErrorMessage('Terminal transaction slip reference is required for the card portion.');
      return;
    }

    setIsSplitSubmitting(true);

    try {
      let lastReceipt: PaymentReceiptResponseDto | null = null;

      // 1. Collect Cash Portion
      if (splitCashNum > 0) {
        const cashRes = await collectCashMutation.mutateAsync({
          data: {
            invoiceId,
            amount: splitCashNum,
            cashTendered: splitTenderedNum > splitCashNum ? splitTenderedNum : undefined,
            notes: splitNotes ? `Split Payment (Cash) - ${splitNotes}` : 'Split Payment (Cash)',
            idempotencyKey: `split_cash_${invoiceId}_${Date.now()}`,
          },
        });
        const cashPayment = (cashRes as any)?.data || cashRes;
        if (cashPayment?.receipt) {
          lastReceipt = cashPayment.receipt;
        }
      }

      // 2. Collect Card Portion
      if (splitCardNum > 0) {
        // Step A: Initiate Card
        const initRes = await initiateCardMutation.mutateAsync({
          data: {
            invoiceId,
            amount: splitCardNum,
            cardTerminalId: splitTerminalId,
            notes: splitNotes ? `Split Payment (Card) - ${splitNotes}` : 'Split Payment (Card)',
            idempotencyKey: `split_card_init_${invoiceId}_${Date.now()}`,
          },
        });
        const initiated = (initRes as any)?.data || initRes;

        // Step B: Confirm Card with slip reference
        const confirmRes = await confirmCardMutation.mutateAsync({
          paymentId: initiated.id,
          data: {
            terminalTxnRef: splitTerminalSlipRef.trim(),
            cardAuthCode: splitCardAuthCode.trim() || undefined,
            cardLast4: splitCardLast4.trim() || undefined,
            notes: splitNotes.trim() || undefined,
          },
        });
        const confirmed = (confirmRes as any)?.data || confirmRes;
        if (confirmed?.receipt) {
          lastReceipt = confirmed.receipt;
        }
      }

      setSuccessMessage(
        `Split payment settled successfully! Cash: LKR ${splitCashNum.toFixed(2)}, Card: LKR ${splitCardNum.toFixed(2)}.`,
      );
      setSplitTerminalSlipRef('');
      setSplitCardAuthCode('');
      setSplitCardLast4('');
      setSplitNotes('');

      refetchContext();
      onSettlementComplete?.();

      if (lastReceipt) {
        setSelectedReceipt(lastReceipt);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to process split payment';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    } finally {
      setIsSplitSubmitting(false);
    }
  };

  // Handle Bank Transfer Submission
  const handleInitiateBankTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const amountNum = parseFloat(bankAmount) || 0;
    if (amountNum <= 0) {
      setErrorMessage('Bank transfer amount must be greater than zero.');
      return;
    }

    if (amountNum > (context?.outstandingAmount || 0)) {
      setErrorMessage(
        `Transfer amount (LKR ${amountNum.toFixed(2)}) cannot exceed outstanding balance (LKR ${context?.outstandingAmount?.toFixed(2)}).`,
      );
      return;
    }

    if (!selectedBankAccountId) {
      setErrorMessage('Please select a destination salon bank account.');
      return;
    }

    if (!bankTransferRef.trim()) {
      setErrorMessage('Customer bank deposit reference is required.');
      return;
    }

    try {
      const res = await initiateBankMutation.mutateAsync({
        data: {
          invoiceId,
          bankAccountId: selectedBankAccountId,
          amount: amountNum,
          transferRef: bankTransferRef.trim(),
          transferDate: bankTransferDate ? new Date(bankTransferDate).toISOString() : undefined,
          notes: bankNotes.trim() || undefined,
          idempotencyKey: `bank_init_${invoiceId}_${Date.now()}`,
        },
      });

      const payment = (res as any)?.data || res;

      // If an evidence slip was attached, upload it
      if (bankEvidenceFile && payment?.id) {
        try {
          await uploadEvidenceMutation.mutateAsync({
            paymentId: payment.id,
            data: {
              file: bankEvidenceFile,
            },
          });
        } catch (uploadErr: any) {
          console.warn('Bank transfer initiated but evidence upload failed:', uploadErr);
        }
      }

      setSuccessMessage(
        `Bank transfer ${payment.paymentNumber} of LKR ${amountNum.toFixed(2)} recorded in PENDING status. An authorized Manager must independently verify the destination bank account and approve with their private PIN before this payment settles the invoice.`,
      );
      setBankTransferRef('');
      setBankEvidenceFile(null);
      setBankNotes('');
      refetchContext();
      onSettlementComplete?.();
      setActiveTab('HISTORY');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to submit bank transfer';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  return (
    <>
      <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-stone-900/60 backdrop-blur-xs p-4 overflow-y-auto overscroll-contain">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-[#E2D6C3] animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-stone-900 text-white">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-[#70204F] text-white shadow-xs">
                <CreditCard size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">
                    {isFullySettled ? 'Invoice payment receipts' : 'Collect invoice payment'}
                  </h2>
                  {context && (
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-stone-800 text-amber-200 font-semibold border border-stone-700">
                      {context.invoiceNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-400 mt-0.5">
                  {isFullySettled
                    ? 'This bill is settled at POS — view receipts below.'
                    : 'Multi-tender settlement, cash drawer & card terminal'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Loading state */}
          {isContextLoading ? (
            <div className="p-12 text-center text-stone-500">
              <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#C59B51] border-r-transparent mb-2" />
              <p className="text-xs">Loading invoice settlement details & payment routing...</p>
            </div>
          ) : !context ? (
            <div className="p-8 text-center text-rose-600 text-xs">
              Unable to load settlement context for invoice.
            </div>
          ) : (
            <div className="p-6 space-y-4">
              {/* Top Financial Summary Cards */}
              <div className="grid grid-cols-3 gap-3 p-3.5 bg-[#F8F4EC]/60 rounded-xl border border-[#E2D6C3] text-xs">
                <div>
                  <span className="text-stone-500 font-medium">Total Bill</span>
                  <div className="font-mono text-base font-bold text-stone-900 mt-0.5">
                    LKR {context.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                  {context.customer && (
                    <span className="text-[10px] text-stone-500 truncate block mt-0.5">
                      Client: {context.customer.fullName}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-stone-500 font-medium">Total Settled</span>
                  <div className="font-mono text-base font-bold text-emerald-700 mt-0.5">
                    LKR {context.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-stone-500 block mt-0.5">
                    {context.existingPayments?.filter((p: any) => p.status === 'CONFIRMED').length || 0} payment(s)
                  </span>
                </div>

                <div>
                  <span className="text-stone-500 font-medium">Remaining Due</span>
                  <div className="font-mono text-base font-bold text-rose-700 mt-0.5">
                    LKR {context.outstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                  <span
                    className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold mt-0.5 ${
                      paymentUiLabel === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {paymentUiLabel}
                  </span>
                </div>
              </div>

              {/* Banners & Alerts */}
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                  <span>{successMessage}</span>
                </div>
              )}

              {context.settlementBlockedReason && !isFullySettled && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <Lock size={14} />
                    <span>Settlement blocked</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-800/90">{context.settlementBlockedReason}</p>
                </div>
              )}
              {context.isMixedSection && !context.settlementBlockedReason && (
                <div className="p-3 bg-[#F6EAF2] border border-[#EBDDE8] rounded-xl text-[11px] text-[#4B173C]">
                  Combined Gents/Ladies invoice — collections post to the billing section terminal; revenue reports use
                  each line&apos;s section.
                </div>
              )}

              {isFullySettled && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span className="font-semibold">Paid in full — no further collection on this invoice.</span>
                </div>
              )}

              {/* Tabs Navigation */}
              {!isFullySettled && (
              <div className="flex border-b border-[#E2D6C3] overflow-x-auto">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CASH');
                    setErrorMessage(null);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === 'CASH'
                      ? 'border-[#C59B51] text-[#986C33] bg-[#FAF5EE]/60'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <Banknote size={14} />
                  <span>Cash Tender</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CARD');
                    setErrorMessage(null);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === 'CARD'
                      ? 'border-[#C59B51] text-[#986C33] bg-[#FAF5EE]/60'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <CreditCard size={14} />
                  <span>Card Terminal Tender</span>
                  {pendingCardPayment && (
                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('SPLIT');
                    setErrorMessage(null);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === 'SPLIT'
                      ? 'border-[#C59B51] text-[#986C33] bg-[#FAF5EE]/60 font-bold'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <Split size={14} />
                  <span>Split Payment (Cash + Card)</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#70204F] text-white">
                    Auto
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('BANK_TRANSFER');
                    setErrorMessage(null);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === 'BANK_TRANSFER'
                      ? 'border-[#C59B51] text-[#986C33] bg-[#FAF5EE]/60'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <Building2 size={14} />
                  <span>Bank Transfer Tender</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('HISTORY');
                    setErrorMessage(null);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === 'HISTORY'
                      ? 'border-[#C59B51] text-[#986C33] bg-[#FAF5EE]/60'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <Clock size={14} />
                  <span>Split Tender History ({context.existingPayments?.length || 0})</span>
                </button>
              </div>
              )}

              {/* Tab 1: CASH TENDER */}
              {!isFullySettled && activeTab === 'CASH' && (
                <div className="space-y-4">
                  {/* Cash Drawer Status Alert */}
                  {!context.activeCashDrawerSession?.hasActiveSession ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                        <span>No physical cash drawer session is open. Cash collection requires an active session.</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between px-3.5 py-2 bg-stone-50 rounded-lg border border-stone-200 text-[11px] text-stone-600">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span>Active Cash Drawer:</span>
                        <strong className="text-stone-900 font-mono">
                          {context.activeCashDrawerSession.sessionNumber}
                        </strong>
                      </span>
                      <span>{context.activeCashDrawerSession.drawerName}</span>
                    </div>
                  )}

                  <form onSubmit={handleCollectCash} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {/* Amount to Apply */}
                      <div>
                        <label htmlFor="cash-applied-amount" className="block text-xs font-semibold text-stone-700 mb-1">
                          Amount to Settle (LKR) *
                        </label>
                        <input
                          id="cash-applied-amount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          max={context.outstandingAmount}
                          value={cashAppliedAmount}
                          onChange={(e) => setCashAppliedAmount(e.target.value)}
                          disabled={context.isMixedSection || context.outstandingAmount <= 0}
                          className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                        />
                        <div className="flex items-center gap-1 mt-1.5">
                          <button
                            type="button"
                            onClick={() => setCashAppliedAmount(context.outstandingAmount.toFixed(2))}
                            className="text-[10px] px-2 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded font-semibold border border-stone-200"
                          >
                            Full Balance
                          </button>
                        </div>
                      </div>

                      {/* Cash Tendered & Change */}
                      <div>
                        <label htmlFor="cash-tendered-amount" className="block text-xs font-semibold text-stone-700 mb-1">
                          Cash Tendered from Client (LKR)
                        </label>
                        <input
                          id="cash-tendered-amount"
                          type="number"
                          step="0.01"
                          min="0"
                          value={cashTendered}
                          onChange={(e) => setCashTendered(e.target.value)}
                          disabled={context.isMixedSection || context.outstandingAmount <= 0}
                          className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                        />
                        {/* Quick cash tender chips */}
                        <div className="flex items-center gap-1 flex-wrap mt-1.5">
                          <button
                            type="button"
                            onClick={() => setCashTendered(appliedNum.toFixed(2))}
                            className="text-[10px] px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded font-semibold border border-stone-200"
                          >
                            Exact
                          </button>
                          <button
                            type="button"
                            onClick={() => setCashTendered((appliedNum + 500).toFixed(2))}
                            className="text-[10px] px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded font-semibold border border-stone-200"
                          >
                            +500
                          </button>
                          <button
                            type="button"
                            onClick={() => setCashTendered((appliedNum + 1000).toFixed(2))}
                            className="text-[10px] px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded font-semibold border border-stone-200"
                          >
                            +1,000
                          </button>
                          <button
                            type="button"
                            onClick={() => setCashTendered((appliedNum + 5000).toFixed(2))}
                            className="text-[10px] px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded font-semibold border border-stone-200"
                          >
                            +5,000
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Change / Balance Return Banner */}
                    <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                      tenderedNum >= appliedNum
                        ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50/80 border-amber-200 text-amber-900'
                    }`}>
                      <div className="flex items-center gap-1.5">
                        <Coins size={15} className={tenderedNum >= appliedNum ? 'text-emerald-600' : 'text-amber-600'} />
                        <span className="font-semibold">
                          {tenderedNum >= appliedNum ? 'Change to Return to Client:' : 'Pending Balance / Cash Shortfall:'}
                        </span>
                      </div>
                      <div className="font-mono text-base font-extrabold">
                        LKR {tenderedNum >= appliedNum ? cashChange.toFixed(2) : (appliedNum - tenderedNum).toFixed(2)}
                      </div>
                    </div>

                    {/* Notes */}
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Settlement Notes (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Client paid with 5000 note"
                        value={cashNotes}
                        onChange={(e) => setCashNotes(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                      />
                    </div>

                    {/* Submit Button */}
                    <Button
                      type="submit"
                      disabled={
                        context.isMixedSection ||
                        context.outstandingAmount <= 0 ||
                        !context.canCollectCash ||
                        collectCashMutation.isPending
                      }
                      className="w-full h-10 text-xs font-bold gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs disabled:bg-stone-200 disabled:text-stone-400"
                    >
                      {collectCashMutation.isPending ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Banknote size={15} />
                      )}
                      <span>
                        Confirm Cash Settlement (LKR {appliedNum > 0 ? appliedNum.toFixed(2) : '0.00'})
                      </span>
                    </Button>
                  </form>
                </div>
              )}

              {/* Tab 2: CARD TENDER */}
              {!isFullySettled && activeTab === 'CARD' && (
                <div className="space-y-4">
                  {/* Routing Section Badge */}
                  {context.section && (
                    <div className="flex items-center justify-between px-3.5 py-2 bg-stone-50 rounded-lg border border-stone-200 text-[11px] text-stone-600">
                      <span>Routing Section:</span>
                      <span className="font-bold text-stone-900 uppercase">
                        {context.section.name} ({context.section.code})
                      </span>
                    </div>
                  )}

                  {!pendingCardPayment ? (
                    /* Step 1: Initiate Card Charge */
                    <form onSubmit={handleInitiateCard} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        {/* Terminal Select */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Card Terminal *
                          </label>
                          <select
                            value={selectedTerminalId}
                            onChange={(e) => setSelectedTerminalId(e.target.value)}
                            disabled={context.isMixedSection || context.outstandingAmount <= 0}
                            className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          >
                            {context.eligibleCardTerminals?.map((term: any) => (
                              <option key={term.id} value={term.id}>
                                {term.terminalName} ({term.terminalCode}) - {term.provider}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Amount */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Charge Amount (LKR) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={context.outstandingAmount}
                            value={cardAmount}
                            onChange={(e) => setCardAmount(e.target.value)}
                            disabled={context.isMixedSection || context.outstandingAmount <= 0}
                            className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                        </div>
                      </div>

                      {/* Notes */}
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Operator Notes (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Commercial Bank POS contactless"
                          value={cardNotes}
                          onChange={(e) => setCardNotes(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                        />
                      </div>

                      <Button
                        type="submit"
                        disabled={
                          context.isMixedSection ||
                          context.outstandingAmount <= 0 ||
                          !selectedTerminalId ||
                          initiateCardMutation.isPending
                        }
                        className="w-full h-10 text-xs font-bold gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs disabled:bg-stone-200 disabled:text-stone-400"
                      >
                        {initiateCardMutation.isPending ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          <ArrowRight size={15} />
                        )}
                        <span>
                          Initiate Card Charge on Terminal (LKR {parseFloat(cardAmount) > 0 ? parseFloat(cardAmount).toFixed(2) : '0.00'})
                        </span>
                      </Button>
                    </form>
                  ) : (
                    /* Step 2: Attest Physical Terminal Approval */
                    <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                            Step 2: Terminal Attestation
                          </span>
                          <h3 className="text-sm font-bold text-stone-900 mt-0.5">
                            Charge LKR {pendingCardPayment.amount.toFixed(2)} on Terminal{' '}
                            {pendingCardPayment.cardTerminal?.terminalCode}
                          </h3>
                          <p className="text-xs text-stone-600 mt-0.5">
                            Payment Ref: <strong className="font-mono">{pendingCardPayment.paymentNumber}</strong>
                          </p>
                        </div>

                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900">
                          PENDING SLIP ATTESTATION
                        </span>
                      </div>

                      <form onSubmit={handleConfirmCard} className="space-y-3">
                        <div className="grid grid-cols-3 gap-3">
                          {/* Terminal Txn Ref */}
                          <div className="col-span-1">
                            <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                              Terminal Slip Ref *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. TXN-984210"
                              value={terminalTxnRef}
                              onChange={(e) => setTerminalTxnRef(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                            />
                          </div>

                          {/* Bank Auth Code */}
                          <div className="col-span-1">
                            <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                              Bank Auth Code (Opt)
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. AUTH-49210"
                              value={cardAuthCode}
                              onChange={(e) => setCardAuthCode(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                            />
                          </div>

                          {/* Last 4 Digits */}
                          <div className="col-span-1">
                            <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                              Card Last 4 (Opt)
                            </label>
                            <input
                              type="text"
                              maxLength={4}
                              placeholder="e.g. 4321"
                              value={cardLast4}
                              onChange={(e) => setCardLast4(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                          <Button
                            type="submit"
                            disabled={!terminalTxnRef.trim() || confirmCardMutation.isPending}
                            className="flex-1 h-9 text-xs font-bold gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
                          >
                            {confirmCardMutation.isPending ? (
                              <RefreshCw size={14} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={14} />
                            )}
                            <span>Confirm & Settle Card Payment</span>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleCancelPendingCard}
                            disabled={cancelCardMutation.isPending}
                            className="h-9 text-xs text-rose-600 hover:bg-rose-50 border-stone-300"
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: SPLIT TENDER (Cash + Card Auto-Balancing) */}
              {!isFullySettled && activeTab === 'SPLIT' && (
                <div className="space-y-4">
                  {/* Informational Callout */}
                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                    <Split size={16} className="text-[#C59B51] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-stone-900">Dynamic Split-Tender Settlement</span>
                      <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">
                        Enter an amount for one payment method (e.g. Cash = LKR 5,000 for a LKR 10,000 invoice) and the remaining balance (LKR 5,000) is automatically calculated and assigned to the other method.
                      </p>
                    </div>
                  </div>

                  {/* Cash Drawer Status Warning if active session missing */}
                  {!context.activeCashDrawerSession?.hasActiveSession && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
                      <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                      <span>Note: Cash portion requires an open cash drawer session.</span>
                    </div>
                  )}

                  {/* Quick Ratio Presets */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-stone-500 font-medium">Split Presets:</span>
                    <button
                      type="button"
                      onClick={() => handleApplySplitPreset(0.5)}
                      disabled={context.isMixedSection || splitRemainingDue <= 0}
                      className="text-[10px] px-2.5 py-1 bg-stone-100 hover:bg-[#FAF5EE] hover:border-[#C59B51] text-stone-700 rounded-lg font-semibold border border-stone-200 transition-colors"
                    >
                      50% Cash / 50% Card
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySplitPreset(0.7)}
                      disabled={context.isMixedSection || splitRemainingDue <= 0}
                      className="text-[10px] px-2.5 py-1 bg-stone-100 hover:bg-[#FAF5EE] hover:border-[#C59B51] text-stone-700 rounded-lg font-semibold border border-stone-200 transition-colors"
                    >
                      70% Cash / 30% Card
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySplitPreset(1.0)}
                      disabled={context.isMixedSection || splitRemainingDue <= 0}
                      className="text-[10px] px-2.5 py-1 bg-stone-100 hover:bg-[#FAF5EE] hover:border-[#C59B51] text-stone-700 rounded-lg font-semibold border border-stone-200 transition-colors"
                    >
                      All Cash (100%)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySplitPreset(0.0)}
                      disabled={context.isMixedSection || splitRemainingDue <= 0}
                      className="text-[10px] px-2.5 py-1 bg-stone-100 hover:bg-[#FAF5EE] hover:border-[#C59B51] text-stone-700 rounded-lg font-semibold border border-stone-200 transition-colors"
                    >
                      All Card (100%)
                    </button>
                  </div>

                  <form onSubmit={handleExecuteSplitPayment} className="space-y-4">
                    {/* Dual Split Columns: Cash (Left) vs Card (Right) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Cash Tender Portion */}
                      <div className="p-3.5 bg-stone-50/60 rounded-xl border border-stone-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
                            <Banknote size={14} className="text-[#C59B51]" />
                            <span>1. Cash Portion</span>
                          </span>
                          <span className="text-[10px] font-mono text-stone-500">Drawer Integrated</span>
                        </div>

                        <div>
                          <label htmlFor="split-cash-amount" className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Cash Settlement Amount (LKR) *
                          </label>
                          <input
                            id="split-cash-amount"
                            type="number"
                            step="0.01"
                            min="0"
                            max={splitRemainingDue}
                            value={splitCashAmount}
                            onChange={(e) => handleSplitCashChange(e.target.value)}
                            disabled={context.isMixedSection || splitRemainingDue <= 0}
                            className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                        </div>

                        <div>
                          <label htmlFor="split-cash-tendered" className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Cash Tendered from Customer (LKR) *
                          </label>
                          <input
                            id="split-cash-tendered"
                            type="number"
                            step="0.01"
                            min="0"
                            value={splitCashTendered}
                            onChange={(e) => setSplitCashTendered(e.target.value)}
                            disabled={context.isMixedSection || splitRemainingDue <= 0}
                            className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                          {/* Quick tender chips */}
                          <div className="flex items-center gap-1 flex-wrap mt-1.5">
                            <button
                              type="button"
                              onClick={() => setSplitCashTendered(splitCashNum.toFixed(2))}
                              className="text-[10px] px-1.5 py-0.5 bg-white hover:bg-stone-100 text-stone-700 rounded font-semibold border border-stone-200"
                            >
                              Exact
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitCashTendered((splitCashNum + 500).toFixed(2))}
                              className="text-[10px] px-1.5 py-0.5 bg-white hover:bg-stone-100 text-stone-700 rounded font-semibold border border-stone-200"
                            >
                              +500
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitCashTendered((splitCashNum + 1000).toFixed(2))}
                              className="text-[10px] px-1.5 py-0.5 bg-white hover:bg-stone-100 text-stone-700 rounded font-semibold border border-stone-200"
                            >
                              +1,000
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitCashTendered((splitCashNum + 5000).toFixed(2))}
                              className="text-[10px] px-1.5 py-0.5 bg-white hover:bg-stone-100 text-stone-700 rounded font-semibold border border-stone-200"
                            >
                              +5,000
                            </button>
                          </div>
                        </div>

                        {/* Live Change / Shortfall Badge */}
                        <div className={`p-2 rounded-lg border text-[11px] flex items-center justify-between ${
                          splitTenderedNum >= splitCashNum
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50/70 border-amber-200 text-amber-900'
                        }`}>
                          <span className="font-medium">
                            {splitTenderedNum >= splitCashNum ? 'Change to Return:' : 'Cash Shortfall:'}
                          </span>
                          <span className="font-mono font-bold">
                            LKR {splitTenderedNum >= splitCashNum ? splitCashChange.toFixed(2) : (splitCashNum - splitTenderedNum).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Card Terminal Portion */}
                      <div className="p-3.5 bg-stone-50/60 rounded-xl border border-stone-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
                            <CreditCard size={14} className="text-[#C59B51]" />
                            <span>2. Card Portion (Auto-Balanced)</span>
                          </span>
                          <span className="text-[10px] font-mono text-stone-500">Terminal Slip</span>
                        </div>

                        <div>
                          <label htmlFor="split-card-amount" className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Card Charge Amount (LKR) *
                          </label>
                          <input
                            id="split-card-amount"
                            type="number"
                            step="0.01"
                            min="0"
                            max={splitRemainingDue}
                            value={splitCardAmount}
                            onChange={(e) => handleSplitCardChange(e.target.value)}
                            disabled={context.isMixedSection || splitRemainingDue <= 0}
                            className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Card Terminal *
                          </label>
                          <select
                            value={splitTerminalId}
                            onChange={(e) => setSplitTerminalId(e.target.value)}
                            disabled={context.isMixedSection || splitRemainingDue <= 0}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          >
                            {context.eligibleCardTerminals?.map((term: any) => (
                              <option key={term.id} value={term.id}>
                                {term.terminalName} ({term.terminalCode})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Terminal Slip Reference (TXN #) *
                          </label>
                          <input
                            type="text"
                            required={splitCardNum > 0}
                            placeholder="e.g. TXN-89410"
                            value={splitTerminalSlipRef}
                            onChange={(e) => setSplitTerminalSlipRef(e.target.value)}
                            disabled={context.isMixedSection || splitRemainingDue <= 0}
                            className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-medium text-stone-500 mb-0.5">
                              Card Last 4 (Opt)
                            </label>
                            <input
                              type="text"
                              maxLength={4}
                              placeholder="e.g. 4321"
                              value={splitCardLast4}
                              onChange={(e) => setSplitCardLast4(e.target.value)}
                              className="w-full px-2 py-1 text-xs font-mono bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-medium text-stone-500 mb-0.5">
                              Auth Code (Opt)
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. 98120"
                              value={splitCardAuthCode}
                              onChange={(e) => setSplitCardAuthCode(e.target.value)}
                              className="w-full px-2 py-1 text-xs font-mono bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Balance Reconciliation Summary */}
                    <div className="p-3 bg-stone-100/70 rounded-xl border border-stone-200 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <span className="text-[11px] text-stone-500">Settlement Allocation:</span>
                        <div className="font-mono font-bold text-stone-900">
                          Cash LKR {splitCashNum.toFixed(2)} + Card LKR {splitCardNum.toFixed(2)} = LKR {splitTotalAllocated.toFixed(2)}
                        </div>
                      </div>

                      <div className="text-right">
                        {Math.abs(splitTotalAllocated - splitRemainingDue) < 0.01 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 size={13} />
                            <span>100% Balanced</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800">
                            <AlertTriangle size={13} />
                            <span>LKR {(splitRemainingDue - splitTotalAllocated).toFixed(2)} Discrepancy</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Notes */}
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Settlement Notes (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Split payment customer requested cash + Visa card"
                        value={splitNotes}
                        onChange={(e) => setSplitNotes(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                      />
                    </div>

                    {/* Submit Split Settlement */}
                    <Button
                      type="submit"
                      disabled={
                        context.isMixedSection ||
                        splitRemainingDue <= 0 ||
                        isSplitSubmitting ||
                        Math.abs(splitTotalAllocated - splitRemainingDue) > 0.01 ||
                        (splitCashNum > 0 && !context.activeCashDrawerSession?.hasActiveSession) ||
                        (splitCashNum > 0 && splitTenderedNum < splitCashNum) ||
                        (splitCardNum > 0 && !splitTerminalSlipRef.trim())
                      }
                      className="w-full h-10 text-xs font-bold gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs disabled:bg-stone-200 disabled:text-stone-400"
                    >
                      {isSplitSubmitting ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Split size={15} />
                      )}
                      <span>
                        Confirm Split Settlement (LKR {splitRemainingDue > 0 ? splitRemainingDue.toFixed(2) : '0.00'})
                      </span>
                    </Button>
                  </form>
                </div>
              )}

              {/* Tab 4: BANK TRANSFER TENDER */}
              {!isFullySettled && activeTab === 'BANK_TRANSFER' && (
                <div className="space-y-4">
                  {/* Warning / Invariant Callout */}
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-800">
                      <Clock size={14} />
                      <span>Pending Manager Verification Required</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-amber-800/90">
                      Bank transfer payments are recorded in <strong>PENDING</strong> status. They do NOT immediately
                      reduce the invoice balance or affect the physical cash drawer float. An authorized Manager must
                      independently verify receipt of funds in the bank account portal with their private PIN before settlement.
                    </p>
                  </div>

                  {(!context.eligibleBankAccounts || context.eligibleBankAccounts.length === 0) ? (
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                      No active salon bank accounts are routed to section{' '}
                      <strong>{context.section?.name || 'this section'}</strong>. Please configure section bank routing
                      in Banking settings.
                    </div>
                  ) : (
                    <form onSubmit={handleInitiateBankTransfer} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        {/* Destination Bank Account Select */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Destination Bank Account *
                          </label>
                          <select
                            value={selectedBankAccountId}
                            onChange={(e) => setSelectedBankAccountId(e.target.value)}
                            disabled={context.isMixedSection || context.outstandingAmount <= 0}
                            className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          >
                            {context.eligibleBankAccounts.map((acc: any) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.bankName} - {acc.accountAlias} ({acc.accountNumberMasked})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Transfer Amount */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Transfer Amount (LKR) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={context.outstandingAmount}
                            value={bankAmount}
                            onChange={(e) => setBankAmount(e.target.value)}
                            disabled={context.isMixedSection || context.outstandingAmount <= 0}
                            className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                          <div className="flex items-center gap-1 mt-1.5">
                            <button
                              type="button"
                              onClick={() => setBankAmount(context.outstandingAmount.toFixed(2))}
                              className="text-[10px] px-2 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded font-semibold border border-stone-200"
                            >
                              Full Balance
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {/* Bank Reference */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Customer Bank Reference *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. SLIP-98421 or FT241106"
                            value={bankTransferRef}
                            onChange={(e) => setBankTransferRef(e.target.value)}
                            disabled={context.isMixedSection || context.outstandingAmount <= 0}
                            className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                          <span className="text-[10px] text-stone-400 mt-1 block">
                            Must be unique to this customer payment.
                          </span>
                        </div>

                        {/* Transfer Date */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Customer Transfer Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={bankTransferDate}
                            onChange={(e) => setBankTransferDate(e.target.value)}
                            disabled={context.isMixedSection || context.outstandingAmount <= 0}
                            className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                          />
                        </div>
                      </div>

                      {/* Evidence File Upload */}
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Upload Deposit Slip / Transfer Evidence (PDF, PNG, JPEG, WebP - max 5MB)
                        </label>
                        <div className="flex items-center gap-3">
                          <input
                            type="file"
                            id="bank-slip-file"
                            accept=".pdf,image/png,image/jpeg,image/webp"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setBankEvidenceFile(file);
                            }}
                            className="text-xs text-stone-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-stone-100 file:text-stone-700 hover:file:bg-stone-200 cursor-pointer"
                          />
                          {bankEvidenceFile && (
                            <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                              <FileCheck size={14} />
                              <span>{(bankEvidenceFile.size / 1024).toFixed(1)} KB</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Cashier Notes */}
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Submission Notes (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Transferred via HNB mobile banking app"
                          value={bankNotes}
                          onChange={(e) => setBankNotes(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                        />
                      </div>

                      {/* Submit Button */}
                      <Button
                        type="submit"
                        disabled={
                          context.isMixedSection ||
                          context.outstandingAmount <= 0 ||
                          !selectedBankAccountId ||
                          !bankTransferRef.trim() ||
                          initiateBankMutation.isPending
                        }
                        className="w-full h-10 text-xs font-bold gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs disabled:bg-stone-200 disabled:text-stone-400"
                      >
                        {initiateBankMutation.isPending ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          <UploadCloud size={15} />
                        )}
                        <span>
                          Submit Bank Transfer for Manager Verification (LKR {parseFloat(bankAmount) > 0 ? parseFloat(bankAmount).toFixed(2) : '0.00'})
                        </span>
                      </Button>
                    </form>
                  )}
                </div>
              )}

              {/* Tab 5: SPLIT TENDER HISTORY */}
              {(isFullySettled || activeTab === 'HISTORY') && (
                <div className="space-y-3">
                  {context.existingPayments?.length === 0 ? (
                    <div className="py-8 text-center text-stone-400 text-xs">
                      No payment settlements recorded for this invoice yet.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-stone-200 overflow-hidden text-xs">
                      <table className="w-full text-left">
                        <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold text-[10px] uppercase">
                          <tr>
                            <th className="py-2.5 px-3">Payment #</th>
                            <th className="py-2.5 px-3">Method</th>
                            <th className="py-2.5 px-3 text-right">Amount</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3 text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 font-mono text-[11px]">
                          {context.existingPayments?.map((p: any) => (
                            <tr key={p.id} className="hover:bg-stone-50/70">
                              <td className="py-2.5 px-3 font-bold text-stone-900">{p.paymentNumber}</td>
                              <td className="py-2.5 px-3">
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-sans inline-flex w-fit px-1.5 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-700">
                                    {p.method}
                                  </span>
                                  {p.method === 'BANK_TRANSFER' && p.bankTransferRef && (
                                    <span className="text-[10px] text-stone-500 font-mono">
                                      Ref: {p.bankTransferRef}
                                    </span>
                                  )}
                                  {p.method === 'BANK_TRANSFER' && p.status === 'CONFIRMED' && p.bankVerifiedBy && (
                                    <span className="text-[10px] text-emerald-700 font-sans">
                                      Approved by {p.bankVerifiedBy.fullName}
                                      {p.bankVerifiedAt
                                        ? ` · ${new Date(p.bankVerifiedAt).toLocaleString()}`
                                        : ''}
                                    </span>
                                  )}
                                  {p.method === 'CARD' && p.terminalTxnRef && (
                                    <span className="text-[10px] text-stone-500 font-mono">
                                      Slip: {p.terminalTxnRef}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-stone-900">
                                LKR {p.amount.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`font-sans px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    p.status === 'CONFIRMED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : p.status === 'PENDING'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {p.method === 'BANK_TRANSFER' && p.status === 'PENDING'
                                    ? 'PENDING APPROVAL'
                                    : p.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-stone-500 font-sans text-[10px]">
                                {new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="py-2.5 px-3 text-right font-sans">
                                {p.receipt ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedReceipt(p.receipt)}
                                    className="text-xs text-emerald-700 hover:text-emerald-900 font-semibold underline"
                                  >
                                    {p.receipt.receiptNumber}
                                  </button>
                                ) : (
                                  <span className="text-stone-400 text-[10px]">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end px-6 py-3 bg-[#F8F4EC]/60 border-t border-[#E2D6C3]">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-8 text-xs font-semibold border-[#E2D6C3] bg-white text-stone-700 hover:bg-stone-100"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
      </AppModalPortal>

      {/* Official Receipt Dialog */}
      <PaymentReceiptDialog
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </>
  );
};
