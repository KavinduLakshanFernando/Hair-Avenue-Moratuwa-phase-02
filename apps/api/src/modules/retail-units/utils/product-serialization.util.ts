import { ProductSerializationMode, ProductType } from '@prisma/client';

const SERIALIZED_AUTHORITY_MODES: ProductSerializationMode[] = [
  ProductSerializationMode.MIGRATION_PREPARED,
  ProductSerializationMode.SERIALIZED_PENDING_VERIFICATION,
  ProductSerializationMode.SERIALIZED_ACTIVE,
  ProductSerializationMode.SERIALIZED,
];

export function usesSerializedStockAuthority(
  productType: ProductType,
  mode: ProductSerializationMode,
  unitRowCount: number,
): boolean {
  if (productType !== ProductType.RETAIL) return false;
  if (unitRowCount > 0) return true;
  return SERIALIZED_AUTHORITY_MODES.includes(mode);
}

export function assertLegacyQuantityMutationAllowed(
  productType: ProductType,
  mode: ProductSerializationMode,
  unitRowCount: number,
): void {
  if (usesSerializedStockAuthority(productType, mode, unitRowCount)) {
    throw new Error(
      'This product uses serialized unit stock authority. Use opening stock entries or unit workflows.',
    );
  }
}