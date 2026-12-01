import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Calendar,
  Clock,
  User,
  Scissors,
  History,
  AlertTriangle,
  RefreshCw,
  CalendarClock,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { Badge } from '@/components/ui/badge';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import { AppointmentRescheduleDialog } from './AppointmentRescheduleDialog';
import { AppointmentStatusDialog } from './AppointmentStatusDialog';
import { AppointmentCancelDialog } from './AppointmentCancelDialog';
import { customAxiosInstance } from '@/lib/axios';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { formatInSalonDate, formatInSalonTime } from '@/lib/dateUtils';
import type {
  AppointmentResponseDto,
  AppointmentHistoryResponseDto,
} from '@/generated/api/model';

interface AppointmentDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  appointmentId?: string | null;
  onRefresh?: () => void;
}

export const AppointmentDetailsDialog: React.FC<AppointmentDetailsDialogProps> = ({
  isOpen,
  onClose,
  appointmentId,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = React.useState<'details' | 'history'>('details');
  const [appointment, setAppointment] = React.useState<AppointmentResponseDto | null>(null);
  const [history, setHistory] = React.useState<AppointmentHistoryResponseDto[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  // Sub-dialog states
  const [isRescheduleOpen, setIsRescheduleOpen] = React.useState(false);
  const [isStatusOpen, setIsStatusOpen] = React.useState(false);
  const [isCancelOpen, setIsCancelOpen] = React.useState(false);

  // RBAC
  const navigate = useNavigate();
  const canReschedule = usePermission('appointments.reschedule');
  const canManageStatus = usePermission('appointments.manage_status');
  const canCancel = usePermission('appointments.cancel');
  const canCreateInvoice = usePermission('invoices.create');

  const fetchAppointment = React.useCallback(async () => {
    if (!appointmentId) return;
    setIsLoading(true);
    try {
      const res = await customAxiosInstance<any>({
        url: `/api/v1/appointments/${appointmentId}`,
        method: 'GET',
      });
      const data: AppointmentResponseDto = res?.data || res;
      setAppointment(data);

      // Fetch History
      const histRes = await customAxiosInstance<any>({
        url: `/api/v1/appointments/${appointmentId}/history`,
        method: 'GET',
      });
      const histData: AppointmentHistoryResponseDto[] = Array.isArray(histRes)
        ? histRes
        : histRes?.data || [];
      setHistory(histData);
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, [appointmentId]);

  React.useEffect(() => {
    if (isOpen && appointmentId) {
      setActiveTab('details');
      fetchAppointment();
    }
  }, [isOpen, appointmentId, fetchAppointment]);

  if (!isOpen || !appointmentId) return null;

  const isTerminal =
    appointment?.status === 'COMPLETED' ||
    appointment?.status === 'CANCELLED' ||
    appointment?.status === 'NO_SHOW';

  const canBeRescheduled =
    appointment?.status === 'BOOKED' || appointment?.status === 'CONFIRMED';

  return (
    <>
      <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto overscroll-contain">
        <div className="w-full max-w-3xl rounded-xl bg-white shadow-2xl border border-slate-200 my-8 flex flex-col max-h-[85vh]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#70204F] text-white font-mono font-bold text-sm shadow-xs">
                APT
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-lg">
                    {appointment?.appointmentNumber || 'Appointment'}
                  </h3>
                  {appointment && <AppointmentStatusBadge status={appointment.status} />}
                  <Badge variant="outline" className="text-xs">
                    {appointment?.section?.name}
                  </Badge>
                </div>
                <p className="text-xs text-slate-400">
                  Scheduled on {appointment ? formatInSalonDate(appointment.createdAt, { year: 'numeric', month: 'numeric', day: 'numeric' }) : ''}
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

          {/* Tab Navigation */}
          <div className="flex items-center border-b border-slate-100 px-6 bg-slate-50/50">
            <button
              type="button"
              onClick={() => setActiveTab('details')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === 'details'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Scissors size={15} />
              Appointment Details
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === 'history'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <History size={15} />
              Change History ({history.length})
            </button>
          </div>

          {/* Content Area */}
          <div className="p-6 overflow-y-auto flex-1 space-y-6">
            {isLoading && !appointment ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading appointment details...</div>
            ) : activeTab === 'details' && appointment ? (
              <>
                {/* Cancellation Banner if cancelled */}
                {appointment.status === 'CANCELLED' && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-800 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-rose-900">Appointment Cancelled</h4>
                      <p className="mt-0.5">
                        Reason: <span className="font-medium">{appointment.cancellationReason || 'No reason specified'}</span>
                      </p>
                    </div>
                  </div>
                )}

                {/* Top Info Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Customer Card */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <User size={14} />
                      Customer Information
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {appointment.customer.fullName}
                      </h4>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        Code: {appointment.customer.customerCode}
                      </p>
                      <p className="text-xs text-slate-700 mt-1">
                        Phone: <span className="font-semibold">{appointment.customer.mobileNumber}</span>
                      </p>
                    </div>
                  </div>

                  {/* Schedule Card */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <Calendar size={14} />
                      Scheduled Timing
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Date: {formatInSalonDate(appointment.startTime, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                      <p className="text-xs text-slate-700 mt-1 flex items-center gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        <span>
                          {formatInSalonTime(appointment.startTime)} -{' '}
                          {formatInSalonTime(appointment.endTime)}
                        </span>
                        <span className="text-slate-400">({appointment.totalDurationMinutes} mins)</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Sequenced Services Lines */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Booked Services ({appointment.services?.length || 0})
                  </h4>

                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                    {(appointment.services || []).map((line, idx) => (
                      <div key={line.id} className="p-4 bg-white flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                            {idx + 1}
                          </span>
                          <div>
                            <h5 className="text-sm font-semibold text-slate-900">
                              {line.serviceName}
                            </h5>
                            <p className="text-xs text-slate-500 font-mono">
                              {line.serviceCode} • Stylist: <span className="font-medium text-slate-800">{line.performerName}</span>
                            </p>
                            {line.notes && (
                              <p className="text-[11px] text-slate-400 italic mt-0.5">{line.notes}</p>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-900">
                            LKR {line.price}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {line.durationMinutes} mins
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                {appointment.notes && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <h5 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                      Appointment Notes
                    </h5>
                    <p className="text-xs text-slate-700">{appointment.notes}</p>
                  </div>
                )}
              </>
            ) : activeTab === 'history' ? (
              <div className="space-y-4">
                {history.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No change records found for this appointment.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-6 before:absolute before:bottom-0 before:top-2 before:left-2 before:w-0.5 before:bg-slate-200">
                    {history.map((record) => (
                      <div key={record.id} className="relative">
                        <div className="absolute -left-6 mt-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white ring-4 ring-white">
                          <CheckCircle2 size={10} />
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900">
                              {record.actionSummary}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(record.createdAt).toLocaleString()}
                            </span>
                          </div>
                          {record.reason && (
                            <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-100">
                              <strong>Reason:</strong> {record.reason}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400">
                            Recorded by: {record.changedByName || record.changedById || 'System'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3.5">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>

            <div className="flex items-center gap-2">
              {canReschedule && canBeRescheduled && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsRescheduleOpen(true)}
                  className="flex items-center gap-1.5"
                >
                  <CalendarClock size={14} />
                  Reschedule
                </Button>
              )}

              {canManageStatus && !isTerminal && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsStatusOpen(true)}
                  className="flex items-center gap-1.5"
                >
                  <RefreshCw size={14} />
                  Status
                </Button>
              )}

              {canCancel && !isTerminal && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setIsCancelOpen(true)}
                  className="flex items-center gap-1.5"
                >
                  Cancel
                </Button>
              )}

              {canCreateInvoice && !isTerminal && appointment && (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    navigate(`/pos?appointmentId=${appointment.id}`);
                  }}
                  className="flex items-center gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs text-xs font-semibold"
                >
                  <Receipt size={14} />
                  Bill in POS
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
      </AppModalPortal>

      {/* Sub-Dialogs */}
      <AppointmentRescheduleDialog
        isOpen={isRescheduleOpen}
        onClose={() => setIsRescheduleOpen(false)}
        appointment={appointment}
        onSuccess={() => {
          fetchAppointment();
          onRefresh?.();
        }}
      />

      <AppointmentStatusDialog
        isOpen={isStatusOpen}
        onClose={() => setIsStatusOpen(false)}
        appointment={appointment}
        onSuccess={() => {
          fetchAppointment();
          onRefresh?.();
        }}
      />

      <AppointmentCancelDialog
        isOpen={isCancelOpen}
        onClose={() => setIsCancelOpen(false)}
        appointment={appointment}
        onSuccess={() => {
          fetchAppointment();
          onRefresh?.();
        }}
      />
    </>
  );
};

