import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ListFilter,
  Plus,
  Clock,
  CheckCircle,
  CalendarDays,
  UserCheck,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AppointmentCalendarView } from '../components/AppointmentCalendarView';
import { AppointmentsTable } from '../components/AppointmentsTable';
import { AppointmentFormDialog } from '../components/AppointmentFormDialog';
import { AppointmentDetailsDialog } from '../components/AppointmentDetailsDialog';
import { AppointmentRescheduleDialog } from '../components/AppointmentRescheduleDialog';
import { AppointmentStatusDialog } from '../components/AppointmentStatusDialog';
import { AppointmentCancelDialog } from '../components/AppointmentCancelDialog';
import { customAxiosInstance } from '@/lib/axios';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { CashierPortalBackButton } from '@/features/pos/components/CashierPortalBackButton';
import { CASHIER_PORTAL_PAGE_PADDING_CLASS } from '@/features/pos/types/posTerminal';
import { cn } from '@/lib/utils';
import { formatInSalonDateKey } from '@/lib/dateUtils';
import { ThemeToggle } from '@/features/theme';
import type {
  AppointmentResponseDto,
  PaginatedAppointmentsResponseDto,
  SectionResponseDto,
  EmployeeResponseDto,
} from '@/generated/api/model';

export const AppointmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const isCashierTerminal = useCashierTerminalLayout();
  const [activeTab, setActiveTab] = React.useState<'calendar' | 'table'>('calendar');

  // Search & Filter state for List view
  const [searchTerm, setSearchTerm] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [sectionFilter, setSectionFilter] = React.useState('ALL');
  const [page, setPage] = React.useState(1);

  // Data states
  const [paginatedData, setPaginatedData] = React.useState<PaginatedAppointmentsResponseDto>({
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = React.useState(false);
  const [sections, setSections] = React.useState<SectionResponseDto[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeResponseDto[]>([]);

  // Dialog controls
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [createPrefillDateKey, setCreatePrefillDateKey] = React.useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] = React.useState<AppointmentResponseDto | null>(null);
  const [detailAppointmentId, setDetailAppointmentId] = React.useState<string | null>(null);
  const [rescheduleAppointment, setRescheduleAppointment] = React.useState<AppointmentResponseDto | null>(null);
  const [statusAppointment, setStatusAppointment] = React.useState<AppointmentResponseDto | null>(null);
  const [cancelAppointment, setCancelAppointment] = React.useState<AppointmentResponseDto | null>(null);
  const [calendarRefreshNonce, setCalendarRefreshNonce] = React.useState(0);

  // RBAC
  const canCreate = usePermission('appointments.create');

  // Load sections and stylists
  React.useEffect(() => {
    customAxiosInstance<any>({ url: '/api/v1/sections', method: 'GET' })
      .then((res) => {
        const list: SectionResponseDto[] = Array.isArray(res) ? res : res?.data || [];
        setSections(list.filter((s) => s.code !== 'RETAIL' && s.isActive));
      })
      .catch(() => setSections([]));

    customAxiosInstance<any>({ url: '/api/v1/employees', method: 'GET', params: { limit: 100 } })
      .then((res) => {
        const list: EmployeeResponseDto[] = Array.isArray(res?.items)
          ? res.items
          : res?.data?.items || [];
        setEmployees(list.filter((e) => e.isActive && e.designation?.canPerformServices));
      })
      .catch(() => setEmployees([]));
  }, []);

  // Fetch list appointments
  const fetchAppointments = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = {
        page,
        limit: 20,
      };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (sectionFilter !== 'ALL') params.sectionId = sectionFilter;

      const res = await customAxiosInstance<any>({
        url: '/api/v1/appointments',
        method: 'GET',
        params,
      });

      const data: PaginatedAppointmentsResponseDto = res?.data || res;
      setPaginatedData({
        items: data?.items || [],
        total: data?.total || 0,
        page: data?.page || 1,
        limit: data?.limit || 20,
        totalPages: data?.totalPages || 1,
      });
    } catch {
      setPaginatedData({ items: [], total: 0, page: 1, limit: 20, totalPages: 1 });
    } finally {
      setIsLoading(false);
    }
  }, [page, searchTerm, statusFilter, sectionFilter]);

  React.useEffect(() => {
    if (activeTab === 'table') {
      fetchAppointments();
    }
  }, [activeTab, fetchAppointments]);

  // Compute KPI summary counts
  const kpiStats = React.useMemo(() => {
    const items = paginatedData.items || [];
    const bookedOrConfirmed = items.filter(
      (a) => a.status === 'BOOKED' || a.status === 'CONFIRMED',
    ).length;
    const inProgress = items.filter(
      (a) => a.status === 'CHECKED_IN' || a.status === 'IN_SERVICE',
    ).length;
    const completed = items.filter((a) => a.status === 'COMPLETED').length;

    return {
      total: paginatedData.total,
      bookedOrConfirmed,
      inProgress,
      completed,
    };
  }, [paginatedData]);

  const handleRefreshAll = () => {
    fetchAppointments();
    setCalendarRefreshNonce((n) => n + 1);
  };

  return (
    <div className={cn('space-y-6', isCashierTerminal && CASHIER_PORTAL_PAGE_PADDING_CLASS)}>
      {isCashierTerminal ? <CashierPortalBackButton /> : null}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {!isCashierTerminal ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/pos')}
              className="gap-1.5 rounded-full border-[#EBDDE8] bg-white text-xs font-bold text-[#70204F] hover:bg-[#FAF5F8] shadow-2xs shrink-0 cursor-pointer"
            >
              <ArrowLeft size={14} strokeWidth={2.5} />
              <span>Back to POS</span>
            </Button>
          ) : null}
          {!isCashierTerminal && (
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Appointment Scheduling
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Internal salon calendar, client bookings, and stylist time slot management across Gents, Ladies, and Weddings.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="icon" />
          {canCreate && (
            <Button
              onClick={() => {
                setSelectedAppointment(null);
                setCreatePrefillDateKey(formatInSalonDateKey(new Date()));
                setIsCreateOpen(true);
              }}
              className="flex items-center gap-2 text-xs shadow-sm bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl"
            >
              <Plus size={16} />
              Schedule Appointment
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Appointments
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <CalendarDays size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{kpiStats.total}</p>
          <span className="text-[11px] text-slate-400">All registered records</span>
        </Card>

        <Card className="p-4 bg-white border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              Booked / Confirmed
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Clock size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-blue-700">{kpiStats.bookedOrConfirmed}</p>
          <span className="text-[11px] text-slate-400">Upcoming clients</span>
        </Card>

        <Card className="p-4 bg-white border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
              Arrived / In Service
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
              <UserCheck size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-purple-700">{kpiStats.inProgress}</p>
          <span className="text-[11px] text-slate-400">Currently in salon</span>
        </Card>

        <Card className="p-4 bg-white border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Completed Services
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-700">{kpiStats.completed}</p>
          <span className="text-[11px] text-slate-400">Ready for POS billing</span>
        </Card>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex items-center border-b border-slate-200 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`flex items-center gap-2 pb-3 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'calendar'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-400 hover:text-slate-700'
          }`}
        >
          <Calendar size={15} />
          Calendar View
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('table')}
          className={`flex items-center gap-2 pb-3 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'table'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-400 hover:text-slate-700'
          }`}
        >
          <ListFilter size={15} />
          List & Table View
        </button>
      </div>

      {/* Main View Area */}
      {activeTab === 'calendar' ? (
        <AppointmentCalendarView
          sections={sections}
          employees={employees}
          refreshNonce={calendarRefreshNonce}
          onSelectAppointment={(apt) => setDetailAppointmentId(apt.id)}
          canCreate={canCreate}
          onOpenCreate={(dayDate) => {
            setSelectedAppointment(null);
            setCreatePrefillDateKey(dayDate ? formatInSalonDateKey(dayDate) : null);
            setIsCreateOpen(true);
          }}
        />
      ) : (
        <AppointmentsTable
          appointments={paginatedData.items}
          total={paginatedData.total}
          page={paginatedData.page}
          limit={paginatedData.limit}
          totalPages={paginatedData.totalPages}
          onPageChange={(p) => setPage(p)}
          searchTerm={searchTerm}
          onSearchChange={(v) => {
            setSearchTerm(v);
            setPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
          sectionFilter={sectionFilter}
          onSectionFilterChange={(v) => {
            setSectionFilter(v);
            setPage(1);
          }}
          sections={sections}
          onSelectAppointment={(apt) => setDetailAppointmentId(apt.id)}
          onReschedule={(apt) => setRescheduleAppointment(apt)}
          onStatusChange={(apt) => setStatusAppointment(apt)}
          onCancel={(apt) => setCancelAppointment(apt)}
          isLoading={isLoading}
        />
      )}

      {/* Form Dialog (Create / Edit) */}
      <AppointmentFormDialog
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setSelectedAppointment(null);
          setCreatePrefillDateKey(null);
        }}
        appointment={selectedAppointment}
        prefillDateKey={createPrefillDateKey}
        onSuccess={handleRefreshAll}
      />

      {/* Details Dialog */}
      <AppointmentDetailsDialog
        isOpen={Boolean(detailAppointmentId)}
        onClose={() => setDetailAppointmentId(null)}
        appointmentId={detailAppointmentId}
        onRefresh={handleRefreshAll}
      />

      {/* Reschedule Dialog */}
      <AppointmentRescheduleDialog
        isOpen={Boolean(rescheduleAppointment)}
        onClose={() => setRescheduleAppointment(null)}
        appointment={rescheduleAppointment}
        onSuccess={handleRefreshAll}
      />

      {/* Status Transition Dialog */}
      <AppointmentStatusDialog
        isOpen={Boolean(statusAppointment)}
        onClose={() => setStatusAppointment(null)}
        appointment={statusAppointment}
        onSuccess={handleRefreshAll}
      />

      {/* Cancel Dialog */}
      <AppointmentCancelDialog
        isOpen={Boolean(cancelAppointment)}
        onClose={() => setCancelAppointment(null)}
        appointment={cancelAppointment}
        onSuccess={handleRefreshAll}
      />
    </div>
  );
};

