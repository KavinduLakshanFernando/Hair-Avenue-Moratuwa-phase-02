import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('EmployeesService', () => {
  let service: EmployeesService;
  let prisma: any;
  let auditService: any;

  const mockDesignation = {
    id: 'desig-1',
    name: 'Senior Hairdresser',
    description: 'Senior stylist',
    canPerformServices: true,
    isActive: true,
  };

  const mockSections = [
    { id: 'sec-1', code: 'GENTS', name: 'Gents Section' },
    { id: 'sec-2', code: 'LADIES', name: 'Ladies Section' },
  ];

  const mockEmployee = {
    id: 'emp-1',
    employeeCode: 'EMP-001',
    fullName: 'Kamal Perera',
    phone: '+94771234567',
    email: 'kamal@hairavenue.local',
    address: '123 Galle Rd, Colombo',
    joinDate: new Date('2026-01-15T00:00:00.000Z'),
    designationId: 'desig-1',
    isActive: true,
    sectionAssignments: [
      { section: mockSections[0] },
      { section: mockSections[1] },
    ],
    notes: 'Master stylist',
    createdAt: new Date('2026-01-15T00:00:00.000Z'),
    updatedAt: new Date('2026-01-15T00:00:00.000Z'),
    designation: mockDesignation,
    userAccount: null,
    designationHistory: [
      {
        id: 'hist-1',
        designationId: 'desig-1',
        previousDesignationId: null,
        changedById: 'admin-1',
        reason: 'Initial designation assignment',
        effectiveDate: new Date('2026-01-15T00:00:00.000Z'),
        createdAt: new Date('2026-01-15T00:00:00.000Z'),
        designation: mockDesignation,
        previousDesignation: null,
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      employee: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      employeeDesignation: {
        findUnique: jest.fn(),
      },
      employeeDesignationHistory: {
        create: jest.fn(),
      },
      employeeSectionAssignment: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      section: {
        findMany: jest.fn().mockResolvedValue(mockSections),
      },
      userAccount: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      invoiceLine: {
        groupBy: jest.fn().mockResolvedValue([
          {
            performerId: 'emp-1',
            _count: { _all: 12 },
            _sum: { lineTotal: { toFixed: () => '48500.00' } },
          },
        ]),
      },
      $transaction: jest.fn((arg) =>
        typeof arg === 'function' ? arg(prisma) : Promise.all(arg),
      ),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<EmployeesService>(EmployeesService);
  });

  describe('findAll', () => {
    it('should return paginated employees matching query filters', async () => {
      prisma.employee.findMany.mockResolvedValue([mockEmployee]);
      prisma.employee.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 10, search: 'kamal' });
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.items[0].employeeCode).toBe('EMP-001');
      expect(result.items[0].designation?.name).toBe('Senior Hairdresser');
      expect(result.items[0].assignedSections).toEqual(['GENTS', 'LADIES']);
      expect(result.items[0].issuedSalesPerformance?.issuedLineCount).toBe(12);
      expect(result.items[0].issuedSalesPerformance?.issuedSalesTotal).toBe('48500.00');
    });

    it('should skip performance aggregation when includePerformanceStats is false', async () => {
      prisma.employee.findMany.mockResolvedValue([mockEmployee]);
      prisma.employee.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 10, includePerformanceStats: false });
      expect(prisma.invoiceLine.groupBy).not.toHaveBeenCalled();
      expect(result.items[0].issuedSalesPerformance).toBeUndefined();
    });
  });

  describe('findById', () => {
    it('should return complete employee profile with history and designation', async () => {
      prisma.employee.findUnique.mockResolvedValue(mockEmployee);

      const result = await service.findById('emp-1');
      expect(result.id).toBe('emp-1');
      expect(result.fullName).toBe('Kamal Perera');
      expect(result.designationHistory).toHaveLength(1);
      expect(result.assignedSections).toEqual(['GENTS', 'LADIES']);
    });

    it('should throw NotFoundException if employee does not exist', async () => {
      prisma.employee.findUnique.mockResolvedValue(null);

      await expect(service.findById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findHairdressers', () => {
    it('should query active hairdressers with canPerformServices flag', async () => {
      prisma.employee.findMany.mockResolvedValue([mockEmployee]);

      const result = await service.findHairdressers();
      expect(result).toHaveLength(1);
      expect(prisma.employee.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            designation: expect.objectContaining({
              canPerformServices: true,
              isActive: true,
            }),
          }),
        }),
      );
    });
  });

  describe('create', () => {
    const createDto = {
      employeeCode: 'EMP-002',
      fullName: 'Nimal Silva',
      phone: '+94772223344',
      email: 'nimal@hairavenue.local',
      address: '456 Colombo Rd',
      joinDate: '2026-02-01T00:00:00.000Z',
      designationId: 'desig-1',
      assignedSections: ['GENTS' as const],
      notes: 'New joiner',
    };

    it('should successfully create employee and record initial career history', async () => {
      prisma.employee.findUnique.mockResolvedValue(null); // No duplicate code
      prisma.employeeDesignation.findUnique.mockResolvedValue(mockDesignation);
      prisma.section.findMany.mockResolvedValue([mockSections[0]]);
      prisma.employee.create.mockResolvedValue({ id: 'emp-2', ...createDto, joinDate: new Date(createDto.joinDate) });
      prisma.employeeDesignationHistory.create.mockResolvedValue({});
      prisma.employee.findUniqueOrThrow.mockResolvedValue({
        ...mockEmployee,
        id: 'emp-2',
        employeeCode: 'EMP-002',
        fullName: 'Nimal Silva',
      });

      const result = await service.create(createDto, 'admin-1', { ipAddress: '127.0.0.1' });
      expect(result.employeeCode).toBe('EMP-002');
      expect(prisma.employee.create).toHaveBeenCalled();
      expect(prisma.employeeDesignationHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          employeeId: 'emp-2',
          designationId: 'desig-1',
          previousDesignationId: null,
          changedById: 'admin-1',
        }),
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EMPLOYEE_CREATED',
          status: 'SUCCESS',
        }),
      );
    });

    it('should throw ConflictException if employee code already exists', async () => {
      prisma.employee.findUnique.mockResolvedValue(mockEmployee); // Code taken

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw NotFoundException if designation is not found', async () => {
      prisma.employee.findUnique.mockResolvedValue(null);
      prisma.employeeDesignation.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if target designation is inactive', async () => {
      prisma.employee.findUnique.mockResolvedValue(null);
      prisma.employeeDesignation.findUnique.mockResolvedValue({
        ...mockDesignation,
        isActive: false,
      });

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('should record career history transition when designation is updated', async () => {
      prisma.employee.findUnique.mockResolvedValue(mockEmployee);
      const newDesignation = { id: 'desig-2', name: 'Salon Manager', canPerformServices: false, isActive: true };
      prisma.employeeDesignation.findUnique.mockResolvedValue(newDesignation);

      prisma.employeeDesignationHistory.create.mockResolvedValue({});
      prisma.employee.update.mockResolvedValue({});
      prisma.employee.findUniqueOrThrow.mockResolvedValue({
        ...mockEmployee,
        designationId: 'desig-2',
        designation: newDesignation,
      });

      const result = await service.update(
        'emp-1',
        {
          designationId: 'desig-2',
          designationChangeReason: 'Promoted to Salon Manager',
        },
        'admin-1',
      );

      expect(prisma.employeeDesignationHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          employeeId: 'emp-1',
          designationId: 'desig-2',
          previousDesignationId: 'desig-1',
          reason: 'Promoted to Salon Manager',
          changedById: 'admin-1',
        }),
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EMPLOYEE_UPDATED',
          status: 'SUCCESS',
        }),
      );
    });
  });

  describe('toggleStatus', () => {
    it('should update employee status and log audit event', async () => {
      prisma.employee.findUnique.mockResolvedValue(mockEmployee);
      prisma.employee.update.mockResolvedValue({
        ...mockEmployee,
        isActive: false,
      });

      const result = await service.toggleStatus(
        'emp-1',
        { isActive: false, reason: 'Medical leave' },
        'admin-1',
      );

      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EMPLOYEE_STATUS_CHANGED',
          details: expect.objectContaining({
            isActive: false,
            reason: 'Medical leave',
          }),
        }),
      );
    });
  });

  describe('linkUserAccount', () => {
    it('should enforce 1-to-1 constraint and link user account', async () => {
      prisma.employee.findUnique.mockResolvedValue({ ...mockEmployee, userAccount: null });
      prisma.userAccount.findUnique.mockResolvedValue({
        id: 'user-1',
        username: 'kamal_p',
        employeeId: null,
      });
      prisma.userAccount.update.mockResolvedValue({});

      // Mock findById for return
      prisma.employee.findUnique
        .mockResolvedValueOnce({ ...mockEmployee, userAccount: null })
        .mockResolvedValueOnce({
          ...mockEmployee,
          userAccount: { id: 'user-1', username: 'kamal_p', email: 'k@h.l', isActive: true },
        });

      const result = await service.linkUserAccount(
        'emp-1',
        { userId: 'user-1' },
        'admin-1',
      );

      expect(prisma.userAccount.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { employeeId: 'emp-1' },
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EMPLOYEE_USER_ACCOUNT_LINKED',
        }),
      );
    });

    it('should reject if user account is already linked to another employee', async () => {
      prisma.employee.findUnique.mockResolvedValue({ ...mockEmployee, userAccount: null });
      prisma.userAccount.findUnique.mockResolvedValue({
        id: 'user-1',
        username: 'kamal_p',
        employeeId: 'other-emp',
      });

      await expect(
        service.linkUserAccount('emp-1', { userId: 'user-1' }, 'admin-1'),
      ).rejects.toThrow(ConflictException);
    });

    it('should unlink user account when userId is null', async () => {
      prisma.employee.findUnique
        .mockResolvedValueOnce({
          ...mockEmployee,
          userAccount: { id: 'user-1', username: 'kamal_p' },
        })
        .mockResolvedValueOnce({
          ...mockEmployee,
          userAccount: null,
        });

      prisma.userAccount.update.mockResolvedValue({});

      await service.linkUserAccount('emp-1', { userId: null }, 'admin-1');

      expect(prisma.userAccount.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { employeeId: null },
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EMPLOYEE_USER_ACCOUNT_UNLINKED',
        }),
      );
    });
  });
});
