import * as React from 'react';
import {
  Search,
  Calendar,
  Clock,
  Scissors,
  MoreVertical,
  CalendarClock,
  RefreshCw,
  XCircle,
  Eye,
} from 'lucide-react';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { formatInSalonTime } from '@/lib/dateUtils';
import type {
  AppointmentResponseDto,
  SectionResponseDto,
} from '@/generated/api/model';

interface AppointmentsTableProps {
  appointments: AppointmentResponseDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  sectionFilter: string;
  onSectionFilterChange: (val: string) => void;
  sections: SectionResponseDto[];
  onSelectAppointment: (appointment: AppointmentResponseDto) => void;
  onReschedule: (appointment: AppointmentResponseDto) => void;
  onStatusChange: (appointment: AppointmentResponseDto) => void;
  onCancel: (appointment: AppointmentResponseDto) => void;
  isLoading: boolean;
}

export const AppointmentsTable: React.FC<AppointmentsTableProps> = ({
  appointments,
  total,
  page,
  limit: _limit,
  totalPages,
  onPageChange,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  sectionFilter,
  onSectionFilterChange,
  sections,
  onSelectAppointment,
  onReschedule,
  onStatusChange,
  onCancel,
  isLoading,
}) => {
  const [activeMenuId, setActiveMenuId] = React.useState<string | null>(null);

  const canReschedule = usePermission('appointments.reschedule');
  const canManageStatus = usePermission('appointments.manage_status');
  const canCancel = usePermission('appointments.cancel');

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by code, customer, or phone..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          {/* Section Filter */}
          <select
            value={sectionFilter}
            onChange={(e) => onSectionFilterChange(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All Sections</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CHECKED_IN">Arrived (Checked In)</option>
            <option value="IN_SERVICE">In Service</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Appointment #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Section & Services</th>
                <th className="py-3 px-4">Stylist</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading appointments...
                  </td>
                </tr>
              ) : appointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No appointments match the selected filters.
                  </td>
                </tr>
              ) : (
                appointments.map((apt) => {
                  const isTerminal =
                    apt.status === 'COMPLETED' ||
                    apt.status === 'CANCELLED' ||
                    apt.status === 'NO_SHOW';
                  const canBeRescheduled =
                    apt.status === 'BOOKED' || apt.status === 'CONFIRMED';

                  return (
                    <tr
                      key={apt.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => onSelectAppointment(apt)}
                    >
                      {/* Code */}
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {apt.appointmentNumber}
                      </td>

                      {/* Customer */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{apt.customer.fullName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {apt.customer.mobileNumber}
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 flex items-center gap-1.5">
                          <Calendar size={13} className="text-slate-400" />
                          <span>{apt.appointmentDate}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Clock size={13} className="text-slate-400" />
                          <span>
                            {formatInSalonTime(apt.startTime)}
                          </span>
                          <span className="text-slate-400">({apt.totalDurationMinutes}m)</span>
                        </div>
                      </td>

                      {/* Section & Services */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{apt.section.name}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">
                          {apt.services?.map((s) => s.serviceName).join(', ')}
                        </div>
                      </td>

                      {/* Stylist */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 flex items-center gap-1.5">
                          <Scissors size={12} className="text-slate-400" />
                          <span>{apt.services?.[0]?.performerName || 'Unassigned'}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <AppointmentStatusBadge status={apt.status} />
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3 px-4 text-right relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onSelectAppointment(apt)}
                            className="h-7 px-2 text-xs text-slate-600 hover:text-slate-900"
                          >
                            <Eye size={13} className="mr-1" />
                            View
                          </Button>

                          <div className="relative">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setActiveMenuId(activeMenuId === apt.id ? null : apt.id)
                              }
                              className="h-7 w-7 p-0 text-slate-400 hover:text-slate-900"
                            >
                              <MoreVertical size={14} />
                            </Button>

                            {activeMenuId === apt.id && (
                              <div className="absolute right-0 top-8 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-left">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    onSelectAppointment(apt);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Eye size={13} />
                                  Full Details
                                </button>

                                {canReschedule && canBeRescheduled && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      onReschedule(apt);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                  >
                                    <CalendarClock size={13} />
                                    Reschedule
                                  </button>
                                )}

                                {canManageStatus && !isTerminal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      onStatusChange(apt);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                  >
                                    <RefreshCw size={13} />
                                    Change Status
                                  </button>
                                )}

                                {canCancel && !isTerminal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      onCancel(apt);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                                  >
                                    <XCircle size={13} />
                                    Cancel Booking
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 bg-slate-50/50">
            <span className="text-xs text-slate-500">
              Showing page {page} of {totalPages} ({total} appointments)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="h-7 text-xs"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                className="h-7 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
