import { AppModalPortal, APP_MODAL_Z_NESTED } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, UserPlus, Edit2, AlertCircle } from 'lucide-react';
import {
  customerSchema,
  GENDER_OPTIONS,
  type CustomerFormData,
} from '../schemas/customer.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Button } from '@/components/ui/button';
import type { CustomerResponseDto, CustomerLookupItemDto } from '@/generated/api/model';

interface CustomerFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCustomer?: any) => void;
  customer?: CustomerResponseDto | null;
  /** Pre-populate mobile number when opening assisted registration from POS customer display */
  initialMobileNumber?: string;
}

export const CustomerFormDialog: React.FC<CustomerFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  customer,
  initialMobileNumber,
}) => {
  const isEdit = Boolean(customer);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [matchingFamilyMembers, setMatchingFamilyMembers] = React.useState<CustomerLookupItemDto[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      fullName: '',
      mobileNumber: '',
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
    if (!isOpen || !watchedMobile || watchedMobile.trim().length < 9) {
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
        // Filter out the current customer being edited
        const filtered = isEdit && customer ? list.filter((m: CustomerLookupItemDto) => m.id !== customer.id) : list;
        setMatchingFamilyMembers(filtered);
      } catch {
        // Silently ignore lookup error during form typing
        setMatchingFamilyMembers([]);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [watchedMobile, isOpen, isEdit, customer]);

  // Populate or reset form values
  React.useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setMatchingFamilyMembers([]);
      if (customer) {
        reset({
          fullName: customer.fullName,
          mobileNumber: customer.mobileNumber,
          email: customer.email || '',
          address: customer.address || '',
          gender: (customer.gender as any) || 'UNSPECIFIED',
          birthDate: customer.birthDate
            ? new Date(customer.birthDate).toISOString().split('T')[0]
            : '',
          notes: customer.notes || '',
          reason: '',
        });
      } else {
        reset({
          fullName: '',
          mobileNumber: initialMobileNumber?.trim() || '',
          email: '',
          address: '',
          gender: 'UNSPECIFIED',
          birthDate: '',
          notes: '',
          reason: '',
        });
      }
    }
  }, [isOpen, customer, initialMobileNumber, reset]);

  const handleClose = () => {
    reset();
    setErrorMessage(null);
    setMatchingFamilyMembers([]);
    onClose();
  };

  const onSubmit = async (data: CustomerFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      let resultCustomer: CustomerResponseDto | undefined;
      if (isEdit && customer) {
        resultCustomer = await customAxiosInstance<CustomerResponseDto>({
          url: `/api/v1/customers/${customer.id}`,
          method: 'PATCH',
          data: {
            fullName: data.fullName.trim(),
            mobileNumber: data.mobileNumber.trim(),
            email: data.email?.trim() || null,
            address: data.address?.trim() || null,
            gender: data.gender,
            birthDate: data.birthDate ? data.birthDate : null,
            notes: data.notes?.trim() || null,
            reason: data.reason?.trim() || undefined,
          },
        });
      } else {
        resultCustomer = await customAxiosInstance<CustomerResponseDto>({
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
      }

      invalidateQueriesByDomain({ customers: true });
      reset();
      onSuccess(resultCustomer);
      onClose();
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

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className={`fixed inset-0 ${APP_MODAL_Z_NESTED} flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs`}>
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/50 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#70204F] text-white shadow-xs">
              {isEdit ? <Edit2 size={16} /> : <UserPlus size={16} />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isEdit ? `Edit Customer (${customer?.customerCode})` : 'Register New Customer'}
              </h2>
              <p className="text-xs text-slate-500">
                Centralized Customer Master across Gents, Ladies, Weddings, and Retail.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Duplicate phone error banner */}
          {matchingFamilyMembers.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-900">This mobile number is already registered:</p>
                <p className="text-red-800 mt-0.5">
                  {matchingFamilyMembers.length === 1
                    ? `Already registered to ${matchingFamilyMembers[0].fullName} (${matchingFamilyMembers[0].customerCode}).`
                    : `Registered to ${matchingFamilyMembers.map((m) => `${m.fullName} (${m.customerCode})`).join(', ')}.`}
                </p>
                <p className="text-red-700 text-[11px] mt-1 font-medium">
                  Duplicate mobile numbers are not allowed. Please verify the number or select the existing customer.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('fullName')}
                placeholder="Sunil Wickramasinghe"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
              )}
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                {...register('mobileNumber')}
                placeholder="0771234567 or +94771234567"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.mobileNumber && (
                <p className="mt-1 text-xs text-red-600">{errors.mobileNumber.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email Address (Optional)
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="sunil.w@example.com"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            {/* Gender */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Gender Reference
              </label>
              <select
                {...register('gender')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
              >
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g === 'UNSPECIFIED' ? 'Unspecified' : g.charAt(0) + g.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Birth Date */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Birthday (Optional)
              </label>
              <input
                type="date"
                {...register('birthDate')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Address (Optional)
              </label>
              <input
                type="text"
                {...register('address')}
                placeholder="45 Galle Road, Colombo 03"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Styling Preferences & Notes (Optional)
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="e.g. Scalp sensitivity, preferred hair coloring brand, regular Friday afternoon client"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
            />
          </div>

          {/* Reason (if editing) */}
          {isEdit && (
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Reason for Change (Optional)
              </label>
              <input
                type="text"
                {...register('reason')}
                placeholder="e.g. Customer changed primary mobile number"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || matchingFamilyMembers.length > 0}
              className="bg-[#70204F] text-white hover:bg-[#5C1B42] rounded-xl shadow-xs disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Customer'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};