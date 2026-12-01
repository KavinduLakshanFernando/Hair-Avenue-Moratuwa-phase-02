import * as React from 'react';
import {
  UserCheck,
  Trash2,
  Plus,
  Minus,
  Receipt,
  Sparkles,
  Printer,
  ShoppingCart,
  ArrowRight,
  CreditCard,
  Search,
  Users,
  Tag,
  Info,
} from 'lucide-react';
import { POSCheckoutPaymentDialog } from './POSCheckoutPaymentDialog';
import { POSCustomerSelectDialog } from './POSCustomerSelectDialog';
import type { CustomerLookupItemDto, EmployeeResponseDto } from '@/generated/api/model';
import {
  CustomerDisplayCashierNotifications,
  CustomerDisplayConnectionStatus,
} from '@/features/customer-display/components/CustomerDisplayCashierBridge';
import {
  getEligibleStylistsForLine,
  getStylistsEligibleForAllServiceLines,
  isRetailLine,
  isServiceLine,
  serviceLinesMissingPerformer,
  getEmployeeDisplayName,
} from '../utils/posEmployeeAssignment';
import { isSupportedCartSectionMix } from '../utils/sectionMixPolicy';
import { SHOW_INVOICE_DRAFT_UI } from '../constants/invoiceDraftUi';
import { ServiceThumb } from './ServiceThumb';
import { PosEmployeeSelect } from './PosEmployeeSelect';

export interface CartLineItem {
  id: string; // client temporary ID
  lineKind?: 'SERVICE' | 'RETAIL';
  serviceId: string;
  productId?: string;
  serviceCode: string;
  serviceName: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  unitPrice: number;
  /** Catalog price when the line was added (for override indicator) */
  catalogUnitPrice?: number;
  quantity: number;
  performerId: string; // assigned stylist employee ID (empty for retail)
  performerName?: string;
  imageUrl?: string | null;
  appointmentServiceId?: string | null;
  notes?: string;
  availableStock?: number;
  /** Serialized physical unit (one line per scan) */
  retailUnitId?: string;
  unitBarcode?: string;
  serializedUnit?: boolean;
  /** Per-line service discount in LKR (rolled into invoice discount at checkout). */
  lineDiscountAmount?: number;
}

export interface POSPaymentDetails {
  method: 'CASH' | 'CARD' | 'SPLIT' | 'BANK_TRANSFER' | 'VOUCHER';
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
  splitBankAmount?: number;
  splitBankAccountId?: string;
  splitBankTransferRef?: string;
  voucher?: {
    voucherCode: string;
    amount: number;
  };
  vouchers?: Array<{
    voucherCode: string;
    amount: number;
  }>;
}

interface POSCartProps {
  stylists: EmployeeResponseDto[];
  lines: CartLineItem[];
  selectedCustomer: CustomerLookupItemDto | null;
  onSelectCustomer: (customer: CustomerLookupItemDto | null) => void;
  customerSelectDialogOpen: boolean;
  onCustomerSelectDialogOpenChange: (open: boolean) => void;
  onUpdateQuantity: (lineId: string, quantity: number) => void;
  onUpdateUnitPrice: (lineId: string, unitPrice: number) => void;
  onUpdateLineDiscount: (lineId: string, lineDiscountAmount: number) => void;
  onUpdatePerformer: (lineId: string, performerId: string, performerName: string) => void;
  onRemoveLine: (lineId: string) => void;
  onClearCart: () => void;
  onSaveDraft: (discountAmount?: number) => void;
  onIssueInvoice: (paymentDetails?: POSPaymentDetails, discountAmount?: number) => void;
  onPrintPreview?: () => void;
  isSavingDraft: boolean;
  isIssuing: boolean;
  activeDraftNumber?: string | null;
  initialVoucherCode?: string;
  /** Return to Gents / Ladies / Retail hub without a billing customer */
  onBackToPosHome?: () => void;
}

export const POSCart: React.FC<POSCartProps> = ({
  stylists: allEmployees,
  lines,
  selectedCustomer,
  onSelectCustomer,
  customerSelectDialogOpen,
  onCustomerSelectDialogOpenChange,
  onUpdateQuantity,
  onUpdateUnitPrice,
  onUpdateLineDiscount,
  onUpdatePerformer,
  onRemoveLine,
  onClearCart,
  onSaveDraft,
  onIssueInvoice,
  onPrintPreview,
  isSavingDraft,
  isIssuing,
  activeDraftNumber,
  initialVoucherCode,
  onBackToPosHome,
}) => {
  const [assignSameEmployee, setAssignSameEmployee] = React.useState(false);
  const [bulkPerformerId, setBulkPerformerId] = React.useState('');
  const [bulkAssignError, setBulkAssignError] = React.useState<string | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = React.useState(false);

  const [discountInput, setDiscountInput] = React.useState<string>('0');
  const [priceDrafts, setPriceDrafts] = React.useState<Record<string, string>>({});
  const [discountDrafts, setDiscountDrafts] = React.useState<Record<string, string>>({});

  const parseDraftUnitPrice = (raw: string | undefined, fallbackUnitPrice: number): number => {
    const draftActive = raw !== undefined;
    if (!draftActive) return fallbackUnitPrice;
    const trimmed = raw.replace(/,/g, '').trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') return 0;
    const val = parseFloat(trimmed);
    if (!Number.isFinite(val) || val < 0) return 0;
    return Math.round(val * 100) / 100;
  };

  const parseLineDiscountDraft = (raw: string | undefined, gross: number, committed: number): number => {
    if (raw === undefined) {
      return Math.min(gross, committed);
    }
    const trimmed = raw.replace(/,/g, '').trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') return 0;
    const val = parseFloat(trimmed);
    if (!Number.isFinite(val) || val <= 0) return 0;
    return Math.min(gross, Math.round(val * 100) / 100);
  };

  const lineGrossWithDraft = (line: CartLineItem) => {
    const unit = parseDraftUnitPrice(priceDrafts[line.id], line.unitPrice);
    return unit * line.quantity;
  };

  const lineDiscountWithDraft = (line: CartLineItem) => {
    const gross = lineGrossWithDraft(line);
    return parseLineDiscountDraft(
      discountDrafts[line.id],
      gross,
      line.lineDiscountAmount ?? 0,
    );
  };

  const lineNetWithDraft = (line: CartLineItem) => {
    const gross = lineGrossWithDraft(line);
    return gross - lineDiscountWithDraft(line);
  };

  const handleUnitPriceChange = (line: CartLineItem, raw: string) => {
    setPriceDrafts((prev) => ({ ...prev, [line.id]: raw }));
    const rounded = parseDraftUnitPrice(raw, line.unitPrice);
    if (Math.abs(rounded - line.unitPrice) > 0.0001) {
      onUpdateUnitPrice(line.id, rounded);
    }
  };

  const handleLineDiscountChange = (line: CartLineItem, raw: string) => {
    setDiscountDrafts((prev) => ({ ...prev, [line.id]: raw }));
    const unit = parseDraftUnitPrice(priceDrafts[line.id], line.unitPrice);
    const gross = unit * line.quantity;
    const amount = parseLineDiscountDraft(raw, gross, line.lineDiscountAmount ?? 0);
    if (Math.abs(amount - (line.lineDiscountAmount ?? 0)) > 0.0001) {
      onUpdateLineDiscount(line.id, amount);
    }
  };

  const commitPriceFromDraft = (lineId: string, fallbackUnitPrice: number) => {
    const raw = (priceDrafts[lineId] ?? String(fallbackUnitPrice)).replace(/,/g, '').trim();
    const val = parseFloat(raw);
    if (!Number.isFinite(val) || val < 0) {
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[lineId];
        return next;
      });
      return;
    }
    const rounded = Math.round(val * 100) / 100;
    onUpdateUnitPrice(lineId, rounded);
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
  };

  const commitLineDiscountFromDraft = (line: CartLineItem) => {
    const gross = lineGrossWithDraft(line);
    const existing = line.lineDiscountAmount ?? 0;
    const draftRaw = discountDrafts[line.id];
    const displayDefault = existing > 0 ? String(existing) : '';
    const amount = parseLineDiscountDraft(draftRaw ?? displayDefault, gross, existing);
    onUpdateLineDiscount(line.id, amount);
    setDiscountDrafts((prev) => {
      const next = { ...prev };
      delete next[line.id];
      return next;
    });
  };

  const lineDiscountInputValue = (line: CartLineItem) => {
    if (discountDrafts[line.id] !== undefined) {
      return discountDrafts[line.id];
    }
    const amount = line.lineDiscountAmount ?? 0;
    if (amount <= 0) {
      return '';
    }
    return String(amount);
  };

  const formatLineMoney = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const bulkEligibleStylists = React.useMemo(
    () => getStylistsEligibleForAllServiceLines(lines, allEmployees),
    [lines, allEmployees],
  );

  const handleBulkPerformerChange = (performerId: string) => {
    setBulkPerformerId(performerId);
    if (!performerId) {
      setBulkAssignError(null);
      return;
    }
    const emp = allEmployees.find((e) => e.id === performerId);
    if (!emp) return;
    const canPerform = getEligibleStylistsForLine(lines[0] ?? ({} as CartLineItem), allEmployees).some(
      (e) => e.id === emp.id,
    );
    if (!canPerform) {
      setBulkAssignError(`${getEmployeeDisplayName(emp)} is not eligible to perform salon services.`);
      return;
    }
    lines.filter(isServiceLine).forEach((line) => {
      onUpdatePerformer(line.id, emp.id, getEmployeeDisplayName(emp));
    });
    setBulkAssignError(null);
  };

  // Financial calculations — full cart (salon services + retail products).
  const cartGrossSubtotal = React.useMemo(
    () => lines.reduce((acc, line) => acc + lineGrossWithDraft(line), 0),
    [lines, priceDrafts, discountDrafts],
  );
  const serviceLineDiscountTotal = React.useMemo(
    () =>
      lines
        .filter(isServiceLine)
        .reduce((acc, line) => acc + lineDiscountWithDraft(line), 0),
    [lines, priceDrafts, discountDrafts],
  );
  const cartSubtotalAfterLineDiscounts = React.useMemo(
    () => lines.reduce((acc, line) => acc + lineNetWithDraft(line), 0),
    [lines, priceDrafts, discountDrafts],
  );

  const billDiscountAmount = React.useMemo(() => {
    const rawVal = parseFloat(discountInput) || 0;
    if (rawVal <= 0) return 0.0;
    return Math.min(cartSubtotalAfterLineDiscounts, rawVal);
  }, [cartSubtotalAfterLineDiscounts, discountInput]);

  const invoiceDiscountTotal = serviceLineDiscountTotal + billDiscountAmount;

  const taxAmount = 0.0;
  const totalAmount = Math.max(0, cartGrossSubtotal - invoiceDiscountTotal + taxAmount);

  // Multi-section check
  const sectionCodesInCart = Array.from(new Set(lines.map((l) => l.sectionCode)));
  const isMultiSection = sectionCodesInCart.length > 1;
  const isSupportedSectionMix = isSupportedCartSectionMix(sectionCodesInCart);

  const invoiceableServiceLines = lines.filter(isServiceLine);
  const allPerformersAssigned = serviceLinesMissingPerformer(lines).length === 0;
  const hasBillingCustomer = Boolean(selectedCustomer?.id);
  const canSubmit =
    lines.length > 0 &&
    hasBillingCustomer &&
    (invoiceableServiceLines.length === 0 || allPerformersAssigned) &&
    isSupportedSectionMix &&
    !isSavingDraft &&
    !isIssuing;

  const lineQtyTotal = lines.reduce((s, l) => s + l.quantity, 0);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[20px] border border-[#F3E8EE] bg-white p-3 shadow-sm dark:border-[#3D2444] dark:bg-[#1B111E] sm:rounded-[24px] sm:p-3.5 min-[1366px]:p-4">
      {/* 1. Header Matching Reference Image 2: "Billing Cart (1)" & "Clear All" */}
      <div className="flex shrink-0 items-center justify-between gap-2 pb-3 border-b border-[#F3E8EE] dark:border-[#3D2444]">
        <div className="flex items-center gap-2">
          <ShoppingCart size={18} className="text-[#70204F] dark:text-[#DCB0CC]" strokeWidth={2.2} />
          <h3 className="text-sm sm:text-base font-extrabold text-[#281B2A] dark:text-[#FAF0F5]">
            Billing Cart ({lineQtyTotal})
            {SHOW_INVOICE_DRAFT_UI && activeDraftNumber ? (
              <span className="ml-2 font-mono text-xs font-semibold text-[#70204F] dark:text-[#DCB0CC]">
                #{activeDraftNumber}
              </span>
            ) : null}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <CustomerDisplayConnectionStatus compact />
          {lines.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              disabled={isSavingDraft || isIssuing}
              className="flex items-center gap-1 text-xs font-semibold text-[#85778A] dark:text-[#A895A5] hover:text-rose-600 transition-colors disabled:opacity-40"
            >
              <Trash2 size={13} />
              Clear All
            </button>
          )}
          {onPrintPreview && lines.length > 0 && (
            <button
              type="button"
              onClick={onPrintPreview}
              title="Print preview"
              className="rounded-lg border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] p-1 text-[#85778A] dark:text-[#A895A5] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]"
            >
              <Printer size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 2. Billing customer (required before Pay Now) */}
      <div className="py-2.5 shrink-0 border-b border-[#F3E8EE] dark:border-[#3D2444]">
        {selectedCustomer ? (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-extrabold text-white">
              {selectedCustomer.fullName?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold text-emerald-950 dark:text-emerald-50">
                {selectedCustomer.fullName}
              </p>
              <p className="truncate font-mono text-[10px] text-emerald-800 dark:text-emerald-200/90">
                {selectedCustomer.mobileNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCustomerSelectDialogOpenChange(true)}
              className="shrink-0 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#26172A] dark:text-emerald-100"
            >
              Change
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-2.5 dark:border-amber-900/40 dark:bg-amber-950/25">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white dark:bg-[#331E38] text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                <UserCheck size={14} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5] leading-tight">Customer required</p>
                <p className="text-[10px] text-[#85778A] dark:text-[#A895A5]">
                  Enter mobile number when you open Gents, Ladies, or Retail
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCustomerSelectDialogOpenChange(true)}
              className="flex min-h-[40px] items-center gap-2 rounded-full border border-[#EBDDE8] bg-white px-4 py-2 text-sm font-semibold text-[#281B2A] shadow-2xs transition-colors hover:bg-[#FAF5F8] dark:border-[#3D2444] dark:bg-[#331E38] dark:text-[#FAF0F5] dark:hover:bg-[#3D2444] shrink-0"
            >
              <Search size={12} className="text-[#70204F] dark:text-[#DCB0CC]" />
              Select customer
            </button>
          </div>
        )}
        <CustomerDisplayCashierNotifications />
      </div>

      {/* 3. "Same stylist for all services" Checkbox Matching Reference Image 2 */}
      {invoiceableServiceLines.length > 0 && (
        <div className="py-2 shrink-0 border-b border-[#F3E8EE] dark:border-[#3D2444]">
          <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={assignSameEmployee}
                onChange={(e) => {
                  setAssignSameEmployee(e.target.checked);
                  if (!e.target.checked) {
                    setBulkPerformerId('');
                    setBulkAssignError(null);
                  }
                }}
                className="h-3.5 w-3.5 rounded border-[#EBDDE8] text-[#70204F] focus:ring-[#70204F]"
              />
              <span>Same stylist for all services</span>
            </div>
            <Users size={14} className="text-[#85778A] dark:text-[#A895A5]" />
          </label>

          {assignSameEmployee && (
            <div className="mt-2 space-y-1">
              <PosEmployeeSelect
                value={bulkPerformerId}
                onChange={handleBulkPerformerChange}
                placeholder="Select stylist for all lines…"
                needsAttention={!bulkPerformerId}
                options={bulkEligibleStylists.map((stylist) => ({
                  id: stylist.id,
                  label: getEmployeeDisplayName(stylist),
                }))}
              />
              {bulkAssignError && (
                <p className="text-[10px] font-medium text-amber-700 dark:text-amber-400">{bulkAssignError}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Notice Banners */}
      {isMultiSection && isSupportedSectionMix && (
        <div className="py-1.5 px-2 bg-[#FAF0F5] dark:bg-[#26172A] border-b border-[#F3E8EE] dark:border-[#3D2444] flex items-center gap-1.5 shrink-0 text-[10px] text-[#70204F] dark:text-[#DCB0CC]">
          <Sparkles size={12} className="shrink-0" />
          <span>
            <span>Combined bill: </span>
            {sectionCodesInCart.join(' & ')}. One payment; section totals reported separately.
          </span>
        </div>
      )}
      {isMultiSection && !isSupportedSectionMix && (
        <div className="py-1.5 px-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 flex items-center gap-1.5 shrink-0 text-[10px] text-amber-900 dark:text-amber-200">
          <Sparkles size={12} className="shrink-0" />
          <span>
            <span>Mixed-Section Bill: </span>
            Contains services across {sectionCodesInCart.join(' & ')}. Remove incompatible lines (e.g. Weddings).
          </span>
        </div>
      )}

      {/* 4. Scrollable Cart Items List Matching Reference Image 2 */}
      <div className="min-h-0 flex-1 overflow-y-auto py-2.5 pr-1 space-y-2">
        {lines.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC] border border-[#F3E8EE] dark:border-[#3D2444]">
              <Receipt size={22} strokeWidth={2} />
            </div>
            <p className="text-xs font-extrabold text-[#281B2A] dark:text-[#FAF0F5]">Cart is empty</p>
            <p className="mt-1 text-[11px] text-[#85778A] dark:text-[#A895A5]">
              Pick a service from the catalog to start billing
            </p>
          </div>
        ) : (
          lines.map((line) => {
            const retail = isRetailLine(line);
            const eligibleStylists = retail ? [] : getEligibleStylistsForLine(line, allEmployees);
            const draftUnit = parseDraftUnitPrice(priceDrafts[line.id], line.unitPrice);
            const lineGross = lineGrossWithDraft(line);
            const lineDiscount = lineDiscountWithDraft(line);
            const lineTotal = lineNetWithDraft(line);
            const lineDiscountActive = lineDiscount > 0.009;
            const priceAdjusted =
              line.catalogUnitPrice !== undefined &&
              Math.abs(draftUnit - line.catalogUnitPrice) > 0.009;

            return (
              <div
                key={line.id}
                className="rounded-2xl border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#231627] p-2.5 shadow-2xs hover:border-[#70204F]/30 dark:hover:border-[#9C2C6E] transition-all"
              >
                {/* Top Row: Thumbnail, Title, Price */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#FAF5F8] dark:bg-[#2A1B2F] border border-[#F3E8EE] dark:border-[#3D2444]">
                      <ServiceThumb name={line.serviceName} imageUrl={line.imageUrl} size="sm" />
                    </div>
                    <div className="min-w-0">
                      <h5 className="truncate text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">
                        {line.serviceName}
                      </h5>
                      {line.serializedUnit && line.unitBarcode ? (
                        <span className="text-[10px] text-[#85778A] dark:text-[#A895A5]">Unit: {line.unitBarcode}</span>
                      ) : null}
                      <div className="mt-2 grid w-full grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                        <div className="min-w-0">
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#85778A] dark:text-[#A895A5]">
                            Unit price
                            {line.quantity > 1 && !line.serializedUnit ? (
                              <span className="ml-1 font-semibold normal-case text-[#70204F] dark:text-[#DCB0CC]">
                                (×{line.quantity})
                              </span>
                            ) : null}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <span className="shrink-0 text-xs font-bold text-[#85778A] dark:text-[#A895A5]">LKR</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step="0.01"
                              value={priceDrafts[line.id] ?? String(line.unitPrice)}
                              onChange={(e) => handleUnitPriceChange(line, e.target.value)}
                              onBlur={() => commitPriceFromDraft(line.id, line.unitPrice)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                }
                              }}
                              className={`h-9 min-w-0 flex-1 rounded-xl border bg-white px-2.5 text-sm font-bold tabular-nums text-[#281B2A] focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/25 dark:bg-[#26172A] dark:text-[#FAF0F5] dark:focus:border-[#9C2C6E] ${
                                priceAdjusted
                                  ? 'border-amber-300 dark:border-amber-600/50'
                                  : 'border-[#EBDDE8] dark:border-[#3D2444]'
                              }`}
                              aria-label={`Unit price for ${line.serviceName}`}
                            />
                          </div>
                          {priceAdjusted && line.catalogUnitPrice !== undefined ? (
                            <button
                              type="button"
                              onClick={() => onUpdateUnitPrice(line.id, line.catalogUnitPrice!)}
                              className="mt-1 text-[10px] font-bold text-[#85778A] underline hover:text-[#70204F] dark:text-[#A895A5] dark:hover:text-[#DCB0CC]"
                            >
                              Reset to catalog LKR {formatLineMoney(line.catalogUnitPrice)}
                            </button>
                          ) : null}
                        </div>

                        {!retail ? (
                          <div className="min-w-0">
                            <p className="mb-1 text-[10px] font-bold text-black dark:text-[#FAF0F5]">
                              Line discount (LKR)
                            </p>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="0.01"
                                value={lineDiscountInputValue(line)}
                                onChange={(e) => handleLineDiscountChange(line, e.target.value)}
                                onBlur={() => commitLineDiscountFromDraft(line)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                placeholder="0.00"
                                className="h-9 min-w-0 flex-1 rounded-xl border border-[#EBDDE8] bg-white px-2.5 text-sm font-bold tabular-nums text-[#281B2A] focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/25 dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5] dark:focus:border-[#9C2C6E]"
                                aria-label={`Line discount in LKR for ${line.serviceName}`}
                              />
                            </div>
                            {lineDiscountActive ? (
                              <p className="mt-1 text-[10px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                                Applied: − LKR {formatLineMoney(lineDiscount)}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    {lineDiscountActive ? (
                      <span className="block text-[10px] font-medium text-[#85778A] dark:text-[#A895A5] line-through">
                        LKR {formatLineMoney(lineGross)}
                      </span>
                    ) : null}
                    <span className="text-xs font-black text-[#281B2A] dark:text-white">
                      LKR {formatLineMoney(lineTotal)}
                    </span>
                  </div>
                </div>

                {/* Bottom Row: Stylist Selector & Stepper */}
                <div className="mt-2.5 flex items-end justify-between gap-2">
                  {!retail && !assignSameEmployee ? (
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#85778A] dark:text-[#A895A5]">
                        Stylist
                      </p>
                      <PosEmployeeSelect
                        value={line.performerId || ''}
                        onChange={(employeeId) => {
                          const selectedEmp = eligibleStylists.find((emp) => emp.id === employeeId);
                          onUpdatePerformer(line.id, employeeId, getEmployeeDisplayName(selectedEmp));
                        }}
                        placeholder="Select Employee"
                        needsAttention={!line.performerId}
                        aria-label={`Employee for ${line.serviceName}`}
                        options={eligibleStylists.map((stylist) => ({
                          id: stylist.id,
                          label: getEmployeeDisplayName(stylist),
                        }))}
                      />
                    </div>
                  ) : !retail && assignSameEmployee ? (
                    <span className="text-[10px] font-medium text-[#85778A] dark:text-[#A895A5] truncate flex-1">
                      {line.performerName || 'Stylist pending'}
                    </span>
                  ) : (
                    <span className="flex-1" />
                  )}

                  {/* Retail: qty stepper; services: remove only (add again from catalog) */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {retail && !line.serializedUnit ? (
                      <div className="flex items-center rounded-lg border border-[#EBDDE8] bg-[#FAF8FA] p-0.5 shadow-2xs dark:border-[#3D2444] dark:bg-[#2A1B2F]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(line.id, line.quantity - 1)}
                          disabled={line.quantity <= 1}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#70204F] transition-colors hover:bg-white disabled:opacity-30 dark:text-[#DCB0CC] dark:hover:bg-[#3D2444]"
                          aria-label="Decrease quantity"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="min-w-[24px] text-center text-sm font-black tabular-nums text-[#281B2A] dark:text-white">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(line.id, line.quantity + 1)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#70204F] transition-colors hover:bg-white dark:text-[#DCB0CC] dark:hover:bg-[#3D2444]"
                          aria-label="Increase quantity"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    ) : !retail ? (
                      <span className="rounded-lg border border-[#EBDDE8] bg-[#FAF8FA] px-2.5 py-1 text-xs font-bold tabular-nums text-[#85778A] dark:border-[#3D2444] dark:bg-[#2A1B2F] dark:text-[#A895A5]">
                        Qty {line.quantity}
                      </span>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onRemoveLine(line.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-[#C4C9D1] transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-[#85778A] dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      title="Remove line"
                      aria-label={`Remove ${line.serviceName}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. Discount, Subtotal, Pay Now Button Matching Reference Image 2 */}
      <div className="shrink-0 pt-2.5 border-t border-[#F3E8EE] dark:border-[#3D2444] space-y-2.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">
              <Tag size={13} className="text-[#70204F] dark:text-[#DCB0CC]" />
              <span>Discount</span>
            </div>
            <span className="text-xs font-bold text-black dark:text-[#FAF0F5]">LKR</span>
          </div>

          <input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            value={discountInput === '0' ? '' : discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#EBDDE8] bg-[#FAF8FA] px-3 text-sm font-bold tabular-nums text-[#281B2A] placeholder:text-gray-400 focus:border-[#70204F] focus:outline-none dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5] dark:placeholder:text-[#85778A] dark:focus:border-[#9C2C6E]"
            aria-label="Cart discount amount in LKR"
          />
        </div>

        {/* Subtotal Row */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-semibold text-[#85778A] dark:text-[#A895A5]">Total</span>
          <span className="text-base sm:text-lg font-black text-[#281B2A] dark:text-white">
            LKR {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        {/* Warning Banner: "Assign a stylist to every service before Pay Now." */}
        {lines.length > 0 && !hasBillingCustomer && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
            <Info size={14} className="shrink-0" />
            <span>Select a customer before Pay Now.</span>
          </div>
        )}

        {lines.length > 0 && hasBillingCustomer && !allPerformersAssigned && (
          <div className="flex items-center gap-2 rounded-xl bg-[#FAF0F5] dark:bg-[#26172A] border border-[#F3E8EE] dark:border-[#3D2444] px-2.5 py-2 text-[11px] text-[#70204F] dark:text-[#DCB0CC]">
            <Info size={14} className="shrink-0" />
            <span>Assign a stylist to every service before Pay Now.</span>
          </div>
        )}

        {/* Primary Action Button: "💳 Pay Now →" matching Reference Image 2 */}
        <button
          type="button"
          aria-label="Pay Now"
          onClick={() => canSubmit && setIsCheckoutOpen(true)}
          disabled={!canSubmit}
          className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#70204F] text-base font-extrabold text-white shadow-md transition-all hover:bg-[#591A3F] hover:shadow-lg active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40 dark:bg-[#9C2C6E] dark:hover:bg-[#80225A] sm:text-lg"
        >
          <CreditCard size={16} />
          Pay Now
          <ArrowRight size={16} />
        </button>

        {SHOW_INVOICE_DRAFT_UI && (
          <button
            type="button"
            onClick={() => onSaveDraft(invoiceDiscountTotal)}
            disabled={lines.length === 0 || isSavingDraft || isIssuing}
            className="w-full text-center text-xs font-semibold text-[#85778A] dark:text-[#A895A5] hover:text-[#70204F] dark:hover:text-[#DCB0CC] transition-colors disabled:opacity-40"
          >
            {isSavingDraft ? 'Saving draft…' : 'Save as open bill (draft)'}
          </button>
        )}
      </div>

      <POSCheckoutPaymentDialog
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        totalAmount={totalAmount}
        subtotal={cartGrossSubtotal}
        discountAmount={invoiceDiscountTotal}
        lines={lines}
        selectedCustomer={selectedCustomer}
        isIssuing={isIssuing}
        initialVoucherCode={initialVoucherCode}
        onConfirm={(details) => {
          setIsCheckoutOpen(false);
          onIssueInvoice(details, invoiceDiscountTotal);
        }}
      />

      <POSCustomerSelectDialog
        isOpen={customerSelectDialogOpen}
        onClose={() => onCustomerSelectDialogOpenChange(false)}
        onSelectCustomer={(c) => {
          onSelectCustomer(c);
          onCustomerSelectDialogOpenChange(false);
        }}
        requiredForCheckout={lines.length > 0 || !selectedCustomer}
        requireSelection={!selectedCustomer}
        onBackToHome={!selectedCustomer ? onBackToPosHome : undefined}
        title={
          selectedCustomer
            ? 'Change billing customer'
            : 'Enter customer mobile number'
        }
      />
    </div>
  );
};
