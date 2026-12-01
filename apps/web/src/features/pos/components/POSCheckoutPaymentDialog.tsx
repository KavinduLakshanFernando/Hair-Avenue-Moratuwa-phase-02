import * as React from 'react';
import {
  X,
  CheckCircle2,
  Ticket,
  User,
  AlertTriangle,
  Banknote,
  CreditCard,
  Building2,
  Layers,
  RefreshCw,
  Calendar,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useCardTerminalsControllerFindAll } from '@/generated/api/card-terminals/card-terminals';
import { useBankAccountsControllerFindAll } from '@/generated/api/bank-accounts/bank-accounts';
import { useCashDrawerControllerGetCurrentSession } from '@/generated/api/cash-drawer/cash-drawer';
import { useVouchersControllerValidateVoucher } from '@/generated/api/vouchers-gift-cards/vouchers-gift-cards';
import type {
  CustomerLookupItemDto,
  VoucherResponseDto,
  CardTerminalResponseDto,
  BankAccountResponseDto,
} from '@/generated/api/model';
import type { CartLineItem, POSPaymentDetails } from './POSCart';
import { isRetailLine, isServiceLine } from '../utils/posEmployeeAssignment';
import {
  autoBalanceMixedSplit,
  parseMoney,
  splitAllocationsMatchTotal,
  type MixedPaymentMethod,
} from '../utils/posSplitTender';

interface POSCheckoutPaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  subtotal: number;
  discountAmount: number;
  isIssuing: boolean;
  onConfirm: (details: POSPaymentDetails) => void;
  lines: CartLineItem[];
  selectedCustomer: CustomerLookupItemDto | null;
  initialVoucherCode?: string;
}

function formatLkr(amount: number): string {
  return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function getTerminalDisplayLabel(t: CardTerminalResponseDto, currentSectionId?: string): string {
  const name = t.terminalName || '';
  const code = t.terminalCode || '';
  const provider = t.provider || '';

  let label = '';
  if (name && code && name !== code) {
    label = `${name} (${code})`;
  } else {
    label = name || code || (typeof t.serialNumber === 'string' && t.serialNumber ? `Terminal #${t.serialNumber}` : 'Terminal');
  }

  if (provider) {
    label += ` — ${provider}`;
  }

  if (currentSectionId && t.assignedSections?.some((s) => s.id === currentSectionId && s.isDefault)) {
    label += ' [Section Default]';
  } else if (currentSectionId && t.assignedSections?.some((s) => s.id === currentSectionId)) {
    label += ' [Section Assigned]';
  }

  return label;
}

export function getBankAccountDisplayLabel(b: BankAccountResponseDto, currentSectionId?: string): string {
  const alias = b.accountAlias || '';
  const bankName = b.bankName || '';
  const masked = b.accountNumberMasked || '';

  let label = '';
  if (alias && bankName) {
    label = `${alias} — ${bankName}`;
  } else {
    label = alias || bankName || 'Bank Account';
  }

  if (masked) {
    label += ` (${masked})`;
  }

  if (currentSectionId && b.assignedSections?.some((s) => s.id === currentSectionId && s.isDefault)) {
    label += ' [Section Default]';
  } else if (currentSectionId && b.assignedSections?.some((s) => s.id === currentSectionId)) {
    label += ' [Section Assigned]';
  }

  return label;
}

export interface AppliedVoucherItem {
  voucher: VoucherResponseDto;
  deduction: number;
}

function SplitFooterChip({
  icon: Icon,
  label,
  amount,
  accent,
}: {
  icon: LucideIcon;
  label: string;
  amount: number;
  accent?: boolean;
}) {
  return (
    <div
      className={`flex min-w-[120px] flex-col rounded-xl border bg-white px-3 py-2 shadow-xs ${
        accent ? 'border-[#70204F]/40 ring-1 ring-[#70204F]/15' : 'border-[#E5E7EB]'
      }`}
    >
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
        <Icon size={12} className={accent ? 'text-[#70204F]' : 'text-[#9CA3AF]'} />
        {label}
      </div>
      <p className={`font-mono text-sm font-extrabold ${accent ? 'text-[#70204F]' : 'text-[#111827]'}`}>
        LKR {formatLkr(amount)}
      </p>
    </div>
  );
}

function MixedAmountField({
  id,
  label,
  value,
  onChange,
  max,
  readOnly,
}: {
  id: string;
  label: string;
  value: string;
  onChange?: (v: string) => void;
  max?: number;
  readOnly?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-[#374151]">
        {label}
      </label>
      <input
        id={id}
        type="number"
        step="0.01"
        min={0}
        max={max}
        readOnly={readOnly}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={`w-full rounded-xl border border-[#E5E7EB] px-3 py-3 font-mono text-lg font-extrabold text-[#111827] shadow-xs focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 ${
          readOnly ? 'cursor-not-allowed bg-[#F9FAFB]' : 'bg-white'
        }`}
      />
    </div>
  );
}

export const POSCheckoutPaymentDialog: React.FC<POSCheckoutPaymentDialogProps> = ({
  isOpen,
  onClose,
  totalAmount,
  subtotal,
  discountAmount,
  isIssuing,
  onConfirm,
  lines,
  selectedCustomer,
  initialVoucherCode,
}) => {
  const [paymentMethod, setPaymentMethod] = React.useState<'CASH' | 'CARD' | 'SPLIT' | 'BANK_TRANSFER'>('CASH');
  const [selectedTerminalId, setSelectedTerminalId] = React.useState('');
  const [cardSlipRef] = React.useState('');
  const [splitCashAmount, setSplitCashAmount] = React.useState('');
  const [splitCardAmount, setSplitCardAmount] = React.useState('');
  const [splitBankAmount, setSplitBankAmount] = React.useState('');
  const [splitCardSlipRef, setSplitCardSlipRef] = React.useState('');
  const [splitBankTransferRef, setSplitBankTransferRef] = React.useState('');
  const [splitTerminalId, setSplitTerminalId] = React.useState('');
  const [splitBankAccountId, setSplitBankAccountId] = React.useState('');

  // Mixed Tender: Selected methods (allows selecting 2 or 3: 'CASH' | 'CARD' | 'BANK_TRANSFER')
  const [mixedMethods, setMixedMethods] = React.useState<Array<'CASH' | 'CARD' | 'BANK_TRANSFER'>>([
    'CASH',
    'CARD',
  ]);
  const [selectedBankAccountId, setSelectedBankAccountId] = React.useState('');
  const [bankTransferRef] = React.useState('');

  // Voucher redemption state (multiple vouchers supported)
  const [voucherCode, setVoucherCode] = React.useState('');
  const [appliedVouchers, setAppliedVouchers] = React.useState<AppliedVoucherItem[]>([]);
  const voucherDeduction = appliedVouchers.reduce((sum, v) => sum + v.deduction, 0);
  const [voucherError, setVoucherError] = React.useState<string | null>(null);
  const [isValidatingVoucher, setIsValidatingVoucher] = React.useState(false);

  const validateVoucherMutation = useVouchersControllerValidateVoucher();

  const effectiveTotalAmount = Math.max(0, totalAmount - voucherDeduction);

  const { data: drawerRaw } = useCashDrawerControllerGetCurrentSession({
    query: { enabled: isOpen, staleTime: 8000 },
  });
  const drawerData =
    (drawerRaw as { data?: { hasActiveSession?: boolean } })?.data ?? (drawerRaw as { hasActiveSession?: boolean });
  const drawerOpen = Boolean(drawerData?.hasActiveSession);

  const { data: terminalsData } = useCardTerminalsControllerFindAll(
    { isActive: true, limit: 100 },
    { query: { enabled: isOpen } },
  );
  const { data: bankAccountsData } = useBankAccountsControllerFindAll(
    { isActive: true, limit: 100 },
    { query: { enabled: isOpen } },
  );

  const terminals = React.useMemo(() => {
    if (!terminalsData) return [];
    if (Array.isArray(terminalsData)) return terminalsData as CardTerminalResponseDto[];
    const raw = terminalsData as { items?: CardTerminalResponseDto[]; data?: CardTerminalResponseDto[] };
    return (raw.data || raw.items || []) as CardTerminalResponseDto[];
  }, [terminalsData]);

  const bankAccounts = React.useMemo(() => {
    if (!bankAccountsData) return [];
    if (Array.isArray(bankAccountsData)) return bankAccountsData as BankAccountResponseDto[];
    const raw = bankAccountsData as { items?: BankAccountResponseDto[]; data?: BankAccountResponseDto[] };
    return (raw.data || raw.items || []) as BankAccountResponseDto[];
  }, [bankAccountsData]);

  const serviceLines = React.useMemo(() => lines.filter(isServiceLine), [lines]);
  const retailLines = React.useMemo(() => lines.filter(isRetailLine), [lines]);
  const billableLines = lines;
  const primarySectionId = serviceLines[0]?.sectionId;
  const sectionLabel = React.useMemo(() => {
    const codes = Array.from(new Set(serviceLines.map((l) => l.sectionCode).filter(Boolean)));
    if (codes.length === 1) {
      const c = codes[0]!;
      return c.charAt(0) + c.slice(1).toLowerCase();
    }
    if (codes.length > 1) return 'Mixed sections';
    if (retailLines.length > 0 && serviceLines.length === 0) return 'Retail';
    return 'Salon';
  }, [serviceLines, retailLines]);

  const checkoutTimestamp = React.useMemo(() => {
    if (!isOpen) return '';
    const d = new Date();
    const date = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${date} · ${time}`;
  }, [isOpen]);

  // Sort terminals so those assigned to the current invoice section (and defaults) appear first
  const sortedTerminals = React.useMemo(() => {
    if (!primarySectionId) return terminals;
    return [...terminals].sort((a, b) => {
      const aScore = a.assignedSections?.some((s) => s.id === primarySectionId && s.isDefault)
        ? 2
        : a.assignedSections?.some((s) => s.id === primarySectionId)
          ? 1
          : 0;
      const bScore = b.assignedSections?.some((s) => s.id === primarySectionId && s.isDefault)
        ? 2
        : b.assignedSections?.some((s) => s.id === primarySectionId)
          ? 1
          : 0;
      return bScore - aScore;
    });
  }, [terminals, primarySectionId]);

  // Sort bank accounts so those assigned to current invoice section appear first
  const sortedBankAccounts = React.useMemo(() => {
    if (!primarySectionId) return bankAccounts;
    return [...bankAccounts].sort((a, b) => {
      const aScore = a.assignedSections?.some((s) => s.id === primarySectionId && s.isDefault)
        ? 2
        : a.assignedSections?.some((s) => s.id === primarySectionId)
          ? 1
          : 0;
      const bScore = b.assignedSections?.some((s) => s.id === primarySectionId && s.isDefault)
        ? 2
        : b.assignedSections?.some((s) => s.id === primarySectionId)
          ? 1
          : 0;
      return bScore - aScore;
    });
  }, [bankAccounts, primarySectionId]);

  // Auto-select preferred terminal and bank account when available
  React.useEffect(() => {
    if (sortedTerminals.length > 0) {
      if (!selectedTerminalId || !sortedTerminals.some((t) => t.id === selectedTerminalId)) {
        setSelectedTerminalId(sortedTerminals[0].id);
      }
      if (!splitTerminalId || !sortedTerminals.some((t) => t.id === splitTerminalId)) {
        setSplitTerminalId(sortedTerminals[0].id);
      }
    } else {
      setSelectedTerminalId('');
      setSplitTerminalId('');
    }
  }, [sortedTerminals, selectedTerminalId, splitTerminalId]);

  React.useEffect(() => {
    if (sortedBankAccounts.length > 0) {
      if (!selectedBankAccountId || !sortedBankAccounts.some((b) => b.id === selectedBankAccountId)) {
        setSelectedBankAccountId(sortedBankAccounts[0].id);
      }
      if (!splitBankAccountId || !sortedBankAccounts.some((b) => b.id === splitBankAccountId)) {
        setSplitBankAccountId(sortedBankAccounts[0].id);
      }
    } else {
      setSelectedBankAccountId('');
      setSplitBankAccountId('');
    }
  }, [sortedBankAccounts, selectedBankAccountId, splitBankAccountId]);

  // Initialize split amounts whenever effectiveTotalAmount or isOpen changes
  React.useEffect(() => {
    if (isOpen) {
      const totalStr = effectiveTotalAmount.toFixed(2);
      setSplitCashAmount(totalStr);
      setSplitCardAmount('0.00');
      setSplitBankAmount('0.00');
      setSplitCardSlipRef('');
      setSplitBankTransferRef('');
    }
  }, [isOpen, effectiveTotalAmount]);

  const splitCashPortion = mixedMethods.includes('CASH') ? parseMoney(splitCashAmount) : 0;
  const splitCardPortion = mixedMethods.includes('CARD') ? parseMoney(splitCardAmount) : 0;
  const splitBankPortion = mixedMethods.includes('BANK_TRANSFER') ? parseMoney(splitBankAmount) : 0;

  const totalAllocated = splitCashPortion + splitCardPortion + splitBankPortion;
  const splitFullyAllocated = splitAllocationsMatchTotal(effectiveTotalAmount, splitCashPortion, splitCardPortion, splitBankPortion);
  const remainingToAllocate = Math.max(0, effectiveTotalAmount - totalAllocated);

  const splitAllocatedPct =
    effectiveTotalAmount > 0 ? Math.min(100, (totalAllocated / effectiveTotalAmount) * 100) : 0;

  const needsOpenDrawer = effectiveTotalAmount > 0 && (paymentMethod === 'CASH' || (paymentMethod === 'SPLIT' && splitCashPortion > 0));
  const cashDrawerBlocked = needsOpenDrawer && !drawerOpen;

  const splitBlockedReason = React.useMemo(() => {
    if (paymentMethod !== 'SPLIT' || effectiveTotalAmount === 0) return null;
    if (mixedMethods.length < 2) {
      return 'Please select at least 2 payment methods for a mixed payment.';
    }
    if (!splitFullyAllocated) {
      return `Sum of selected methods (LKR ${formatLkr(totalAllocated)}) must equal remaining invoice total LKR ${formatLkr(effectiveTotalAmount)}.`;
    }
    if (mixedMethods.includes('CARD') && splitCardPortion > 0) {
      if (!splitTerminalId) return 'Select a card terminal for the card portion.';
    }
    if (mixedMethods.includes('BANK_TRANSFER') && splitBankPortion > 0) {
      if (!splitBankAccountId) return 'Select a destination bank account for the bank transfer portion.';
    }
    return null;
  }, [
    paymentMethod,
    effectiveTotalAmount,
    mixedMethods,
    splitFullyAllocated,
    totalAllocated,
    splitCardPortion,
    splitTerminalId,
    splitCardSlipRef,
    splitBankPortion,
    splitBankAccountId,
    splitBankTransferRef,
    splitCashPortion,
  ]);

  const cardBlockedReason = React.useMemo(() => {
    if (paymentMethod !== 'CARD' || effectiveTotalAmount === 0) return null;
    if (terminals.length === 0) {
      return 'No active card terminals configured. Please configure an active terminal in Banking settings.';
    }
    if (!selectedTerminalId) {
      return 'Please select a card terminal.';
    }
    return null;
  }, [paymentMethod, effectiveTotalAmount, terminals.length, selectedTerminalId]);

  const bankBlockedReason = React.useMemo(() => {
    if (paymentMethod !== 'BANK_TRANSFER' || effectiveTotalAmount === 0) return null;
    if (bankAccounts.length === 0) {
      return 'No active bank accounts configured. Please configure a destination bank account in Banking settings.';
    }
    if (!selectedBankAccountId) {
      return 'Please select a destination bank account.';
    }
    return null;
  }, [paymentMethod, effectiveTotalAmount, bankAccounts.length, selectedBankAccountId]);

  // Auto-validate initial voucher code when supplied via entry point
  React.useEffect(() => {
    if (isOpen && initialVoucherCode && appliedVouchers.length === 0) {
      void handleValidateVoucher(initialVoucherCode);
    }
  }, [isOpen, initialVoucherCode]);

  const handleValidateVoucher = async (codeToValidate?: string) => {
    const rawCode = codeToValidate || voucherCode;
    const clean = rawCode.trim().replace(/^#+/, '').trim().toUpperCase();
    const code = /^\d+$/.test(clean) && clean.length < 4 ? clean.padStart(4, '0') : clean;
    if (!code) return;

    if (
      appliedVouchers.some(
        (v) =>
          v.voucher.voucherCode.toUpperCase() === code ||
          v.voucher.voucherCode.toUpperCase() === clean,
      )
    ) {
      setVoucherError(`Voucher #${code} is already added.`);
      return;
    }

    const currentRemaining = Math.max(0, totalAmount - voucherDeduction);
    if (currentRemaining <= 0) {
      setVoucherError('The invoice is already fully covered by applied vouchers.');
      return;
    }

    setVoucherError(null);
    setIsValidatingVoucher(true);
    try {
      const res = await validateVoucherMutation.mutateAsync({
        data: {
          voucherCode: code,
          invoiceAmount: currentRemaining,
          sectionId: serviceLines[0]?.sectionId,
        },
      });
      const result = (res as any)?.data || res;
      if (result.isValid && result.voucher) {
        const faceVal = Number(result.voucher.faceValue || 0);
        const ded = result.applicableAmount ?? Math.min(faceVal, currentRemaining);
        setAppliedVouchers((prev) => [...prev, { voucher: result.voucher, deduction: ded }]);
        setVoucherCode('');
        setVoucherError(null);
      } else {
        setVoucherError(result.message || 'Invalid or expired voucher code');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to validate voucher';
      setVoucherError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsValidatingVoucher(false);
    }
  };

  const handleRemoveVoucher = (codeToRemove: string) => {
    setAppliedVouchers((prev) => prev.filter((v) => v.voucher.voucherCode !== codeToRemove));
  };

  const applySplitFieldChange = (edited: MixedPaymentMethod, val: string) => {
    if (edited === 'CASH') setSplitCashAmount(val);
    if (edited === 'CARD') setSplitCardAmount(val);
    if (edited === 'BANK_TRANSFER') setSplitBankAmount(val);

    const cashStr = edited === 'CASH' ? val : splitCashAmount;
    const cardStr = edited === 'CARD' ? val : splitCardAmount;
    const bankStr = edited === 'BANK_TRANSFER' ? val : splitBankAmount;
    const updates = autoBalanceMixedSplit(
      effectiveTotalAmount,
      mixedMethods,
      edited,
      cashStr,
      cardStr,
      bankStr,
    );
    if (updates.cash !== undefined) setSplitCashAmount(updates.cash);
    if (updates.card !== undefined) setSplitCardAmount(updates.card);
    if (updates.bank !== undefined) setSplitBankAmount(updates.bank);
  };

  const toggleMixedMethod = (method: 'CASH' | 'CARD' | 'BANK_TRANSFER') => {
    let nextMethods: Array<'CASH' | 'CARD' | 'BANK_TRANSFER'>;
    if (mixedMethods.includes(method)) {
      if (mixedMethods.length <= 2) {
        // Can't have fewer than 2 methods in mixed payment
        return;
      }
      nextMethods = mixedMethods.filter((m) => m !== method);
      if (method === 'CASH') {
        setSplitCashAmount('0.00');
      } else if (method === 'CARD') {
        setSplitCardAmount('0.00');
        setSplitCardSlipRef('');
      } else if (method === 'BANK_TRANSFER') {
        setSplitBankAmount('0.00');
        setSplitBankTransferRef('');
      }
    } else {
      nextMethods = [...mixedMethods, method];
      // Automatically allocate any remaining balance into this newly added method
      const currentSum =
        (mixedMethods.includes('CASH') ? parseMoney(splitCashAmount) : 0) +
        (mixedMethods.includes('CARD') ? parseMoney(splitCardAmount) : 0) +
        (mixedMethods.includes('BANK_TRANSFER') ? parseMoney(splitBankAmount) : 0);
      const rem = Math.max(0, effectiveTotalAmount - currentSum);
      if (method === 'CASH') {
        setSplitCashAmount(rem.toFixed(2));
      } else if (method === 'CARD') {
        setSplitCardAmount(rem.toFixed(2));
      } else if (method === 'BANK_TRANSFER') {
        setSplitBankAmount(rem.toFixed(2));
      }
    }
    setMixedMethods(nextMethods);
  };

  const handleConfirm = () => {
    if (
      effectiveTotalAmount > 0 &&
      (cashDrawerBlocked ||
        Boolean(splitBlockedReason) ||
        Boolean(cardBlockedReason) ||
        Boolean(bankBlockedReason))
    ) {
      return;
    }
    const paymentPayload: POSPaymentDetails = {
      method: effectiveTotalAmount === 0 ? 'VOUCHER' : paymentMethod,
      totalAmount: effectiveTotalAmount,
      cashReceived: paymentMethod === 'CASH' && effectiveTotalAmount > 0 ? effectiveTotalAmount : undefined,
      cashChange: paymentMethod === 'CASH' && effectiveTotalAmount > 0 ? 0 : undefined,
      terminalId: paymentMethod === 'CARD' ? selectedTerminalId : paymentMethod === 'SPLIT' ? splitTerminalId : undefined,
      terminalSlipRef: paymentMethod === 'CARD' ? cardSlipRef : paymentMethod === 'SPLIT' ? splitCardSlipRef : undefined,
      splitCashAmount: paymentMethod === 'SPLIT' && mixedMethods.includes('CASH') ? splitCashPortion : undefined,
      splitCardAmount: paymentMethod === 'SPLIT' && mixedMethods.includes('CARD') ? splitCardPortion : undefined,
      splitBankAmount: paymentMethod === 'SPLIT' && mixedMethods.includes('BANK_TRANSFER') ? splitBankPortion : undefined,
      splitCashReceived: paymentMethod === 'SPLIT' && mixedMethods.includes('CASH') ? splitCashPortion : undefined,
      splitCashChange: paymentMethod === 'SPLIT' && mixedMethods.includes('CASH') ? 0 : undefined,
      splitBankAccountId: paymentMethod === 'SPLIT' && mixedMethods.includes('BANK_TRANSFER') ? splitBankAccountId : undefined,
      splitBankTransferRef: paymentMethod === 'SPLIT' && mixedMethods.includes('BANK_TRANSFER') ? splitBankTransferRef : undefined,
      bankAccountId: paymentMethod === 'BANK_TRANSFER' ? selectedBankAccountId : undefined,
      bankTransferRef: paymentMethod === 'BANK_TRANSFER' ? bankTransferRef : undefined,
      vouchers: appliedVouchers.map((av) => ({
        voucherCode: av.voucher.voucherCode,
        amount: av.deduction,
      })),
      voucher: appliedVouchers.length > 0
        ? {
            voucherCode: appliedVouchers[0].voucher.voucherCode,
            amount: voucherDeduction,
          }
        : undefined,
    };
    onConfirm(paymentPayload);
  };

  const paymentTabs = [
    { id: 'CASH' as const, label: 'Cash', icon: Banknote },
    { id: 'CARD' as const, label: 'Card', icon: CreditCard },
    { id: 'SPLIT' as const, label: 'Mixed', icon: Layers },
    { id: 'BANK_TRANSFER' as const, label: 'Bank Transfer', icon: Building2 },
  ];

  const customerName = selectedCustomer?.fullName || 'Customer not selected';

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-2 sm:p-4 overscroll-contain">
      <div
        role="dialog"
        aria-labelledby="pos-checkout-title"
        className="flex max-h-[min(720px,94vh)] w-full max-w-[1100px] flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
        data-pos-checkout-modal
      >
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[#4B173C] px-4 py-3.5 text-white sm:px-5">
          <h2 id="pos-checkout-title" className="text-sm font-extrabold tracking-tight sm:text-base">
            Hair Avenue POS{' '}
            <span className="font-semibold text-pink-100/90">| Take Payment</span>
          </h2>
          <div className="flex items-center gap-2">
            <span className="hidden text-[11px] font-semibold text-pink-100/80 sm:inline">
              {billableLines.length} line{billableLines.length !== 1 ? 's' : ''}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-1.5 text-white/90 hover:bg-white/10"
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(280px,36%)_1fr]">
          <aside className="flex min-h-0 flex-col border-b border-[#E5E7EB] bg-[#FCF7FA] lg:border-b-0 lg:border-r">
            <div className="space-y-3 overflow-y-auto p-4">
              <div className="overflow-hidden rounded-2xl border border-[#F0E0EA] bg-[#FDF8FA] shadow-xs">
                <div className="border-b border-[#F0E0EA] px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#70204F]/80">Invoice summary</p>
                  <ul className="mt-2 space-y-1.5 text-[11px] text-[#4B5563]">
                    <li className="flex items-center gap-2">
                      <User size={13} className="shrink-0 text-[#70204F]" />
                      <span className="font-semibold text-[#111827]">{customerName}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Tag size={13} className="shrink-0 text-[#70204F]" />
                      <span>{sectionLabel}</span>
                    </li>
                    {checkoutTimestamp ? (
                      <li className="flex items-center gap-2">
                        <Calendar size={13} className="shrink-0 text-[#70204F]" />
                        <span>{checkoutTimestamp}</span>
                      </li>
                    ) : null}
                  </ul>
                </div>
                <div className="max-h-[220px] overflow-y-auto px-2 py-2">
                  <table className="w-full text-left text-[11px]">
                    <thead className="text-[10px] font-bold uppercase tracking-wide text-[#9CA3AF]">
                      <tr>
                        <th className="px-1 py-1 w-6">#</th>
                        <th className="px-1 py-1">Item</th>
                        <th className="px-1 py-1 text-right w-8">Qty</th>
                        <th className="px-1 py-1 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3E8EE]/80">
                      {billableLines.map((line, idx) => (
                        <tr key={line.id}>
                          <td className="px-1 py-1.5 text-[#9CA3AF]">{idx + 1}</td>
                          <td className="px-1 py-1.5 font-semibold text-[#111827] line-clamp-2">{line.serviceName}</td>
                          <td className="px-1 py-1.5 text-right tabular-nums">{line.quantity}</td>
                          <td className="px-1 py-1.5 text-right font-mono font-bold text-[#111827]">
                            {formatLkr(line.unitPrice * line.quantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-1 border-t border-[#F0E0EA] bg-white/60 px-3 py-2 text-xs">
                  <div className="flex justify-between text-[#6B7280]">
                    <span>Subtotal</span>
                    <span className="font-mono font-semibold">LKR {formatLkr(subtotal)}</span>
                  </div>
                  {discountAmount > 0 ? (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span className="font-mono">− LKR {formatLkr(discountAmount)}</span>
                    </div>
                  ) : null}
                  {appliedVouchers.length > 0 ? (
                    <div className="flex justify-between text-[#70204F]">
                      <span>Vouchers</span>
                      <span className="font-mono">− LKR {formatLkr(voucherDeduction)}</span>
                    </div>
                  ) : null}
                </div>
                <div className="bg-[#4B173C] px-3 py-3 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-pink-100/80">Total payable</p>
                  <p className="font-mono text-xl font-extrabold tracking-tight">
                    LKR {formatLkr(effectiveTotalAmount)}
                  </p>
                </div>
              </div>

              {/* Voucher Redemption Card (Multiple Vouchers Allowed) */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] flex items-center gap-1.5">
                    <Ticket size={13} className="text-[#70204F]" />
                    Redeem Vouchers ({appliedVouchers.length})
                  </p>
                  {appliedVouchers.length > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      -LKR {formatLkr(voucherDeduction)}
                    </span>
                  )}
                </div>

                {/* List of Applied Vouchers */}
                {appliedVouchers.length > 0 && (
                  <div className="space-y-1.5">
                    {appliedVouchers.map((item) => {
                      const v = item.voucher;
                      const fVal = Number(v.faceValue || 0);
                      const isForfeited = fVal > item.deduction;
                      return (
                        <div
                          key={v.voucherCode}
                          className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-xs space-y-1"
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-mono font-black text-emerald-900">
                                VOUCHER #{v.voucherCode}
                              </p>
                              <p className="text-[11px] text-emerald-700">
                                {v.type === 'PAID' ? 'Paid Voucher' : 'Complimentary'} · Face Value: LKR {formatLkr(fVal)}
                              </p>
                              <p className="text-[11px] font-bold text-emerald-800">
                                Applied to bill: LKR {formatLkr(item.deduction)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveVoucher(v.voucherCode)}
                              className="text-stone-400 hover:text-rose-600 p-0.5"
                              title="Remove voucher"
                            >
                              <X size={14} />
                            </button>
                          </div>
                          {isForfeited && (
                            <div className="rounded bg-amber-50 border border-amber-200 p-1.5 text-[10px] text-amber-900 leading-tight">
                              <span className="font-bold">⚠️ Forfeiture Notice:</span> LKR {formatLkr(fVal - item.deduction)} unspent balance permanently forfeited upon settlement (one-time use only).
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add Voucher Input (if balance remains) */}
                {effectiveTotalAmount > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Enter voucher code (e.g. 0001)"
                        value={voucherCode}
                        onChange={(e) => {
                          setVoucherCode(e.target.value);
                          setVoucherError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleValidateVoucher();
                          }
                        }}
                        className="flex-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-mono uppercase focus:border-[#70204F] focus:outline-none"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={isValidatingVoucher || !voucherCode.trim()}
                        onClick={() => handleValidateVoucher()}
                        className="h-8 px-3 rounded-lg bg-[#70204F] text-xs font-bold text-white hover:bg-[#5C1B42]"
                      >
                        {isValidatingVoucher ? <RefreshCw size={12} className="animate-spin" /> : 'Apply'}
                      </Button>
                    </div>
                    {voucherError && (
                      <p className="text-[11px] font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-md p-1.5">
                        {voucherError}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 rounded-md p-1.5 border border-emerald-200 text-center">
                    ✓ Invoice is 100% covered by applied vouchers
                  </p>
                )}
              </div>

            </div>

            <div className="mt-auto shrink-0 border-t border-[#E5E7EB] p-3">
              <div
                className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold leading-snug ${
                  drawerOpen
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-950'
                }`}
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>
                  Physical Cash Drawer: {drawerOpen ? 'OPEN' : 'CLOSED'}
                  {!drawerOpen && ' (Cash tender requires open drawer)'}
                </span>
              </div>
            </div>
          </aside>

          <section className="flex min-h-0 flex-col overflow-hidden bg-white">
            {effectiveTotalAmount === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-emerald-50/40">
                <div className="h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 mb-4 shadow-sm">
                  <CheckCircle2 size={36} />
                </div>
                <h3 className="text-lg font-black text-slate-900">Total Fully Covered by Voucher</h3>
                <p className="mt-1 text-xs text-slate-600 max-w-sm">
                  Applied vouchers ({appliedVouchers.map((v) => `#${v.voucher.voucherCode}`).join(', ')}) cover the entire invoice total of LKR {formatLkr(totalAmount)}. No additional cash, card, or bank tender is required.
                </p>
                <div className="mt-4 p-3 rounded-xl bg-white border border-emerald-200 text-xs text-left max-w-xs w-full shadow-2xs space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Invoice Total:</span>
                    <span className="font-mono font-bold">LKR {formatLkr(totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Voucher Deduction:</span>
                    <span className="font-mono font-bold">− LKR {formatLkr(voucherDeduction)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-100 font-extrabold text-slate-900">
                    <span>Balance Payable:</span>
                    <span className="font-mono text-emerald-700">LKR 0.00</span>
                  </div>
                </div>
              </div>
            ) : (
              <>
            <div className="shrink-0 border-b border-[#E5E7EB] bg-white px-4 pb-3 pt-4">
              <p className="mb-2.5 text-xs font-bold text-[#111827]">Select Payment Method</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {paymentTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = paymentMethod === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="button"
                      aria-pressed={active}
                      onClick={() => setPaymentMethod(tab.id)}
                      className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-center transition ${
                        active
                          ? 'border-[#70204F] bg-[#70204F] text-white shadow-sm'
                          : 'border-[#E8E0E6] bg-[#FAFAFA] text-[#374151] hover:border-[#D1C4CC]'
                      }`}
                    >
                      <Icon size={20} strokeWidth={2} />
                      <span className="text-[11px] font-extrabold">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {paymentMethod === 'CASH' && (
                <div className="space-y-4">
                  {!drawerOpen && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-900">
                      Physical cash drawer is currently CLOSED. Please open a cash drawer session before accepting
                      cash payments.
                    </div>
                  )}
                  <MixedAmountField
                    id="cash-amount-due"
                    label="Cash amount due (LKR)"
                    value={effectiveTotalAmount.toFixed(2)}
                    readOnly
                  />
                  
                </div>
              )}

              {paymentMethod === 'CARD' && (
                <div className="space-y-3">
                  {terminals.length === 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
                        <div>
                          <p className="font-bold">No Active Card Terminals Found</p>
                          <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                            No physical card machines are currently registered or active in the system.
                            Please register card terminals in <strong>Banking &amp; Card Terminals</strong> settings before accepting card tender.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          Select card terminal *
                        </label>
                        <select
                          value={selectedTerminalId}
                          onChange={(e) => setSelectedTerminalId(e.target.value)}
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm font-medium focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]/30"
                        >
                          <option value="">Select card terminal</option>
                          {sortedTerminals.map((t) => (
                            <option key={t.id} value={t.id}>
                              {getTerminalDisplayLabel(t, primarySectionId)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}
                </div>
              )}

              {paymentMethod === 'BANK_TRANSFER' && (
                <div className="space-y-3">
                  {bankAccounts.length === 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
                        <div>
                          <p className="font-bold">No Active Bank Accounts Found</p>
                          <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                            No active bank accounts are registered in the system.
                            Please register destination bank accounts in <strong>Banking Settings</strong>.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          Select destination bank account *
                        </label>
                        <select
                          value={selectedBankAccountId}
                          onChange={(e) => setSelectedBankAccountId(e.target.value)}
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm font-medium focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]/30"
                        >
                          <option value="">Select bank account</option>
                          {sortedBankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {getBankAccountDisplayLabel(b, primarySectionId)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}
                </div>
              )}

              {paymentMethod === 'SPLIT' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#111827]">Mixed Payment Split</h3>
                    {splitFullyAllocated ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 size={14} />
                        Fully Allocated
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-800">
                        Remaining LKR {formatLkr(remainingToAllocate)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {(['CASH', 'CARD', 'BANK_TRANSFER'] as const).map((m) => {
                      const active = mixedMethods.includes(m);
                      const label = m === 'BANK_TRANSFER' ? 'Bank' : m.charAt(0) + m.slice(1).toLowerCase();
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => toggleMixedMethod(m)}
                          className={`rounded-full border px-2.5 py-1 font-bold transition ${
                            active
                              ? 'border-[#70204F] bg-[#F6EAF2] text-[#70204F]'
                              : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#FAFAFA]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                    <span className="self-center text-[#9CA3AF]">· pick 2 or 3</span>
                  </div>

                  <div
                    className={`grid gap-4 ${
                      mixedMethods.filter((m) => m !== 'BANK_TRANSFER' || mixedMethods.includes('BANK_TRANSFER'))
                        .length > 1
                        ? 'sm:grid-cols-2'
                        : 'grid-cols-1'
                    }`}
                  >
                    {mixedMethods.includes('CASH') && (
                      <MixedAmountField
                        id="split-cash-portion"
                        label="Cash Amount"
                        value={splitCashAmount}
                        onChange={(val) => applySplitFieldChange('CASH', val)}
                        max={effectiveTotalAmount}
                      />
                    )}
                    {mixedMethods.includes('CARD') && (
                      <MixedAmountField
                        id="split-card-portion"
                        label="Card Amount"
                        value={splitCardAmount}
                        onChange={(val) => applySplitFieldChange('CARD', val)}
                        max={effectiveTotalAmount}
                      />
                    )}
                    {mixedMethods.includes('BANK_TRANSFER') && (
                      <MixedAmountField
                        id="split-bank-portion"
                        label="Bank Transfer Amount"
                        value={splitBankAmount}
                        onChange={(val) => applySplitFieldChange('BANK_TRANSFER', val)}
                        max={effectiveTotalAmount}
                      />
                    )}
                  </div>

                  {mixedMethods.includes('CARD') && splitCardPortion > 0 && (
                    <div className="flex items-center gap-2">
                      <CreditCard size={18} className="shrink-0 text-[#70204F]" />
                      <select
                        value={splitTerminalId}
                        onChange={(e) => setSplitTerminalId(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm font-medium focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]/30"
                      >
                        <option value="">Select card terminal</option>
                        {sortedTerminals.map((t) => (
                          <option key={t.id} value={t.id}>
                            {getTerminalDisplayLabel(t, primarySectionId)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {mixedMethods.includes('BANK_TRANSFER') && splitBankPortion > 0 && (
                    <div className="flex items-center gap-2">
                      <Building2 size={18} className="shrink-0 text-sky-700" />
                      <select
                        value={splitBankAccountId}
                        onChange={(e) => setSplitBankAccountId(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm font-medium focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]/30"
                      >
                        <option value="">Select bank account</option>
                        {sortedBankAccounts.map((b) => (
                          <option key={b.id} value={b.id}>
                            {getBankAccountDisplayLabel(b, primarySectionId)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {!drawerOpen && mixedMethods.includes('CASH') && splitCashPortion > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-950">
                      Cash drawer is closed — open a session before settling the cash portion.
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#E5E7EB]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          splitFullyAllocated ? 'bg-emerald-500' : 'bg-amber-400'
                        }`}
                        style={{ width: `${splitAllocatedPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#6B7280]">
                      <span>
                        {[
                          mixedMethods.includes('CASH') ? `Cash: LKR ${formatLkr(splitCashPortion)}` : null,
                          mixedMethods.includes('CARD') ? `Card: LKR ${formatLkr(splitCardPortion)}` : null,
                          mixedMethods.includes('BANK_TRANSFER') ? `Bank: LKR ${formatLkr(splitBankPortion)}` : null,
                        ]
                          .filter(Boolean)
                          .join(' | ')}
                      </span>
                      <span className="font-mono text-[#111827]">
                        LKR {formatLkr(totalAllocated)} / LKR {formatLkr(effectiveTotalAmount)}
                      </span>
                    </div>
                  </div>

                  {splitBlockedReason && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-950">
                      {splitBlockedReason}
                    </div>
                  )}
                </div>
              )}
            </div>
            </>
            )}
          </section>
        </div>

        <footer className="flex shrink-0 flex-col gap-2 border-t border-[#E5E7EB] bg-[#FAFAFA] p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-11 shrink-0 rounded-xl border-[#D1D5DB] bg-white px-6 text-sm font-bold sm:h-12"
          >
            Cancel
          </Button>
          {paymentMethod === 'SPLIT' && effectiveTotalAmount > 0 && (
            <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
              {mixedMethods.includes('CASH') && (
                <SplitFooterChip
                  icon={Banknote}
                  label="Cash"
                  amount={splitCashPortion}
                />
              )}
              {mixedMethods.includes('CARD') && (
                <SplitFooterChip
                  icon={CreditCard}
                  label="Card"
                  amount={splitCardPortion}
                />
              )}
              {mixedMethods.includes('BANK_TRANSFER') && (
                <SplitFooterChip
                  icon={Building2}
                  label="Bank"
                  amount={splitBankPortion}
                />
              )}
              <SplitFooterChip icon={Layers} label="Total Paid" amount={totalAllocated} accent />
            </div>
          )}
          <Button
            type="button"
            disabled={
              isIssuing ||
              (effectiveTotalAmount > 0 &&
                (cashDrawerBlocked ||
                  Boolean(splitBlockedReason) ||
                  Boolean(cardBlockedReason) ||
                  Boolean(bankBlockedReason)))
            }
            onClick={handleConfirm}
            className="h-11 min-w-[180px] shrink-0 gap-2 rounded-xl bg-[#70204F] px-6 text-sm font-extrabold text-white shadow-md hover:bg-[#5C1B42] disabled:opacity-50 sm:h-12 sm:ml-auto"
          >
            <CheckCircle2 size={18} />
            {isIssuing
              ? 'Processing…'
              : effectiveTotalAmount === 0
                ? `Confirm & Redeem Voucher (LKR ${formatLkr(totalAmount)})`
                : paymentMethod === 'SPLIT'
                  ? 'Complete Payment'
                  : `Confirm & Settle LKR ${formatLkr(effectiveTotalAmount)}`}
          </Button>
        </footer>
      </div>
    </div>
    </AppModalPortal>
  );
};