import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, UserPlus, Edit2, AlertCircle, Info } from 'lucide-react';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  type CreateEmployeeFormData,
  type UpdateEmployeeFormData,
} from '../schemas/employee.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type {
  EmployeeResponseDto,
  DesignationResponseDto,
} from '@/generated/api/model';

interface EmployeeFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee?: EmployeeResponseDto | null;
  designations: DesignationResponseDto[];
}

export const EmployeeFormDialog: React.FC<EmployeeFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employee,
  designations,
}) => {
  const isEdit = Boolean(employee);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Form setup
  const form = useForm<CreateEmployeeFormData | UpdateEmployeeFormData>({
    resolver: zodResolver(isEdit ? updateEmployeeSchema : createEmployeeSchema),
    defaultValues: {
      employeeCode: '',
      fullName: '',
      phone: '',
      email: '',
      address: '',
      joinDate: new Date().toISOString().split('T')[0],
      designationId: '',
      assignedSections: [],
      notes: '',
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = form;

  const selectedDesignationId = watch('designationId');
  const hasDesignationChanged =
    isEdit && employee && selectedDesignationId !== employee.designationId;

  // Initialize or reset form values
  React.useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      if (employee) {
        reset({
          memberNo: employee.memberNo ?? null,
          fullName: employee.fullName,
          nameWithInitials: employee.nameWithInitials || '',
          displayName: employee.displayName || '',
          nic: employee.nic || '',
          phone: employee.phone || '',
          email: employee.email || '',
          address: employee.address || '',
          joinDate: employee.joinDate ? employee.joinDate.split('T')[0] : '',
          exitDate: employee.exitDate ? employee.exitDate.split('T')[0] : '',
          designationId: employee.designationId || '',
          assignedSections: employee.assignedSections as (
            | 'GENTS'
            | 'LADIES'
            | 'WEDDINGS'
          )[],
          notes: employee.notes || '',
          designationChangeReason: '',
        });
      } else {
        const defaultDesig = designations.find((d) => d.isActive);
        reset({
          employeeCode: '',
          memberNo: null,
          fullName: '',
          nameWithInitials: '',
          displayName: '',
          nic: '',
          phone: '',
          email: '',
          address: '',
          joinDate: new Date().toISOString().split('T')[0],
          exitDate: '',
          designationId: defaultDesig ? defaultDesig.id : '',
          assignedSections: ['GENTS', 'LADIES', 'WEDDINGS'],
          notes: '',
        });
      }
    }
  }, [isOpen, employee, designations, reset]);

  const handleClose = () => {
    reset();
    setErrorMessage(null);
    onClose();
  };

  const onSubmit = async (data: any) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (isEdit && employee) {
        await customAxiosInstance({
          url: `/api/v1/employees/${employee.id}`,
          method: 'PATCH',
          data: {
            memberNo: data.memberNo ? Number(data.memberNo) : null,
            fullName: data.fullName.trim(),
            nameWithInitials: data.nameWithInitials?.trim() || null,
            displayName: data.displayName?.trim() || null,
            nic: data.nic?.trim() || null,
            phone: data.phone?.trim() || null,
            email: data.email?.trim() || null,
            address: data.address?.trim() || null,
            joinDate: data.joinDate,
            exitDate: data.exitDate || null,
            designationId: data.designationId || null,
            designationChangeReason: data.designationChangeReason?.trim() || undefined,
            assignedSections: data.assignedSections,
            notes: data.notes?.trim() || null,
          },
        });
      } else {
        await customAxiosInstance({
          url: '/api/v1/employees',
          method: 'POST',
          data: {
            employeeCode: data.employeeCode?.trim() ? data.employeeCode.trim().toUpperCase() : undefined,
            memberNo: data.memberNo ? Number(data.memberNo) : undefined,
            fullName: data.fullName.trim(),
            nameWithInitials: data.nameWithInitials?.trim() || undefined,
            displayName: data.displayName?.trim() || undefined,
            nic: data.nic?.trim() || undefined,
            phone: data.phone?.trim() || undefined,
            email: data.email?.trim() || null,
            address: data.address?.trim() || null,
            joinDate: data.joinDate,
            exitDate: data.exitDate || undefined,
            designationId: data.designationId || undefined,
            assignedSections: data.assignedSections,
            notes: data.notes?.trim() || null,
          },
        });
      }

      reset();
      onSuccess();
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
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2 text-slate-800">
            {isEdit ? (
              <Edit2 size={20} className="text-slate-600" />
            ) : (
              <UserPlus size={20} className="text-slate-600" />
            )}
            <h2 className="text-lg font-semibold">
              {isEdit ? `Edit Employee (${employee?.employeeCode})` : 'Register New Employee'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!isEdit && (
            <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-800">
              <Info size={16} className="shrink-0 text-blue-600 mt-0.5" />
              <span>
                Registering an employee creates their staff profile in the central Employee Master.
                It does <strong>not</strong> create a login account. User accounts are linked separately.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Employee Code */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Employee Code {!isEdit && <span className="text-red-500">*</span>}
              </label>
              {isEdit ? (
                <input
                  type="text"
                  disabled
                  value={employee?.employeeCode}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-500"
                />
              ) : (
                <input
                  type="text"
                  {...register('employeeCode')}
                  placeholder="EMP-001"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm uppercase placeholder:normal-case placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
                />
              )}
              {('employeeCode' in errors) && errors.employeeCode && (
                <p className="mt-1 text-xs text-red-600">{errors.employeeCode.message as string}</p>
              )}
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('fullName')}
                placeholder="Kamal Perera"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Legacy Member No */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Legacy Member No. (Optional)
              </label>
              <input
                type="number"
                {...register('memberNo', { valueAsNumber: true })}
                placeholder="101"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.memberNo && (
                <p className="mt-1 text-xs text-red-600">{errors.memberNo.message}</p>
              )}
            </div>

            {/* Name in Initials */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Name in Initials (Optional)
              </label>
              <input
                type="text"
                {...register('nameWithInitials')}
                placeholder="K. Kamal Perera"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.nameWithInitials && (
                <p className="mt-1 text-xs text-red-600">{errors.nameWithInitials.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Display Name */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Display Name (POS / Invoices / Receipts)
              </label>
              <input
                type="text"
                {...register('displayName')}
                placeholder="e.g. Kamal, Kushani, Dineth"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              <p className="mt-0.5 text-[10px] text-slate-500">
                Short name shown on POS cart, customer display, booking calendar and customer bills.
              </p>
              {errors.displayName && (
                <p className="mt-1 text-xs text-red-600">{errors.displayName.message}</p>
              )}
            </div>

            {/* NIC */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                National ID / NIC (Optional)
              </label>
              <input
                type="text"
                {...register('nic')}
                placeholder="199012345678"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.nic && (
                <p className="mt-1 text-xs text-red-600">{errors.nic.message}</p>
              )}
            </div>

            {/* Exit Date */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Exit Date (Optional)
              </label>
              <input
                type="date"
                {...register('exitDate')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
              />
              {errors.exitDate && (
                <p className="mt-1 text-xs text-red-600">{errors.exitDate.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Phone */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Phone Number (Optional for legacy imports)
              </label>
              <input
                type="tel"
                {...register('phone')}
                placeholder="+94771234567"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email Address (Optional)
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="kamal.p@hairavenue.local"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Join Date */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Join Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('joinDate')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
              />
              {errors.joinDate && (
                <p className="mt-1 text-xs text-red-600">{errors.joinDate.message}</p>
              )}
            </div>

            {/* Designation */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Job Designation <span className="text-red-500">*</span>
              </label>
              <select
                {...register('designationId')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
              >
                <option value="">Select a designation...</option>
                {(Array.isArray(designations) ? designations : []).map((d) => (
                  <option key={d.id} value={d.id} disabled={!d.isActive}>
                    {d.name} {!d.isActive ? '(Inactive)' : ''}
                  </option>
                ))}
              </select>
              {errors.designationId && (
                <p className="mt-1 text-xs text-red-600">{errors.designationId.message}</p>
              )}
            </div>
          </div>

          {/* Designation Change Reason (if changed on edit) */}
          {hasDesignationChanged && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <label className="block text-xs font-semibold text-amber-900">
                Reason for Designation Change <span className="text-amber-700 font-normal">(Recorded in career history)</span>
              </label>
              <input
                type="text"
                {...register('designationChangeReason' as any)}
                placeholder="e.g. Promoted to Senior Hairdresser after skill assessment"
                className="mt-1 w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-hidden"
              />
            </div>
          )}

          {/* Address */}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Residential Address (Optional)
            </label>
            <input
              type="text"
              {...register('address')}
              placeholder="123 Galle Road, Colombo 03"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Operational Notes (Optional)
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="Special certifications, preferred work shifts, etc."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-hidden"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting
                ? isEdit
                  ? 'Saving Changes...'
                  : 'Registering...'
                : isEdit
                  ? 'Save Changes'
                  : 'Register Employee'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};