import * as React from 'react';
import {
  MoreHorizontal,
  Edit2,
  Eye,
  CheckCircle2,
  XCircle,
  Scissors,
  UserCheck,
  UserX,
  History,
  Link,
  Phone,
  Mail,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import type { EmployeeResponseDto } from '@/generated/api/model';

interface EmployeesTableProps {
  employees: EmployeeResponseDto[];
  isLoading: boolean;
  onViewDetails: (employee: EmployeeResponseDto) => void;
  onEdit: (employee: EmployeeResponseDto) => void;
  onToggleStatus: (employee: EmployeeResponseDto) => void;
  onLinkUserAccount: (employee: EmployeeResponseDto) => void;
  onViewHistory: (employee: EmployeeResponseDto) => void;
}

const SECTION_BADGE_CLASSES: Record<string, string> = {
  GENTS: 'bg-blue-50 text-blue-700 border-blue-200',
  LADIES: 'bg-rose-50 text-rose-700 border-rose-200',
  WEDDINGS: 'bg-purple-50 text-purple-700 border-purple-200',
  RETAIL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const EmployeesTable: React.FC<EmployeesTableProps> = ({
  employees,
  isLoading,
  onViewDetails,
  onEdit,
  onToggleStatus,
  onLinkUserAccount,
  onViewHistory,
}) => {
  const [openActionId, setOpenActionId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.action-dropdown-container')) {
        setOpenActionId(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-48 w-full items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">Loading employees...</p>
      </div>
    );
  }

  if (employees.length === 0) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm font-medium text-slate-700">No employees found</p>
        <p className="mt-1 text-xs text-slate-400">
          Try adjusting your search criteria or register a new employee.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs min-h-[320px] pb-24">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-6 py-3.5">Code</th>
            <th className="px-6 py-3.5">Employee Name & Contact</th>
            <th className="px-6 py-3.5">Designation</th>
            <th className="px-6 py-3.5">Assigned Sections</th>
            <th className="px-6 py-3.5 text-right">Issued sales</th>
            <th className="px-6 py-3.5">System Access</th>
            <th className="px-6 py-3.5">Status</th>
            <th className="px-6 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(Array.isArray(employees) ? employees : []).map((emp) => {
            const isHairdresser =
              emp.designation?.canPerformServices ||
              emp.designation?.name?.toLowerCase().includes('hairdresser');

            return (
              <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-700">
                  {emp.employeeCode}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">{emp.displayName || emp.fullName}</span>
                    {emp.isIncomplete && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800" title="Missing phone, designation, or section assignment">
                        Incomplete Profile
                      </span>
                    )}
                  </div>
                  {emp.memberNo && (
                    <div className="text-[11px] text-slate-400 font-mono">
                      Member #{emp.memberNo}
                    </div>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {emp.phone ? (
                      <span className="flex items-center gap-1">
                        <Phone size={12} className="text-slate-400" />
                        {emp.phone}
                      </span>
                    ) : (
                      <span className="text-amber-600 italic text-[11px]">No phone</span>
                    )}
                    {emp.email && (
                      <span className="flex items-center gap-1">
                        <Mail size={12} className="text-slate-400" />
                        {emp.email}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    {isHairdresser && (
                      <Scissors size={14} className="text-amber-600" />
                    )}
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                        isHairdresser
                          ? 'border-amber-200 bg-amber-50 text-amber-800 font-semibold'
                          : 'border-slate-200 bg-slate-100 text-slate-700'
                      }`}
                    >
                      {emp.designation?.name || (
                        <span className="text-amber-600 italic">Unassigned</span>
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-1">
                    {emp.assignedSections.length > 0 ? (
                      emp.assignedSections.map((sec) => (
                        <span
                          key={sec}
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            SECTION_BADGE_CLASSES[sec] ||
                            'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sec}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs italic text-slate-400">None</span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  {emp.designation?.canPerformServices || isHairdresser ? (
                    <>
                      <span className="font-mono text-sm font-bold text-[#70204F]">
                        LKR{' '}
                        {Number(emp.issuedSalesPerformance?.issuedSalesTotal ?? 0).toLocaleString(
                          'en-US',
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                      <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                        {emp.issuedSalesPerformance?.issuedLineCount ?? 0} service line
                        {(emp.issuedSalesPerformance?.issuedLineCount ?? 0) !== 1 ? 's' : ''} billed
                      </div>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
                <td className="px-6 py-4">
                  {emp.linkedUserAccount ? (
                    <div className="flex items-center gap-1.5">
                      <UserCheck size={14} className="text-emerald-600" />
                      <span className="font-mono text-xs text-slate-700">
                        {emp.linkedUserAccount.username}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <UserX size={14} className="text-slate-400" />
                      <span>No Login</span>
                    </div>
                  )}
                </td>
                <td className="px-6 py-4">
                  <Badge
                    variant={emp.isActive ? 'default' : 'secondary'}
                    className={
                      emp.isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'border-slate-200 bg-slate-100 text-slate-500'
                    }
                  >
                    {emp.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="relative inline-block text-left action-dropdown-container">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={() =>
                        setOpenActionId(openActionId === emp.id ? null : emp.id)
                      }
                      aria-label="Actions"
                    >
                      <MoreHorizontal size={16} />
                    </Button>

                    {openActionId === emp.id && (
                      <div className="absolute right-0 z-20 mt-1 w-48 origin-top-right rounded-md border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5">
                        <button
                          type="button"
                          className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
                          onClick={() => {
                            setOpenActionId(null);
                            onViewDetails(emp);
                          }}
                        >
                          <Eye size={14} className="text-slate-500" />
                          View Profile & Details
                        </button>

                        <PermissionGate permission="employees.update">
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
                            onClick={() => {
                              setOpenActionId(null);
                              onEdit(emp);
                            }}
                          >
                            <Edit2 size={14} className="text-slate-500" />
                            Edit Employee
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="employees.update">
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
                            onClick={() => {
                              setOpenActionId(null);
                              onLinkUserAccount(emp);
                            }}
                          >
                            <Link size={14} className="text-blue-500" />
                            {emp.linkedUserAccount
                              ? 'Manage User Account'
                              : 'Link User Account'}
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="employees.view_history">
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
                            onClick={() => {
                              setOpenActionId(null);
                              onViewHistory(emp);
                            }}
                          >
                            <History size={14} className="text-purple-500" />
                            Designation History
                          </button>
                        </PermissionGate>

                        <div className="my-1 border-t border-slate-100" />

                        <PermissionGate permission="employees.manage_status">
                          <button
                            type="button"
                            className={`flex w-full items-center gap-2 px-4 py-2 text-left text-xs ${
                              emp.isActive
                                ? 'text-amber-700 hover:bg-amber-50'
                                : 'text-emerald-700 hover:bg-emerald-50'
                            }`}
                            onClick={() => {
                              setOpenActionId(null);
                              onToggleStatus(emp);
                            }}
                          >
                            {emp.isActive ? (
                              <>
                                <XCircle size={14} className="text-amber-600" />
                                Deactivate / Suspend
                              </>
                            ) : (
                              <>
                                <CheckCircle2
                                  size={14}
                                  className="text-emerald-600"
                                />
                                Activate Employee
                              </>
                            )}
                          </button>
                        </PermissionGate>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
