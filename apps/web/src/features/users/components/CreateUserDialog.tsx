import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, UserPlus, AlertCircle, Eye, EyeOff, UserCheck } from 'lucide-react';
import { createUserSchema, CreateUserFormData } from '../schemas/user-form.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';

interface CreateUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AVAILABLE_ROLES = [
  { code: 'ADMIN', label: 'Administrator', desc: 'Full system and security access' },
  { code: 'MANAGER', label: 'Manager', desc: 'Operational supervisor, POS approval' },
  { code: 'CASHIER', label: 'Cashier', desc: 'POS checkout, bill settlement' },
  { code: 'STOCK_KEEPER', label: 'Stock Keeper', desc: 'Inventory receiving & catalog' },
  { code: 'HAIRDRESSER', label: 'Hairdresser', desc: 'Salon stylist / performer' },
];

export const CreateUserDialog: React.FC<CreateUserDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [employees, setEmployees] = React.useState<any[]>([]);

  React.useEffect(() => {
    if (isOpen) {
      setShowPassword(false);
      // Fetch active employees
      customAxiosInstance<any>({
        url: '/api/v1/employees',
        method: 'GET',
        params: { limit: 100, isActive: true },
      })
        .then((res) => {
          const list = Array.isArray(res?.items) ? res.items : res?.data?.items || res || [];
          setEmployees(Array.isArray(list) ? list : []);
        })
        .catch(() => setEmployees([]));
    }
  }, [isOpen]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      username: '',
      email: '',
      fullName: '',
      password: '',
      roles: ['CASHIER'],
    },
  });

  const selectedRoles = watch('roles') || [];

  const handleRoleToggle = (roleCode: string) => {
    if (selectedRoles.includes(roleCode)) {
      setValue(
        'roles',
        selectedRoles.filter((r) => r !== roleCode),
        { shouldValidate: true },
      );
    } else {
      setValue('roles', [...selectedRoles, roleCode], { shouldValidate: true });
    }
  };

  const handleClose = () => {
    reset();
    setErrorMessage(null);
    setShowPassword(false);
    onClose();
  };

  const onSubmit = async (data: CreateUserFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await customAxiosInstance({
        url: '/api/v1/users',
        method: 'POST',
        data: {
          username: data.username.trim().toLowerCase(),
          email: data.email.trim().toLowerCase(),
          fullName: data.fullName.trim(),
          password: data.password,
          roles: data.roles,
          employeeId: data.employeeId?.trim() ? data.employeeId.trim() : undefined,
        },
      });
      reset();
      setShowPassword(false);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to create user');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF3E7] text-[#C59B51] border border-[#ECDCC0]">
              <UserPlus size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Create New User
              </h2>
              <p className="text-xs text-slate-500">
                Provision a staff account with specific authorized roles
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                Username *
              </label>
              <input
                type="text"
                placeholder="e.g. jsmith"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                {...register('username')}
              />
              {errors.username && (
                <p className="text-xs text-red-600">{errors.username.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                placeholder="e.g. John Smith"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                {...register('fullName')}
              />
              {errors.fullName && (
                <p className="text-xs text-red-600">{errors.fullName.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                Email Address *
              </label>
              <input
                type="email"
                placeholder="e.g. jsmith@hairavenue.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                Temporary Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min 8 chars, 1 uppercase, 1 symbol/num"
                  className="w-full rounded-md border border-slate-300 pl-3 pr-10 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>
          </div>

          {/* Link to Employee Master (BUG-10) */}
          <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <UserCheck size={14} className="text-[#70204F]" />
              <span>Link to Employee Master (Optional)</span>
            </label>
            <select
              {...register('employeeId')}
              onChange={(e) => {
                const empId = e.target.value;
                setValue('employeeId', empId);
                const selectedEmp = employees.find((emp) => emp.id === empId);
                if (selectedEmp) {
                  if (selectedEmp.fullName) setValue('fullName', selectedEmp.fullName);
                  if (selectedEmp.email) setValue('email', selectedEmp.email);
                }
              }}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#70204F] focus:outline-none"
            >
              <option value="">-- No linked employee (System login only) --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode} - {emp.designation?.name || 'Staff'})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-400">
              Select an employee record to link credentials without duplicate profile creation.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700">
              Assigned Roles * (Select at least one)
            </label>
            <div className="grid grid-cols-1 gap-2 border border-slate-200 rounded-lg p-3">
              {AVAILABLE_ROLES.map((role) => (
                <label
                  key={role.code}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes(role.code)}
                    onChange={() => handleRoleToggle(role.code)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <div>
                    <span className="text-sm font-medium text-slate-900">
                      {role.label} ({role.code})
                    </span>
                    <p className="text-xs text-slate-500">{role.desc}</p>
                  </div>
                </label>
              ))}
            </div>
            {errors.roles && (
              <p className="text-xs text-red-600">{errors.roles.message}</p>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating...' : 'Create User'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};