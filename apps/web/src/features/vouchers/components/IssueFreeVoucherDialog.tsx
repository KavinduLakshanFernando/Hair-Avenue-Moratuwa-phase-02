import * as React from 'react';
import { X, Ticket, AlertCircle, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useVouchersControllerIssueFreeVoucher } from '@/generated/api/vouchers-gift-cards/vouchers-gift-cards';
import { useCustomersControllerFindAll } from '@/generated/api/customers/customers';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useServicesControllerFindAll } from '@/generated/api/services/services';
import { InlineCustomerRegisterForm } from '@/features/customers';
import { VoucherSectionMultiSelect } from './VoucherSectionMultiSelect';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';

interface IssueFreeVoucherDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (voucher: any) => void;
}

const ISSUE_REASONS = [
  'Birthday Gift',
  'Customer Appreciation',
  'Promotional Offer',
  'Service Recovery',
  'Management Gift',
  'Special Occasion',
  'Other',
];

export const IssueFreeVoucherDialog: React.FC<IssueFreeVoucherDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen) return null;

  const [benefitType, setBenefitType] = React.useState<'FIXED_AMOUNT' | 'PERCENTAGE' | 'SERVICE'>('FIXED_AMOUNT');
  const [serialNumber, setSerialNumber] = React.useState<string>('');
  const [faceValue, setFaceValue] = React.useState<string>('2000');
  const [percentageValue, setPercentageValue] = React.useState<string>('20');
  const [selectedServiceId, setSelectedServiceId] = React.useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string>('');
  const [recipientName, setRecipientName] = React.useState<string>('');
  const [recipientPhone, setRecipientPhone] = React.useState<string>('');
  const [validityDays, setValidityDays] = React.useState<number>(90);
  const [issueReason, setIssueReason] = React.useState<string>('Customer Appreciation');
  const [customReason, setCustomReason] = React.useState<string>('');
  const [selectedSectionIds, setSelectedSectionIds] = React.useState<string[]>([]);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Inline Customer Registration states (avoids nested popup modal)
  const [isCreatingInlineCustomer, setIsCreatingInlineCustomer] = React.useState<boolean>(false);

  const issueMutation = useVouchersControllerIssueFreeVoucher();
  const { data: customersRaw, refetch: refetchCustomers } = useCustomersControllerFindAll({ limit: 100 });
  const customers = ((customersRaw as unknown as { items?: any[] })?.items || []) as any[];

  React.useEffect(() => {
    if (!isOpen) {
      setSelectedCustomerId('');
      setRecipientName('');
      setRecipientPhone('');
      setIsCreatingInlineCustomer(false);
    }
  }, [isOpen]);

  const { data: sectionsRaw } = useSectionsControllerFindAll();
  const sections = (Array.isArray(sectionsRaw) ? sectionsRaw : ((sectionsRaw as any)?.data || [])) as any[];

  const { data: servicesRaw } = useServicesControllerFindAll({ isActive: true });
  const services = ((servicesRaw as unknown as { items?: any[] })?.items || []) as any[];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!serialNumber.trim()) {
      setErrorMessage('Voucher serial number is required. Please enter the physical voucher code.');
      return;
    }

    const finalReason = issueReason === 'Other' ? customReason.trim() : issueReason;
    if (!finalReason) {
      setErrorMessage('Please specify a mandatory issue reason.');
      return;
    }

    try {
      const res = await issueMutation.mutateAsync({
        data: {
          benefitType,
          issueReason: finalReason,
          serialNumber: serialNumber.trim() || undefined,
          faceValue: benefitType === 'FIXED_AMOUNT' ? parseFloat(faceValue) : undefined,
          percentageValue: benefitType === 'PERCENTAGE' ? parseFloat(percentageValue) : undefined,
          serviceId: benefitType === 'SERVICE' ? selectedServiceId : undefined,
          recipientCustomerId: selectedCustomerId || undefined,
          recipientName: recipientName.trim() || undefined,
          recipientPhone: recipientPhone.trim() || undefined,
          validityDays,
          allowedSectionIds: selectedSectionIds.length > 0 ? selectedSectionIds : undefined,
        },
      });

      invalidateQueriesByDomain({ vouchers: true, cashDrawer: true, invoices: true });
      onSuccess(res);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Failed to issue complimentary voucher');
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
        <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-[#70204F] text-white">
            <div className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-pink-200" />
              <div>
                <h3 className="text-sm font-bold">Issue Free / Complimentary Voucher</h3>
                <p className="text-[11px] text-pink-200">Authorized salon gift and promotional discounts</p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="text-pink-200 hover:text-white p-1">
              <X size={18} />
            </button>
          </div>

          {/* Form */}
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
                placeholder="e.g. 1002 or HA-FREE-01"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono font-bold text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                required
              />
            </div>

            {/* Benefit Type Tabs */}
            <div>
              <label className="font-bold text-stone-700 block mb-1.5">Complimentary Benefit Type</label>
              <div className="grid grid-cols-3 gap-2">
                {(['FIXED_AMOUNT', 'PERCENTAGE', 'SERVICE'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setBenefitType(t)}
                    className={`py-2 px-3 rounded-xl border text-center font-bold transition-all ${
                      benefitType === t
                        ? 'border-[#70204F] bg-[#70204F] text-white shadow-xs'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {t === 'FIXED_AMOUNT' ? 'Fixed LKR' : t === 'PERCENTAGE' ? 'Percentage %' : 'Free Service'}
                  </button>
                ))}
              </div>
            </div>

            {/* Benefit Value Input */}
            {benefitType === 'FIXED_AMOUNT' && (
              <div>
                <label className="font-bold text-stone-700 block mb-1">Discount Amount (LKR)</label>
                <div className="flex gap-2 mb-2">
                  {['1000', '2000', '5000'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFaceValue(preset)}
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
                  min="1"
                  step="any"
                  value={faceValue}
                  onChange={(e) => setFaceValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  placeholder="e.g. 2000"
                  required
                />
              </div>
            )}

            {benefitType === 'PERCENTAGE' && (
              <div>
                <label className="font-bold text-stone-700 block mb-1">Discount Percentage (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={percentageValue}
                  onChange={(e) => setPercentageValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  placeholder="e.g. 20"
                  required
                />
              </div>
            )}

            {benefitType === 'SERVICE' && (
              <div>
                <label className="font-bold text-stone-700 block mb-1">Entitled Service</label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  required
                >
                  <option value="">Select a service...</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.serviceCode}) - LKR {s.price}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Customer Recipient */}
            <div>
              <label className="font-bold text-stone-700 block mb-1">Select Customer (Optional)</label>

              {isCreatingInlineCustomer ? (
                <InlineCustomerRegisterForm
                  onSuccess={(created) => {
                    setSelectedCustomerId(created.id);
                    setRecipientName(created.fullName);
                    setRecipientPhone(created.mobileNumber);
                    setIsCreatingInlineCustomer(false);
                    refetchCustomers();
                  }}
                  onCancel={() => setIsCreatingInlineCustomer(false)}
                  className="mb-3"
                />
              ) : (
                <div className="flex gap-1.5 mb-3">
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      const cust = customers.find((c) => c.id === e.target.value);
                      if (cust) {
                        setRecipientName(cust.fullName);
                        setRecipientPhone(cust.mobileNumber);
                      }
                    }}
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  >
                    <option value="">Walk-in / Unregistered</option>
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
                      setIsCreatingInlineCustomer(true);
                    }}
                    className="h-[38px] px-2.5 rounded-xl border-stone-200 text-[#70204F] hover:bg-[#70204F]/10 font-bold shrink-0 flex items-center gap-1 text-xs"
                    title="Create new customer"
                  >
                    <UserPlus size={13} />
                    <span>New</span>
                  </Button>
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
                <option value={7}>7 Days</option>
                <option value={15}>15 Days</option>
                <option value={30}>30 Days (1 Month)</option>
                <option value={60}>60 Days (2 Months)</option>
                <option value={90}>90 Days (Default)</option>
                <option value={180}>180 Days (6 Months)</option>
                <option value={365}>365 Days (1 Year)</option>
              </select>
            </div>

            {/* Recipient Details */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-stone-700 block mb-1">Recipient Name</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  placeholder="e.g. Kasun Perera"
                />
              </div>
              <div>
                <label className="font-bold text-stone-700 block mb-1">Recipient Phone</label>
                <input
                  type="text"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  placeholder="e.g. 0771234567"
                />
              </div>
            </div>

            {/* Mandatory Reason */}
            <div>
              <label className="font-bold text-stone-700 block mb-1">
                Mandatory Issue Reason <span className="text-rose-500">*</span>
              </label>
              <select
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                required
              >
                {ISSUE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              {issueReason === 'Other' && (
                <input
                  type="text"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Enter specific justification..."
                  className="mt-2 w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  required
                />
              )}
            </div>

            {/* Allowed Sections */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-stone-700">Eligible Salon Sections</label>
                <span className="text-[11px] text-stone-400">Leave unselected for All Sections</span>
              </div>
              <VoucherSectionMultiSelect
                sections={sections}
                selectedSectionIds={selectedSectionIds}
                onChange={setSelectedSectionIds}
              />
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-stone-100 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} className="rounded-xl">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={issueMutation.isPending}
                className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-bold rounded-xl"
              >
                {issueMutation.isPending ? 'Issuing...' : 'Confirm & Issue Free Voucher'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </AppModalPortal>
  );
};
