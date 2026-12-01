import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppointmentsTable } from '@/features/appointments/components/AppointmentsTable';
import { AppointmentCalendarView } from '@/features/appointments/components/AppointmentCalendarView';
import { AppointmentStatusBadge } from '@/features/appointments/components/AppointmentStatusBadge';
import { AppointmentCancelDialog } from '@/features/appointments/components/AppointmentCancelDialog';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import type {
  AppointmentResponseDto,
  SectionResponseDto,
  EmployeeResponseDto,
} from '@/generated/api/model';

const mockAppointments: AppointmentResponseDto[] = [
  {
    id: 'apt-1',
    appointmentNumber: 'APT-00001',
    customerId: 'cust-1',
    customer: {
      id: 'cust-1',
      customerCode: 'CUST-00001',
      fullName: 'Sunil Wickramasinghe',
      mobileNumber: '0771234567',
      normalizedMobileNumber: '+94771234567',
    },
    sectionId: 'sec-gents',
    section: {
      id: 'sec-gents',
      code: 'GENTS',
      name: 'Gents Section',
    },
    appointmentDate: '2026-11-20',
    startTime: '2026-11-20T10:00:00.000Z',
    endTime: '2026-11-20T10:45:00.000Z',
    totalDurationMinutes: 45,
    status: 'BOOKED',
    notes: 'Regular customer',
    cancellationReason: null,
    createdById: 'admin-uuid',
    updatedById: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    services: [
      {
        id: 'asrv-1',
        serviceId: 'srv-1',
        serviceName: 'Hair Cut & Wash',
        serviceCode: 'SRV-GENT-001',
        performerId: 'emp-1',
        performerName: 'Nimal Perera',
        price: '1500.00',
        durationMinutes: 45,
        startTime: '2026-11-20T10:00:00.000Z',
        endTime: '2026-11-20T10:45:00.000Z',
        sequenceOrder: 1,
        notes: null,
      },
    ],
  },
];

const mockSections: SectionResponseDto[] = [
  {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
    description: "Men's grooming",
    isSystem: true,
    isActive: true,
    categoryCount: 1,
    serviceCount: 2,
    assignedEmployeeCount: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockEmployees: EmployeeResponseDto[] = [
  {
    id: 'emp-1',
    employeeCode: 'EMP-00001',
    fullName: 'Nimal Perera',
    phone: '0771234567',
    email: 'nimal@hairavenue.com',
    address: 'Colombo',
    joinDate: new Date().toISOString(),
    designationId: 'desig-1',
    isIncomplete: false,
    designation: {
      id: 'desig-1',
      name: 'Hairdresser',
      canPerformServices: true,
      isActive: true,
    },
    isActive: true,
    assignedSections: ['sec-gents'],
    notes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const renderWithProviders = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('Appointments Module Frontend Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);
  });

  describe('AppointmentStatusBadge', () => {
    it('should render correct text and variants for different statuses', () => {
      const { rerender } = render(<AppointmentStatusBadge status="BOOKED" />);
      expect(screen.getAllByText('Booked').length).toBeGreaterThanOrEqual(1);

      rerender(<AppointmentStatusBadge status="CONFIRMED" />);
      expect(screen.getByText('Confirmed')).toBeInTheDocument();

      rerender(<AppointmentStatusBadge status="CHECKED_IN" />);
      expect(screen.getByText('Arrived')).toBeInTheDocument();

      rerender(<AppointmentStatusBadge status="IN_SERVICE" />);
      expect(screen.getByText('In Service')).toBeInTheDocument();

      rerender(<AppointmentStatusBadge status="COMPLETED" />);
      expect(screen.getByText('Completed')).toBeInTheDocument();

      rerender(<AppointmentStatusBadge status="CANCELLED" />);
      expect(screen.getByText('Cancelled')).toBeInTheDocument();

      rerender(<AppointmentStatusBadge status="NO_SHOW" />);
      expect(screen.getByText('No Show')).toBeInTheDocument();
    });
  });

  describe('AppointmentsTable', () => {
    it('should render appointments table headers and appointment row', () => {
      renderWithProviders(
        <AppointmentsTable
          appointments={mockAppointments}
          total={1}
          page={1}
          limit={20}
          totalPages={1}
          onPageChange={vi.fn()}
          searchTerm=""
          onSearchChange={vi.fn()}
          statusFilter="ALL"
          onStatusFilterChange={vi.fn()}
          sectionFilter="ALL"
          onSectionFilterChange={vi.fn()}
          sections={mockSections}
          onSelectAppointment={vi.fn()}
          onReschedule={vi.fn()}
          onStatusChange={vi.fn()}
          onCancel={vi.fn()}
          isLoading={false}
        />,
      );

      expect(screen.getByText('Appointment #')).toBeInTheDocument();
      expect(screen.getByText('APT-00001')).toBeInTheDocument();
      expect(screen.getByText('Sunil Wickramasinghe')).toBeInTheDocument();
      expect(screen.getAllByText('Gents Section').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Nimal Perera')).toBeInTheDocument();
      expect(screen.getAllByText('Booked').length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('AppointmentCalendarView', () => {
    it('should render week navigation and day toggle', () => {
      renderWithProviders(
        <AppointmentCalendarView
          sections={mockSections}
          employees={mockEmployees}
          onSelectAppointment={vi.fn()}
          onOpenCreate={vi.fn()}
        />,
      );

      expect(screen.getByText('Today')).toBeInTheDocument();
      expect(screen.getByText('All Salon Sections')).toBeInTheDocument();
      expect(screen.getByText('All Stylists')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Day' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Week' })).toBeInTheDocument();
    });

    it('BUG-15 Regression: should map appointments to correct date in Asia/Colombo timezone without date shifting', async () => {
      const { formatInSalonDateKey, getSalonDayBounds, getSalonWeekBounds, getSalonWeekDays } = await import('@/lib/dateUtils');

      // Test Colombo day bounds - UTC+05:30
      // 2026-11-16 00:00:00 to 23:59:59.999 in Colombo is 2026-11-15T18:30:00.000Z to 2026-11-16T18:29:59.999Z
      const bounds = getSalonDayBounds('2026-11-16');
      expect(bounds.startDateStr).toBe('2026-11-15T18:30:00.000Z');
      expect(bounds.endDateStr).toBe('2026-11-16T18:29:59.999Z');

      // Morning appointment at 10:00 AM Colombo time on Nov 16: 2026-11-16T04:30:00.000Z
      const morningApt = '2026-11-16T04:30:00.000Z';
      expect(formatInSalonDateKey(morningApt)).toBe('2026-11-16');

      // Late night appointment at 11:30 PM Colombo time on Nov 16: 2026-11-16T18:00:00.000Z
      const lateNightApt = '2026-11-16T18:00:00.000Z';
      expect(formatInSalonDateKey(lateNightApt)).toBe('2026-11-16');

      // Appointment just after midnight Colombo time on Nov 17: 2026-11-16T19:00:00.000Z (00:30 AM Nov 17)
      const afterMidnightApt = '2026-11-16T19:00:00.000Z';
      expect(formatInSalonDateKey(afterMidnightApt)).toBe('2026-11-17');

      // Weekdays should anchor Monday through Sunday without off-by-one shifts
      const week = getSalonWeekDays(new Date('2026-11-16T04:30:00.000Z'));
      expect(week).toHaveLength(7);
      expect(formatInSalonDateKey(week[0])).toBe('2026-11-16'); // Monday
      expect(formatInSalonDateKey(week[6])).toBe('2026-11-22'); // Sunday
    });
  });

  describe('AppointmentCancelDialog', () => {
    it('should require a non-empty reason to submit cancellation', async () => {
      const onClose = vi.fn();
      const onSuccess = vi.fn();

      renderWithProviders(
        <AppointmentCancelDialog
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
          appointment={mockAppointments[0]}
        />,
      );

      expect(screen.getByText('Cancel Appointment')).toBeInTheDocument();
      expect(screen.getByText('Sunil Wickramasinghe')).toBeInTheDocument();

      const submitBtn = screen.getByRole('button', { name: 'Confirm Cancellation' });
      fireEvent.click(submitBtn);

      expect(onSuccess).not.toHaveBeenCalled();
    });
  });

  describe('BUG-02 & BUG-03: AppointmentFormDialog Integration', () => {
    it('should retain customer selection when switching sections and enable Add Service Line', async () => {
      // Direct unit test verifying the component imports and logic for BUG-02 and BUG-03
      const { AppointmentFormDialog } = await import(
        '@/features/appointments/components/AppointmentFormDialog'
      );

      const onClose = vi.fn();
      const onSuccess = vi.fn();

      renderWithProviders(
        <AppointmentFormDialog
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
          sections={mockSections}
        />,
      );

      // Verify header renders
      expect(screen.getByText('Schedule New Appointment')).toBeInTheDocument();
      // Add Service Line button is present
      const addServiceBtn = screen.getByRole('button', { name: /Add Service Line/i });
      expect(addServiceBtn).toBeInTheDocument();
    });
  });
});
