import * as React from 'react';
import {
  MoreHorizontal,
  Edit2,
  Eye,
  Phone,
  Mail,
  Power,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import type { CustomerResponseDto } from '@/generated/api/model';

interface CustomersTableProps {
  customers: CustomerResponseDto[];
  isLoading: boolean;
  onViewDetails: (customer: CustomerResponseDto) => void;
  onEdit: (customer: CustomerResponseDto) => void;
  onToggleStatus: (customer: CustomerResponseDto) => void;
}

export const CustomersTable: React.FC<CustomersTableProps> = ({
  customers,
  isLoading,
  onViewDetails,
  onEdit,
  onToggleStatus,
}) => {
  const [openDropdownId, setOpenDropdownId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.customer-action-dropdown')) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const safeCustomers = Array.isArray(customers) ? customers : [];

  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-10 w-10 animate-spin items-center justify-center rounded-full border-2 border-slate-900 border-t-transparent" />
        <p className="mt-3 text-xs text-slate-500 font-medium">Loading customer master records...</p>
      </div>
    );
  }

  if (safeCustomers.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Users size={24} />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-700">No customers found</p>
        <p className="mt-1 text-xs text-slate-500">
          Try adjusting your search criteria or register a new customer profile.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs min-h-[320px] pb-24">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-5 py-3.5">Code</th>
            <th className="px-5 py-3.5">Customer Name</th>
            <th className="px-5 py-3.5">Contact Details</th>
            <th className="px-5 py-3.5">Gender</th>
            <th className="px-5 py-3.5">Notes</th>
            <th className="px-5 py-3.5">Status</th>
            <th className="px-5 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {safeCustomers.map((cust) => (
            <tr key={cust.id} className="hover:bg-slate-50/70 transition-colors">
              <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-800">
                {cust.customerCode}
              </td>
              <td className="px-5 py-4">
                <div className="font-medium text-slate-900">{cust.fullName}</div>
                {cust.address && (
                  <div className="mt-0.5 text-xs text-slate-500 truncate max-w-xs">{cust.address}</div>
                )}
              </td>
              <td className="px-5 py-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                  <Phone size={13} className="text-slate-400 shrink-0" />
                  <span>{cust.mobileNumber}</span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {cust.normalizedMobileNumber}
                </div>
                {cust.email && (
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <Mail size={12} className="text-slate-400 shrink-0" />
                    <span className="truncate max-w-[180px]">{cust.email}</span>
                  </div>
                )}
              </td>
              <td className="px-5 py-4">
                <Badge
                  variant="outline"
                  className={
                    cust.gender === 'MALE'
                      ? 'border-blue-200 bg-blue-50 text-blue-700'
                      : cust.gender === 'FEMALE'
                      ? 'border-pink-200 bg-pink-50 text-pink-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }
                >
                  {cust.gender || 'UNSPECIFIED'}
                </Badge>
              </td>
              <td className="px-5 py-4">
                {cust.notes ? (
                  <p className="text-xs text-slate-600 line-clamp-2 max-w-[200px]" title={cust.notes}>
                    {cust.notes}
                  </p>
                ) : (
                  <span className="text-xs text-slate-400 italic">No notes</span>
                )}
              </td>
              <td className="px-5 py-4">
                <Badge
                  variant={cust.isActive ? 'default' : 'secondary'}
                  className={
                    cust.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }
                >
                  {cust.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </td>
              <td className="px-5 py-4 text-right">
                <div className="relative inline-block text-left customer-action-dropdown">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdownId(openDropdownId === cust.id ? null : cust.id);
                    }}
                    className="h-8 w-8 p-0"
                  >
                    <MoreHorizontal size={16} />
                  </Button>

                  {openDropdownId === cust.id && (
                    <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdownId(null);
                          onViewDetails(cust);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <Eye size={13} className="text-slate-500" />
                        <span>View Details</span>
                      </button>

                      <PermissionGate permission="customers.update">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onEdit(cust);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <Edit2 size={13} className="text-slate-500" />
                          <span>Edit Customer</span>
                        </button>
                      </PermissionGate>

                      <PermissionGate permission="customers.manage_status">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onToggleStatus(cust);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 border-t border-slate-100"
                        >
                          <Power size={13} className={cust.isActive ? 'text-amber-500' : 'text-emerald-500'} />
                          <span>{cust.isActive ? 'Deactivate' : 'Activate'}</span>
                        </button>
                      </PermissionGate>
                    </div>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

