/** Routes that use full-width cashier terminal chrome (no app sidebar). */
export const CASHIER_TERMINAL_PATHS = [
  '/pos',
  '/invoices',
  '/my-sales',
  '/cash-drawer',
  '/vouchers',
  '/appointments',
  '/expenses',
] as const;

export function isCashierUser(roles: string[] | undefined): boolean {
  if (!roles?.length) {
    return false;
  }
  if (roles.includes('ADMIN')) {
    return false;
  }
  return roles.includes('CASHIER');
}

export function shouldUseCashierTerminalLayout(
  _pathname: string,
  roles: string[] | undefined,
): boolean {
  if (!roles?.length) {
    return false;
  }
  if (roles.includes('ADMIN')) {
    return false;
  }
  return roles.includes('CASHIER');
}
