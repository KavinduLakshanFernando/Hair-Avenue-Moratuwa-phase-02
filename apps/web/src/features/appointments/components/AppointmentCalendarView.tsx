import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  User,
  Scissors,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import { customAxiosInstance } from '@/lib/axios';
import {
  formatInSalonDateKey,
  formatInSalonTime,
  formatInSalonDate,
  getSalonDayBounds,
  getSalonWeekBounds,
} from '@/lib/dateUtils';
import type {
  AppointmentResponseDto,
  SectionResponseDto,
  EmployeeResponseDto,
} from '@/generated/api/model';

interface AppointmentCalendarViewProps {
  onSelectAppointment: (appointment: AppointmentResponseDto) => void;
  onOpenCreate: (dayDate?: Date) => void;
  sections: SectionResponseDto[];
  employees: EmployeeResponseDto[];
  canCreate?: boolean;
  /** Bump after create/reschedule so calendar refetches without full page reload. */
  refreshNonce?: number;
}

export const AppointmentCalendarView: React.FC<AppointmentCalendarViewProps> = ({
  onSelectAppointment,
  onOpenCreate,
  sections,
  employees,
  canCreate = true,
  refreshNonce = 0,
}) => {
  const [currentDate, setCurrentDate] = React.useState<Date>(new Date());
  const [viewMode, setViewMode] = React.useState<'day' | 'week'>('week');
  const [selectedSectionId, setSelectedSectionId] = React.useState<string>('ALL');
  const [selectedPerformerId, setSelectedPerformerId] = React.useState<string>('ALL');

  const [appointments, setAppointments] = React.useState<AppointmentResponseDto[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  // Compute date range for query anchored to Asia/Colombo salon timezone
  const { startDateStr, endDateStr, weekDays } = React.useMemo(() => {
    if (viewMode === 'day') {
      const bounds = getSalonDayBounds(currentDate);
      return {
        startDateStr: bounds.startDateStr,
        endDateStr: bounds.endDateStr,
        weekDays: [new Date(currentDate)],
      };
    } else {
      const bounds = getSalonWeekBounds(currentDate);
      return {
        startDateStr: bounds.startDateStr,
        endDateStr: bounds.endDateStr,
        weekDays: bounds.weekDays,
      };
    }
  }, [currentDate, viewMode]);

  // Fetch Calendar appointments
  const fetchCalendar = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, string> = {
        startDate: startDateStr,
        endDate: endDateStr,
      };
      if (selectedSectionId !== 'ALL') params.sectionId = selectedSectionId;
      if (selectedPerformerId !== 'ALL') params.performerId = selectedPerformerId;

      const res = await customAxiosInstance<any>({
        url: '/api/v1/appointments/calendar',
        method: 'GET',
        params,
      });

      const list: AppointmentResponseDto[] = Array.isArray(res) ? res : res?.data || [];
      setAppointments(list);
    } catch {
      setAppointments([]);
    } finally {
      setIsLoading(false);
    }
  }, [startDateStr, endDateStr, selectedSectionId, selectedPerformerId]);

  React.useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar, refreshNonce]);

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate);
    if (viewMode === 'day') {
      next.setDate(next.getDate() - 1);
    } else {
      next.setDate(next.getDate() - 7);
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (viewMode === 'day') {
      next.setDate(next.getDate() + 1);
    } else {
      next.setDate(next.getDate() + 7);
    }
    setCurrentDate(next);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Group appointments by date key (YYYY-MM-DD) formatted in Asia/Colombo timezone
  const salonTodayKey = formatInSalonDateKey(new Date());

  const groupedAppointments = React.useMemo(() => {
    const map = new Map<string, AppointmentResponseDto[]>();
    for (const apt of appointments) {
      // Prioritize startTime mapped to Asia/Colombo date key, fallback to apt.appointmentDate
      const key = apt.startTime
        ? formatInSalonDateKey(apt.startTime)
        : (typeof apt.appointmentDate === 'string' ? apt.appointmentDate.slice(0, 10) : formatInSalonDateKey(apt.appointmentDate));
      const existing = map.get(key) || [];
      existing.push(apt);
      map.set(key, existing);
    }
    return map;
  }, [appointments]);

  return (
    <div className="space-y-4">
      {/* Calendar Controls Bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        {/* Date Navigation */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrev} className="h-8 w-8 p-0">
            <ChevronLeft size={16} />
          </Button>
          <Button variant="outline" size="sm" onClick={handleToday} className="h-8 text-xs font-semibold">
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={handleNext} className="h-8 w-8 p-0">
            <ChevronRight size={16} />
          </Button>

          <span className="text-sm font-bold text-slate-800 ml-2">
            {viewMode === 'day'
              ? formatInSalonDate(currentDate, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : `${formatInSalonDate(weekDays[0], { month: 'short', day: 'numeric' })} – ${formatInSalonDate(weekDays[6], { month: 'short', day: 'numeric', year: 'numeric' })}`}
          </span>
        </div>

        {/* Filters and View Mode */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Section Filter */}
          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All Salon Sections</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.name}
              </option>
            ))}
          </select>

          {/* Hairdresser Filter */}
          <select
            value={selectedPerformerId}
            onChange={(e) => setSelectedPerformerId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All Stylists</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.displayName || emp.fullName}
              </option>
            ))}
          </select>

          {/* View Mode Toggle */}
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'day' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'week' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Week
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-16 text-center text-xs text-slate-400">
          Loading calendar schedules...
        </div>
      ) : viewMode === 'week' ? (
        /* Week View: 7 Columns */
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((dayDate) => {
            const dateKey = formatInSalonDateKey(dayDate);
            const dayAppointments = groupedAppointments.get(dateKey) || [];
            const isToday = salonTodayKey === dateKey;
            const isPastDay = dateKey < salonTodayKey;

            return (
              <div
                key={dateKey}
                className={`rounded-xl border bg-white flex flex-col min-h-[380px] shadow-sm overflow-hidden ${
                  isToday ? 'border-indigo-400 ring-1 ring-indigo-400/30' : 'border-slate-200'
                }`}
              >
                {/* Day Header */}
                <div
                  className={`p-3 border-b text-center ${
                    isToday ? 'bg-indigo-50 border-indigo-100 text-indigo-900' : 'bg-slate-50 border-slate-100 text-slate-700'
                  }`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider">
                    {formatInSalonDate(dayDate, { weekday: 'short' })}
                  </p>
                  <p className="text-base font-bold mt-0.5">
                    {formatInSalonDate(dayDate, { day: 'numeric' })}
                  </p>
                  <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded-full bg-white/80 font-medium">
                    {dayAppointments.length} Booked
                  </span>
                  {canCreate && !isPastDay && (
                    <button
                      type="button"
                      onClick={() => onOpenCreate(dayDate)}
                      className="mt-2 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-800 transition-colors w-full"
                    >
                      <Plus size={11} />
                      Book
                    </button>
                  )}
                </div>

                {/* Day Appointment Cards */}
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[500px]">
                  {dayAppointments.length === 0 ? (
                    <div className="h-full flex items-center justify-center p-4 text-center">
                      <p className="text-[11px] text-slate-300">No appointments</p>
                    </div>
                  ) : (
                    dayAppointments.map((apt) => (
                      <div
                        key={apt.id}
                        onClick={() => onSelectAppointment(apt)}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs hover:border-slate-400 hover:bg-white transition-all cursor-pointer shadow-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 truncate">
                            {apt.appointmentNumber}
                          </span>
                          <AppointmentStatusBadge status={apt.status} className="text-[10px] px-1.5 py-0" />
                        </div>

                        <div className="flex items-center gap-1 font-semibold text-slate-800 truncate">
                          <User size={11} className="text-slate-400 shrink-0" />
                          <span className="truncate">{apt.customer.fullName}</span>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock size={11} className="text-slate-400 shrink-0" />
                          <span>
                            {formatInSalonTime(apt.startTime)}
                          </span>
                          <span className="text-slate-400">({apt.totalDurationMinutes}m)</span>
                        </div>

                        <div className="pt-1 border-t border-slate-200/60 flex items-center gap-1 text-[11px] text-slate-600 truncate">
                          <Scissors size={10} className="text-slate-400 shrink-0" />
                          <span className="truncate">
                            {apt.services?.[0]?.performerName || 'Stylist'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Day View */
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h4 className="font-bold text-slate-900 text-sm">
                Schedule for {formatInSalonDate(currentDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </h4>
              <p className="text-xs text-slate-400">
                {appointments.length} appointment(s) scheduled
              </p>
            </div>
            {canCreate && formatInSalonDateKey(currentDate) >= salonTodayKey && (
              <Button size="sm" onClick={() => onOpenCreate(currentDate)} className="flex items-center gap-1 text-xs">
                <Plus size={14} />
                Book on This Day
              </Button>
            )}
          </div>

          {appointments.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Calendar size={32} className="mx-auto text-slate-200 mb-2" />
              <p className="text-xs font-semibold text-slate-700">No appointments scheduled for this date</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Use the "Book on This Day" button to schedule a client</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {appointments.map((apt) => (
                <div
                  key={apt.id}
                  onClick={() => onSelectAppointment(apt)}
                  className="py-3.5 px-3 rounded-lg hover:bg-slate-50 transition-colors flex flex-col md:flex-row items-start md:items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-4">
                    <div className="text-center font-mono w-24">
                      <p className="text-sm font-bold text-slate-900">
                        {formatInSalonTime(apt.startTime)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {apt.totalDurationMinutes} mins
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {apt.customer.fullName}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          ({apt.appointmentNumber})
                        </span>
                        <AppointmentStatusBadge status={apt.status} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {apt.section.name} • Phone: {apt.customer.mobileNumber}
                      </p>
                      <div className="flex items-center gap-1 text-xs text-slate-700">
                        <Scissors size={12} className="text-slate-400" />
                        <span>
                          {apt.services?.map((s) => `${s.serviceName} (${s.performerName})`).join(' • ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Button variant="outline" size="sm" className="text-xs">
                    View Details
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

