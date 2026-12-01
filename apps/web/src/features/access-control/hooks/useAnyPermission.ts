import { useAuth } from '@/features/auth/context/AuthContext';

/** True when the user has at least one of the listed permissions (ADMIN bypasses). */
export function useAnyPermission(permissions: string | string[]): boolean {
  const { user } = useAuth();

  if (!user || !user.isActive) {
    return false;
  }

  if (user.roles?.includes('ADMIN')) {
    return true;
  }

  const list = Array.isArray(permissions) ? permissions : [permissions];
  if (list.length === 0) {
    return true;
  }

  const normalize = (c: string) => c.replace(/[:_]/g, '.');
  const userPerms = (user.permissions || []).map(normalize);

  return list.some((p) => userPerms.includes(normalize(p)));
}