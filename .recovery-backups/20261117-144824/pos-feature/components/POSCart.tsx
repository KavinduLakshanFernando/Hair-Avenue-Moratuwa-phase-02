import * as React from 'react';
import {
  User,
  UserCheck,
  UserPlus,
  Trash2,
  Plus,
  Minus,
  Scissors,
  AlertCircle,
  FileText,
  CheckCircle2,
  X,
  Receipt,
  Sparkles,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomerSearch } from '@/features/customers/components/CustomerSearch';
import { CustomerFormDialog } from '@/features/customers/components/CustomerFormDialog';
import { useEmployeesControllerFindAll } from '@/generated/api/employees/employees';
import { useCardTerminalsControllerFindAll } from '@/generated/api/card-terminals/card-terminals';
import { useBankAccountsControllerFindAll } from '@/generated/api/bank-accounts/bank-accounts';
import type { CustomerLookupItemDto, EmployeeResponseDto } from '@/generated/api/model';

export interface CartLineItem {
  id: string; // client temporary ID
  serviceId: string;
  serviceCode: string;
  serviceName: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  unitPrice: number;
  quantity: number;
  performerId: string; // assigned stylist employee ID
  performerName?: string;
  appointmentServiceId?: string | null;
  notes?: string;
}

export interface POSPaymentDetails {
  method: 'CASH' | 'CARD' | 'SPLIT' | 'BANK_TRANSFER';
  totalAmount: number;
  cashReceived?: number;
  cashChange?: number;
  terminalId?: string;
  terminalSlipRef?: string;
  splitCashAmount?: number;
  splitCardAmount?: number;
  splitCashReceived?: number;
  splitCashChange?: number;
  bankAccountId?: string;
  bankTransferRef?: string;
}

interface POSCartProps {
  lines: CartLineItem[];
  selectedCustomer: CustomerLookupItemDto | null;
  isWalkIn: boolean;
  onSelectCustomer: (customer: CustomerLookupItemDto | null) => void;
  onSetWalkIn: (walkIn: boolean) => void;
  onUpdateQuantity: (lineId: string, quantity: number) => void;
  onUpdatePerformer: (lineId: string, performerId: string, performerName: string) => void;
  onRemoveLine: (lineId: string) => void;
  onClearCart: () => void;
  onSaveDraft: () => void;
  onIssueInvoice: (paymentDetails?: POSPaymentDetails) => void;
  onPrintPreview?: () => void;
  isSavingDraft: boolean;
  isIssuing: boolean;
  activeDraftNumber?: string | null;
}

export const POSCart: React.FC<POSCartProps> = ({
  lines,
  selectedCustomer,
  isWalkIn,
  onSelectCustomer,
  onSetWalkIn,
  onUpdateQuantity,
  onUpdatePerformer,
  onRemoveLine,
  onClearCart,
  onSaveDraft,
  onIssueInvoice,
  onPrintPreview,
  isSavingDraft,
  isIssuing,
  activeDraftNumber,
}) => {
  const [isRegisterCustomerOpen, setIsRegisterCustomerOpen] = React.useState(false);

  // Discount states
  const [discountType, setDiscountType] = React.useState<'LKR' | 'PERCENT'>('LKR');
  const [discountInput, setDiscountInput] = React.useState<string>('0');

  // Integrated Payment States
  const [paymentMethod, setPaymentMethod] = React.useState<
    'CASH' | 'CARD' | 'SPLIT' | 'BANK_TRANSFER'
  >('CASH');

  // Cash payment fields
  const [cashReceived, setCashReceived] = React.useState<string>('');

  // Card payment fields
  const [selectedTerminalId, setSelectedTerminalId] = React.useState<string>('');
  const [cardSlipRef, setCardSlipRef] = React.useState<string>('');

  // Split (Mix) payment fields
  const [splitCashAmount, setSplitCashAmount] = React.useState<string>('');
  const [splitCardAmount, setSplitCardAmount] = React.useState<string>('');
  const [splitCashTendered, setSplitCashTendered] = React.useState<string>('');
  const [splitCardSlipRef, setSplitCardSlipRef] = React.useState<string>('');

  // Bank Transfer payment fields
  const [selectedBankAccountId, setSelectedBankAccountId] = React.useState<string>('');
  const [bankTransferRef, setBankTransferRef] = React.useState<string>('');

  // 1. Fetch active employees to populate eligible performing stylists
  const { data: employeesData } = useEmployeesControllerFindAll(
    { limit: 100, isActive: true },
    {
      query: {
        staleTime: 60000,
      },
    },
  );
  const allEmployees: EmployeeResponseDto[] = Array.isArray(employeesData)
    ? employeesData
    : (employeesData as any)?.items ||
      (employeesData as any)?.data?.items ||
      (employeesData as any)?.data ||
      [];

  // 2. Fetch active card terminals
  const { data: terminalsData } = useCardTerminalsControllerFindAll(
    { isActive: true },
    { query: { staleTime: 60000 } },
  );
  const terminals = Array.isArray(terminalsData)
    ? terminalsData
    : (terminalsData as any)?.items ||
      (terminalsData as any)?.data?.items ||
      (terminalsData as any)?.data ||
      [];

  // 3. Fetch active bank accounts
  const { data: bankAccountsData } = useBankAccountsControllerFindAll(
    { isActive: true },
    { query: { staleTime: 60000 } },
  );
  const bankAccounts = Array.isArray(bankAccountsData)
    ? bankAccountsData
    : (bankAccountsData as any)?.items ||
      (bankAccountsData as any)?.data?.items ||
      (bankAccountsData as any)?.data ||
      [];

  // Filter stylists for a given section
  const getEligibleStylists = React.useCallback(
    (sectionId: string, sectionCode?: string) => {
      return allEmployees.filter((emp) => {
        if (!emp.isActive) return false;
        if (emp.designation && emp.designation.canPerformServices === false) return false;
        const assignedSections = (emp as any).assignedSections || [];
        const assignedDetails = (emp as any).assignedSectionDetails || [];
        if (assignedSections.length === 0 && assignedDetails.length === 0) return true;

        return (
          assignedSections.includes(sectionId) ||
          (sectionCode && assignedSections.includes(sectionCode)) ||
          assignedDetails.some((sec: any) => sec.id === sectionId || (sectionCode && sec.code === sectionCode))
        );
      });
    },
    [allEmployees],
  );

  // Financial calculations
  const subtotal = React.useMemo(() => {
    return lines.reduce((acc, line) => acc + line.unitPrice * line.quantity, 0);
  }, [lines]);

  const discountAmount = React.useMemo(() => {
    const rawVal = parseFloat(discountInput) || 0;
    if (rawVal <= 0) return 0.0;
    if (discountType === 'PERCENT') {
      return Math.min(subtotal, (subtotal * rawVal) / 100);
    }
    return Math.min(subtotal, rawVal);
  }, [subtotal, discountType, discountInput]);

  const taxAmount = 0.0;
  const totalAmount = Math.max(0, subtotal - discountAmount + taxAmount);

  // Update default payment amounts when total changes
  React.useEffect(() => {
    if (totalAmount > 0) {
      if (!cashReceived || cashReceived === '0.00' || cashReceived === '0') {
        setCashReceived(totalAmount.toFixed(2));
      }
      if (!splitCashAmount) {
        const half = Math.floor(totalAmount / 2);
        setSplitCashAmount(half.toFixed(2));
        setSplitCardAmount((totalAmount - half).toFixed(2));
        setSplitCashTendered(half.toFixed(2));
      }
    }
  }, [totalAmount]);

  // Cash change calculation
  const cashReceivedNum = parseFloat(cashReceived) || 0;
  const changeAmount = Math.max(0, cashReceivedNum - totalAmount);

  // Split payment auto-balance calculation
  const splitCashPortion = parseFloat(splitCashAmount) || 0;
  const splitCashTenderedNum = parseFloat(splitCashTendered) || 0;
  const splitCashChange = Math.max(0, splitCashTenderedNum - splitCashPortion);

  // Multi-section check
  const sectionCodesInCart = Array.from(new Set(lines.map((l) => l.sectionCode)));
  const isMultiSection = sectionCodesInCart.length > 1;

  // Validation: at least 1 line, and every line must have an eligible performer assigned
  const allPerformersAssigned =
    lines.length > 0 && lines.every((l) => Boolean(l.performerId && l.performerId.trim()));
  const canSubmit = lines.length > 0 && allPerformersAssigned && !isSavingDraft && !isIssuing;

  const handleSubmitCheckout = () => {
    if (!canSubmit) return;
    const paymentPayload: POSPaymentDetails = {
      method: paymentMethod,
      totalAmount,
      cashReceived: paymentMethod === 'CASH' ? cashReceivedNum : undefined,
      cashChange: paymentMethod === 'CASH' ? changeAmount : undefined,
      terminalId: paymentMethod === 'CARD' ? selectedTerminalId : paymentMethod === 'SPLIT' ? selectedTerminalId : undefined,
      terminalSlipRef: paymentMethod === 'CARD' ? cardSlipRef : paymentMethod === 'SPLIT' ? splitCardSlipRef : undefined,
      splitCashAmount: paymentMethod === 'SPLIT' ? splitCashPortion : undefined,
      splitCardAmount: paymentMethod === 'SPLIT' ? (parseFloat(splitCardAmount) || 0) : undefined,
      splitCashReceived: paymentMethod === 'SPLIT' ? splitCashTenderedNum : undefined,
      splitCashChange: paymentMethod === 'SPLIT' ? splitCashChange : undefined,
      bankAccountId: paymentMethod === 'BANK_TRANSFER' ? selectedBankAccountId : undefined,
      bankTransferRef: paymentMethod === 'BANK_TRANSFER' ? bankTransferRef : undefined,
    };
    onIssueInvoice(paymentPayload);
  };

  return (
    <div className="flex flex-col h-full bg-[#FFFCFE] rounded-3xl border border-[#EBDDE8] shadow-sm overflow-hidden">
      {/* 1. Header & Active Draft Indicator matching reference image plum gradient */}
      <div className="p-3.5 bg-gradient-to-r from-[#4B173C] via-[#70204F] to-[#4B173C] text-white flex items-center justify-between shrink-0 relative overflow-hidden">
        {/* Background decorative watermark scissors in top-right */}
        <div className="absolute -right-2 -top-2 pointer-events-none opacity-15 text-pink-200">
          <Scissors size={75} className="transform rotate-45" />
        </div>

        <div className="flex items-center gap-2.5 relative z-10">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-pink-200 border border-white/10 shadow-xs">
            <Receipt size={16} />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5 leading-tight">
              <span>POS Billing Cart</span>
              <span className="text-pink-200/60 font-normal">•</span>
              <span className="text-pink-200 font-bold font-mono">
                {lines.reduce((s, l) => s + l.quantity, 0)}
              </span>
            </h3>
            {activeDraftNumber ? (
              <span className="text-[10px] text-pink-200 bg-black/25 px-1.5 py-0.2 rounded font-mono font-medium">
                Draft: {activeDraftNumber}
              </span>
            ) : (
              <span className="text-[10px] text-pink-200/80">New Checkout Session</span>
            )}
          </div>
        </div>

        {lines.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            disabled={isSavingDraft || isIssuing}
            className="text-[11px] text-pink-300 hover:text-white font-medium flex items-center gap-1 transition-colors relative z-10"
          >
            <Trash2 size={12} />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* 2. Customer Attribution Bar matching reference image */}
      <div className="p-2.5 border-b border-[#EBDDE8] bg-white shrink-0">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#85778A] flex items-center gap-1">
            <User size={12} className="text-[#70204F]" />
            <span>CUSTOMER</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onSetWalkIn(true);
                onSelectCustomer(null);
              }}
              className={`text-xs px-3.5 py-1 rounded-full font-bold transition-all ${
                isWalkIn
                  ? 'bg-[#70204F] text-white shadow-xs'
                  : 'bg-[#F6EAF2] text-[#281B2A] hover:bg-[#ECCFE2]'
              }`}
            >
              Walk-in Client
            </button>
            <button
              type="button"
              onClick={() => {
                onSetWalkIn(false);
              }}
              className={`text-xs px-3.5 py-1 rounded-full font-bold transition-all ${
                !isWalkIn
                  ? 'bg-[#70204F] text-white shadow-xs'
                  : 'bg-[#F6EAF2] text-[#281B2A] hover:bg-[#ECCFE2]'
              }`}
            >
              Existing / New
            </button>
          </div>
        </div>

        {isWalkIn ? (
          <div className="flex items-center justify-between p-2 rounded-2xl bg-[#F6EAF2]/40 border border-[#EBDDE8] text-xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EBDDE8] text-[#70204F] text-xs font-extrabold">
                W
              </div>
              <div>
                <p className="font-bold text-[#281B2A] text-xs">Walk-in Client</p>
                <p className="text-[10px] text-[#85778A]">Anonymous Billing (No account linked)</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-[#281B2A] bg-white border border-[#EBDDE8] px-2.5 py-0.5 rounded-full shadow-2xs">
              Walk-in
            </span>
          </div>
        ) : selectedCustomer ? (
          <div className="flex items-center justify-between p-2 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-200 text-emerald-800 text-[10px] font-bold">
                <UserCheck size={12} />
              </div>
              <div className="truncate">
                <p className="font-semibold text-emerald-950 text-xs truncate">
                  {selectedCustomer.fullName}
                </p>
                <p className="text-[10px] text-emerald-800 font-mono">
                  {selectedCustomer.customerCode} • {selectedCustomer.mobileNumber}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectCustomer(null)}
              className="text-[#85778A] hover:text-[#281B2A] p-1"
              title="Change Customer"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <CustomerSearch
              onSelectCustomer={(c) => {
                onSelectCustomer(c);
                onSetWalkIn(false);
              }}
              onCreateInline={() => setIsRegisterCustomerOpen(true)}
              placeholder="Search client by phone or name..."
            />
            <div className="flex items-center justify-between text-[11px] px-1 text-[#85778A]">
              <span>New customer?</span>
              <button
                type="button"
                onClick={() => setIsRegisterCustomerOpen(true)}
                className="text-[#70204F] hover:text-[#4B173C] font-semibold inline-flex items-center gap-1"
              >
                <UserPlus size={11} />
                <span>Register Customer</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Multi-section notice banner */}
      {isMultiSection && (
        <div className="px-3 py-1.5 bg-[#F6EAF2]/80 border-b border-[#EBDDE8] flex items-start gap-2 shrink-0">
          <Sparkles size={13} className="text-[#70204F] shrink-0 mt-0.5" />
          <div className="text-[10px] text-[#4B173C] leading-tight">
            <span className="font-semibold">Mixed-Section Bill: </span>
            Contains services across {sectionCodesInCart.join(' & ')}. Tender routing policy remains open under TBD-004.
          </div>
        </div>
      )}

      {/* 4. Cart Lines List: Scrollable container */}
      <div className="flex-1 min-h-[120px] max-h-[220px] overflow-y-auto p-2.5 space-y-2 border-b border-[#EBDDE8]">
        {lines.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[#EBDDE8] rounded-2xl bg-[#F6EAF2]/30 text-center my-auto">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white border border-[#EBDDE8] text-[#70204F] mb-2 shadow-2xs">
              <Receipt size={20} className="text-[#70204F]" />
            </div>
            <p className="text-xs font-extrabold text-[#281B2A]">POS Cart is Empty</p>
            <p className="text-[11px] text-[#85778A] mt-0.5 max-w-[220px]">
              Tap a service or product to add it to the cart
            </p>
          </div>
        ) : (
          lines.map((line) => {
            const eligibleStylists = getEligibleStylists(line.sectionId, line.sectionCode);
            const hasStylist = Boolean(line.performerId);

            return (
              <div
                key={line.id}
                className={`p-2.5 rounded-2xl border transition-all ${
                  hasStylist
                    ? 'border-[#EBDDE8] bg-white hover:border-[#70204F]'
                    : 'border-amber-300 bg-amber-50/50'
                }`}
              >
                {/* Line title & section */}
                <div className="flex items-start justify-between gap-1 mb-1.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[10px] font-mono text-[#85778A] bg-[#F6EAF2] border border-[#EBDDE8] px-1.5 py-0.2 rounded">
                        {line.serviceCode}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                          line.sectionCode === 'GENTS'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : line.sectionCode === 'LADIES'
                              ? 'bg-pink-50 text-pink-800 border border-pink-200'
                              : 'bg-purple-50 text-purple-800 border border-purple-200'
                        }`}
                      >
                        {line.sectionName}
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-[#281B2A] truncate">
                      {line.serviceName}
                    </h5>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveLine(line.id)}
                    className="text-[#85778A] hover:text-rose-600 p-1"
                    title="Remove item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {/* Performer Stylist Selector */}
                <div className="mt-1.5 space-y-1">
                  <label className="text-[10px] font-semibold text-[#85778A] flex items-center justify-between">
                    <span>Performing Stylist:</span>
                    {!hasStylist && (
                      <span className="text-amber-700 text-[10px] flex items-center gap-0.5 font-bold">
                        <AlertCircle size={10} />
                        <span>Required</span>
                      </span>
                    )}
                  </label>
                  <select
                    value={line.performerId || ''}
                    onChange={(e) => {
                      const selectedEmp = eligibleStylists.find(
                        (emp) => emp.id === e.target.value,
                      );
                      onUpdatePerformer(
                        line.id,
                        e.target.value,
                        selectedEmp?.fullName || '',
                      );
                    }}
                    className={`w-full py-1 px-2 text-xs rounded-xl border focus:outline-none focus:ring-1 ${
                      hasStylist
                        ? 'border-[#EBDDE8] bg-[#F6EAF2]/30 text-[#281B2A] focus:ring-[#70204F]'
                        : 'border-amber-400 bg-amber-50 text-amber-900 focus:ring-amber-500 font-semibold'
                    }`}
                  >
                    <option value="">-- Assign Stylist ({line.sectionName}) --</option>
                    {eligibleStylists.map((stylist) => (
                      <option key={stylist.id} value={stylist.id}>
                        {stylist.fullName} ({stylist.designation?.name || (stylist.designation as any)?.title || 'Stylist'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity & Line Total */}
                <div className="mt-2 pt-1.5 border-t border-stone-100 flex items-center justify-between">
                  {/* Quantity Counter */}
                  <div className="flex items-center gap-1.5 border border-[#EBDDE8] rounded-xl p-0.5 bg-[#F6EAF2]/40">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(line.id, line.quantity - 1)}
                      disabled={line.quantity <= 1}
                      className="h-5 w-5 flex items-center justify-center rounded-lg text-[#70204F] hover:bg-white disabled:opacity-30"
                    >
                      <Minus size={10} />
                    </button>
                    <span className="text-xs font-bold text-[#281B2A] px-1 min-w-[16px] text-center">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(line.id, line.quantity + 1)}
                      className="h-5 w-5 flex items-center justify-center rounded-lg text-[#70204F] hover:bg-white"
                    >
                      <Plus size={10} />
                    </button>
                  </div>

                  {/* Price Breakdown */}
                  <div className="text-right">
                    <span className="text-[10px] text-[#85778A]">
                      @{Number(line.unitPrice).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <div className="text-xs font-extrabold text-[#70204F] font-mono">
                      LKR {(line.unitPrice * line.quantity).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. Totals & Integrated Payment Section matching reference image */}
      <div className="p-2.5 bg-[#F6EAF2]/30 space-y-1.5 shrink-0 border-b border-[#EBDDE8]">
        {/* Totals Breakdown */}
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-[#85778A]">
            <span className="text-[11px]">Subtotal ({lines.reduce((s, l) => s + l.quantity, 0)} items)</span>
            <span className="font-semibold text-[#281B2A] font-mono text-[11px]">
              LKR {subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-[#85778A]">
            <span className="text-[11px]">Discount</span>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg border border-[#EBDDE8] overflow-hidden bg-white text-[10px] font-bold shadow-2xs">
                <button
                  type="button"
                  onClick={() => setDiscountType('LKR')}
                  className={`px-1.5 py-0.5 ${
                    discountType === 'LKR'
                      ? 'bg-[#70204F] text-white'
                      : 'text-[#281B2A] hover:bg-[#F6EAF2]'
                  }`}
                >
                  LKR
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('PERCENT')}
                  className={`px-1.5 py-0.5 ${
                    discountType === 'PERCENT'
                      ? 'bg-[#70204F] text-white'
                      : 'text-[#281B2A] hover:bg-[#F6EAF2]'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min="0"
                step={discountType === 'PERCENT' ? '1' : '10'}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-16 h-6 px-1.5 text-right font-mono text-xs bg-white border border-[#EBDDE8] rounded-md focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                placeholder="0"
              />
            </div>
          </div>

          <div className="pt-1 border-t border-[#EBDDE8] flex justify-between items-baseline bg-[#F6EAF2]/80 -mx-2.5 px-2.5 py-1 rounded-xl">
            <span className="text-xs font-extrabold text-[#70204F] uppercase tracking-wider">Total</span>
            <div className="text-right">
              <span className="text-sm sm:text-base font-extrabold text-[#70204F] font-mono">
                LKR {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {/* Integrated Payment Selection */}
        <div className="pt-1.5 border-t border-[#EBDDE8] space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-1 bg-[#70204F] rounded-full inline-block" />
              <span className="text-[11px] font-bold text-[#281B2A] uppercase tracking-wider">Payment</span>
            </div>
            <span className="text-[11px] font-mono font-bold text-[#70204F]">
              LKR {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {/* 4 Method Buttons */}
          <div className="grid grid-cols-4 gap-1">
            {[
              { id: 'CASH', label: 'Cash' },
              { id: 'CARD', label: 'Card' },
              { id: 'SPLIT', label: 'Mix' },
              { id: 'BANK_TRANSFER', label: 'Bank' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id as any)}
                className={`py-1 px-0.5 rounded-lg text-[10px] sm:text-[11px] font-bold text-center transition-all truncate ${
                  paymentMethod === m.id
                    ? 'bg-[#70204F] text-white shadow-xs'
                    : 'bg-white text-[#281B2A] hover:bg-[#F6EAF2] border border-[#EBDDE8]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Cash Tender Details */}
          {paymentMethod === 'CASH' && (
            <div className="space-y-1.5 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                    AMOUNT RECEIVED (CASH)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-8 px-2 font-mono text-xs font-bold bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                    CHANGE
                  </label>
                  <div className="w-full h-8 px-2 flex items-center font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl">
                    LKR {changeAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Quick tender chips */}
              <div className="flex items-center gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => setCashReceived(totalAmount.toFixed(2))}
                  className="flex-1 py-1 text-[10px] font-bold bg-white hover:bg-[#F6EAF2] text-[#281B2A] rounded-lg border border-[#EBDDE8] transition-colors"
                >
                  Exact
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const val = Math.ceil(totalAmount / 500) * 500 || (totalAmount + 500);
                    setCashReceived(val.toFixed(2));
                  }}
                  className="flex-1 py-1 text-[10px] font-bold bg-white hover:bg-[#F6EAF2] text-[#281B2A] rounded-lg border border-[#EBDDE8] transition-colors"
                >
                  +500
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const val = Math.ceil(totalAmount / 1000) * 1000 || (totalAmount + 1000);
                    setCashReceived(val.toFixed(2));
                  }}
                  className="flex-1 py-1 text-[10px] font-bold bg-white hover:bg-[#F6EAF2] text-[#281B2A] rounded-lg border border-[#EBDDE8] transition-colors"
                >
                  +1,000
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const val = Math.ceil(totalAmount / 5000) * 5000 || (totalAmount + 5000);
                    setCashReceived(val.toFixed(2));
                  }}
                  className="flex-1 py-1 text-[10px] font-bold bg-white hover:bg-[#F6EAF2] text-[#281B2A] rounded-lg border border-[#EBDDE8] transition-colors"
                >
                  +5,000
                </button>
              </div>
            </div>
          )}

          {/* Card Tender Details */}
          {paymentMethod === 'CARD' && (
            <div className="space-y-1.5 pt-1">
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                  CARD TERMINAL (EDC)
                </label>
                <select
                  value={selectedTerminalId}
                  onChange={(e) => setSelectedTerminalId(e.target.value)}
                  className="w-full h-8 px-2 text-xs bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                >
                  <option value="">-- Select Active Card Terminal --</option>
                  {terminals.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name || t.serialNumber || 'Terminal'} ({t.model || 'EDC'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                  TERMINAL SLIP REF / TXN #
                </label>
                <input
                  type="text"
                  value={cardSlipRef}
                  onChange={(e) => setCardSlipRef(e.target.value)}
                  placeholder="e.g. SLIP-89234"
                  className="w-full h-8 px-2 font-mono text-xs bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                />
              </div>
            </div>
          )}

          {/* Split (Mix) Tender Details */}
          {paymentMethod === 'SPLIT' && (
            <div className="space-y-1.5 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                    CASH PORTION
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={splitCashAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSplitCashAmount(val);
                      const num = parseFloat(val) || 0;
                      const rem = Math.max(0, totalAmount - num);
                      setSplitCardAmount(rem > 0 ? rem.toFixed(2) : '0.00');
                    }}
                    placeholder="0.00"
                    className="w-full h-8 px-2 font-mono text-xs font-bold bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                    CARD PORTION (AUTO)
                  </label>
                  <div className="w-full h-8 px-2 flex items-center font-mono text-xs font-bold text-[#70204F] bg-white border border-[#EBDDE8] rounded-xl">
                    LKR {(Number(splitCardAmount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                    CASH TENDERED
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={splitCashTendered}
                    onChange={(e) => setSplitCashTendered(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-8 px-2 font-mono text-xs bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                    CASH CHANGE
                  </label>
                  <div className="w-full h-8 px-2 flex items-center font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl">
                    LKR {splitCashChange.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                  CARD SLIP REF #
                </label>
                <input
                  type="text"
                  value={splitCardSlipRef}
                  onChange={(e) => setSplitCardSlipRef(e.target.value)}
                  placeholder="e.g. SLIP-99120"
                  className="w-full h-8 px-2 font-mono text-xs bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                />
              </div>
            </div>
          )}

          {/* Bank Transfer Details */}
          {paymentMethod === 'BANK_TRANSFER' && (
            <div className="space-y-1.5 pt-1">
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                  DESTINATION SALON BANK ACCOUNT
                </label>
                <select
                  value={selectedBankAccountId}
                  onChange={(e) => setSelectedBankAccountId(e.target.value)}
                  className="w-full h-8 px-2 text-xs bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                >
                  <option value="">-- Select Destination Bank Account --</option>
                  {bankAccounts.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName} - {b.accountName} ({b.maskedAccountNumber || b.accountNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[#85778A] mb-0.5">
                  BANK TRANSFER REF #
                </label>
                <input
                  type="text"
                  value={bankTransferRef}
                  onChange={(e) => setBankTransferRef(e.target.value)}
                  placeholder="e.g. TXN-778899"
                  className="w-full h-8 px-2 font-mono text-xs bg-white border border-[#EBDDE8] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6. Validation Warnings & Action Buttons */}
      <div className="p-3 bg-white space-y-2 shrink-0">
        {lines.length > 0 && !allPerformersAssigned && (
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-1.5 text-amber-800 text-[11px]">
            <AlertCircle size={13} className="shrink-0" />
            <span>Please assign a performing stylist to all service lines</span>
          </div>
        )}

        {/* 3 Action Buttons matching reference image */}
        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onPrintPreview}
            disabled={lines.length === 0}
            className="text-xs font-semibold h-9 px-2 gap-1 border-[#EBDDE8] bg-white text-[#281B2A] hover:bg-[#F6EAF2] rounded-xl"
          >
            <Printer size={13} />
            <span>Print Preview</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onSaveDraft}
            disabled={!canSubmit}
            className="text-xs font-semibold h-9 px-2 gap-1 border-[#EBDDE8] bg-white text-[#281B2A] hover:bg-[#F6EAF2] rounded-xl"
          >
            <FileText size={13} />
            <span>{isSavingDraft ? 'Saving...' : 'Save Draft'}</span>
          </Button>

          <Button
            type="button"
            onClick={handleSubmitCheckout}
            disabled={!canSubmit}
            className="text-xs font-bold h-9 px-2 gap-1 bg-[#70204F] hover:bg-[#4B173C] text-white rounded-xl shadow-xs"
          >
            <CheckCircle2 size={14} />
            <span>{isIssuing ? 'Issuing...' : '✓ Complete / Issue Invoice'}</span>
          </Button>
        </div>
      </div>

      {/* Customer Form Dialog for inline registration */}
      {isRegisterCustomerOpen && (
        <CustomerFormDialog
          isOpen={isRegisterCustomerOpen}
          onClose={() => setIsRegisterCustomerOpen(false)}
          onSuccess={() => {
            setIsRegisterCustomerOpen(false);
          }}
        />
      )}
    </div>
  );
};
