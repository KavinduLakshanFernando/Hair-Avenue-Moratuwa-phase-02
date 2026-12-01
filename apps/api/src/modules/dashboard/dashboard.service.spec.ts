import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { PrismaService } from '@/database/prisma.service';

describe('DashboardService (Unit Tests)', () => {
  let service: DashboardService;
  let prisma: {
    customer: { count: jest.Mock; findMany: jest.Mock };
    service: { count: jest.Mock; findMany: jest.Mock };
    appointment: { findMany: jest.Mock };
    payment: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      customer: {
        count: jest.fn().mockResolvedValue(10),
        findMany: jest.fn().mockResolvedValue([]),
      },
      service: {
        count: jest.fn().mockResolvedValue(32),
        findMany: jest.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      payment: {
        findMany: jest.fn().mockResolvedValue([
          { amount: '1500.00', createdAt: new Date() },
          { amount: '3500.50', createdAt: new Date() },
        ]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('calculates real customer count and revenue from confirmed payments', async () => {
    const summary = await service.getSummary('THIS_MONTH');

    expect(summary.totalCustomers).toBe(10);
    expect(summary.totalServicesCount).toBe(32);
    expect(summary.revenue.totalRevenue).toBe('5000.50');
    expect(summary.revenue.timeframe).toBe('THIS_MONTH');
  });

  it('performs global search across customers, appointments, and services', async () => {
    prisma.customer.findMany.mockResolvedValue([
      { id: 'c1', customerCode: 'CUST-001', fullName: 'Anura Fernando', mobileNumber: '0778899001' },
    ]);
    prisma.appointment.findMany.mockResolvedValue([
      { id: 'a1', appointmentNumber: 'APT-001', customer: { fullName: 'Anura' }, appointmentDate: new Date(), status: 'BOOKED' },
    ]);
    prisma.service.findMany.mockResolvedValue([
      { id: 's1', serviceCode: 'SRV-001', name: 'Hair Cut', price: '1500', section: { name: 'Gents' } },
    ]);

    const results = await service.globalSearch('Anura');

    expect(results.customers.length).toBe(1);
    expect(results.customers[0].fullName).toBe('Anura Fernando');
    expect(results.appointments.length).toBe(1);
    expect(results.services.length).toBe(1);
  });
});

