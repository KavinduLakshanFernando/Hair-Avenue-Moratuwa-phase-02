import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AppointmentChangeType, AppointmentStatus, Prisma } from '@prisma/client';
import { AppointmentsService } from './appointments.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('AppointmentsService', () => {
  let service: AppointmentsService;
  let prisma: any;
  let auditService: any;

  const mockCustomer = {
    id: 'cust-uuid-1',
    customerCode: 'CUST-00001',
    fullName: 'Kamal Silva',
    mobileNumber: '0771234567',
    normalizedMobileNumber: '+94771234567',
    isActive: true,
  };

  const mockSection = {
    id: 'sec-uuid-gents',
    code: 'GENTS',
    name: 'Gents Section',
    isActive: true,
  };

  const mockService = {
    id: 'srv-uuid-1',
    serviceCode: 'SRV-GENT-001',
    name: 'Hair Cut & Styling',
    price: new Prisma.Decimal('1500.00'),
    durationMinutes: 45,
    sectionId: 'sec-uuid-gents',
    isActive: true,
  };

  const mockPerformer = {
    id: 'emp-uuid-1',
    employeeCode: 'EMP-00001',
    fullName: 'Nimal Perera',
    isActive: true,
    designation: {
      id: 'desig-1',
      name: 'Hairdresser',
      canPerformServices: true,
      isActive: true,
    },
    sectionAssignments: [{ sectionId: 'sec-uuid-gents' }],
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (cb) => cb(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([{ nextval: BigInt(1) }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      customer: {
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(1),
      },
      section: {
        findUnique: jest.fn(),
      },
      service: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      employee: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      appointment: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(1),
      },
      appointmentService: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      appointmentHistory: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      userAccount: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<AppointmentsService>(AppointmentsService);
  });

  describe('generateAppointmentNumber', () => {
    it('should generate formatted appointment number from sequence', async () => {
      const code = await service.generateAppointmentNumber();
      expect(code).toBe('APT-00001');
    });

    it('should fall back to count when sequence fails', async () => {
      prisma.$queryRaw.mockRejectedValueOnce(new Error('Sequence missing'));
      prisma.appointment.count.mockResolvedValueOnce(41);
      const code = await service.generateAppointmentNumber();
      expect(code).toBe('APT-00042');
    });
  });

  describe('create appointment validations', () => {
    const validDto = {
      customerId: 'cust-uuid-1',
      sectionId: 'sec-uuid-gents',
      appointmentDate: '2026-11-10',
      startTime: '2026-11-10T10:00:00.000Z',
      services: [
        {
          serviceId: 'srv-uuid-1',
          performerId: 'emp-uuid-1',
          durationMinutes: 45,
          notes: 'Standard cut',
        },
      ],
      notes: 'First time visit',
    };

    it('should reject when services array is empty', async () => {
      await expect(
        service.create({ ...validDto, services: [] }, 'admin-uuid'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when customer does not exist', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(null);
      await expect(service.create(validDto, 'admin-uuid')).rejects.toThrow(NotFoundException);
    });

    it('should reject when customer is inactive', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce({ ...mockCustomer, isActive: false });
      await expect(service.create(validDto, 'admin-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should reject when section is RETAIL', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);
      prisma.section.findUnique.mockResolvedValueOnce({
        id: 'sec-retail',
        code: 'RETAIL',
        name: 'Retail Section',
        isActive: true,
      });
      await expect(service.create(validDto, 'admin-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should reject when service belongs to a different section', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);
      prisma.section.findUnique.mockResolvedValueOnce(mockSection);
      prisma.service.findMany.mockResolvedValueOnce([
        { ...mockService, sectionId: 'sec-other' },
      ]);
      await expect(service.create(validDto, 'admin-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should reject when hairdresser designation cannot perform services', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);
      prisma.section.findUnique.mockResolvedValueOnce(mockSection);
      prisma.service.findMany.mockResolvedValueOnce([mockService]);
      prisma.employee.findMany.mockResolvedValueOnce([
        {
          ...mockPerformer,
          designation: { id: 'd-2', name: 'Receptionist', canPerformServices: false, isActive: true },
        },
      ]);
      await expect(service.create(validDto, 'admin-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should allow hairdresser not assigned to the appointment section', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);
      prisma.section.findUnique.mockResolvedValueOnce(mockSection);
      prisma.service.findMany.mockResolvedValueOnce([mockService]);
      prisma.employee.findMany.mockResolvedValueOnce([
        {
          ...mockPerformer,
          sectionAssignments: [{ sectionId: 'sec-other' }],
        },
      ]);
      prisma.appointmentService.findFirst.mockResolvedValueOnce(null);
      prisma.$transaction.mockImplementationOnce(async (fn: any) => fn(prisma));
      prisma.appointment.create.mockResolvedValueOnce({
        id: 'apt-new',
        appointmentNumber: 'APT-00100',
        customerId: mockCustomer.id,
        sectionId: mockSection.id,
        status: 'BOOKED',
        startTime: new Date(validDto.startTime),
        endTime: new Date('2026-11-10T11:00:00.000Z'),
        totalDurationMinutes: 60,
        totalPrice: new Prisma.Decimal('1500.00'),
        notes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        customer: mockCustomer,
        section: mockSection,
        services: [],
      });

      const result = await service.create(validDto, 'admin-uuid');
      expect(result.appointmentNumber).toBe('APT-00100');
    });

    it('should detect and reject overlapping appointment conflict on same employee', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);
      prisma.section.findUnique.mockResolvedValueOnce(mockSection);
      prisma.service.findMany.mockResolvedValueOnce([mockService]);
      prisma.employee.findMany.mockResolvedValueOnce([mockPerformer]);

      // Conflict found
      prisma.appointmentService.findFirst.mockResolvedValueOnce({
        id: 'asrv-conflict',
        startTime: new Date('2026-11-10T10:15:00.000Z'),
        endTime: new Date('2026-11-10T11:00:00.000Z'),
        appointment: { appointmentNumber: 'APT-00099' },
        performer: mockPerformer,
      });

      await expect(service.create(validDto, 'admin-uuid')).rejects.toThrow(ConflictException);
    });

    it('should successfully create appointment when no conflict exists', async () => {
      prisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);
      prisma.section.findUnique.mockResolvedValueOnce(mockSection);
      prisma.service.findMany.mockResolvedValueOnce([mockService]);
      prisma.employee.findMany.mockResolvedValueOnce([mockPerformer]);
      prisma.appointmentService.findFirst.mockResolvedValueOnce(null);

      const mockCreated = {
        id: 'apt-created-uuid',
        appointmentNumber: 'APT-00001',
        customerId: 'cust-uuid-1',
        customer: mockCustomer,
        sectionId: 'sec-uuid-gents',
        section: mockSection,
        appointmentDate: new Date('2026-11-10'),
        startTime: new Date('2026-11-10T10:00:00.000Z'),
        endTime: new Date('2026-11-10T10:45:00.000Z'),
        totalDurationMinutes: 45,
        status: AppointmentStatus.BOOKED,
        notes: 'First time visit',
        cancellationReason: null,
        createdById: 'admin-uuid',
        updatedById: null,
        createdAt: new Date('2026-11-06T10:00:00.000Z'),
        updatedAt: new Date('2026-11-06T10:00:00.000Z'),
        services: [
          {
            id: 'asrv-1',
            serviceId: 'srv-uuid-1',
            service: mockService,
            performerId: 'emp-uuid-1',
            performer: mockPerformer,
            price: new Prisma.Decimal('1500.00'),
            durationMinutes: 45,
            startTime: new Date('2026-11-10T10:00:00.000Z'),
            endTime: new Date('2026-11-10T10:45:00.000Z'),
            sequenceOrder: 1,
            notes: 'Standard cut',
          },
        ],
      };

      prisma.appointment.create.mockResolvedValueOnce(mockCreated);

      const result = await service.create(validDto, 'admin-uuid');

      expect(result.appointmentNumber).toBe('APT-00001');
      expect(result.status).toBe(AppointmentStatus.BOOKED);
      expect(result.services).toHaveLength(1);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'APPOINTMENT_CREATED' }),
      );
    });
  });

  describe('reschedule appointment', () => {
    it('should reject rescheduling in COMPLETED or CANCELLED status', async () => {
      prisma.appointment.findUnique.mockResolvedValueOnce({
        id: 'apt-1',
        status: AppointmentStatus.COMPLETED,
        startTime: new Date('2026-11-10T10:00:00.000Z'),
        endTime: new Date('2026-11-10T10:45:00.000Z'),
        services: [],
      });

      await expect(
        service.reschedule(
          'apt-1',
          { newStartTime: '2026-11-11T14:00:00.000Z', reason: 'Customer requested' },
          'admin-uuid',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully reschedule and shift intervals when no conflict', async () => {
      const mockExisting = {
        id: 'apt-1',
        appointmentNumber: 'APT-00001',
        status: AppointmentStatus.BOOKED,
        appointmentDate: new Date('2026-11-10'),
        startTime: new Date('2026-11-10T10:00:00.000Z'),
        endTime: new Date('2026-11-10T10:45:00.000Z'),
        totalDurationMinutes: 45,
        notes: null,
        cancellationReason: null,
        createdById: 'admin-uuid',
        updatedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        customer: mockCustomer,
        section: mockSection,
        services: [
          {
            id: 'asrv-1',
            serviceId: 'srv-uuid-1',
            service: mockService,
            performerId: 'emp-uuid-1',
            performer: mockPerformer,
            price: new Prisma.Decimal('1500.00'),
            durationMinutes: 45,
            startTime: new Date('2026-11-10T10:00:00.000Z'),
            endTime: new Date('2026-11-10T10:45:00.000Z'),
            sequenceOrder: 1,
            notes: null,
          },
        ],
      };

      prisma.appointment.findUnique.mockResolvedValueOnce(mockExisting);
      prisma.appointmentService.findFirst.mockResolvedValueOnce(null);

      const mockUpdated = {
        ...mockExisting,
        startTime: new Date('2026-11-11T14:00:00.000Z'),
        endTime: new Date('2026-11-11T14:45:00.000Z'),
        appointmentDate: new Date('2026-11-11'),
        services: [
          {
            ...mockExisting.services[0],
            startTime: new Date('2026-11-11T14:00:00.000Z'),
            endTime: new Date('2026-11-11T14:45:00.000Z'),
          },
        ],
      };

      prisma.appointment.update.mockResolvedValueOnce(mockUpdated);

      const result = await service.reschedule(
        'apt-1',
        { newStartTime: '2026-11-11T14:00:00.000Z', reason: 'Customer requested' },
        'admin-uuid',
      );

      expect(result.startTime).toBe('2026-11-11T14:00:00.000Z');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'APPOINTMENT_RESCHEDULED' }),
      );
    });
  });

  describe('cancel appointment', () => {
    it('should cancel appointment and record reason', async () => {
      const mockExisting = {
        id: 'apt-1',
        appointmentNumber: 'APT-00001',
        status: AppointmentStatus.BOOKED,
        appointmentDate: new Date('2026-11-10'),
        startTime: new Date('2026-11-10T10:00:00.000Z'),
        endTime: new Date('2026-11-10T10:45:00.000Z'),
        totalDurationMinutes: 45,
        customer: mockCustomer,
        section: mockSection,
        services: [],
        notes: null,
        cancellationReason: null,
        createdById: 'admin',
        updatedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prisma.appointment.findUnique.mockResolvedValueOnce(mockExisting);
      prisma.appointment.update.mockResolvedValueOnce({
        ...mockExisting,
        status: AppointmentStatus.CANCELLED,
        cancellationReason: 'Customer unwell',
      });

      const result = await service.cancel('apt-1', { reason: 'Customer unwell' }, 'admin-uuid');

      expect(result.status).toBe(AppointmentStatus.CANCELLED);
      expect(result.cancellationReason).toBe('Customer unwell');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'APPOINTMENT_CANCELLED' }),
      );
    });
  });

  describe('status transitions', () => {
    it('should reject invalid status transition directly from BOOKED to COMPLETED', async () => {
      prisma.appointment.findUnique.mockResolvedValueOnce({
        id: 'apt-1',
        status: AppointmentStatus.BOOKED,
        customer: mockCustomer,
        section: mockSection,
        services: [],
      });

      await expect(
        service.changeStatus('apt-1', { status: AppointmentStatus.COMPLETED }, 'admin-uuid'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow valid transition from BOOKED to CONFIRMED', async () => {
      const mockExisting = {
        id: 'apt-1',
        appointmentNumber: 'APT-00001',
        status: AppointmentStatus.BOOKED,
        appointmentDate: new Date('2026-11-10'),
        startTime: new Date('2026-11-10T10:00:00.000Z'),
        endTime: new Date('2026-11-10T10:45:00.000Z'),
        totalDurationMinutes: 45,
        customer: mockCustomer,
        section: mockSection,
        services: [],
        notes: null,
        cancellationReason: null,
        createdById: 'admin',
        updatedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prisma.appointment.findUnique.mockResolvedValueOnce(mockExisting);
      prisma.appointment.update.mockResolvedValueOnce({
        ...mockExisting,
        status: AppointmentStatus.CONFIRMED,
      });

      const result = await service.changeStatus(
        'apt-1',
        { status: AppointmentStatus.CONFIRMED, reason: 'Confirmed by phone' },
        'admin-uuid',
      );

      expect(result.status).toBe(AppointmentStatus.CONFIRMED);
    });
  });
});

