import { RetailUnitLifecycle } from '@prisma/client';

/** Units physically in Hair Avenue custody (salon). */
export const PHYSICAL_CUSTODY_LIFECYCLES: RetailUnitLifecycle[] = [
  RetailUnitLifecycle.UNVERIFIED,
  RetailUnitLifecycle.VERIFIED_AVAILABLE,
  RetailUnitLifecycle.RESERVED,
  RetailUnitLifecycle.QUARANTINED,
  RetailUnitLifecycle.DAMAGED,
  RetailUnitLifecycle.EXPIRED,
];

export const AVAILABLE_LIFECYCLE = RetailUnitLifecycle.VERIFIED_AVAILABLE;

export function isInPhysicalCustody(lifecycle: RetailUnitLifecycle): boolean {
  return PHYSICAL_CUSTODY_LIFECYCLES.includes(lifecycle);
}

export function isSellableLifecycle(lifecycle: RetailUnitLifecycle): boolean {
  return lifecycle === AVAILABLE_LIFECYCLE;
}

export function isUnitExpired(expiryDate: Date | null | undefined, asOf: Date = new Date()): boolean {
  if (!expiryDate) return false;
  const day = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate());
  const exp = new Date(expiryDate.getFullYear(), expiryDate.getMonth(), expiryDate.getDate());
  return exp < day;
}

export interface UnitStockCounts {
  physicalOnHand: number;
  availableStock: number;
  reservedStock: number;
  unverifiedStock: number;
  quarantinedStock: number;
}

export function aggregateUnitStockCounts(
  units: Array<{ lifecycle: RetailUnitLifecycle; expiryDate: Date | null }>,
  productIsActive: boolean,
  asOf: Date = new Date(),
): UnitStockCounts {
  let physicalOnHand = 0;
  let availableStock = 0;
  let reservedStock = 0;
  let unverifiedStock = 0;
  let quarantinedStock = 0;

  for (const u of units) {
    if (!isInPhysicalCustody(u.lifecycle)) continue;
    physicalOnHand += 1;

    switch (u.lifecycle) {
      case RetailUnitLifecycle.UNVERIFIED:
        unverifiedStock += 1;
        break;
      case RetailUnitLifecycle.RESERVED:
        reservedStock += 1;
        break;
      case RetailUnitLifecycle.QUARANTINED:
        quarantinedStock += 1;
        break;
      case RetailUnitLifecycle.VERIFIED_AVAILABLE:
        if (productIsActive && !isUnitExpired(u.expiryDate, asOf)) {
          availableStock += 1;
        }
        break;
      default:
        break;
    }
  }

  return {
    physicalOnHand,
    availableStock,
    reservedStock,
    unverifiedStock,
    quarantinedStock,
  };
}