import * as React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { KeyRound, AlertTriangle } from 'lucide-react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { ChangePasswordDialog } from '@/features/auth/components/ChangePasswordDialog';
import { Button } from '@/components/ui/button';

export const AppLayout: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  /** Cashiers: full-width terminal on POS + invoice history; admins keep the app sidebar. */
  const isCashierTerminalLayout = useCashierTerminalLayout();
  const isCashierFullBleedRoute =
    isCashierTerminalLayout && (location.pathname === '/pos' || location.pathname === '/invoices');
  const isCashierPosSubPortalRoute =
    isCashierTerminalLayout &&
    (location.pathname === '/vouchers' ||
      location.pathname === '/appointments' ||
      location.pathname === '/cash-drawer' ||
      location.pathname === '/expenses' ||
      location.pathname === '/my-sales' ||
      location.pathname.startsWith('/my-sales/'));
  const hideAppHeaderForCashierPos = isCashierFullBleedRoute;
  const [isPasswordModalOpen, setIsPasswordModalOpen] = React.useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(() => {
    return localStorage.getItem('ha_sidebar_collapsed') === 'true';
  });

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('ha_sidebar_collapsed', String(next));
      return next;
    });
  };

  return (
    <div className="flex h-screen flex-col bg-[#FBF7FA] dark:bg-[#120A14] overflow-hidden">
      {!hideAppHeaderForCashierPos && (
        <Header
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          hideSidebarChrome={isCashierTerminalLayout}
        />
      )}

      {user?.isPasswordChangeRequired && (
        <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-[#4B173C] to-[#70204F] px-6 py-2 text-white shadow-xs shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <AlertTriangle size={16} className="shrink-0" />
            <span>
              Security Action Required: Your account is using temporary bootstrap credentials. Please change your password immediately.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsPasswordModalOpen(true)}
            className="h-7 gap-1.5 border-white/50 bg-white/15 text-xs text-white hover:bg-white hover:text-amber-950 font-semibold rounded-lg"
          >
            <KeyRound size={13} />
            <span>Update Password</span>
          </Button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!isCashierTerminalLayout && (
          <Sidebar isCollapsed={isSidebarCollapsed} onToggleCollapse={toggleSidebar} />
        )}
        <main
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col bg-[#FBF7FA] dark:bg-[#120A14]',
            isCashierFullBleedRoute
              ? 'flex min-h-0 flex-col overflow-hidden p-0'
              : isCashierPosSubPortalRoute
                ? 'overflow-y-auto p-0'
                : isCashierTerminalLayout
                  ? 'overflow-y-auto p-2 sm:p-2.5'
                  : 'overflow-y-auto p-2.5 sm:p-3.5 md:p-4',
          )}
        >
          <Outlet />
        </main>
      </div>

      <ChangePasswordDialog
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </div>
  );
};
