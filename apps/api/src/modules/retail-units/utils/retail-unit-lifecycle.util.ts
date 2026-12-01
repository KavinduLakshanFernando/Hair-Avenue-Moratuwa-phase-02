import { RetailUnitLifecycle } from '@prisma/client';

const ALLOWED: Partial<Record<RetailUnitLifecycle, RetailUnitLifecycle[]>> = {
  [RetailUnitLifecycle.UNVERIFIED]: [RetailUnitLifecycle.VERIFIED_AVAILABLE, RetailUnitLifecycle.QUARANTINED],
  [RetailUnitLifecycle.VERIFIED_AVAILABLE]: [
    RetailUnitLifecycle.RESERVED,
    RetailUnitLifecycle.QUARANTINED,
    RetailUnitLifecycle.DAMAGED,
    RetailUnitLifecycle.EXPIRED,
    RetailUnitLifecycle.LOST,
    RetailUnitLifecycle.CONSUMED,
    RetailUnitLifecycle.WRITTEN_OFF,
    RetailUnitLifecycle.TRANSFERRED_OUT,
  ],
  [RetailUnitLifecycle.RESERVED]: [RetailUnitLifecycle.VERIFIED_AVAILABLE, RetailUnitLifecycle.SOLD],
  [RetailUnitLifecycle.QUARANTINED]: [
    RetailUnitLifecycle.UNVERIFIED,
    RetailUnitLifecycle.VERIFIED_AVAILABLE,
    RetailUnitLifecycle.DAMAGED,
    RetailUnitLifecycle.LOST,
    RetailUnitLifecycle.WRITTEN_OFF,
  ],
  [RetailUnitLifecycle.DAMAGED]: [RetailUnitLifecycle.QUARANTINED, RetailUnitLifecycle.WRITTEN_OFF],
  [RetailUnitLifecycle.EXPIRED]: [RetailUnitLifecycle.WRITTEN_OFF, RetailUnitLifecycle.QUARANTINED],
  [RetailUnitLifecycle.SOLD]: [RetailUnitLifecycle.QUARANTINED],
};

export function assertLifecycleTransition(
  from: RetailUnitLifecycle,
  to: RetailUnitLifecycle,
): void {
  if (from === to) return;
  const allowed = ALLOWED[from];
  if (!allowed?.includes(to)) {
    throw new Error(`Invalid lifecycle transition from ${from} to ${to}`);
  }
}