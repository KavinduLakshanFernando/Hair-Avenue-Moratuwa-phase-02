import { Test } from '@nestjs/testing';
import { EmployeePerformanceService } from './employee-performance.service';
import { PrismaService } from '@/database/prisma.service';
import { EmployeePerformancePeriodMode as PeriodMode } from './dto/employee-performance.dto';

describe('EmployeePerformanceService (self-service)', () => {
  let service: EmployeePerformanceService;
  const prisma = {
    userAccount: { findUnique: jest.fn() },
    employee: { findUnique: jest.fn() },
    invoiceLine: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        EmployeePerformanceService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(EmployeePerformanceService);
  });

  it('returns empty daily stats when user has no linked employee', async () => {
    prisma.userAccount.findUnique.mockResolvedValue({ employeeId: null, fullName: 'Cashier' });
    const result = await service.getMyPerformanceDetail('user-1', {
      mode: PeriodMode.DAY,
      date: '2026-11-30',
    });
    expect(result.employeeId).toBe('');
    expect(result.fullName).toBe('Cashier');
    expect(result.summary.invoiceSalesTotal).toBe('0.00');
    expect(result.days).toEqual([]);
  });
});