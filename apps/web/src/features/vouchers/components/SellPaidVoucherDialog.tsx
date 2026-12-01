import * as React from 'react';
import { ShoppingBag, AlertCircle, Banknote, CreditCard, Building2, Split, X, UserPlus, UserCheck, Coins } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useVouchersControllerIssuePaidVoucher } from '@/generated/api/vouchers-gift-cards/vouchers-gift-cards';
import { useCustomersControllerFindAll } from '@/generated/api/customers/customers';
import { useCardTerminalsControllerFindAll } from '@/generated/api/card-terminals/card-terminals';
import { useBankAccountsControllerFindAll } from '@/generated/api/bank-accounts/bank-accounts';
import { useCashDrawerControllerGetCurrentSession } from '@/generated/api/cash-drawer/cash-drawer';
import { InlineCustomerRegisterForm } from '@/features/customers/components/InlineCustomerRegisterForm';
import { CustomerSearch } from '@/features/customers/components/CustomerSearch';
import type { CustomerLookupItemDto } from '@/generated/api/model';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';

interface SellPaidVoucherDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (voucher: any) => void;
}

export const SellPaidVoucherDialog: React.FC<SellPaidVoucherDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen) return null;

  const [faceValue, setFaceValue] = React.useState<string>('2000');
  const [serialNumber, setSerialNumber] = React.useState<string>('');
  const [purchaserCustomerId, setPurchaserCustomerId] = React.useState<string>('');
  const [validityDays, setValidityDays] = React.useState<number>(90);
  const [paymentMethod, setPaymentMethod] = React.useState<'CASH' | 'CARD' | 'BANK_TRANSFER' | 'SPLIT'>('CASH');

  // Payment states
  const [cashTendered, setCashTendered] = React.useState<string>('2000');
  const [selectedTerminalId, setSelectedTerminalId] = React.useState<string>('');
  const [cardSlipRef, setCardSlipRef] = React.useState<string>('');
  const [selectedBankAccountId, setSelectedBankAccountId] = React.useState<string>('');
  const [bankTransferRef, setBankTransferRef] = React.useState<string>('');

  // Split states
  const [splitCashAmount, setSplitCashAmount] = React.useState<string>('2500');
  const [splitCardAmount, setSplitCardAmount] = React.useState<string>('2500');

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = React.useState<{ id: string; fullName: string; mobileNumber: string; customerCode?: string } | null>(null);
  const [isSearchMode, setIsSearchMode] = React.useState<boolean>(false);
  const [isCreatingInlineCustomer, setIsCreatingInlineCustomer] = React.useState<boolean>(false);
  const [initialCustomerQuery, setInitialCustomerQuery] = React.useState<string>('');

  const issueMutation = useVouchersControllerIssuePaidVoucher();
  const { data: customersRaw, refetch: refetchCustomers } = useCustomersControllerFindAll({ limit: 100 });
  const customers = ((customersRaw as unknown as { items?: any[] })?.items || []) as any[];

  React.useEffect(() => {
    if (!isOpen) {
      setPurchaserCustomerId('');
      setSelectedCustomer(null);
      setIsSearchMode(false);
      setIsCreatingInlineCustomer(false);
      setInitialCustomerQuery('');
    }
  }, [isOpen]);

  const handleSelectCustomerFromDropdown = (id: string) => {
    setPurchaserCustomerId(id);
    if (!id) {
      setSelectedCustomer(null);
    } else {
      const found = customers.find((c) => c.id === id);
      if (found) {
        setSelectedCustomer({
          id: found.id,
          fullName: found.fullName,
          mobileNumber: found.mobileNumber,
          customerCode: found.customerCode,
        });
      }
    }
  };

  const handleSelectCustomerFromSearch = (c: CustomerLookupItemDto) => {
    setPurchaserCustomerId(c.id);
    setSelectedCustomer({
      id: c.id,
      fullName: c.fullName,
      mobileNumber: c.mobileNumber,
      customerCode: c.customerCode,
    });
  };

  const { data: drawerRaw } = useCashDrawerControllerGetCurrentSession({
    query: { enabled: isOpen, staleTime: 8000 },
  });
  const drawerData =
    (drawerRaw as { data?: { hasActiveSession?: boolean } })?.data ?? (drawerRaw as { hasActiveSession?: boolean });
  const drawerOpen = Boolean(drawerData?.hasActiveSession);

  const { data: terminalsData } = useCardTerminalsControllerFindAll({ isActive: true });
  const terminals = ((terminalsData as unknown as { items?: any[]; data?: any[] })?.items ||
    (terminalsData as any)?.data ||
    []) as any[];

  const { data: bankAccountsData } = useBankAccountsControllerFindAll({ isActive: true });
  const bankAccounts = ((bankAccountsData as unknown as { items?: any[]; data?: any[] })?.items ||
    (bankAccountsData as any)?.data ||
    []) as any[];

  const faceNum = parseFloat(faceValue) || 0;
  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = tenderedNum > faceNum ? tenderedNum - faceNum : 0;

  const handleFaceValueChange = (val: string) => {
    setFaceValue(val);
    setCashTendered(val);
    const num = parseFloat(val) || 0;
    const half = (num / 2).toFixed(2);
    setSplitCashAmount(half);
    setSplitCardAmount(half);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!serialNumber.trim()) {
      setErrorMessage('Voucher serial number is required. Please enter the physical voucher code.');
      return;
    }

    const faceNum = parseFloat(faceValue);
    if (!faceNum || faceNum <= 0) {
      setErrorMessage('Please enter a valid voucher face value.');
      return;
    }

    if ((paymentMethod === 'CASH' || (paymentMethod === 'SPLIT' && parseFloat(splitCashAmount) > 0)) && !drawerOpen) {
      setErrorMessage('Cash Drawer is currently CLOSED. Please open the cash drawer session first.');
      return;
    }

    const payments: any[] = [];
    if (paymentMethod === 'CASH') {
      const tendered = parseFloat(cashTendered);
      if (isNaN(tendered) || tendered < faceNum) {
        setErrorMessage(
          `Cash tendered (LKR ${(tendered || 0).toFixed(2)}) cannot be less than voucher face value (LKR ${faceNum.toFixed(2)}).`
        );
        return;
      }
      payments.push({
        method: 'CASH',
        amount: faceNum,
        cashTendered: tendered,
      });
    } else if (paymentMethod === 'CARD') {
      if (!selectedTerminalId || !cardSlipRef.trim()) {
        setErrorMessage('Please select a card terminal and enter the card approval slip reference.');
        return;
      }
      payments.push({
        method: 'CARD',
        amount: faceNum,
        cardTerminalId: selectedTerminalId,
        cardSlipRef: cardSlipRef.trim(),
      });
    } else if (paymentMethod === 'BANK_TRANSFER') {
      if (!selectedBankAccountId || !bankTransferRef.trim()) {
        setErrorMessage('Please select a destination bank account and enter deposit reference.');
        return;
      }
      payments.push({
        method: 'BANK_TRANSFER',
        amount: faceNum,
        bankAccountId: selectedBankAccountId,
        bankTransferRef: bankTransferRef.trim(),
      });
    } else if (paymentMethod === 'SPLIT') {
      const cAmt = parseFloat(splitCashAmount) || 0;
      const cdAmt = parseFloat(splitCardAmount) || 0;
      if (Math.abs(cAmt + cdAmt - faceNum) > 0.01) {
        setErrorMessage(`Split payments sum (LKR ${(cAmt + cdAmt).toFixed(2)}) must equal face value (LKR ${faceNum.toFixed(2)})`);
        return;
      }
      if (cAmt > 0) {
        payments.push({
          method: 'CASH',
          amount: cAmt,
          cashTendered: cAmt,
        });
      }
      if (cdAmt > 0) {
        if (!selectedTerminalId || !cardSlipRef.trim()) {
          setErrorMessage('Please select a card terminal and enter slip reference for the card portion.');
          return;
        }
        payments.push({
          method: 'CARD',
          amount: cdAmt,
          cardTerminalId: selectedTerminalId,
          cardSlipRef: cardSlipRef.trim(),
        });
      }
    }

    try {
      const res = await issueMutation.mutateAsync({
        data: {
          faceValue: faceNum,
          purchasePrice: faceNum,
          serialNumber: serialNumber.trim() || undefined,
          purchaserCustomerId: purchaserCustomerId || undefined,
          validityDays,
          payments,
        },
      });

      invalidateQueriesByDomain({ vouchers: true, cashDrawer: true, invoices: true });
      onSuccess(res);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Failed to sell paid voucher');
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
        <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-[#70204F] text-white">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-pink-200" />
              <div>
                <h3 className="text-sm font-bold">Sell paid voucher</h3>
                <p className="text-[11px] text-pink-200">Collect payment and issue a paid salon voucher</p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="text-pink-200 hover:text-white p-1">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs text-stone-800">
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Serial Number from Physical Book */}
            <div>
              <label className="font-bold text-stone-700 block mb-1">
                Voucher Serial Number (Physical Book) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value.toUpperCase())}
                placeholder="e.g. 1001 or HA-0042"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono font-bold text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                required
              />
            </div>

            {/* Voucher Face Value Presets */}
            <div>
              <label className="font-bold text-stone-700 block mb-1">Voucher Face Value (LKR)</label>
              <div className="flex gap-2 mb-2">
                {['1000', '2000', '5000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleFaceValueChange(preset)}
                    className={`flex-1 py-1.5 rounded-xl border font-bold text-xs ${
                      faceValue === preset
                        ? 'border-[#70204F] bg-[#70204F]/10 text-[#70204F]'
                        : 'border-stone-200 bg-stone-50 text-stone-700'
                    }`}
                  >
                    LKR {preset}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="100"
                step="any"
                value={faceValue}
                onChange={(e) => handleFaceValueChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono font-bold text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                required
              />
            </div>

            {/* Purchaser Client */}
            <div>
              <label className="font-bold text-stone-700 block mb-1">Purchaser Client</label>

              {isCreatingInlineCustomer ? (
                <InlineCustomerRegisterForm
                  initialQuery={initialCustomerQuery}
                  onSuccess={(created) => {
                    setPurchaserCustomerId(created.id);
                    setSelectedCustomer({
                      id: created.id,
                      fullName: created.fullName,
                      mobileNumber: created.mobileNumber,
                      customerCode: created.customerCode,
                    });
                    setIsCreatingInlineCustomer(false);
                    setInitialCustomerQuery('');
                    refetchCustomers();
                  }}
                  onCancel={() => {
                    setIsCreatingInlineCustomer(false);
                    setInitialCustomerQuery('');
                  }}
                  className="mb-2"
                />
              ) : selectedCustomer ? (
                <div className="flex items-center justify-between rounded-xl border border-[#70204F]/20 bg-[#70204F]/5 px-2.5 py-1.5 min-h-[38px]">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#70204F] text-white shrink-0">
                      <UserCheck size={12} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-900 truncate">
                        {selectedCustomer.fullName}
                      </p>
                      <p className="text-[10px] text-stone-500 font-mono truncate">
                        {selectedCustomer.customerCode ? `${selectedCustomer.customerCode} • ` : ''}
                        {selectedCustomer.mobileNumber}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setPurchaserCustomerId('');
                    }}
                    className="text-[11px] text-stone-500 hover:text-stone-900 hover:underline px-1 py-0.5 ml-1 shrink-0 font-medium"
                  >
                    Clear
                  </button>
                </div>
              ) : isSearchMode ? (
                <div className="space-y-1">
                  <CustomerSearch
                    onSelectCustomer={handleSelectCustomerFromSearch}
                    onCreateInline={(queryText) => {
                      setInitialCustomerQuery(queryText);
                      setIsCreatingInlineCustomer(true);
                    }}
                    placeholder="Type phone or name..."
                    className="w-full text-xs"
                  />
                  <div className="flex items-center justify-between text-[10px] text-stone-400 px-0.5">
                    <button
                      type="button"
                      onClick={() => setIsSearchMode(false)}
                      className="text-[#70204F] hover:underline"
                    >
                      Switch to dropdown list
                    </button>
                    <span>Walk-in if empty</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex gap-1.5">
                    <select
                      value={purchaserCustomerId}
                      onChange={(e) => handleSelectCustomerFromDropdown(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                    >
                      <option value="">Walk-in Client</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({c.mobileNumber})
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setInitialCustomerQuery('');
                        setIsCreatingInlineCustomer(true);
                      }}
                      className="h-[38px] px-2.5 rounded-xl border-stone-200 text-[#70204F] hover:bg-[#70204F]/10 font-bold shrink-0 flex items-center gap-1 text-xs"
                      title="Create new customer"
                    >
                      <UserPlus size={13} />
                      <span>New</span>
                    </Button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-stone-400 px-0.5">
                    <button
                      type="button"
                      onClick={() => setIsSearchMode(true)}
                      className="text-[#70204F] hover:underline"
                    >
                      Search by phone / name
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Validity Period */}
            <div>
              <label className="font-bold text-stone-700 block mb-1">Validity (Days)</label>
              <select
                value={validityDays}
                onChange={(e) => setValidityDays(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]"
              >
                <option value={0}>No expiry date</option>
                <option value={30}>30 Days (1 Month)</option>
                <option value={60}>60 Days (2 Months)</option>
                <option value={90}>90 Days (Recommended)</option>
                <option value={180}>180 Days (6 Months)</option>
                <option value={365}>365 Days (1 Year)</option>
              </select>
            </div>

            {/* Payment Method Selector */}
            <div>
              <label className="font-bold text-stone-700 block mb-1.5">Payment Method</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'CASH', label: 'Cash', icon: Banknote },
                  { id: 'CARD', label: 'Card', icon: CreditCard },
                  { id: 'SPLIT', label: 'Split', icon: Split },
                  { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: Building2 },
                ].map((m) => {
                  const Icon = m.icon;
                  const isSel = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id as any)}
                      className={`flex flex-col items-center justify-center p-2 rounded-xl border font-bold text-xs gap-1 transition-all ${
                        isSel
                          ? 'border-[#70204F] bg-[#70204F] text-white shadow-xs'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <Icon size={16} />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Method Details */}
            {paymentMethod === 'CASH' && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2.5">
                <div className="flex justify-between items-center text-xs">
                  <label htmlFor="cash-tendered-input" className="font-bold text-stone-700">
                    Cash Tendered (LKR)
                  </label>
                  <span className="text-stone-500 text-[11px]">Requires open cash drawer</span>
                </div>
                <input
                  id="cash-tendered-input"
                  type="number"
                  min={faceNum || 0}
                  step="any"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-mono font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  placeholder="Amount handed by client"
                  required
                />

                {/* Balance / Change to Return Banner */}
                <div
                  data-testid="cash-change-banner"
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                    tenderedNum >= faceNum
                      ? changeDue > 0
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-stone-100/80 border-stone-200 text-stone-700'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Coins
                      size={16}
                      className={
                        tenderedNum >= faceNum
                          ? changeDue > 0
                            ? 'text-emerald-600'
                            : 'text-stone-500'
                          : 'text-amber-600'
                      }
                    />
                    <span className="font-semibold">
                      {tenderedNum >= faceNum
                        ? changeDue > 0
                          ? 'Balance / Change to Return:'
                          : 'Exact Cash Tendered:'
                        : 'Insufficient Cash Tendered (Shortfall):'}
                    </span>
                  </div>
                  <div className="font-mono text-sm font-extrabold">
                    LKR{' '}
                    {tenderedNum >= faceNum
                      ? changeDue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : (faceNum - tenderedNum).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'CARD' && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Select Card Machine</label>
                  <select
                    value={selectedTerminalId}
                    onChange={(e) => setSelectedTerminalId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
                    required
                  >
                    <option value="">Select terminal...</option>
                    {terminals.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.terminalName || t.name} ({t.terminalCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Slip Reference / Txn ID</label>
                  <input
                    type="text"
                    value={cardSlipRef}
                    onChange={(e) => setCardSlipRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
                    placeholder="e.g. SLIP-99881"
                    required
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'BANK_TRANSFER' && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                  Voucher will remain <strong>PENDING_PAYMENT</strong> until confirmed by a manager.
                </p>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Destination Bank Account</label>
                  <select
                    value={selectedBankAccountId}
                    onChange={(e) => setSelectedBankAccountId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
                    required
                  >
                    <option value="">Select bank account...</option>
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankName} - {b.accountAlias || b.accountHolderName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Deposit Slip / Reference</label>
                  <input
                    type="text"
                    value={bankTransferRef}
                    onChange={(e) => setBankTransferRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
                    placeholder="e.g. BT-908123"
                    required
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'SPLIT' && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Cash Portion (LKR)</label>
                    <input
                      type="number"
                      value={splitCashAmount}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSplitCashAmount(val);
                        const c = parseFloat(val) || 0;
                        setSplitCardAmount((parseFloat(faceValue) - c).toFixed(2));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-mono font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Card Portion (LKR)</label>
                    <input
                      type="number"
                      value={splitCardAmount}
                      onChange={(e) => setSplitCardAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-mono font-bold"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Card Terminal &amp; Slip</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedTerminalId}
                      onChange={(e) => setSelectedTerminalId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
                      required
                    >
                      <option value="">Terminal...</option>
                      {terminals.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.terminalName || t.name} ({t.terminalCode})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={cardSlipRef}
                      onChange={(e) => setCardSlipRef(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
                      placeholder="Slip ref..."
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-4 border-t border-stone-100 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} className="rounded-xl">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={issueMutation.isPending || (paymentMethod === 'CASH' && tenderedNum < faceNum)}
                className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-bold rounded-xl disabled:opacity-50"
              >
                {issueMutation.isPending ? 'Processing Payment...' : 'Confirm & Collect Payment'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </AppModalPortal>
  );
};
