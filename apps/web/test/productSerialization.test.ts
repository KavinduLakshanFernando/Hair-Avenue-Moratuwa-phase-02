import { describe, expect, it } from 'vitest';
import { productRequiresUnitBarcodeScan } from '@/features/pos/utils/productSerialization';
import type { ProductResponseDto } from '@/generated/api/model';

describe('productRequiresUnitBarcodeScan', () => {
  it('requires scan for non-legacy serialization modes', () => {
    const p = { serializationMode: 'SERIALIZED' } as ProductResponseDto;
    expect(productRequiresUnitBarcodeScan(p)).toBe(true);
  });

  it('allows legacy quantity for LEGACY_QTY', () => {
    const p = { serializationMode: 'LEGACY_QTY' } as ProductResponseDto;
    expect(productRequiresUnitBarcodeScan(p)).toBe(false);
  });
});