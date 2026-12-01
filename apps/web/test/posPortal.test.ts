import { describe, it, expect } from 'vitest';
import { resolveCashierLoginPath, shouldUsePosCashierPortal } from '@/features/pos/utils/posPortal';
import type { CurrentUserDto } from '@/generated/api/model';

const baseUser: CurrentUserDto = {
  id: 'u1',
  username: 'cashier1',
  fullName: 'Cashier One',
  email: 'cashier1@test.lk',
  isActive: true,
  isPasswordChangeRequired: false,
  roles: ['CASHIER'],
  permissions: ['pos.access'],
};

describe('posPortal', () => {
  it('enables cashier portal for cashier-only users', () => {
    expect(shouldUsePosCashierPortal(baseUser)).toBe(true);
  });

  it('keeps admin layout even when user also has cashier role', () => {
    expect(
      shouldUsePosCashierPortal({
        ...baseUser,
        roles: ['CASHIER', 'ADMIN'],
      }),
    ).toBe(false);
  });

  it('redirects cashier login to POS by default', () => {
    expect(resolveCashierLoginPath(baseUser, '/')).toBe('/pos');
    expect(resolveCashierLoginPath(baseUser, '/login')).toBe('/pos');
  });

  it('keeps admin on dashboard after login', () => {
    expect(
      resolveCashierLoginPath({
        ...baseUser,
        roles: ['ADMIN'],
      }, '/'),
    ).toBe('/');
  });
});