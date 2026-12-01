import { describe, expect, it } from 'vitest';
import { shouldUseCashierTerminalLayout } from '@/features/access-control/utils/cashierTerminalLayout';

describe('shouldUseCashierTerminalLayout', () => {
  it('hides sidebar chrome for cashier on POS and invoices', () => {
    expect(shouldUseCashierTerminalLayout('/pos', ['CASHIER'])).toBe(true);
    expect(shouldUseCashierTerminalLayout('/invoices', ['CASHIER'])).toBe(true);
    expect(shouldUseCashierTerminalLayout('/vouchers', ['CASHIER'])).toBe(true);
    expect(shouldUseCashierTerminalLayout('/appointments', ['CASHIER'])).toBe(true);
  });

  it('keeps sidebar for admin on POS and invoices', () => {
    expect(shouldUseCashierTerminalLayout('/pos', ['ADMIN'])).toBe(false);
    expect(shouldUseCashierTerminalLayout('/invoices', ['ADMIN', 'CASHIER'])).toBe(false);
  });

  it('hides sidebar for cashier on all cashier-portal routes', () => {
    expect(shouldUseCashierTerminalLayout('/customers', ['CASHIER'])).toBe(true);
    expect(shouldUseCashierTerminalLayout('/employees', ['CASHIER'])).toBe(true);
    expect(shouldUseCashierTerminalLayout('/payments', ['CASHIER'])).toBe(true);
  });
});