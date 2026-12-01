import { useAuth } from '@/features/auth/context/AuthContext';

export function usePermission(requiredPermissions: string | string[]): boolean {
  const { user } = useAuth();

  if (!user || !user.isActive) {
    return false;
  }

  // System Administrator bypasses permission restrictions
  if (user.roles && user.roles.includes('ADMIN')) {
    return true;
  }

  const permsToCheck = Array.isArray(requiredPermissions)
    ? requiredPermissions
    : [requiredPermissions];

  const normalize = (c: string) => c.replace(/[:_]/g, '.');
  const userPerms = (user.permissions || []).map(normalize);

  return permsToCheck.every((p) => userPerms.includes(normalize(p)));
}

