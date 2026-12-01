import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Layers,
  ShieldCheck,
  History,
  Scissors,
  FileText,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import type {
  EmployeeResponseDto,
  DesignationHistoryItemDto,
} from '@/generated/api/model';

interface EmployeeDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  employee: EmployeeResponseDto | null;
}

export const EmployeeDetailsDialog: React.FC<EmployeeDetailsDialogProps> = ({
  isOpen,
  onClose,
  employee,
}) => {
  const [historyItems, setHistoryItems] = React.useState<DesignationHistoryItemDto[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = React.useState(false);
  const [historyError, setHistoryError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen && employee) {
      setIsLoadingHistory(true);
      setHistoryError(null);
      customAxiosInstance<DesignationHistoryItemDto[]>({
        url: `/api/v1/employees/${employee.id}/history`,
        method: 'GET',
      })
        .then((items) => {
          setHistoryItems(items);
        })
        .catch(() => {
          setHistoryError('Could not load designation history');
        })
        .finally(() => {
          setIsLoadingHistory(false);
        });
    } else {
      setHistoryItems([]);
    }
  }, [isOpen, employee]);

  if (!isOpen || !employee) return null;

  const isHairdresser = Boolean(
    employee.designation?.canPerformServices ||
    employee.designation?.name?.toLowerCase().includes('hairdresser'),
  );

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <User size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">
                  {employee.fullName}
                </h2>
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                  {employee.employeeCode}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Staff Profile & Career Record
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Quick Info Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-4 text-xs">
            <div>
              <span className="text-slate-400 block mb-0.5">Designation</span>
              <div className="flex items-center gap-1 font-medium text-slate-800">
                {isHairdresser && <Scissors size={13} className="text-amber-600" />}
                {employee.designation?.name || <span className="text-amber-600 italic">Unassigned</span>}
              </div>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Status</span>
              <Badge
                variant={employee.isActive ? 'default' : 'secondary'}
                className={
                  employee.isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-500'
                }
              >
                {employee.isActive ? 'Active Staff' : 'Inactive'}
              </Badge>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Join Date</span>
              <span className="font-medium text-slate-800">
                {new Date(employee.joinDate).toLocaleDateString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">System Access</span>
              {employee.linkedUserAccount ? (
                <span className="font-medium text-emerald-700 flex items-center gap-1">
                  <ShieldCheck size={13} />
                  {employee.linkedUserAccount.username}
                </span>
              ) : (
                <span className="italic text-slate-400">No Login Account</span>
              )}
            </div>
          </div>

          {/* Contact & Personal Details */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Contact & Employment Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Phone size={16} className="text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Phone Number</div>
                  <div className="font-medium text-slate-800">{employee.phone}</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail size={16} className="text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Email Address</div>
                  <div className="font-medium text-slate-800">
                    {employee.email || <span className="italic text-slate-400">Not provided</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin size={16} className="text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Residential Address</div>
                  <div className="font-medium text-slate-800">
                    {employee.address || <span className="italic text-slate-400">Not provided</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Layers size={16} className="text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Assigned Salon Sections</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {employee.assignedSections.length > 0 ? (
                      employee.assignedSections.map((sec) => (
                        <span
                          key={sec}
                          className="inline-flex rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {sec}
                        </span>
                      ))
                    ) : (
                      <span className="italic text-xs text-slate-400">None assigned</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {employee.notes && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                <FileText size={15} className="text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <span className="font-medium text-slate-700 block mb-0.5">Notes</span>
                  <span className="text-slate-600">{employee.notes}</span>
                </div>
              </div>
            )}
          </div>

          {/* Career Designation History Timeline */}
          <div className="border-t border-slate-100 pt-5">
            <div className="flex items-center gap-2 mb-4">
              <History size={16} className="text-purple-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Designation Transition History
              </h3>
            </div>

            {isLoadingHistory ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Loading designation history...
              </div>
            ) : historyError ? (
              <div className="py-4 text-center text-xs text-red-500">{historyError}</div>
            ) : historyItems.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">
                No historical records available.
              </div>
            ) : (
              <div className="relative border-l-2 border-slate-200 ml-4 space-y-6 pl-5">
                {historyItems.map((item) => (
                  <div key={item.id} className="relative">
                    {/* Timeline dot */}
                    <div className="absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#70204F] ring-2 ring-[#F4ECD9]" />

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {item.designation.name}
                        </span>
                        {item.previousDesignation && (
                          <span className="text-[11px] text-slate-400">
                            (promoted from {item.previousDesignation.name})
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400 ml-auto">
                          {new Date(item.effectiveDate).toLocaleDateString()}
                        </span>
                      </div>

                      {item.reason && (
                        <p className="mt-1 text-xs text-slate-600 bg-slate-50 rounded p-2 border border-slate-100">
                          {item.reason}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 px-6 py-4">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};