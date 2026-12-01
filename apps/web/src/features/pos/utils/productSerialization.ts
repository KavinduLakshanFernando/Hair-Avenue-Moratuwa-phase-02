import type { ProductResponseDto } from '@/generated/api/model';

const SERIALIZED_MODES = new Set([
  'MIGRATION_PREPARED',
  'SERIALIZED_PENDING_VERIFICATION',
  'SERIALIZED_ACTIVE',
  'SERIALIZED',
]);

export function productRequiresUnitBarcodeScan(product: ProductResponseDto): boolean {
  if (product.serializationMode && product.serializationMode !== 'LEGACY_QTY') {
    return SERIALIZED_MODES.has(product.serializationMode);
  }
  const metrics = (product as { serializedMetrics?: { usesSerializedUnits?: boolean } }).serializedMetrics;
  return Boolean(metrics?.usesSerializedUnits);
}