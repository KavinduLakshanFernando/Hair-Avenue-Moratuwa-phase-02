import { ProductSerializationMode, ProductType } from '@prisma/client';
import {
  assertLegacyQuantityMutationAllowed,
  usesSerializedStockAuthority,
} from './product-serialization.util';

describe('product-serialization.util', () => {
  it('treats units as serialized authority when unit rows exist', () => {
    expect(
      usesSerializedStockAuthority(ProductType.RETAIL, ProductSerializationMode.LEGACY_QTY, 3),
    ).toBe(true);
  });

  it('blocks legacy qty mutation when pending verification mode', () => {
    expect(() =>
      assertLegacyQuantityMutationAllowed(
        ProductType.RETAIL,
        ProductSerializationMode.SERIALIZED_PENDING_VERIFICATION,
        0,
      ),
    ).toThrow(/serialized unit stock authority/);
  });

  it('allows salon use products regardless of mode', () => {
    expect(() =>
      assertLegacyQuantityMutationAllowed(
        ProductType.SALON_USE,
        ProductSerializationMode.SERIALIZED_ACTIVE,
        10,
      ),
    ).not.toThrow();
  });
});