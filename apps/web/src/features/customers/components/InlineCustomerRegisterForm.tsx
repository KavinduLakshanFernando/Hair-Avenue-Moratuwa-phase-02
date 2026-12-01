import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, UserPlus, AlertCircle } from 'lucide-react';
import {
  customerSchema,
  GENDER_OPTIONS,
  type CustomerFormData,
} from '../schemas/customer.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { CustomerResponseDto, CustomerLookupItemDto } from '@/generated/api/model';
import { prefillQuickCustomerFromLookupQuery } from '../utils/customerLookupQueryPrefill';

export interface InlineCustomerRegisterFormProps {
  onSuccess: (newCustomer: CustomerResponseDto) => void;
  onCancel: () => void;
  initialQuery?: string;
  className?: string;
}

export const InlineCustomerRegisterForm: React.FC<InlineCustomerRegisterFormProps> = ({
  onSuccess,
  onCancel,
  initialQuery,
  className = '',
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [matchingFamilyMembers, setMatchingFamilyMembers] = React.useState<CustomerLookupItemDto[]>([]);

  const lookupPrefill = prefillQuickCustomerFromLookupQuery(initialQuery ?? '');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      fullName: lookupPrefill.fullName,
      mobileNumber: lookupPrefill.mobileNumber,
      email: '',
      address: '',
      gender: 'UNSPECIFIED',
      birthDate: '',
      notes: '',
      reason: '',
    },
  });

  const watchedMobile = watch('mobileNumber');

  // Debounced check for existing customers sharing this phone number
  React.useEffect(() => {
    if (!watchedMobile || watchedMobile.trim().length < 9) {
      setMatchingFamilyMembers([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const matches = await customAxiosInstance<CustomerLookupItemDto[]>({
          url: '/api/v1/customers/lookup',
          method: 'GET',
          params: { phone: watchedMobile.trim() },
        });

        const list = Array.isArray(matches) ? matches : (matches as any)?.data || [];
        setMatchingFamilyMembers(list);
      } catch {
        setMatchingFamilyMembers([]);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [watchedMobile]);

  const onSubmit = async (data: CustomerFormData) => {
    if (matchingFamilyMembers.length > 0) {
      setErrorMessage(
        'This mobile number is already registered to an existing customer. Duplicate mobile numbers are not allowed.',
      );
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await customAxiosInstance<CustomerResponseDto>({
        url: '/api/v1/customers',
        method: 'POST',
        data: {
          fullName: data.fullName.trim(),
          mobileNumber: data.mobileNumber.trim(),
          email: data.email?.trim() || null,
          address: data.address?.trim() || null,
          gender: data.gender,
          birthDate: data.birthDate ? data.birthDate : null,
          notes: data.notes?.trim() || null,
        },
      });

      const createdCustomer = (response as any)?.data || response;
      reset();
      onSuccess(createdCustomer);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Operation failed');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[#70204F]/25 bg-stone-50/90 shadow-md overflow-hidden animate-in fade-in duration-150 ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-stone-200 bg-white/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#70204F] text-white shadow-xs">
            <UserPlus size={15} />
          </div>
          <div>
            <h4 className="text-xs font-bold text-stone-900">Register New Customer</h4>
            <p className="text-[11px] text-stone-500">
              Centralized Customer Master across Gents, Ladies, Weddings, and Retail.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 transition-colors"
          title="Cancel inline customer registration"
        >
          <X size={16} />
        </button>
      </div>

      {/* Form Content */}
      <div className="p-4 space-y-3.5">
        {errorMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            <AlertCircle size={14} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Duplicate phone error banner */}
        {matchingFamilyMembers.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-900">
            <AlertCircle size={15} className="text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-900">This mobile number is already registered:</p>
              <p className="text-red-800 mt-0.5 text-[11px]">
                {matchingFamilyMembers.length === 1
                  ? `Already registered to ${matchingFamilyMembers[0].fullName} (${matchingFamilyMembers[0].customerCode}).`
                  : `Registered to ${matchingFamilyMembers.map((m) => `${m.fullName} (${m.customerCode})`).join(', ')}.`}
              </p>
              <p className="text-red-700 text-[10px] mt-0.5 font-medium">
                Duplicate mobile numbers are not allowed. Please select the existing customer.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('fullName')}
              placeholder="Sunil Wickramasinghe"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs placeholder:text-stone-400 focus:border-[#70204F] focus:outline-hidden"
              disabled={isSubmitting}
            />
            {errors.fullName && (
              <p className="mt-1 text-[11px] text-red-600">{errors.fullName.message}</p>
            )}
          </div>

          {/* Mobile Number */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              {...register('mobileNumber')}
              placeholder="0771234567 or +94771234567"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs placeholder:text-stone-400 focus:border-[#70204F] focus:outline-hidden"
              disabled={isSubmitting}
            />
            {errors.mobileNumber && (
              <p className="mt-1 text-[11px] text-red-600">{errors.mobileNumber.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Email */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Email Address (Optional)
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="sunil.w@example.com"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs placeholder:text-stone-400 focus:border-[#70204F] focus:outline-hidden"
              disabled={isSubmitting}
            />
            {errors.email && (
              <p className="mt-1 text-[11px] text-red-600">{errors.email.message}</p>
            )}
          </div>

          {/* Gender */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Gender Reference
            </label>
            <select
              {...register('gender')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#70204F] focus:outline-hidden"
              disabled={isSubmitting}
            >
              {GENDER_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g === 'UNSPECIFIED' ? 'Unspecified' : g.charAt(0) + g.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Birth Date */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Birthday (Optional)
            </label>
            <input
              type="date"
              {...register('birthDate')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#70204F] focus:outline-hidden"
              disabled={isSubmitting}
            />
          </div>

          {/* Address */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Address (Optional)
            </label>
            <input
              type="text"
              {...register('address')}
              placeholder="45 Galle Road, Colombo 03"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs placeholder:text-stone-400 focus:border-[#70204F] focus:outline-hidden"
              disabled={isSubmitting}
            />
          </div>
        </div>

        {/* Styling Preferences & Notes */}
        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Styling Preferences & Notes (Optional)
          </label>
          <textarea
            {...register('notes')}
            rows={2}
            placeholder="e.g. Scalp sensitivity, preferred hair coloring brand, regular Friday afternoon client"
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs placeholder:text-stone-400 focus:border-[#70204F] focus:outline-hidden"
            disabled={isSubmitting}
          />
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting || matchingFamilyMembers.length > 0}
            className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-bold rounded-lg text-xs"
          >
            {isSubmitting ? 'Registering...' : 'Register Customer'}
          </Button>
        </div>
      </div>
    </div>
  );
};
