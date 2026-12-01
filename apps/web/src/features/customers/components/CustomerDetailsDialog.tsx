import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  History,
  FileText,
  Scissors,
  Receipt,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppointmentStatusBadge } from '@/features/appointments/components/AppointmentStatusBadge';
import { customAxiosInstance } from '@/lib/axios';
import { useCustomersControllerFindHistory } from '@/generated/api/customers/customers';
import type { CustomerResponseDto, CustomerHistoryResponseDto } from '@/generated/api/model';

interface CustomerDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  customer?: CustomerResponseDto | null;
  onEdit?: (customer: CustomerResponseDto) => void;
}

export const CustomerDetailsDialog: React.FC<CustomerDetailsDialogProps> = ({
  isOpen,
  onClose,
  customer,
  onEdit,
}) => {
  const [activeTab, setActiveTab] = React.useState<'profile' | 'history' | 'visits'>('profile');
  const [customerAppointments, setCustomerAppointments] = React.useState<any[]>([]);
  const [isAppointmentsLoading, setIsAppointmentsLoading] = React.useState(false);
  const [customerInvoices, setCustomerInvoices] = React.useState<any[]>([]);
  const [isInvoicesLoading, setIsInvoicesLoading] = React.useState(false);

  React.useEffect(() => {
    if (isOpen && activeTab === 'visits' && customer?.id) {
      setIsAppointmentsLoading(true);
      customAxiosInstance<any>({
        url: '/api/v1/appointments',
        method: 'GET',
        params: { customerId: customer.id, limit: 10 },
      })
        .then((res) => {
          const items = Array.isArray(res?.items) ? res.items : res?.data?.items || [];
          setCustomerAppointments(items);
        })
        .catch(() => setCustomerAppointments([]))
        .finally(() => setIsAppointmentsLoading(false));

      setIsInvoicesLoading(true);
      customAxiosInstance<any>({
        url: '/api/v1/invoices',
        method: 'GET',
        params: { customerId: customer.id, limit: 10 },
      })
        .then((res) => {
          const items = Array.isArray(res?.items) ? res.items : res?.data?.items || [];
          setCustomerInvoices(items);
        })
        .catch(() => setCustomerInvoices([]))
        .finally(() => setIsInvoicesLoading(false));
    }
  }, [isOpen, activeTab, customer?.id]);

  // Query customer change history
  const { data: historyData, isLoading: isHistoryLoading } = useCustomersControllerFindHistory(
    customer?.id || '',
    {
      query: {
        enabled: isOpen && Boolean(customer?.id),
      },
    },
  );

  const history: CustomerHistoryResponseDto[] = Array.isArray(historyData)
    ? historyData
    : (historyData as any)?.data || [];

  if (!isOpen || !customer) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white font-semibold">
              <User size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">{customer.fullName}</h2>
                <Badge variant="outline" className="font-mono text-xs font-semibold">
                  {customer.customerCode}
                </Badge>
                <Badge
                  variant={customer.isActive ? 'default' : 'secondary'}
                  className={
                    customer.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }
                >
                  {customer.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Centralized Customer Profile • Hair Avenue Salon
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-6">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-3 text-xs font-medium border-b-2 mr-6 transition-colors ${
              activeTab === 'profile'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Profile Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 py-3 text-xs font-medium border-b-2 mr-6 transition-colors ${
              activeTab === 'history'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History size={13} />
            <span>Profile Audit History ({history.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('visits')}
            className={`flex items-center gap-1.5 py-3 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'visits'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Receipt size={13} />
            <span>Visits & Invoices (Future)</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {activeTab === 'profile' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                <div>
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Primary Mobile
                  </span>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Phone size={14} className="text-slate-500" />
                    <span>{customer.mobileNumber}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-slate-500">
                    E.164: {customer.normalizedMobileNumber}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Email Address
                  </span>
                  <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-800">
                    <Mail size={14} className="text-slate-500" />
                    <span>{customer.email || 'Not provided'}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Gender Reference
                  </span>
                  <div className="mt-1">
                    <Badge variant="outline" className="text-xs">
                      {customer.gender || 'UNSPECIFIED'}
                    </Badge>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Birthday
                  </span>
                  <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-700">
                    <Calendar size={14} className="text-slate-400" />
                    <span>
                      {customer.birthDate
                        ? new Date(customer.birthDate).toLocaleDateString()
                        : 'Not specified'}
                    </span>
                  </div>
                </div>

                <div className="col-span-2">
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Street Address
                  </span>
                  <div className="mt-1 flex items-start gap-1.5 text-sm text-slate-700">
                    <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
                    <span>{customer.address || 'No address registered'}</span>
                  </div>
                </div>
              </div>

              {/* Preferences & Styling Notes */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Styling Preferences & Allergies
                </h4>
                <div className="mt-2 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                  {customer.notes ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{customer.notes}</p>
                  ) : (
                    <p className="italic text-slate-400">No styling preferences or notes recorded.</p>
                  )}
                </div>
              </div>

              {/* Record Metadata */}
              <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-400 flex items-center justify-between">
                <span>Registered: {new Date(customer.createdAt).toLocaleString()}</span>
                <span>Last Updated: {new Date(customer.updatedAt).toLocaleString()}</span>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-3">
              {isHistoryLoading ? (
                <div className="py-8 text-center text-xs text-slate-400">Loading audit history...</div>
              ) : history.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 italic">
                  No profile change records logged yet.
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {history.map((h) => (
                    <div key={h.id} className="relative">
                      <div className="absolute -left-6 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-700 shadow-xs" />
                      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800">{h.action}</span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(h.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">{h.changeSummary}</p>
                        {h.diff && (
                          <div className="mt-2 rounded-md bg-slate-50 p-2 font-mono text-[11px] text-slate-600 overflow-x-auto">
                            {JSON.stringify(h.diff, null, 2)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'visits' && (
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Appointments & Service History ({customerAppointments.length})
                  </h4>
                  {isAppointmentsLoading && (
                    <span className="text-[11px] text-slate-400">Loading appointments...</span>
                  )}
                </div>

                {customerAppointments.length === 0 && !isAppointmentsLoading ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center">
                    <Scissors size={20} className="mx-auto text-slate-300 mb-1" />
                    <p className="text-xs font-semibold text-slate-700">No appointments scheduled</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      This client has no upcoming or past salon appointments recorded.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden bg-white">
                    {customerAppointments.map((apt: any) => (
                      <div key={apt.id} className="p-3.5 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">{apt.appointmentNumber}</span>
                            <AppointmentStatusBadge status={apt.status} className="text-[10px] px-1.5 py-0" />
                            <span className="text-slate-400">•</span>
                            <span className="font-medium text-slate-700">{apt.section?.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2">
                            <span>{apt.appointmentDate} at {new Date(apt.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                            <span>({apt.totalDurationMinutes} mins)</span>
                          </div>
                          <div className="text-[11px] text-slate-600 truncate max-w-md">
                            {apt.services?.map((s: any) => `${s.serviceName} (${s.performerName})`).join(' • ')}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-bold text-slate-900">
                            LKR {apt.services?.[0]?.price || '0.00'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Genuine Customer Invoices Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Receipt size={14} className="text-slate-500" />
                    <span>Customer Billing & Invoices ({customerInvoices.length})</span>
                  </h4>
                </div>

                {isInvoicesLoading ? (
                  <div className="py-6 text-center text-xs text-slate-400">Loading invoices...</div>
                ) : customerInvoices.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 text-center">
                    <Receipt size={18} className="mx-auto text-slate-400 mb-1" />
                    <p className="text-xs font-semibold text-slate-700">No Invoices Billed Yet</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Invoices created at POS checkout will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {customerInvoices.map((inv: any) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:border-slate-300 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {inv.status}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              {inv.paymentStatus}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {new Date(inv.issuedAt || inv.createdAt).toLocaleDateString()} • {inv.lines?.length || 0} service line(s)
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-mono font-bold text-slate-900 text-xs">
                            {inv.currency} {Number(inv.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-6 py-3">
          <span className="text-xs text-slate-400">Customer ID: {customer.id}</span>
          <div className="flex items-center gap-2">
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(customer);
                }}
                className="gap-1.5 text-xs"
              >
                <FileText size={13} />
                <span>Edit Profile</span>
              </Button>
            )}
            <Button size="sm" onClick={onClose} className="text-xs">
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};