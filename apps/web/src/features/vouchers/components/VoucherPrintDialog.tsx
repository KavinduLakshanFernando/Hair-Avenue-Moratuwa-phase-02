import * as React from 'react';
import { Printer, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useVouchersControllerGetPrintableVoucher } from '@/generated/api/vouchers-gift-cards/vouchers-gift-cards';

interface VoucherPrintDialogProps {
  isOpen: boolean;
  onClose: () => void;
  voucherId: string | null;
  isReprint?: boolean;
}

export const VoucherPrintDialog: React.FC<VoucherPrintDialogProps> = ({
  isOpen,
  onClose,
  voucherId,
  isReprint = false,
}) => {
  if (!isOpen || !voucherId) return null;

  const { data: voucher, isLoading, error } = useVouchersControllerGetPrintableVoucher(
    voucherId,
    { isReprint: isReprint ? 'true' : 'false' },
    { query: { enabled: isOpen && Boolean(voucherId) } },
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="voucher-print-overlay invoice-print-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:static print:bg-transparent print:p-0 backdrop-blur-xs">
        <div className="voucher-print-dialog invoice-print-dialog relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden print:static print:border-none print:shadow-none print:w-full print:overflow-visible print:m-0">
          {/* Action Bar (hidden in print) */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-50 print:hidden">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#70204F]" />
              <h3 className="text-sm font-bold text-stone-900">
                {isReprint ? 'Reprint Voucher Slip' : 'Print Voucher Slip'}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={handlePrint}
                disabled={isLoading || !voucher}
                className="gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white font-semibold rounded-xl text-xs"
              >
                <Printer size={14} />
                Print
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onClose}
                className="rounded-xl text-xs font-semibold"
              >
                Close
              </Button>
            </div>
          </div>

          {/* Printable Voucher Card */}
          <div className="p-8 print:p-2 text-stone-800 space-y-6 print:space-y-3 printable-area">
            {isLoading ? (
              <div className="py-12 text-center text-xs text-stone-500">Loading voucher preview...</div>
            ) : error || !voucher ? (
              <div className="py-12 text-center text-xs text-rose-600">Failed to load voucher slip.</div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-[#70204F]/40 p-6 print:p-3 print:rounded-xl print:border print:border-dashed print:border-[#70204F] bg-gradient-to-br from-amber-50/40 via-white to-pink-50/30 relative overflow-hidden print:overflow-visible">
                {/* Salon Branding */}
                <div className="text-center space-y-1 pb-4 border-b border-stone-200 print:pb-2">
                  <h2 className="text-xl font-black tracking-wider uppercase text-[#70204F] print:text-base">
                    {voucher.salonName}
                  </h2>
                  <p className="text-[11px] text-stone-500 print:text-[10px]">{voucher.branch}</p>
                  <p className="text-[10px] text-stone-400 print:text-[9px]">{voucher.address} • {voucher.phone}</p>
                </div>

                {/* Voucher Type & Code */}
                <div className="py-6 text-center space-y-2 print:py-3 print:space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#70204F] text-white print:text-[10px] print:py-0.5">
                    {voucher.type === 'PAID' ? 'Paid voucher' : 'Complimentary voucher'}
                  </div>
                  <div className="text-3xl font-black font-mono tracking-widest text-stone-900 print:text-xl">
                    #{voucher.voucherCode}
                  </div>
                  <div className="text-2xl font-black text-[#70204F] print:text-lg">
                    {voucher.benefitSummary}
                  </div>
                  {voucher.recipientName && (
                    <p className="text-xs text-stone-600 font-medium print:text-[10px]">
                      Specially presented to: <span className="font-bold text-stone-900">{voucher.recipientName}</span>
                    </p>
                  )}
                </div>

                {/* Validity Details */}
                <div className="grid grid-cols-2 gap-3 py-3 border-t border-b border-stone-200 text-xs print:py-2 print:text-[10px]">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 print:text-[9px]">Valid From</span>
                    <p className="font-semibold text-stone-800">
                      {new Date(voucher.validFrom).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-stone-400 print:text-[9px]">Valid Until</span>
                    <p className="font-bold text-rose-700">
                      {new Date(voucher.expiresAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                </div>

                {/* Eligible Sections */}
                <div className="py-3 text-xs space-y-1 print:py-2 print:text-[10px]">
                  <span className="text-[10px] uppercase font-bold text-stone-400 print:text-[9px]">Applicable Sections</span>
                  <div className="flex flex-wrap gap-1.5">
                    {voucher.applicableSections?.map((s: string, idx: number) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium text-[10px] print:text-[9px] print:bg-stone-50 print:border print:border-stone-200">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Terms and Conditions */}
                <div className="pt-3 border-t border-stone-200 text-[10px] text-stone-500 space-y-1 print:pt-2 print:text-[9px]">
                  <p className="font-bold text-stone-700">Terms &amp; Conditions:</p>
                  <p>{voucher.terms}</p>
                  <div className="flex justify-between items-center pt-2 text-[9px] text-stone-400 print:pt-1">
                    <span>Issued By: {voucher.issuedByName}</span>
                    {voucher.isReprint && <span className="font-bold text-amber-700">(Reprint Copy)</span>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};
