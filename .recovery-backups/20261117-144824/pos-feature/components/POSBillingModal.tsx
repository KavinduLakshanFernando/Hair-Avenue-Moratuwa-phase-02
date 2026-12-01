import * as React from 'react';
import {
  X,
  CheckCircle2,
  Receipt,
  User,
  Banknote,
  CreditCard,
  Building2,
  Split,
  AlertTriangle,
  Lock,
  ShieldCheck,
  UploadCloud,
  FileCheck,
  ChevronRight,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePaymentRoutingControllerResolvePaymentConfiguration } from '@/generated/api/payment-routing/payment-routing';
import { useCashDrawerControllerGetCurrentSession } from '@/generated/api/cash-drawer/cash-drawer';
import type {
  CustomerLookupItemDto,
  ResolvedPaymentRoutingResponseDto,
  RoutingBankAccountItemDto,
  RoutingCardTerminalItemDto,
} from '@/generated/api/model';
import type { CartLineItem, POSPaymentDetails } from './POSCart';

interface POSBillingModalProps {
  isOpen: boolean;
  onClose: () => void;
  lines: CartLineItem[];
  selectedCustomer: CustomerLookupItemDto | null;
  isWalkIn: boolean;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  onIssueInvoice: (paymentDetails?: POSPaymentDetails) => void;
  isIssuing: boolean;
}

type PaymentTab = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'MIXED';

export const POSBillingModal: React.FC<POSBillingModalProps> = ({
  isOpen,
  onClose,
  lines,
  selectedCustomer,
  isWalkIn,
  subtotal,
  discountAmount,
  totalAmount,
  onIssueInvoice,
  isIssuing,
}) => {
  const [activeTab, setActiveTab] = React.useState<PaymentTab>('CASH');

  // Multi-section check
  const sectionIds = React.useMemo(() => {
    return Array.from(new Set(lines.map((l) => l.sectionId).filter(Boolean)));
  }, [lines]);

  const isMultiSection = sectionIds.length > 1;
  const primarySectionId = sectionIds[0] || '';

  // 1. Fetch section-specific payment routing (Gents, Ladies, Weddings, or Retail routed to parent)
  const {
    data: routingData,
    isLoading: isRoutingLoading,
    error: routingError,
  } = usePaymentRoutingControllerResolvePaymentConfiguration(
    primarySectionId,
    undefined,
    {
      query: {
        enabled: isOpen && Boolean(primarySectionId) && !isMultiSection,
        staleTime: 30000,
      },
    },
  );

  const resolvedRouting: ResolvedPaymentRoutingResponseDto | undefined =
    (routingData as any)?.data || routingData;

  const eligibleTerminals: RoutingCardTerminalItemDto[] =
    resolvedRouting?.cardTerminals || [];
  const eligibleBankAccounts: RoutingBankAccountItemDto[] =
    resolvedRouting?.bankAccounts || [];

  // 2. Fetch current physical cash drawer session state
  const { data: drawerSessionData } = useCashDrawerControllerGetCurrentSession({
    query: {
      enabled: isOpen,
      staleTime: 10000,
    },
  });

  const drawerSession = (drawerSessionData as any)?.data || drawerSessionData;
  const isCashDrawerOpen = Boolean(
    drawerSession && (drawerSession.status === 'OPEN' || drawerSession.isOpen),
  );

  // Form states - CASH
  const [cashTendered, setCashTendered] = React.useState<string>('');

  // Form states - CARD
  const [cardAmount, setCardAmount] = React.useState<string>('');
  const [selectedTerminalId, setSelectedTerminalId] = React.useState<string>('');
  const [cardSlipRef, setCardSlipRef] = React.useState<string>('');
  const [cardAuthCode, setCardAuthCode] = React.useState<string>('');
  const [cardLast4, setCardLast4] = React.useState<string>('');

  // Form states - BANK TRANSFER
  const [bankAmount, setBankAmount] = React.useState<string>('');
  const [selectedBankAccountId, setSelectedBankAccountId] = React.useState<string>('');
  const [bankTransferRef, setBankTransferRef] = React.useState<string>('');
  const [bankEvidenceFile, setBankEvidenceFile] = React.useState<File | null>(null);
  const [managerApprovalPin, setManagerApprovalPin] = React.useState<string>('');
  const [bankVerifiedAccountChecked, setBankVerifiedAccountChecked] = React.useState<boolean>(false);

  // Form states - MIXED PAYMENT
  const [mixedCashAmount, setMixedCashAmount] = React.useState<string>('');
  const [mixedCashTendered, setMixedCashTendered] = React.useState<string>('');
  const [mixedCardAmount, setMixedCardAmount] = React.useState<string>('');
  const [mixedTerminalId, setMixedTerminalId] = React.useState<string>('');
  const [mixedCardSlipRef, setMixedCardSlipRef] = React.useState<string>('');
  const [mixedBankAmount, setMixedBankAmount] = React.useState<string>('');
  const [mixedBankAccountId, setMixedBankAccountId] = React.useState<string>('');
  const [mixedBankTransferRef, setMixedBankTransferRef] = React.useState<string>('');
  const [mixedEvidenceFile, setMixedEvidenceFile] = React.useState<File | null>(null);
  const [mixedManagerApprovalPin, setMixedManagerApprovalPin] = React.useState<string>('');
  const [mixedBankVerifiedAccountChecked, setMixedBankVerifiedAccountChecked] = React.useState<boolean>(false);

  // Local validation error message
  const [localError, setLocalError] = React.useState<string | null>(null);

  // Initialize and sync amounts whenever modal opens or total changes
  React.useEffect(() => {
    if (!isOpen || totalAmount <= 0) return;

    setLocalError(null);
    const totalStr = totalAmount.toFixed(2);

    // Default full amounts
    setCashTendered(totalStr);
    setCardAmount(totalStr);
    setCardSlipRef('');
    setCardAuthCode('');
    setCardLast4('');

    setBankAmount(totalStr);
    setBankTransferRef('');
    setBankEvidenceFile(null);
    setManagerApprovalPin('');
    setBankVerifiedAccountChecked(false);

    // Default 50/50 split for mixed
    const half = (totalAmount / 2).toFixed(2);
    const remainingHalf = (totalAmount - parseFloat(half)).toFixed(2);
    setMixedCashAmount(half);
    setMixedCashTendered(half);
    setMixedCardAmount(remainingHalf);
    setMixedCardSlipRef('');
    setMixedBankAmount('0.00');
    setMixedBankTransferRef('');
    setMixedEvidenceFile(null);
    setMixedManagerApprovalPin('');
    setMixedBankVerifiedAccountChecked(false);
  }, [isOpen, totalAmount]);

  // Pre-select default terminal and bank account from resolved routing
  React.useEffect(() => {
    if (!resolvedRouting) return;

    const defaultTerm =
      resolvedRouting.defaultCardTerminal?.id ||
      resolvedRouting.cardTerminals?.[0]?.id;
    if (defaultTerm) {
      if (!selectedTerminalId) setSelectedTerminalId(defaultTerm);
      if (!mixedTerminalId) setMixedTerminalId(defaultTerm);
    }

    const defaultBank =
      resolvedRouting.defaultBankAccount?.id ||
      resolvedRouting.bankAccounts?.[0]?.id;
    if (defaultBank) {
      if (!selectedBankAccountId) setSelectedBankAccountId(defaultBank);
      if (!mixedBankAccountId) setMixedBankAccountId(defaultBank);
    }
  }, [resolvedRouting]);

  if (!isOpen) return null;

  // Numerical calculations
  // 1. CASH
  const cashTenderedNum = parseFloat(cashTendered) || 0;
  const cashChange = Math.max(0, cashTenderedNum - totalAmount);

  // 2. CARD
  const cardAmountNum = parseFloat(cardAmount) || 0;

  // 3. BANK TRANSFER
  const bankAmountNum = parseFloat(bankAmount) || 0;

  // 4. MIXED
  const mixedCashNum = parseFloat(mixedCashAmount) || 0;
  const mixedCardNum = parseFloat(mixedCardAmount) || 0;
  const mixedBankNum = parseFloat(mixedBankAmount) || 0;
  const mixedTenderedNum = parseFloat(mixedCashTendered) || 0;
  const mixedCashChange = Math.max(0, mixedTenderedNum - mixedCashNum);
  const mixedTotalAllocated = mixedCashNum + mixedCardNum + mixedBankNum;
  const mixedRemainingBalance = Math.round((totalAmount - mixedTotalAllocated) * 100) / 100;

  // Quick preset buttons for Cash Tender
  const handleQuickCash = (amount: number) => {
    setCashTendered(amount.toFixed(2));
  };

  // Submit Handler
  const handleConfirm = () => {
    setLocalError(null);

    // Mixed-section block invariant (TBD-004 / D-015)
    if (isMultiSection) {
      setLocalError(
        'Settlement blocked: This bill spans multiple salon sections (e.g. Gents + Ladies). Services must be billed under a single section.',
      );
      return;
    }

    if (activeTab === 'CASH') {
      if (!isCashDrawerOpen) {
        setLocalError(
          'Physical cash drawer is currently CLOSED. Please open a cash drawer session before accepting cash payments.',
        );
        return;
      }
      if (cashTenderedNum < totalAmount) {
        setLocalError(
          `Cash tendered (LKR ${cashTenderedNum.toFixed(2)}) is less than total amount due (LKR ${totalAmount.toFixed(2)}).`,
        );
        return;
      }

      onIssueInvoice({
        method: 'CASH',
        totalAmount,
        cashReceived: cashTenderedNum,
        cashChange,
      });
    } else if (activeTab === 'CARD') {
      if (cardAmountNum <= 0) {
        setLocalError('Card payment amount must be greater than zero.');
        return;
      }
      if (!selectedTerminalId) {
        setLocalError('Please select a section-assigned card terminal.');
        return;
      }
      if (!cardSlipRef.trim()) {
        setLocalError('Physical card terminal transaction reference / slip # is required.');
        return;
      }

      onIssueInvoice({
        method: 'CARD',
        totalAmount: cardAmountNum,
        terminalId: selectedTerminalId,
        terminalSlipRef: cardSlipRef.trim(),
        cardAuthCode: cardAuthCode.trim() || undefined,
        cardLast4: cardLast4.trim() || undefined,
      });
    } else if (activeTab === 'BANK_TRANSFER') {
      if (bankAmountNum <= 0) {
        setLocalError('Bank transfer amount must be greater than zero.');
        return;
      }
      if (!selectedBankAccountId) {
        setLocalError('Please select the section destination bank account.');
        return;
      }
      if (!bankTransferRef.trim()) {
        setLocalError('Customer bank transfer reference is required.');
        return;
      }
      if (managerApprovalPin.trim()) {
        if (!/^\d{4,8}$/.test(managerApprovalPin.trim())) {
          setLocalError('Manager approval PIN must be 4 to 8 digits.');
          return;
        }
        if (!bankVerifiedAccountChecked) {
          setLocalError('Manager must attest to independent bank account verification.');
          return;
        }
      }

      onIssueInvoice({
        method: 'BANK_TRANSFER',
        totalAmount: bankAmountNum,
        bankAccountId: selectedBankAccountId,
        bankTransferRef: bankTransferRef.trim(),
        bankEvidenceFile: bankEvidenceFile || undefined,
        managerApprovalPin: managerApprovalPin.trim() || undefined,
        bankVerifiedAccountChecked,
      });
    } else if (activeTab === 'MIXED') {
      if (mixedTotalAllocated <= 0) {
        setLocalError('At least one payment method amount must be greater than zero.');
        return;
      }

      if (Math.abs(mixedRemainingBalance) > 0.01) {
        setLocalError(
          `Allocated mixed payments (LKR ${mixedTotalAllocated.toFixed(2)}) must exactly equal the total due (LKR ${totalAmount.toFixed(2)}). Remaining: LKR ${mixedRemainingBalance.toFixed(2)}`,
        );
        return;
      }

      // Validate Cash component
      if (mixedCashNum > 0) {
        if (!isCashDrawerOpen) {
          setLocalError('Cash portion requires an open cash drawer session.');
          return;
        }
        if (mixedTenderedNum < mixedCashNum) {
          setLocalError('Cash tendered cannot be less than the cash portion amount.');
          return;
        }
      }

      // Validate Card component
      if (mixedCardNum > 0) {
        if (!mixedTerminalId) {
          setLocalError('Please select a card terminal for the card portion.');
          return;
        }
        if (!mixedCardSlipRef.trim()) {
          setLocalError('Card slip reference is required for the card portion.');
          return;
        }
      }

      // Validate Bank Transfer component
      if (mixedBankNum > 0) {
        if (!mixedBankAccountId) {
          setLocalError('Please select a bank account for the bank transfer portion.');
          return;
        }
        if (!mixedBankTransferRef.trim()) {
          setLocalError('Bank transfer reference is required for the bank portion.');
          return;
        }
        if (mixedManagerApprovalPin.trim()) {
          if (!/^\d{4,8}$/.test(mixedManagerApprovalPin.trim())) {
            setLocalError('Manager approval PIN must be 4 to 8 digits.');
            return;
          }
          if (!mixedBankVerifiedAccountChecked) {
            setLocalError('Manager must attest to independent bank account verification.');
            return;
          }
        }
      }

      onIssueInvoice({
        method: 'MIXED',
        totalAmount,
        splitCashAmount: mixedCashNum,
        splitCashReceived: mixedTenderedNum,
        splitCashChange: mixedCashChange,
        splitCardAmount: mixedCardNum,
        terminalId: mixedCardNum > 0 ? mixedTerminalId : undefined,
        terminalSlipRef: mixedCardNum > 0 ? mixedCardSlipRef.trim() : undefined,
        bankAmount: mixedBankNum,
        bankAccountId: mixedBankNum > 0 ? mixedBankAccountId : undefined,
        bankTransferRef: mixedBankNum > 0 ? mixedBankTransferRef.trim() : undefined,
        bankEvidenceFile: mixedEvidenceFile || undefined,
        managerApprovalPin: mixedManagerApprovalPin.trim() || undefined,
        bankVerifiedAccountChecked: mixedBankVerifiedAccountChecked,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-billing-title"
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-[#FFFCFE] border border-[#EBDDE8] shadow-2xl overflow-hidden font-sans"
      >
        {/* Modal Top Header */}
        <header className="shrink-0 px-5 py-3.5 bg-gradient-to-r from-[#3D1432] via-[#5C1B42] to-[#70204F] text-white flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-amber-200 border border-white/15">
              <Receipt size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="pos-billing-title" className="text-base font-extrabold tracking-tight">
                  Checkout & Payment Settlement
                </h2>
                {resolvedRouting?.effectiveSection && (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
                    {resolvedRouting.effectiveSection.name}
                    {resolvedRouting.isRouted && ' (Retail Parent)'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-pink-100/80">
                1366×768 Touch-optimized POS billing • {lines.length} service line(s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/15 text-pink-200 hover:text-white transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        {/* Modal Body: Split view optimized for 1366x768 */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,38%)_minmax(0,62%)] divide-y md:divide-y-0 md:divide-x divide-[#EBDDE8] overflow-hidden">
          {/* LEFT SIDE: Order Summary & Client Attribution */}
          <div className="flex flex-col h-full min-h-0 bg-[#FAF7F9]/70 overflow-hidden">
            <div className="p-4 space-y-3 flex-1 overflow-y-auto">
              {/* Customer Box */}
              <div className="rounded-2xl border border-[#EBDDE8] bg-white p-3 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                  Customer Details
                </p>
                {isWalkIn ? (
                  <div className="flex items-center gap-2 text-sm font-bold text-[#281B2A]">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Walk-in Client (Anonymous)</span>
                  </div>
                ) : selectedCustomer ? (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#281B2A]">
                      <User size={14} className="text-[#70204F]" />
                      <span>{selectedCustomer.fullName}</span>
                    </div>
                    <p className="text-xs text-[#85778A] font-mono pl-5">
                      {selectedCustomer.mobileNumber}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-amber-700">No customer assigned</p>
                )}
              </div>

              {/* Service Line Items */}
              <div className="rounded-2xl border border-[#EBDDE8] bg-white overflow-hidden shadow-2xs">
                <div className="px-3 py-2 bg-[#F6EAF2]/50 border-b border-[#EBDDE8] text-[10px] font-bold uppercase tracking-wider text-[#70204F]">
                  Service Lines & Stylists
                </div>
                <div className="divide-y divide-[#EBDDE8]/70 max-h-48 overflow-y-auto">
                  {lines.map((l) => (
                    <div key={l.id} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-[#281B2A] truncate">{l.serviceName}</p>
                        <p className="text-[10px] text-[#85778A] truncate">
                          Stylist: <span className="font-semibold text-[#70204F]">{l.performerName || 'Unassigned'}</span> • Qty {l.quantity}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#281B2A] shrink-0">
                        LKR {(l.unitPrice * l.quantity).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pricing Totals Box */}
              <div className="p-3.5 rounded-2xl border border-[#EBDDE8] bg-white space-y-1.5 text-xs shadow-2xs">
                <div className="flex justify-between text-[#85778A]">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold text-[#281B2A]">
                    LKR {subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount Applied</span>
                    <span className="font-mono">
                      - LKR {discountAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-[#EBDDE8]">
                  <span className="text-xs font-black uppercase text-[#281B2A]">Total Payment Due</span>
                  <span className="text-lg font-black font-mono text-[#70204F]">
                    LKR {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Drawer Status Banner */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs ${
                  isCashDrawerOpen
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <div
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isCashDrawerOpen ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span className="text-[11px] leading-tight">
                  {isCashDrawerOpen
                    ? `Physical Cash Drawer: OPEN (Session active)`
                    : `Physical Cash Drawer: CLOSED (Cash tender requires open drawer)`}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: 4 Payment Methods & Controls */}
          <div className="flex flex-col h-full min-h-0 bg-white overflow-hidden">
            {/* 4 Tabs Bar */}
            <div className="shrink-0 p-3 bg-white border-b border-[#EBDDE8]">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'CASH', label: 'Cash', icon: Banknote },
                  { id: 'CARD', label: 'Card', icon: CreditCard },
                  { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: Building2 },
                  { id: 'MIXED', label: 'Mixed', icon: Split },
                ].map((t) => {
                  const Icon = t.icon;
                  const isSel = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(t.id as PaymentTab);
                        setLocalError(null);
                      }}
                      className={`h-12 px-2 flex flex-col items-center justify-center rounded-2xl text-xs font-extrabold transition-all border ${
                        isSel
                          ? 'bg-[#70204F] text-white border-[#70204F] shadow-sm'
                          : 'bg-white text-[#281B2A] border-[#EBDDE8] hover:bg-[#F6EAF2]/60'
                      }`}
                    >
                      <Icon size={16} className={isSel ? 'text-amber-200' : 'text-[#70204F]'} />
                      <span className="mt-0.5 leading-tight">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Specific Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Mixed Section Warning */}
              {isMultiSection && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                  <Lock size={16} className="text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Multi-Section Settlement Blocked (TBD-004)</span>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      This bill contains services from multiple sections. Business rules require invoices to be settled per section. Please adjust your cart.
                    </p>
                  </div>
                </div>
              )}

              {/* Local Validation Error Banner */}
              {localError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertTriangle size={15} className="text-rose-600 shrink-0" />
                  <span>{localError}</span>
                </div>
              )}

              {/* TAB 1: CASH */}
              {activeTab === 'CASH' && (
                <div className="space-y-4 animate-in fade-in-50 duration-150">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Amount to Pay (LKR)
                      </label>
                      <input
                        type="text"
                        disabled
                        value={totalAmount.toFixed(2)}
                        className="w-full h-11 px-3 bg-[#FAF7F9] border border-[#EBDDE8] rounded-xl font-mono text-sm font-bold text-[#281B2A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Cash Tendered (Received)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F] rounded-xl font-mono text-base font-extrabold text-[#70204F]"
                        placeholder="0.00"
                        autoFocus
                      />
                    </div>
                  </div>

                  {/* Quick Preset Cash Buttons */}
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#85778A] block mb-1.5">
                      Quick Cash Presets (LKR)
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[totalAmount, 500, 1000, 2000, 5000].map((amt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleQuickCash(amt)}
                          className="h-9 rounded-xl border border-[#EBDDE8] bg-[#FAF7F9] hover:bg-[#F6EAF2] text-xs font-mono font-bold text-[#281B2A] transition-colors"
                        >
                          {amt === totalAmount ? 'Exact' : amt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Change Output Card */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                        Change Returned to Customer
                      </span>
                      <p className="text-[11px] text-emerald-700/80">
                        Will be tracked in physical cash drawer audit
                      </p>
                    </div>
                    <span className="text-xl font-black font-mono text-emerald-800">
                      LKR {cashChange.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 2: CARD */}
              {activeTab === 'CARD' && (
                <div className="space-y-4 animate-in fade-in-50 duration-150">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Card Charge Amount (LKR)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={cardAmount}
                        onChange={(e) => setCardAmount(e.target.value)}
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm font-bold text-[#281B2A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Section Card Terminal *
                      </label>
                      <select
                        value={selectedTerminalId}
                        onChange={(e) => setSelectedTerminalId(e.target.value)}
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl text-xs font-semibold text-[#281B2A]"
                      >
                        <option value="">Select physical terminal</option>
                        {eligibleTerminals.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.terminalName} ({t.terminalCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Terminal Slip TXN Ref *
                      </label>
                      <input
                        type="text"
                        value={cardSlipRef}
                        onChange={(e) => setCardSlipRef(e.target.value)}
                        placeholder="Trace / Transaction Slip Ref"
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm font-semibold text-[#281B2A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Card Last 4 (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 4321"
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm text-center"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#FAF7F9] border border-[#EBDDE8] text-[11px] text-[#85778A] flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#70204F] shrink-0" />
                    <span>
                      Card payments route to the section's bank account directly. Zero cash drawer impact.
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 3: BANK TRANSFER */}
              {activeTab === 'BANK_TRANSFER' && (
                <div className="space-y-3.5 animate-in fade-in-50 duration-150">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Transfer Amount (LKR)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={bankAmount}
                        onChange={(e) => setBankAmount(e.target.value)}
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm font-bold text-[#281B2A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Section Bank Account *
                      </label>
                      <select
                        value={selectedBankAccountId}
                        onChange={(e) => setSelectedBankAccountId(e.target.value)}
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl text-xs font-semibold text-[#281B2A]"
                      >
                        <option value="">Select destination bank</option>
                        {eligibleBankAccounts.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.bankName} — {b.accountAlias} ({b.accountNumberMasked})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Customer Bank Reference / Slip # *
                      </label>
                      <input
                        type="text"
                        value={bankTransferRef}
                        onChange={(e) => setBankTransferRef(e.target.value)}
                        placeholder="Ref / Transaction ID"
                        className="w-full h-11 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm font-semibold text-[#281B2A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#85778A] mb-1">
                        Upload Slip Evidence (Optional)
                      </label>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,application/pdf"
                        onChange={(e) => setBankEvidenceFile(e.target.files?.[0] || null)}
                        className="w-full h-11 px-2.5 py-2 bg-white border border-[#EBDDE8] rounded-xl text-xs text-[#85778A] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#F6EAF2] file:text-[#70204F]"
                      />
                    </div>
                  </div>

                  {/* Manager Approval PIN & Attestation section */}
                  <div className="p-3.5 rounded-2xl bg-[#FFF9F3] border border-[#F3E2D0] space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#8A4F1D]">
                      <Lock size={14} />
                      <span>Manager Verification & Private PIN (Optional at POS)</span>
                    </div>
                    <p className="text-[11px] text-[#8A4F1D]/80 leading-relaxed">
                      If an authorized Manager is present, enter their private PIN and attest bank verification now to confirm payment immediately. Otherwise, leaving it blank records the transfer in <strong>PENDING</strong> verification status.
                    </p>

                    <div className="grid grid-cols-2 gap-3 items-center">
                      <div>
                        <input
                          type="password"
                          maxLength={8}
                          value={managerApprovalPin}
                          onChange={(e) => setManagerApprovalPin(e.target.value)}
                          placeholder="Manager PIN (4-8 digits)"
                          className="w-full h-10 px-3 bg-white border border-[#F3E2D0] rounded-xl font-mono text-sm tracking-widest text-[#281B2A]"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-[#8A4F1D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bankVerifiedAccountChecked}
                          onChange={(e) => setBankVerifiedAccountChecked(e.target.checked)}
                          className="w-4 h-4 rounded text-[#70204F] border-[#F3E2D0]"
                        />
                        <span className="text-[11px] font-semibold">
                          Attested verified in bank portal
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: MIXED (SPLIT TENDER: CASH + CARD + BANK) */}
              {activeTab === 'MIXED' && (
                <div className="space-y-4 animate-in fade-in-50 duration-150">
                  {/* Allocation Status Card */}
                  <div
                    className={`p-3 rounded-2xl border flex items-center justify-between text-xs ${
                      Math.abs(mixedRemainingBalance) <= 0.01
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <div>
                      <span className="font-bold">
                        Allocated: LKR {mixedTotalAllocated.toFixed(2)} of {totalAmount.toFixed(2)}
                      </span>
                      <p className="text-[11px]">
                        {Math.abs(mixedRemainingBalance) <= 0.01
                          ? 'All payments balanced exactly 100%'
                          : `Remaining balance to assign: LKR ${mixedRemainingBalance.toFixed(2)}`}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-extrabold">
                      {Math.abs(mixedRemainingBalance) <= 0.01
                        ? 'BALANCED'
                        : `LKR ${mixedRemainingBalance.toFixed(2)}`}
                    </span>
                  </div>

                  {/* 1. Cash Component */}
                  <div className="p-3 rounded-2xl bg-[#FAF7F9] border border-[#EBDDE8] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#70204F]">
                      <span className="flex items-center gap-1.5">
                        <Banknote size={15} />
                        <span>1. Cash Portion</span>
                      </span>
                      {mixedCashNum > 0 && (
                        <span className="text-[11px] text-emerald-700 font-mono">
                          Change: LKR {mixedCashChange.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Cash Amount (LKR)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={mixedCashAmount}
                          onChange={(e) => setMixedCashAmount(e.target.value)}
                          className="w-full h-10 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Cash Tendered (Received)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={mixedCashTendered}
                          onChange={(e) => setMixedCashTendered(e.target.value)}
                          className="w-full h-10 px-3 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Card Component */}
                  <div className="p-3 rounded-2xl bg-[#FAF7F9] border border-[#EBDDE8] space-y-2.5">
                    <div className="text-xs font-bold text-[#70204F] flex items-center gap-1.5">
                      <CreditCard size={15} />
                      <span>2. Card Portion</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Card Amount (LKR)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={mixedCardAmount}
                          onChange={(e) => setMixedCardAmount(e.target.value)}
                          className="w-full h-10 px-2.5 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Card Terminal
                        </label>
                        <select
                          value={mixedTerminalId}
                          onChange={(e) => setMixedTerminalId(e.target.value)}
                          className="w-full h-10 px-2 bg-white border border-[#EBDDE8] rounded-xl text-xs"
                        >
                          <option value="">Select terminal</option>
                          {eligibleTerminals.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.terminalName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Terminal Slip Ref *
                        </label>
                        <input
                          type="text"
                          value={mixedCardSlipRef}
                          onChange={(e) => setMixedCardSlipRef(e.target.value)}
                          placeholder="Slip TXN #"
                          className="w-full h-10 px-2.5 bg-white border border-[#EBDDE8] rounded-xl font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3. Bank Transfer Component */}
                  <div className="p-3 rounded-2xl bg-[#FAF7F9] border border-[#EBDDE8] space-y-2.5">
                    <div className="text-xs font-bold text-[#70204F] flex items-center gap-1.5">
                      <Building2 size={15} />
                      <span>3. Bank Transfer Portion</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Bank Amount (LKR)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={mixedBankAmount}
                          onChange={(e) => setMixedBankAmount(e.target.value)}
                          className="w-full h-10 px-2.5 bg-white border border-[#EBDDE8] rounded-xl font-mono text-sm"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Destination Bank
                        </label>
                        <select
                          value={mixedBankAccountId}
                          onChange={(e) => setMixedBankAccountId(e.target.value)}
                          className="w-full h-10 px-2 bg-white border border-[#EBDDE8] rounded-xl text-xs"
                        >
                          <option value="">Select bank</option>
                          {eligibleBankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.bankName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#85778A] uppercase block mb-1">
                          Transfer Ref
                        </label>
                        <input
                          type="text"
                          value={mixedBankTransferRef}
                          onChange={(e) => setMixedBankTransferRef(e.target.value)}
                          placeholder="Bank deposit ref"
                          className="w-full h-10 px-2.5 bg-white border border-[#EBDDE8] rounded-xl font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Modal Actions */}
            <footer className="shrink-0 p-3.5 border-t border-[#EBDDE8] bg-white flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isIssuing}
                className="flex-1 h-12 rounded-xl text-sm font-bold border-[#EBDDE8] text-[#281B2A] hover:bg-[#F6EAF2]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={isIssuing || isMultiSection}
                className="flex-[2] h-12 rounded-xl text-sm font-extrabold bg-[#70204F] hover:bg-[#4B173C] text-white shadow-md gap-2"
              >
                <CheckCircle2 size={18} />
                <span>
                  {isIssuing
                    ? 'Processing Settlement…'
                    : `Confirm & Settle LKR ${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                </span>
              </Button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
};
