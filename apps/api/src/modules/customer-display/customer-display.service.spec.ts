import { Test, TestingModule } from '@nestjs/testing';
import { CustomerDisplayService } from './customer-display.service';
import { CustomerDisplaySseHub } from './customer-display-sse.hub';
import { CustomersService } from '@/modules/customers/customers.service';
import { PrismaService } from '@/database/prisma.service';
import { BadRequestException, UnauthorizedException, ConflictException } from '@nestjs/common';
import { CustomerDisplayEventType } from '@prisma/client';
import * as crypto from 'crypto';

describe('CustomerDisplayService', () => {
  let service: CustomerDisplayService;
  const sseHub = { push: jest.fn(), subscribe: jest.fn(() => () => undefined) };

  const prisma: {
    customerDisplayPairingCode: Record<string, jest.Mock>;
    customerDisplayDevice: Record<string, jest.Mock>;
    customerDisplayCounterEvent: Record<string, jest.Mock>;
    customer: Record<string, jest.Mock>;
    $transaction: jest.Mock;
  } = {
    customerDisplayPairingCode: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    customerDisplayDevice: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    customerDisplayCounterEvent: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    customer: {
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const customersService = {
    create: jest.fn(),
  };

  prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => unknown) => fn(prisma));

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerDisplayService,
        { provide: PrismaService, useValue: prisma as unknown as PrismaService },
        { provide: CustomersService, useValue: customersService },
        { provide: CustomerDisplaySseHub, useValue: sseHub },
      ],
    }).compile();
    service = module.get(CustomerDisplayService);
  });

  it('generates a pairing code', async () => {
    prisma.customerDisplayPairingCode.create.mockResolvedValue({});
    const res = await service.generatePairingCode(
      { counterId: 'POS-1', counterName: 'Front Desk' },
      'op-1',
    );
    expect(res.pairingCode).toHaveLength(6);
    expect(res.counterId).toBe('POS-1');
  });

  it('pairs a device with a valid code', async () => {
    prisma.customerDisplayPairingCode.findUnique.mockResolvedValue({
      id: 'pc-1',
      code: '123456',
      counterId: 'POS-1',
      counterName: 'Front Desk',
      branchId: 'MAIN',
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });
    prisma.customerDisplayPairingCode.update.mockResolvedValue({});
    prisma.customerDisplayDevice.upsert.mockResolvedValue({});
    prisma.customerDisplayDevice.findUniqueOrThrow.mockResolvedValue({
      id: 'dev-1',
      counterId: 'POS-1',
      counterName: 'Front Desk',
      branchId: 'MAIN',
    });

    const res = await service.pairDevice({ pairingCode: '123456' });
    expect(res.deviceId).toBe('dev-1');
    expect(res.deviceToken).toBeDefined();
  });

  it('rejects invalid pairing code', async () => {
    prisma.customerDisplayPairingCode.findUnique.mockResolvedValue(null);
    await expect(service.pairDevice({ pairingCode: '999999' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('validates device token', async () => {
    const token = 'plain-token';
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    prisma.customerDisplayDevice.findUnique.mockResolvedValue({
      id: 'dev-1',
      isActive: true,
      deviceTokenHash: hash,
    });
    prisma.customerDisplayDevice.update.mockResolvedValue({});
    const device = await service.validateDevice('dev-1', token);
    expect(device.id).toBe('dev-1');

    await expect(service.validateDevice('dev-1', 'wrong')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('identifies existing customer and publishes counter event', async () => {
    prisma.customerDisplayDevice.findUniqueOrThrow.mockResolvedValue({
      id: 'dev-1',
      counterId: 'POS-1',
      branchId: 'MAIN',
    });
    prisma.customerDisplayCounterEvent.findUnique.mockResolvedValue(null);
    prisma.customer.findFirst.mockResolvedValue({
      id: 'c1',
      customerCode: 'CUST-00001',
      fullName: 'Sunil',
      mobileNumber: '0771234567',
      normalizedMobileNumber: '+94771234567',
      gender: 'UNSPECIFIED',
      email: null,
      notes: null,
      isActive: true,
    });
    prisma.customerDisplayCounterEvent.create.mockResolvedValue({
      id: 'evt-1',
      eventType: CustomerDisplayEventType.CUSTOMER_IDENTIFIED,
    });

    const res = await service.identifyCustomer('dev-1', {
      phoneNumber: '0771234567',
      requestId: 'req-1',
    });
    expect(res.outcome).toBe('found');
    expect(sseHub.push).toHaveBeenCalled();
  });

  it('returns not_found for unknown customer', async () => {
    prisma.customerDisplayDevice.findUniqueOrThrow.mockResolvedValue({
      id: 'dev-1',
      counterId: 'POS-1',
      branchId: 'MAIN',
    });
    prisma.customerDisplayCounterEvent.findUnique.mockResolvedValue(null);
    prisma.customer.findFirst.mockResolvedValue(null);

    const res = await service.identifyCustomer('dev-1', { phoneNumber: '0779999999' });
    expect(res.outcome).toBe('not_found');
    expect(sseHub.push).not.toHaveBeenCalled();
  });

  it('registers a new customer through customer master', async () => {
    prisma.customerDisplayDevice.findUniqueOrThrow.mockResolvedValue({
      id: 'dev-1',
      counterId: 'POS-1',
      branchId: 'MAIN',
    });
    prisma.customerDisplayCounterEvent.findUnique.mockResolvedValue(null);
    customersService.create.mockResolvedValue({ id: 'c-new' });
    prisma.customer.findUniqueOrThrow.mockResolvedValue({
      id: 'c-new',
      customerCode: 'CUST-00002',
      fullName: 'New Client',
      mobileNumber: '0771234567',
      normalizedMobileNumber: '+94771234567',
      gender: 'UNSPECIFIED',
      email: null,
      notes: null,
      isActive: true,
    });
    prisma.customerDisplayCounterEvent.create.mockResolvedValue({
      id: 'evt-2',
      eventType: CustomerDisplayEventType.CUSTOMER_REGISTERED,
    });

    const res = await service.registerCustomer('dev-1', {
      phoneNumber: '0771234567',
      fullName: 'New Client',
      birthDate: '1990-05-15',
      consentAccepted: true,
    });
    expect(res.outcome).toBe('registered');
    expect(customersService.create).toHaveBeenCalled();
  });

  it('rejects duplicate registration', async () => {
    prisma.customerDisplayDevice.findUniqueOrThrow.mockResolvedValue({
      id: 'dev-1',
      counterId: 'POS-1',
      branchId: 'MAIN',
    });
    prisma.customerDisplayCounterEvent.findUnique.mockResolvedValue(null);
    customersService.create.mockRejectedValue(new ConflictException('duplicate'));

    await expect(
      service.registerCustomer('dev-1', {
        phoneNumber: '0771234567',
        fullName: 'Dup',
        birthDate: '1990-05-15',
        consentAccepted: true,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});