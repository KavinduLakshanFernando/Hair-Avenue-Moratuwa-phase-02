import * as React from 'react';
import { Building2, X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { suppliersApi } from '../api/suppliers.api';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Supplier } from '../types/supplier.types';

interface SupplierFormDialogProps {
  isOpen: boolean;
  supplier?: Supplier | null;
  existingSuppliers?: Supplier[];
  onClose: () => void;
  onSuccess: () => void;
}

export const SupplierFormDialog: React.FC<SupplierFormDialogProps> = ({
  isOpen,
  supplier,
  existingSuppliers = [],
  onClose,
  onSuccess,
}) => {
  const isEdit = Boolean(supplier);

  const [name, setName] = React.useState('');
  const [contactPerson, setContactPerson] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [taxNumber, setTaxNumber] = React.useState('');
  const [creditPeriodDays, setCreditPeriodDays] = React.useState(30);
  const [creditLimit, setCreditLimit] = React.useState<string>('');

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [phoneError, setPhoneError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (supplier) {
      setName(supplier.name);
      setContactPerson(supplier.contactPerson || '');
      setPhone(supplier.phone);
      setEmail(supplier.email || '');
      setAddress(supplier.address || '');
      setTaxNumber(supplier.taxNumber || '');
      setCreditPeriodDays(supplier.creditPeriodDays ?? 30);
      setCreditLimit(supplier.creditLimit ? String(supplier.creditLimit) : '');
    } else {
      setName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setTaxNumber('');
      setCreditPeriodDays(30);
      setCreditLimit('');
    }
    setError(null);
    setPhoneError(null);
  }, [supplier, isOpen]);

  const validatePhone = (val: string, isSubmitting = false): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      return isSubmitting ? 'Phone number is required' : null;
    }
    // Must contain only numbers, optional leading +, spaces, dashes, dots, parentheses
    if (!/^(\+?[0-9\s\-().]*)$/.test(trimmed) || /[a-zA-Z]/.test(trimmed)) {
      return 'Phone number must contain only numerical digits (e.g. 0771234567 or +94771234567)';
    }
    const cleaned = trimmed.replace(/[\s\-().]/g, '');
    if (isSubmitting) {
      if (!/^\+?[0-9]{7,15}$/.test(cleaned)) {
        return 'Phone number must contain between 7 and 15 numerical digits';
      }
      // Check duplicate against existing suppliers
      if (existingSuppliers && existingSuppliers.length > 0) {
        const normCurrent = cleaned.startsWith('+94') ? '0' + cleaned.slice(3) : cleaned;
        const isDup = existingSuppliers.some((s) => {
          if (isEdit && supplier && s.id === supplier.id) return false;
          if (!s.phone) return false;
          const sClean = s.phone.trim().replace(/[\s\-().]/g, '');
          const normS = sClean.startsWith('+94') ? '0' + sClean.slice(3) : sClean;
          return sClean === cleaned || normS === normCurrent;
        });
        if (isDup) {
          return `Supplier with phone number "${trimmed}" already exists`;
        }
      }
    } else {
      // Real-time duplicate check when at least standard length
      if (cleaned.length >= 9 && existingSuppliers && existingSuppliers.length > 0) {
        const normCurrent = cleaned.startsWith('+94') ? '0' + cleaned.slice(3) : cleaned;
        const isDup = existingSuppliers.some((s) => {
          if (isEdit && supplier && s.id === supplier.id) return false;
          if (!s.phone) return false;
          const sClean = s.phone.trim().replace(/[\s\-().]/g, '');
          const normS = sClean.startsWith('+94') ? '0' + sClean.slice(3) : sClean;
          return sClean === cleaned || normS === normCurrent;
        });
        if (isDup) {
          return `Supplier with phone number "${trimmed}" already exists`;
        }
      }
    }
    return null;
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Supplier name is required');
      return;
    }

    const pErr = validatePhone(phone, true);
    if (pErr) {
      setPhoneError(pErr);
      setError(null);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setPhoneError(null);

    const payload: any = {
      name: name.trim(),
      contactPerson: contactPerson.trim() || undefined,
      phone: phone.trim(),
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      taxNumber: taxNumber.trim() || undefined,
      creditPeriodDays: Number(creditPeriodDays) || 0,
      creditLimit: creditLimit ? parseFloat(creditLimit) : undefined,
    };

    try {
      if (isEdit && supplier) {
        await suppliersApi.updateSupplier(supplier.id, payload);
      } else {
        await suppliersApi.createSupplier(payload);
      }
      invalidateQueriesByDomain({ suppliers: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const rawMsg = err.response?.data?.message || err.message || 'Failed to save supplier profile';
      const errorMsg = Array.isArray(rawMsg) ? rawMsg.join('. ') : String(rawMsg);
      if (
        errorMsg.toLowerCase().includes('phone') ||
        errorMsg.toLowerCase().includes('numerical') ||
        errorMsg.toLowerCase().includes('already exists')
      ) {
        setPhoneError(errorMsg);
        setError(null);
      } else {
        setError(errorMsg);
        setPhoneError(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-pink-100 p-2 text-pink-700">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isEdit ? `Edit Supplier (${supplier?.supplierCode})` : 'Register New Supplier'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit ? 'Update supplier contact details and credit terms' : 'Create an authoritative supplier profile in the Hair Avenue system'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && !phoneError && (
            <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Basic Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b pb-1">
              Basic Company &amp; Contact Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Supplier Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. L’Oréal Professional Sri Lanka"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  placeholder="e.g. Saman Kumara"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Primary Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 0771234567"
                  value={phone}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPhone(val);
                    const err = validatePhone(val, false);
                    setPhoneError(err);
                    if (!err && error?.toLowerCase().includes('phone')) {
                      setError(null);
                    }
                  }}
                  onBlur={() => {
                    if (phone.trim()) {
                      const err = validatePhone(phone, true);
                      setPhoneError(err);
                    }
                  }}
                  className={`w-full rounded-md border px-3 py-2 text-sm focus:outline-hidden transition-colors ${
                    phoneError
                      ? 'border-rose-500 bg-rose-50/20 text-rose-900 focus:border-rose-500 ring-1 ring-rose-500'
                      : 'border-slate-300 focus:border-pink-600'
                  }`}
                />
                {phoneError && (
                  <p className="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle size={13} className="shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="e.g. orders@loreal.lk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Office / Warehouse Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. No 45, Galle Road, Colombo 03"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tax / BRN / VAT Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. PV12345678 / VAT-987654"
                  value={taxNumber}
                  onChange={(e) => setTaxNumber(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Credit Terms */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b pb-1">
              Credit Terms &amp; Limits
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Credit Period (Days)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="30"
                  value={creditPeriodDays}
                  onChange={(e) => setCreditPeriodDays(parseInt(e.target.value, 10) || 0)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
                <p className="text-[11px] text-slate-400 mt-0.5">Use 0 for Cash On Delivery (COD)</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Credit Limit (LKR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 500000"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-pink-700 hover:bg-pink-800 text-white">
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Supplier' : 'Register Supplier'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
