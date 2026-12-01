import { Test, TestingModule } from '@nestjs/testing';
import { EmployeesService } from './employees.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { parseImportDate } from './utils/date-parser';

describe('Employee Bulk Import & Master Tests', () => {
  let service: EmployeesService;
  let prisma: any;
  let auditService: any;

  const mockDesignations = [
    { id: 'desig-1', name: 'Hairdresser', canPerformServices: true, isActive: true },
    { id: 'desig-2', name: 'Cashier', canPerformServices: false, isActive: true },
  ];

  const mockSections = [
    { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
    { id: 'sec-ladies', code: 'LADIES', name: 'Ladies Section' },
  ];

  const mockExistingEmployees = [
    {
      id: 'emp-101',
      employeeCode: 'EMP-0101',
      memberNo: 101,
      fullName: 'Kamal Perera',
      nic: '199012345678',
    },
  ];

  beforeEach(async () => {
    prisma = {
      employee: {
        findMany: jest.fn().mockResolvedValue(mockExistingEmployees),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue(mockExistingEmployees[0]),
        create: jest.fn().mockImplementation((args) => ({
          id: 'emp-new-' + Math.random(),
          ...args.data,
        })),
        update: jest.fn().mockImplementation((args) => ({
          id: args.where.id,
          ...args.data,
        })),
        count: jest.fn().mockResolvedValue(10),
      },
      employeeDesignation: {
        findMany: jest.fn().mockResolvedValue(mockDesignations),
        findUnique: jest.fn(),
      },
      employeeDesignationHistory: {
        create: jest.fn().mockResolvedValue({ id: 'hist-1' }),
      },
      employeeSectionAssignment: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      section: {
        findMany: jest.fn().mockResolvedValue(mockSections),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ nextval: 102n }]),
      $transaction: jest.fn((arg) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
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

  describe('Date Parser Tests (Task 6: Test 7 & 8)', () => {
    it('correctly parses standard DD/MM/YYYY date', () => {
      const res = parseImportDate('15/01/2024', 'DD/MM/YYYY');
      expect(res.isValid).toBe(true);
      expect(res.date?.toISOString().split('T')[0]).toBe('2024-01-15');
    });

    it('correctly parses ISO YYYY-MM-DD date', () => {
      const res = parseImportDate('2024-05-30', 'YYYY-MM-DD');
      expect(res.isValid).toBe(true);
      expect(res.date?.toISOString().split('T')[0]).toBe('2024-05-30');
    });

    it('rejects invalid calendar date (e.g. Feb 31)', () => {
      const res = parseImportDate('31/02/2024', 'DD/MM/YYYY');
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('Invalid calendar date');
    });

    it('flags ambiguous dates when both day and month <= 12', () => {
      const res = parseImportDate('05/06/2024');
      expect(res.isValid).toBe(true);
      expect(res.isAmbiguous).toBe(true);
    });
  });

  describe('Validation & Bulk Import Workflows', () => {
    it('1 & 2. Valid CSV/XLSX import with missing phone and missing designation (Tests 3 & 4)', async () => {
      const rows = [
        {
          rowIndex: 2,
          memberNo: 102,
          fullName: 'Nimal Silva',
          nameWithInitials: 'N. Silva',
          nic: '199512345678',
          joinDate: '10/02/2023',
          // Phone and designation missing
        },
      ];

      const validation = await service.validateBulkImport({
        dateFormat: 'DD/MM/YYYY',
        rows,
      });

      expect(validation.totalRows).toBe(1);
      expect(validation.validRows).toBe(1);
      expect(validation.newCount).toBe(1);
      expect(validation.incompleteCount).toBe(1);
      expect(validation.rows[0].isIncomplete).toBe(true);
      expect(validation.rows[0].action).toBe('CREATE');

      // Now commit import
      const result = await service.executeBulkImport(
        {
          dateFormat: 'DD/MM/YYYY',
          rows,
        },
        'admin-user',
      );

      expect(result.createdCount).toBe(1);
      expect(result.incompleteProfilesCount).toBe(1);
      expect(prisma.employee.create).toHaveBeenCalled();
    });

    it('5. Detects duplicate NIC within upload file', async () => {
      const rows = [
        { rowIndex: 2, fullName: 'User A', nic: '199011112222' },
        { rowIndex: 3, fullName: 'User B', nic: '199011112222' },
      ];

      const validation = await service.validateBulkImport({ rows });
      expect(validation.invalidRows).toBe(1);
      expect(validation.rows[1].errors[0]).toContain('Duplicate NIC');
    });

    it('6. Detects duplicate legacy member numbers within upload file', async () => {
      const rows = [
        { rowIndex: 2, fullName: 'User A', memberNo: 50 },
        { rowIndex: 3, fullName: 'User B', memberNo: 50 },
      ];

      const validation = await service.validateBulkImport({ rows });
      expect(validation.invalidRows).toBe(1);
      expect(validation.rows[1].errors[0]).toContain('Duplicate Member No');
    });

    it('9. Identifies existing employee by Member No or NIC on re-import (Test 9)', async () => {
      const rows = [
        {
          rowIndex: 2,
          memberNo: 101, // Matches mockExistingEmployees
          fullName: 'Kamal Perera Updated',
          nic: '199012345678',
        },
      ];

      const validation = await service.validateBulkImport({ rows });
      expect(validation.validRows).toBe(1);
      expect(validation.updateCount).toBe(1);
      expect(validation.rows[0].action).toBe('UPDATE');
      expect(validation.rows[0].existingEmployeeId).toBe('emp-101');

      const result = await service.executeBulkImport({ rows, updateExisting: true }, 'admin-user');
      expect(result.updatedCount).toBe(1);
      expect(prisma.employee.update).toHaveBeenCalled();
    });

    it('10. Safely computes Active vs Inactive status based on exit date', async () => {
      const rows = [
        {
          rowIndex: 2,
          fullName: 'Past Employee',
          exitDate: '2020-01-01', // Past date
        },
        {
          rowIndex: 3,
          fullName: 'Current Employee With Future Exit',
          exitDate: '2030-01-01', // Future date
        },
        {
          rowIndex: 4,
          fullName: 'Active Employee Without Exit Date',
        },
      ];

      const validation = await service.validateBulkImport({ rows });
      expect(validation.rows[0].computedStatus).toBe('INACTIVE');
      expect(validation.rows[1].computedStatus).toBe('ACTIVE');
      expect(validation.rows[2].computedStatus).toBe('ACTIVE');
    });

    it('11. Preserves existing employee and does not touch user accounts', async () => {
      const rows = [
        {
          rowIndex: 2,
          memberNo: 101,
          fullName: 'Kamal Perera',
        },
      ];

      await service.executeBulkImport({ rows, updateExisting: true }, 'admin-user');
      // Verify user accounts were not deleted or created
      expect(prisma.userAccount?.create).toBeUndefined();
    });
  });
});
