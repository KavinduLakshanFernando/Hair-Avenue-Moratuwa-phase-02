import type { CurrentUserDto } from '@/generated/api/model';

export function shouldUsePosCashierPortal(user: CurrentUserDto | null | undefined): boolean {
  if (!user?.roles?.length) return false;
  if (user.roles.includes('ADMIN')) return false;
  return user.roles.includes('CASHIER');
}

export function resolveCashierLoginPath(
  user: CurrentUserDto | null | undefined,
  currentPath = '/',
): string {
  if (shouldUsePosCashierPortal(user)) {
    return '/pos';
  }
  return currentPath;
}
