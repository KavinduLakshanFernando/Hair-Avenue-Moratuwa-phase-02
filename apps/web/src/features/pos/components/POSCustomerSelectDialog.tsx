import * as React from 'react';
import { X, UserPlus, Loader2, AlertCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppModalPortal, APP_MODAL_Z_NESTED } from '@/components/shared/AppModalPortal';
import { CustomerSearch } from '@/features/customers/components/CustomerSearch';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import {
  posQuickCustomerSchema,
  type PosQuickCustomerFormData,
} from '../schemas/posQuickCustomer.schema';
import { prefillQuickCustomerFromLookupQuery } from '@/features/customers/utils/customerLookupQueryPrefill';
import type { CustomerLookupItemDto, CustomerResponseDto } from '@/generated/api/model';
import { cn } from '@/lib/utils';

interface POSCustomerSelectDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCustomer: (customer: CustomerLookupItemDto) => void;
  title?: string;
  /** When true, show note that a customer is required before checkout */
  requiredForCheckout?: boolean;
  /** When true, user must pick a customer or use onBackToHome — no dismiss without selection */
  requireSelection?: boolean;
  onBackToHome?: () => void;
}

function toLookupItem(c: CustomerResponseDto): CustomerLookupItemDto {
  return {
    id: c.id,
    fullName: c.fullName,
    customerCode: c.customerCode,
    mobileNumber: c.mobileNumber,
    normalizedMobileNumber: c.normalizedMobileNumber,
    isActive: c.isActive,
    hasSharedPhone: Boolean((c as { hasSharedPhone?: boolean }).hasSharedPhone),
  };
}

export const POSCustomerSelectDialog: React.FC<POSCustomerSelectDialogProps> = ({
  isOpen,
  onClose,
  onSelectCustomer,
  title = 'Select customer',
  requiredForCheckout = false,
  requireSelection = false,
  onBackToHome,
}) => {
  const [mode, setMode] = React.useState<'search' | 'quick-add'>('search');
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = React.useState<CustomerLookupItemDto[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [customerSearchOpen, setCustomerSearchOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PosQuickCustomerFormData>({
    resolver: zodResolver(posQuickCustomerSchema),
    defaultValues: { fullName: '', mobileNumber: '' },
  });

  React.useEffect(() => {
    if (isOpen) {
      setMode('search');
      setSubmitError(null);
      setDuplicateMatches([]);
      setCustomerSearchOpen(false);
      reset({ fullName: '', mobileNumber: '' });
    }
  }, [isOpen, reset]);

  const handlePick = (customer: CustomerLookupItemDto) => {
    onSelectCustomer(customer);
    onClose();
  };

  const beginQuickAdd = React.useCallback(
    (queryText = '') => {
      const prefill = prefillQuickCustomerFromLookupQuery(queryText);
      reset(prefill);
      setSubmitError(null);
      setDuplicateMatches([]);
      setCustomerSearchOpen(false);
      setMode('quick-add');
    },
    [reset],
  );

  const loadDuplicatesForPhone = async (mobile: string) => {
    try {
      const matches = await customAxiosInstance<CustomerLookupItemDto[]>({
        url: '/api/v1/customers/lookup',
        method: 'GET',
        params: { phone: mobile.trim() },
      });
      const list = Array.isArray(matches) ? matches : (matches as { data?: CustomerLookupItemDto[] })?.data || [];
      setDuplicateMatches(list);
      return list;
    } catch {
      setDuplicateMatches([]);
      return [];
    }
  };

  const onQuickAdd = async (data: PosQuickCustomerFormData) => {
    setSubmitError(null);
    setDuplicateMatches([]);
    setIsSubmitting(true);
    try {
      const created = await customAxiosInstance<CustomerResponseDto>({
        url: '/api/v1/customers',
        method: 'POST',
        data: {
          fullName: data.fullName.trim(),
          mobileNumber: data.mobileNumber.trim(),
          gender: 'UNSPECIFIED',
        },
      });
      invalidateQueriesByDomain({ customers: true });
      handlePick(toLookupItem(created));
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] }; status?: number } })?.response
          ?.data?.message ?? (err instanceof Error ? err.message : 'Could not register customer');
      const text = Array.isArray(msg) ? msg.join(', ') : msg;
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409 || /already registered/i.test(text)) {
        const matches = await loadDuplicatesForPhone(data.mobileNumber);
        if (matches.length > 0) {
          setSubmitError('This phone number is already registered. Select the existing customer below.');
        } else {
          setSubmitError(text);
        }
      } else {
        setSubmitError(text);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        className={`fixed inset-0 ${APP_MODAL_Z_NESTED} flex items-center justify-center bg-[#281B2A]/50 p-3 backdrop-blur-xs sm:p-4`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-customer-select-title"
      >
        <div
          className={cn(
            'flex w-full flex-col overflow-hidden rounded-2xl border border-[#F3E8EE] bg-white shadow-2xl dark:border-[#3D2444] dark:bg-[#1B111E]',
            customerSearchOpen
              ? 'max-h-[min(92vh,760px)] max-w-[min(96vw,42rem)] sm:max-w-2xl'
              : 'max-h-[min(90vh,420px)] max-w-md',
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#F3E8EE] px-4 py-3 dark:border-[#3D2444]">
            <div>
              <h2
                id="pos-customer-select-title"
                className="text-sm font-extrabold text-[#281B2A] dark:text-[#FAF0F5]"
              >
                {title}
              </h2>
              {requireSelection ? (
                <p className="mt-0.5 text-[11px] text-[#85778A] dark:text-[#A895A5]">
                  Enter the customer&apos;s mobile number (or name) to start this sale. This step is required.
                </p>
              ) : requiredForCheckout ? (
                <p className="mt-0.5 text-[11px] text-[#85778A] dark:text-[#A895A5]">
                  Every invoice needs one billing customer. Cart items stay put while you search.
                </p>
              ) : (
                <p className="mt-0.5 text-[11px] text-[#85778A] dark:text-[#A895A5]">
                  Search by name or mobile number.
                </p>
              )}
            </div>
            {!requireSelection ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#85778A] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            ) : null}
          </div>

          <div
            className={cn(
              'min-h-0 flex-1 p-4',
              mode === 'search' && customerSearchOpen ? 'flex flex-col overflow-hidden' : 'overflow-y-auto',
            )}
          >
            {mode === 'search' ? (
              <div
                className={cn(
                  'space-y-3',
                  customerSearchOpen && 'flex min-h-0 flex-1 flex-col overflow-hidden',
                )}
              >
                <CustomerSearch
                  autoFocus
                  dropdownLayout="inline"
                  onDropdownOpenChange={setCustomerSearchOpen}
                  onSelectCustomer={handlePick}
                  onCreateInline={beginQuickAdd}
                  placeholder={requireSelection ? 'Customer mobile number…' : 'Phone or customer name…'}
                  className="pos-customer-search"
                />
                {!customerSearchOpen ? (
                  <button
                    type="button"
                    onClick={() => beginQuickAdd()}
                    className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-dashed border-[#EBDDE8] bg-[#FAF8FA] text-sm font-bold text-[#70204F] transition-colors hover:bg-[#FAF0F5] dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#DCB0CC] dark:hover:bg-[#331E38]"
                  >
                    <UserPlus size={16} />
                    Add New Customer
                  </button>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleSubmit(onQuickAdd)} className="space-y-3">
                {submitError && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#85778A]">
                    Customer name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    {...register('fullName')}
                    autoFocus
                    className="h-11 w-full rounded-xl border border-[#EBDDE8] bg-white px-3 text-sm font-semibold text-[#281B2A] focus:border-[#70204F] focus:outline-none dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5]"
                    placeholder="e.g. Kavindu Perera"
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-[11px] text-rose-600">{errors.fullName.message}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#85778A]">
                    Phone number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    {...register('mobileNumber')}
                    className="h-11 w-full rounded-xl border border-[#EBDDE8] bg-white px-3 text-sm font-semibold text-[#281B2A] focus:border-[#70204F] focus:outline-none dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5]"
                    placeholder="0771234567"
                    inputMode="tel"
                  />
                  {errors.mobileNumber && (
                    <p className="mt-1 text-[11px] text-rose-600">{errors.mobileNumber.message}</p>
                  )}
                </div>

                {duplicateMatches.length > 0 && (
                  <div className="space-y-1 rounded-xl border border-[#EBDDE8] bg-[#FAF8FA] p-2 dark:border-[#3D2444] dark:bg-[#26172A]">
                    <p className="px-1 text-[10px] font-bold uppercase text-[#85778A]">Existing matches</p>
                    {duplicateMatches.map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => handlePick(cust)}
                        className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-white dark:hover:bg-[#331E38]"
                      >
                        <span className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">{cust.fullName}</span>
                        <span className="font-mono text-[10px] text-[#85778A]">{cust.mobileNumber}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('search');
                      setSubmitError(null);
                      setDuplicateMatches([]);
                    }}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#EBDDE8] text-sm font-semibold text-[#281B2A] dark:border-[#3D2444] dark:text-[#FAF0F5]"
                  >
                    Back to search
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#70204F] text-sm font-extrabold text-white disabled:opacity-50 dark:bg-[#9C2C6E]"
                  >
                    {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
                    Save &amp; select
                  </button>
                </div>
              </form>
            )}
          </div>
          {requireSelection && onBackToHome ? (
            <div className="shrink-0 border-t border-[#F3E8EE] px-4 py-3 dark:border-[#3D2444]">
              <button
                type="button"
                onClick={onBackToHome}
                className="w-full min-h-[44px] rounded-xl border border-[#EBDDE8] text-sm font-semibold text-[#281B2A] hover:bg-[#FAF5F8] dark:border-[#3D2444] dark:text-[#FAF0F5] dark:hover:bg-[#331E38]"
              >
                Back to Gents / Ladies / Retail
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </AppModalPortal>
  );
};