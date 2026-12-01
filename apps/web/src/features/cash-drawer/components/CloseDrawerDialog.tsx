import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  X,
  AlertCircle,
  Coins,
  CheckCircle2,
  Calendar,
  Clock,
  User,
  Timer,
  BarChart2,
  Receipt,
  Calculator,
  Printer,
  Download,
} from 'lucide-react';
import {
  closeCashDrawerSchema,
  type CloseCashDrawerFormData,
} from '../schemas/cash-drawer.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { SALON_BRANDING } from '@/lib/salonBranding';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/context/AuthContext';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import type { CashDrawerSessionResponseDto } from '@/generated/api/model';
import {
  DEFAULT_CASH_DRAWER_POLICY,
  sumDenominationMap,
  buildClosingDenominationBreakdownPayload,
  type CashDrawerPolicy,
} from '../constants/cash-drawer-policy';
import type { SessionSummaryData } from './SessionDailySummary';
import { downloadPrintableAreaAsPdf } from '@/lib/downloadPrintablePdf';

function CashDrawerModalIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="13" width="18" height="8" rx="2" />
      <path d="M5 13V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7" />
      <rect x="7" y="7" width="10" height="3" rx="1" />
      <line x1="8" y1="17" x2="16" y2="17" />
    </svg>
  );
}

function LadiesSectionIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="10.5" cy="7" r="4" />
      <path d="M14.5 4c1.5 1 2.5 3 2.5 5.5 0 2-1 4-2.5 5.5" />
    </svg>
  );
}

function GentsSectionIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="11" cy="7" r="4" />
      <path d="M7.5 7.5v2.5a3.5 3.5 0 0 0 7 0V7.5" />
    </svg>
  );
}

function RetailSectionIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

const DEFAULT_DENOM_LIST = [5000, 2000, 1000, 500, 100, 50, 20];

interface CloseDrawerDialogProps {
  isOpen: boolean;
  session: CashDrawerSessionResponseDto | null;
  onClose: () => void;
  onSuccess: (reconciliationData: any) => void;
}

export const CloseDrawerDialog: React.FC<CloseDrawerDialogProps> = ({
  isOpen,
  session,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const canCloseDrawer = usePermission('cash_drawer.close');
  const canManagerOverride = usePermission('cash_drawer.manager_override');
  const closingAnotherCashiersSession = Boolean(
    session && user && String(session.openedBy.id) !== String(user.id),
  );
  const canConfirmClose =
    canCloseDrawer || (closingAnotherCashiersSession && canManagerOverride);

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [summary, setSummary] = React.useState<SessionSummaryData | null>(null);
  const [policy, setPolicy] = React.useState<CashDrawerPolicy>(DEFAULT_CASH_DRAWER_POLICY);
  const [breakdown, setBreakdown] = React.useState<Record<string, number>>({});
  const [otherAmountStr, setOtherAmountStr] = React.useState<string>('0');
  const [isExportingPdf, setIsExportingPdf] = React.useState(false);
  const printableRef = React.useRef<HTMLDivElement>(null);

  const expectedCash = session?.balance?.expectedCash ?? session?.openingCash ?? 0;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CloseCashDrawerFormData>({
    resolver: zodResolver(closeCashDrawerSchema),
    defaultValues: {
      actualCountedCash: expectedCash,
      closingNotes: '',
      overrideReason: '',
      varianceExplanation: '',
    },
  });

  const countedCash = watch('actualCountedCash');
  const closingNotesValue = watch('closingNotes');
  const varianceExplanationValue = watch('varianceExplanation');

  const handlePrintShiftSummary = React.useCallback(() => {
    window.print();
  }, []);

  const handleExportPdf = React.useCallback(async () => {
    const el = printableRef.current;
    if (!el || !session) return;
    setIsExportingPdf(true);
    setErrorMessage(null);
    try {
      await downloadPrintableAreaAsPdf(
        el,
        `cash-drawer-shift-${session.sessionNumber}.pdf`,
      );
    } catch {
      setErrorMessage('Could not generate PDF. Try Print Shift Summary or check your browser download settings.');
    } finally {
      setIsExportingPdf(false);
    }
  }, [session]);

  React.useEffect(() => {
    if (isOpen && session) {
      const exp = session.balance?.expectedCash ?? session.openingCash ?? 0;
      reset({
        actualCountedCash: exp,
        closingNotes: '',
        overrideReason: '',
        varianceExplanation: '',
      });
      setBreakdown({});
      setOtherAmountStr('0');
      setErrorMessage(null);
      void (async () => {
        try {
          const [cfg, sum] = await Promise.all([
            customAxiosInstance({ url: '/api/v1/cash-drawer/config', method: 'GET' }),
            customAxiosInstance({
              url: `/api/v1/cash-drawer/sessions/${session.id}/summary`,
              method: 'GET',
            }),
          ]);
          setPolicy((cfg as any).data ?? cfg);
          setSummary((sum as any).data ?? sum);
        } catch {
          setSummary(null);
        }
      })();
    }
  }, [isOpen, session, reset]);

  // Denomination calculations
  const denoms = policy.denominations?.length ? policy.denominations : DEFAULT_DENOM_LIST;
  const otherVal = parseFloat(otherAmountStr) || 0;

  const handleDenomQtyChange = (val: number, qtyStr: string) => {
    const qty = parseInt(qtyStr, 10);
    const newBreakdown = {
      ...breakdown,
      [String(val)]: isNaN(qty) || qty < 0 ? 0 : qty,
    };
    setBreakdown(newBreakdown);
    const total = sumDenominationMap(newBreakdown, denoms) + otherVal;
    setValue('actualCountedCash', total);
  };

  const handleOtherChange = (valStr: string) => {
    setOtherAmountStr(valStr);
    const val = parseFloat(valStr) || 0;
    const total = sumDenominationMap(breakdown, denoms) + val;
    setValue('actualCountedCash', total);
  };

  if (!isOpen || !session) return null;

  const numCounted = Number(countedCash) || 0;
  const variance = numCounted - expectedCash;
  const needsVarianceExplanation = Math.abs(variance) > 0.009;
  let varianceStatus: 'BALANCED' | 'SHORTAGE' | 'OVERAGE' = 'BALANCED';
  if (variance < -0.001) varianceStatus = 'SHORTAGE';
  else if (variance > 0.001) varianceStatus = 'OVERAGE';

  // Format shift dates and duration
  const openedAtDate = new Date(session.openedAt);
  const now = new Date();
  const shiftDateStr = openedAtDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const openedTimeStr = openedAtDate.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const closingTimeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const diffMs = Math.max(0, now.getTime() - openedAtDate.getTime());
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const durationStr = `${diffHours}h ${diffMinutes}m`;

  const onSubmit = async (data: CloseCashDrawerFormData) => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      if (needsVarianceExplanation && (!data.varianceExplanation || data.varianceExplanation.trim().length < 5)) {
        setErrorMessage('Non-zero variance requires an explanation (min 5 characters).');
        setIsSubmitting(false);
        return;
      }

      const roundedCounted =
        Math.round(Number(data.actualCountedCash) * 100) / 100;

      const payload = {
        actualCountedCash: roundedCounted,
        closingNotes: data.closingNotes?.trim() || undefined,
        varianceExplanation: needsVarianceExplanation ? data.varianceExplanation?.trim() : undefined,
        denominationBreakdown: buildClosingDenominationBreakdownPayload(
          breakdown,
          denoms,
          roundedCounted,
          otherVal,
        ),
      };

      const useManagerClose =
        closingAnotherCashiersSession && canManagerOverride;
      if (useManagerClose) {
        const overrideReason = data.overrideReason?.trim() || '';
        if (overrideReason.length < 5) {
          setErrorMessage(
            'When closing another cashier’s session, provide a manager override reason (min 5 characters).',
          );
          setIsSubmitting(false);
          return;
        }
      }

      let response: any;
      if (useManagerClose) {
        response = await customAxiosInstance({
          url: '/api/v1/cash-drawer/manager-close',
          method: 'POST',
          data: {
            ...payload,
            overrideReason: data.overrideReason?.trim() || '',
          },
        });
      } else {
        response = await customAxiosInstance({
          url: '/api/v1/cash-drawer/close',
          method: 'POST',
          data: payload,
        });
      }

      invalidateQueriesByDomain({ cashDrawer: true });
      onSuccess(response?.data || response);
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to close cash drawer session. Please try again.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const cm = summary?.cashMovements;
  const sec = summary?.sectionRevenue;
  const col = summary?.collections;

  const totalSectionSales =
    summary?.totalSalesRevenue ??
    ((sec?.ladies ?? 0) + (sec?.gents ?? 0) + (sec?.retail ?? 0) + (sec?.other ?? 0));

  const totalCollections =
    col?.total ??
    ((col?.cash ?? 0) + (col?.card ?? 0) + (col?.bankTransfer ?? 0));

  const openingAmount = session.openingCash ?? 0;
  const posCashIn = cm?.posCashCollections ?? col?.cash ?? 0;
  const expensesOut = cm?.cashExpensesOut ?? 0;
  const refundsOut = cm?.refundOut ?? 0;

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        className="cash-drawer-close-print-overlay reconciliation-print-overlay voucher-print-overlay invoice-print-overlay fixed inset-0 z-[200] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4 animate-in fade-in duration-200 overflow-y-auto print:static print:inset-auto print:block print:p-0 print:bg-transparent print:backdrop-filter-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-drawer-title"
      >
        <div className="cash-drawer-close-print-dialog reconciliation-print-dialog voucher-print-dialog invoice-print-dialog relative flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-100 bg-white shadow-2xl sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl lg:max-w-5xl xl:max-w-6xl print:static print:w-full print:max-w-none print:shadow-none print:border-none print:overflow-visible">
          {/* Header Matching Reference Image: Deep Plum #70204F */}
          <div className="flex items-center justify-between px-5 py-4 bg-[#70204F] text-white shrink-0 sm:px-8 sm:py-5 print:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white shadow-2xs">
                <CashDrawerModalIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 id="close-drawer-title" className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>Close Cash Drawer &amp; Reconcile — Shift Summary</span>
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
              title="Close modal"
            >
              <X size={20} />
            </button>
          </div>

          {/* Scrollable Form Body */}
          <form
            onSubmit={handleSubmit(onSubmit, (formErrors) => {
              const first = Object.values(formErrors)[0];
              const msg =
                (first as { message?: string })?.message ||
                'Please correct the highlighted fields before closing.';
              setErrorMessage(msg);
            })}
            className="flex-1 space-y-4 overflow-y-auto p-5 font-sans sm:space-y-5 sm:p-8 print:p-0 print:overflow-visible"
          >
            <input type="hidden" {...register('actualCountedCash', { valueAsNumber: true })} />
            {errorMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 print:hidden">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {closingAnotherCashiersSession && !canManagerOverride && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 print:hidden">
                This session was opened by <strong>{session.openedBy.fullName}</strong>. You may still
                close and reconcile the shared drawer with your counted cash and variance explanation.
              </div>
            )}

            {closingAnotherCashiersSession && canManagerOverride && (
              <div className="space-y-1.5 print:hidden">
                <label className="text-[11px] font-bold text-[#281B2A]">Manager override reason</label>
                <input
                  type="text"
                  placeholder="Required for closing another cashier's session..."
                  {...register('overrideReason', {
                    required: 'Override reason is required for takeover',
                  })}
                  className="w-full rounded-xl border border-[#F3E8EE] bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#70204F]/30"
                />
                {errors.overrideReason && (
                  <p className="text-[10px] text-red-600 font-medium">{errors.overrideReason.message}</p>
                )}
              </div>
            )}

            <div
              ref={printableRef}
              className="printable-area reconciliation-printable-statement space-y-4 print:space-y-6"
            >
            <div className="hidden print:block border-b border-slate-200 pb-4 text-center">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">{SALON_BRANDING.name}</h1>
              <p className="text-[10px] text-slate-600 mt-1">
                {SALON_BRANDING.address} · {SALON_BRANDING.phone}
              </p>
              <p className="text-xs uppercase tracking-wider text-slate-500 mt-0.5">
                Close Cash Drawer — Shift Summary
              </p>
              <p className="text-xs text-slate-600 mt-2 font-mono font-semibold">
                Session {session.sessionNumber}
              </p>
            </div>

            {/* Top Shift Metadata Bar Matching Reference Image */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 rounded-2xl border border-[#F3E8EE] bg-[#FAF5F8]/50 p-3.5 text-xs">
              <div className="flex items-start gap-2.5 min-h-[2.75rem]">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#70204F] border border-[#F3E8EE] shrink-0">
                  <Calendar size={15} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 overflow-visible">
                  <p className="text-[10px] font-semibold text-[#85778A] leading-tight">Shift Date</p>
                  <p className="text-[11px] font-bold text-[#281B2A] leading-snug break-words">{shiftDateStr}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-h-[2.75rem]">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#70204F] border border-[#F3E8EE] shrink-0">
                  <Clock size={15} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 overflow-visible">
                  <p className="text-[10px] font-semibold text-[#85778A] leading-tight">Opened At</p>
                  <p className="text-[11px] font-bold text-[#281B2A] leading-snug whitespace-nowrap">{openedTimeStr}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-h-[2.75rem]">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#70204F] border border-[#F3E8EE] shrink-0">
                  <Clock size={15} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 overflow-visible">
                  <p className="text-[10px] font-semibold text-[#85778A] leading-tight">Closing At</p>
                  <p className="text-[11px] font-bold text-[#281B2A] leading-snug whitespace-nowrap">{closingTimeStr}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-h-[2.75rem] col-span-2 sm:col-span-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#70204F] border border-[#F3E8EE] shrink-0">
                  <User size={15} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 overflow-visible">
                  <p className="text-[10px] font-semibold text-[#85778A] leading-tight">Cashier</p>
                  <p className="text-[11px] font-bold text-[#281B2A] leading-snug break-words">{session.openedBy.fullName}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-h-[2.75rem]">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#70204F] border border-[#F3E8EE] shrink-0">
                  <Timer size={15} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 overflow-visible">
                  <p className="text-[10px] font-semibold text-[#85778A] leading-tight">Duration</p>
                  <p className="text-[11px] font-bold text-[#281B2A] leading-snug whitespace-nowrap">{durationStr}</p>
                </div>
              </div>
            </div>

            {/* Main Content: 2-Column Grid Matching Reference Image */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Sales by Section & Payment Breakdown & Cash Reconciliation */}
              <div className="lg:col-span-7 space-y-4">
                {/* 1. Sales by Section */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#281B2A]">
                    <BarChart2 size={16} className="text-[#70204F]" />
                    <span>Sales by Section</span>
                  </div>

                  {/* 3 Section Cards */}
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5">
                    {/* Ladies */}
                    <div className="flex items-start gap-2.5 p-3 rounded-2xl border border-[#F3E8EE] bg-white shadow-2xs min-h-[4.25rem]">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F] shrink-0">
                        <LadiesSectionIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1 overflow-visible">
                        <p className="text-[11px] font-bold text-[#85778A] leading-tight">Ladies</p>
                        <p className="text-xs font-bold text-[#281B2A] leading-normal tabular-nums">
                          LKR {Number(sec?.ladies ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>

                    {/* Gents */}
                    <div className="flex items-start gap-2.5 p-3 rounded-2xl border border-[#E0E7FF] bg-white shadow-2xs min-h-[4.25rem]">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5] shrink-0">
                        <GentsSectionIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1 overflow-visible">
                        <p className="text-[11px] font-bold text-[#85778A] leading-tight">Gents</p>
                        <p className="text-xs font-bold text-[#281B2A] leading-normal tabular-nums">
                          LKR {Number(sec?.gents ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>

                    {/* Retail */}
                    <div className="flex items-start gap-2.5 p-3 rounded-2xl border border-[#FEF3C7] bg-white shadow-2xs min-h-[4.25rem]">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706] shrink-0">
                        <RetailSectionIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1 overflow-visible">
                        <p className="text-[11px] font-bold text-[#85778A] leading-tight">Retail</p>
                        <p className="text-xs font-bold text-[#281B2A] leading-normal tabular-nums">
                          LKR {Number(sec?.retail ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Total Sales Banner (Plum #70204F) */}
                  <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#70204F] text-white font-bold text-xs sm:text-sm shadow-xs">
                    <span>Total Sales</span>
                    <span className="font-mono text-base font-black">
                      LKR {Number(totalSectionSales).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* 2. Dual Breakdown: Payment Breakdown (Cash In) & Cash Reconciliation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Card A: Payment Breakdown (Cash In) */}
                  <div className="rounded-2xl border border-[#F3E8EE] bg-white p-3.5 space-y-2.5 shadow-2xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#281B2A] mb-2 pb-1.5 border-b border-slate-100">
                        <Receipt size={15} className="text-[#70204F]" />
                        <span>Payment Breakdown (Cash In)</span>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Cash</span>
                          <span className="font-mono font-bold text-[#281B2A]">
                            LKR {Number(col?.cash ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Card</span>
                          <span className="font-mono font-bold text-[#281B2A]">
                            LKR {Number(col?.card ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Bank Transfer</span>
                          <span className="font-mono font-bold text-[#281B2A]">
                            LKR {Number(col?.bankTransfer ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Mixed</span>
                          <span className="font-mono font-bold text-slate-400">
                            LKR 0.00
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Total Received Summary Bar */}
                    <div className="flex justify-between items-center px-3 py-2 rounded-xl bg-[#FAF0F5] border border-[#F3E8EE] text-[#70204F] font-bold text-xs">
                      <span>Total Received</span>
                      <span className="font-mono font-black text-sm">
                        LKR {Number(totalCollections).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {/* Card B: Cash Reconciliation */}
                  <div className="rounded-2xl border border-[#F3E8EE] bg-white p-3.5 space-y-2.5 shadow-2xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#281B2A] mb-2 pb-1.5 border-b border-slate-100">
                        <Calculator size={15} className="text-[#70204F]" />
                        <span>Cash Reconciliation</span>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Opening Amount</span>
                          <span className="font-mono font-bold text-[#281B2A]">
                            LKR {Number(openingAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Cash Sales (Received)</span>
                          <span className="font-mono font-bold text-[#281B2A]">
                            LKR {Number(posCashIn).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Cash Expenses (Paid Out)</span>
                          <span className="font-mono font-bold text-rose-600">
                            (LKR {Number(expensesOut).toLocaleString('en-US', { minimumFractionDigits: 2 })})
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Cash Refunds / Returns</span>
                          <span className="font-mono font-bold text-rose-600">
                            (LKR {Number(refundsOut).toLocaleString('en-US', { minimumFractionDigits: 2 })})
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Expected Closing Amount Bar (Green) */}
                    <div className="flex justify-between items-center px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs">
                      <span>Expected Closing Amount</span>
                      <span className="font-mono font-black text-sm">
                        LKR {Number(expectedCash).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Closing Notes */}
                <div className="rounded-2xl border border-[#F3E8EE] bg-white p-3 shadow-2xs">
                  <label className="block text-xs font-bold text-[#281B2A] mb-1 print:hidden">
                    Closing Notes <span className="text-[11px] font-normal text-[#85778A]">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Enter closing notes..."
                    {...register('closingNotes')}
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFAFA] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] print:hidden"
                  />
                  {closingNotesValue?.trim() ? (
                    <p className="hidden print:block text-xs text-slate-700">
                      <span className="font-semibold">Closing notes:</span> {closingNotesValue.trim()}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Right Column: Physical Cash Counting Matching Reference Image */}
              <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#281B2A]">
                    <Coins size={16} className="text-[#70204F]" />
                    <span>Physical Cash Counting</span>
                  </div>

                  {/* Denominations Table (screen entry only) */}
                  <div className="rounded-2xl border border-[#F3E8EE] bg-white overflow-hidden shadow-2xs print:hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF7F9] text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">DENOMINATION</th>
                          <th className="px-3 py-2 text-center w-20">QTY</th>
                          <th className="px-3 py-2 text-right">TOTAL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {denoms.map((val) => {
                          const qty = breakdown[String(val)] ?? 0;
                          const lineTotal = val * qty;
                          return (
                            <tr key={val} className="hover:bg-slate-50/70 transition-colors">
                              <td className="px-3 py-2 font-mono font-bold text-slate-800">
                                LKR {val.toLocaleString()}
                              </td>
                              <td className="px-3 py-1.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  value={qty === 0 ? '' : qty}
                                  onChange={(e) => handleDenomQtyChange(val, e.target.value)}
                                  placeholder="0"
                                  className="w-16 h-7 text-center rounded-lg border border-slate-200 px-1 text-xs font-mono font-bold text-slate-900 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                                LKR {lineTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          );
                        })}

                        {/* Other / Loose Coins row */}
                        <tr className="hover:bg-slate-50/70 transition-colors bg-[#FAF8F9]/50">
                          <td className="px-3 py-2 font-semibold text-slate-700">
                            Other
                          </td>
                          <td className="px-3 py-1.5 text-center">
                            <input
                              type="number"
                              step="any"
                              aria-label="Manual count override"
                              value={otherAmountStr}
                              onChange={(e) => handleOtherChange(e.target.value)}
                              className="w-16 h-7 text-center rounded-lg border border-slate-200 px-1 text-xs font-mono font-semibold text-slate-900 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                            LKR {otherVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Physical Cash Total Bar (Soft Lavender #FAF0F5) */}
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FAF0F5] border border-[#F3E8EE] text-[#70204F] font-bold text-xs sm:text-sm shadow-2xs">
                    <span className="flex items-center gap-1.5">
                      <CashDrawerModalIcon className="w-4 h-4 text-[#70204F]" />
                      <span>Physical Cash Total</span>
                    </span>
                    <span className="font-mono text-base font-black">
                      LKR {Number(numCounted).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Difference (Physical - Expected) Bar */}
                  {varianceStatus === 'BALANCED' ? (
                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs shadow-2xs">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 size={16} className="text-emerald-600" />
                        <span>Difference (Physical − Expected)</span>
                        <span className="sr-only">Reconciliation Status: BALANCED</span>
                      </span>
                      <span className="font-mono text-sm font-black text-emerald-700">
                        LKR 0.00
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold text-xs shadow-2xs">
                        <span className="flex items-center gap-1.5">
                          <AlertCircle size={16} className="text-rose-600" />
                          <span>Difference ({varianceStatus})</span>
                          <span className="sr-only">Reconciliation Status: {varianceStatus}</span>
                        </span>
                        <span className="font-mono text-sm font-black text-rose-700">
                          {variance > 0 ? `+${variance.toFixed(2)}` : variance.toFixed(2)}
                        </span>
                      </div>

                      {/* Variance Explanation Input */}
                      <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/50 print:hidden">
                        <label className="block text-[11px] font-bold text-rose-900 mb-1">
                          Variance explanation <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('varianceExplanation')}
                          placeholder="Describe reason for shortage/overage..."
                          className="w-full rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />
                        {errors.varianceExplanation && (
                          <p className="mt-1 text-[11px] text-rose-600">{errors.varianceExplanation.message}</p>
                        )}
                      </div>
                      {varianceExplanationValue?.trim() ? (
                        <p className="hidden print:block text-xs text-slate-700 border border-slate-200 rounded-lg p-2">
                          <span className="font-semibold">Variance explanation:</span>{' '}
                          {varianceExplanationValue.trim()}
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </div>
            </div>

            {/* Modal Footer Matching Reference Image */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 shrink-0 print:hidden">
              {/* Left Side: Print & PDF */}
              <div className="flex items-center gap-2 self-stretch sm:self-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrintShiftSummary}
                  className="rounded-xl border-[#F3E8EE] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold h-10 px-4 shadow-2xs flex items-center gap-1.5"
                >
                  <Printer size={15} />
                  <span>Print Shift Summary</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleExportPdf()}
                  disabled={isExportingPdf}
                  className="rounded-xl border-[#F3E8EE] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold h-10 px-4 shadow-2xs flex items-center gap-1.5"
                >
                  <Download size={15} />
                  <span>{isExportingPdf ? 'Preparing PDF…' : 'Download PDF'}</span>
                </Button>
              </div>

              {/* Right Side: Cancel & Confirm */}
              <div className="flex items-center gap-2.5 self-stretch sm:self-auto justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="rounded-xl border-slate-200 px-5 text-xs font-semibold h-10 shadow-2xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || !canConfirmClose}
                  className="bg-[#70204F] hover:bg-[#58153C] text-white font-bold text-xs h-10 px-6 rounded-xl shadow-xs flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-45"
                >
                  <CashDrawerModalIcon className="w-4 h-4 text-white" />
                  <span>{isSubmitting ? 'Closing Drawer...' : 'Confirm & Close Drawer'}</span>
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </AppModalPortal>
  );
};
