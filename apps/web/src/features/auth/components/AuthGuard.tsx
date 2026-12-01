import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { useAnyPermission } from '@/features/access-control/hooks/useAnyPermission';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { RequirePasswordChangeView } from './RequirePasswordChangeView';

interface AuthGuardProps {
  children: React.ReactNode;
  /** User must have every listed permission. */
  requiredPermission?: string | string[];
  /** User must have at least one listed permission (e.g. cashier POS expense access). */
  requireAnyPermission?: string | string[];
}

export const AuthGuard: React.FC<AuthGuardProps> = ({
  children,
  requiredPermission,
  requireAnyPermission,
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const hasAllRequired = usePermission(requiredPermission || []);
  const hasAnyRequired = useAnyPermission(requireAnyPermission || []);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-50">
        <LoadingSpinner size={36} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Mandatory first-login password change barrier
  if (user?.isPasswordChangeRequired) {
    return <RequirePasswordChangeView />;
  }

  if (requiredPermission && !hasAllRequired) {
    return <Navigate to="/unauthorized" replace />;
  }

  const anyPermList = requireAnyPermission
    ? Array.isArray(requireAnyPermission)
      ? requireAnyPermission
      : [requireAnyPermission]
    : [];
  if (anyPermList.length > 0 && !hasAnyRequired) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
};
