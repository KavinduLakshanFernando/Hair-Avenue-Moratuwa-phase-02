import { BadRequestException } from '@nestjs/common';
import { ProductSerializationMode, ProductType, RetailUnitLifecycle } from '@prisma/client';
import { SerializedRetailCheckoutService } from './serialized-retail-checkout.service';

describe('SerializedRetailCheckoutService.resolveProductLines', () => {
  const auditService = { logEvent: jest.fn() };
  const service = new SerializedRetailCheckoutService({} as never, auditService as never);

  const mkTx = (overrides: {
    unit?: Record<string, unknown>;
    product?: Record<string, unknown>;
    unitCount?: number;
  }) => {
    return {
      retailInventoryUnit: {
        findUnique: jest.fn().mockResolvedValue(overrides.unit ?? null),
        count: jest.fn().mockResolvedValue(overrides.unitCount ?? 0),
      },
      product: {
        findUnique: jest.fn().mockResolvedValue(overrides.product ?? null),
      },
    } as never;
  };

  it('rejects duplicate unit ids on one invoice payload', async () => {
    const unit = {
      id: 'u1',
      productId: 'p1',
      unitBarcode: 'HA-RU-001',
      lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
      reservedInvoiceId: null,
      expiryDate: null,
      purchaseCostSnapshot: null,
      product: {
        id: 'p1',
        sku: 'SKU1',
        name: 'Shampoo',
        isActive: true,
        productType: ProductType.RETAIL,
        sellingPrice: 1000,
        serializationMode: ProductSerializationMode.SERIALIZED,
      },
    };
    const tx = mkTx({ unit, unitCount: 1 });
    await expect(
      service.resolveProductLines(
        tx,
        [
          { retailInventoryUnitId: 'u1' },
          { retailInventoryUnitId: 'u1' },
        ],
        null,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts VERIFIED_AVAILABLE unit for a new invoice line', async () => {
    const unit = {
      id: 'u1',
      productId: 'p1',
      unitBarcode: 'HA-RU-001',
      lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
      reservedInvoiceId: null,
      expiryDate: null,
      purchaseCostSnapshot: 500,
      product: {
        id: 'p1',
        sku: 'SKU1',
        name: 'Shampoo',
        isActive: true,
        productType: ProductType.RETAIL,
        sellingPrice: 1000,
        serializationMode: ProductSerializationMode.SERIALIZED,
      },
    };
    const tx = mkTx({ unit, unitCount: 1 });
    const { linesToCreate } = await service.resolveProductLines(tx, [{ retailInventoryUnitId: 'u1' }], null);
    expect(linesToCreate).toHaveLength(1);
    expect(linesToCreate[0].retailInventoryUnitId).toBe('u1');
    expect(linesToCreate[0].quantity).toBe(1);
    expect(linesToCreate[0].unitBarcode).toBe('HA-RU-001');
  });

  it('assertSerializedUnitsReservedForInvoice rejects unit not reserved on invoice', async () => {
    const tx = {
      invoiceProductLine: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'pl1',
            productName: 'Shampoo',
            retailInventoryUnitId: 'u1',
            unitBarcode: 'HA-RU-001',
          },
        ]),
      },
      retailInventoryUnit: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u1',
          unitBarcode: 'HA-RU-001',
          lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
          reservedInvoiceId: null,
        }),
      },
    } as never;
    await expect(
      service.assertSerializedUnitsReservedForInvoice(tx, 'inv-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects legacy quantity lines for serialized authority products', async () => {
    const product = {
      id: 'p1',
      sku: 'SKU1',
      name: 'Shampoo',
      isActive: true,
      productType: ProductType.RETAIL,
      sellingPrice: 1000,
      serializationMode: ProductSerializationMode.SERIALIZED,
      currentStock: 5,
    };
    const tx = mkTx({ product, unitCount: 3 });
    await expect(
      service.resolveProductLines(tx, [{ productId: 'p1', quantity: 2 }], null),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});