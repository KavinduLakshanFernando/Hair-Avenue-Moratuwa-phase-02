import { RetailUnitLifecycle } from '@prisma/client';
import { assertLifecycleTransition } from './retail-unit-lifecycle.util';

describe('retail-unit-lifecycle.util', () => {
  it('allows verify transition', () => {
    expect(() =>
      assertLifecycleTransition(RetailUnitLifecycle.UNVERIFIED, RetailUnitLifecycle.VERIFIED_AVAILABLE),
    ).not.toThrow();
  });

  it('blocks invalid transition', () => {
    expect(() =>
      assertLifecycleTransition(RetailUnitLifecycle.SOLD, RetailUnitLifecycle.VERIFIED_AVAILABLE),
    ).toThrow();
  });
});