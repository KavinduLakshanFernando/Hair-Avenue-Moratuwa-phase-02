import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { RetailUnitLifecycle } from '@prisma/client';
import { RetailUnitsService } from './retail-units.service';
import { PrismaService } from '@/database/prisma.service';
import { RetailConfigService } from '@/config/retail.config';
import { aggregateUnitStockCounts } from './utils/retail-unit-stock-metrics.util';

describe('RetailUnitsService', () => {
  let service: RetailUnitsService;
  const prisma = {
    retailInventoryUnit: { findFirst: jest.fn(), findMany: jest.fn() },
    product: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };
  const retailConfig = {
    isSerializedInventoryEnabled: jest.fn().mockReturnValue(false),
    allowDirectRetailUnitMint: jest.fn().mockReturnValue(false),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RetailUnitsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RetailConfigService, useValue: retailConfig },
      ],
    }).compile();
    service = module.get(RetailUnitsService);
    jest.clearAllMocks();
  });

  it('blocks mint when feature flag is off', async () => {
    await expect(
      service.mintUnits(
        { productId: 'p1', quantity: 1, reason: 'test mint' },
        { id: 'u1', username: 'admin' } as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('aggregates metrics helper via getProductMetrics path', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'p1',
      isActive: true,
      currentStock: 5,
      productType: 'RETAIL',
    });
    prisma.retailInventoryUnit.findMany.mockResolvedValue([
      { lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE, expiryDate: null },
    ]);

    const metrics = await service.getProductMetrics('p1');
    expect(metrics.availableStock).toBe(1);
    expect(metrics.usesSerializedUnits).toBe(true);
  });
});

describe('aggregateUnitStockCounts integration', () => {
  it('matches custody table from architecture', () => {
    const c = aggregateUnitStockCounts(
      [
        { lifecycle: RetailUnitLifecycle.QUARANTINED, expiryDate: null },
        { lifecycle: RetailUnitLifecycle.LOST, expiryDate: null },
      ],
      true,
    );
    expect(c.physicalOnHand).toBe(1);
  });
});