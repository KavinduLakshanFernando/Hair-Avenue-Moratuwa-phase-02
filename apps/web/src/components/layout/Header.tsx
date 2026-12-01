import * as React from 'react';
import { useLocation } from 'react-router-dom';
import {
  LogOut,
  User as UserIcon,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  KeyRound,
  MapPin,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { UserProfileDialog } from '@/features/auth/components/UserProfileDialog';
import { ChangePasswordDialog } from '@/features/auth/components/ChangePasswordDialog';
import { GlobalSearchBar } from './GlobalSearchBar';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/features/theme';

interface HeaderProps {
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  /** POS terminal hides the app sidebar; hide the collapse control too. */
  hideSidebarChrome?: boolean;
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/appointments': 'Appointments',
  '/pos': 'POS Billing',
  '/invoices': 'Sales',
  '/my-sales': 'Employee sales',
  '/customers': 'Customers',
  '/services': 'Sections & Services',
  '/inventory': 'Retail Inventory',
  '/employees': 'Employees',
  '/employees/performance': 'Employee Performance',
  '/employees/performance/browse': 'Employee Performance',
  '/users': 'Staff & Access',
  '/roles': 'Roles & Permissions',
  '/banking': 'Banking & Routing',
  '/cash-drawer': 'Cash Drawer',
  '/payments': 'Payments & Settlements',
  '/bank-approvals': 'Bank Approvals',
  '/vouchers': 'Voucher Management',
  '/health': 'System Health',
};

export const Header: React.FC<HeaderProps> = ({ isSidebarCollapsed, onToggleSidebar, hideSidebarChrome }) => {
  const { user, logout, isAuthenticated } = useAuth();
  const location = useLocation();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = React.useState(false);

  const currentPageTitle =
    PAGE_TITLES[location.pathname] ??
    (location.pathname.startsWith('/employees/performance')
      ? 'Employee Performance'
      : 'Dashboard');

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-[#EBDDE8] dark:border-[#3D2444] bg-[#FFFCFE] dark:bg-[#1B111E] px-3 sm:px-6 shadow-2xs">
      {/* Left Section: Salon Brand Card + Sidebar Toggle + Page Title (Matching reference image) */}
      <div className="flex items-center shrink-0">
        <div className="flex items-center gap-2.5">
          {/* Brand Card with Salon Logo */}
          <div className="flex items-center gap-2.5 pr-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white border border-[#EBDDE8] shadow-xs overflow-hidden p-0.5 shrink-0">
              <img
                src="/hair-avanue-logo.png"
                alt="Hair Avanue"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="flex flex-col justify-center min-w-0">
              <span className="text-[11px] font-semibold text-[#6B7280] leading-none">
                Hair Avanue
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#111827] tracking-tight leading-tight mt-0.5 truncate max-w-[130px] sm:max-w-[180px]">
                Hair Avanue Salon
              </span>
            </div>
          </div>

          {/* Sidebar Collapse/Expand Button (Colluspan) matching reference image */}
          {onToggleSidebar && !hideSidebarChrome && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D1D5DB] bg-white text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] shadow-2xs transition-colors shrink-0"
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen size={16} strokeWidth={2} />
              ) : (
                <PanelLeftClose size={16} strokeWidth={2} />
              )}
            </button>
          )}
        </div>

        {/* Vertical Divider */}
        <div className="h-9 w-[1px] bg-[#E5E7EB] mx-3 sm:mx-4" />

        {/* Current Active Page Title (e.g. "Employees", "Dashboard") */}
        <h1 className="text-base sm:text-lg font-black text-[#0F172A] tracking-tight select-none">
          {currentPageTitle}
        </h1>

        {/* Branch Selector Pill matching reference image */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EBDDE8] bg-white text-xs font-semibold text-[#281B2A] shadow-2xs hover:border-[#ECCFE2] transition-colors cursor-pointer ml-3">
          <MapPin size={13} className="text-[#70204F]" />
          <span>Main Branch</span>
          <ChevronDown size={12} className="text-[#85778A]" />
        </div>
      </div>

      {/* Center: Global Search Bar */}
      <div className="hidden xl:flex items-center justify-center flex-1 max-w-md mx-6">
        <GlobalSearchBar />
      </div>

      {/* Right Controls: Notifications, User Profile & Actions (matching reference screenshot) */}
      {isAuthenticated && user ? (
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notification Bell with indicator */}
          <button
            type="button"
            className="relative p-2 rounded-full text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell size={18} />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#70204F] ring-2 ring-white" />
          </button>

          {/* Help button matching reference image */}
          <button
            type="button"
            className="p-2 rounded-full text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] transition-colors cursor-pointer"
            title="Help & Support"
          >
            <HelpCircle size={18} />
          </button>

          {/* Theme Toggle */}
          <ThemeToggle variant="pill" />

          {/* User Profile Avatar & Name (Clickable to open profile dialog) */}
          <button
            type="button"
            onClick={() => setIsProfileOpen(true)}
            className="flex items-center gap-2 pl-1.5 border-l border-[#EBDDE8] hover:opacity-85 transition-opacity text-left cursor-pointer"
            title="View Profile Details"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#70204F] text-white font-extrabold text-xs shadow-xs">
              {user?.fullName
                ? user.fullName
                    .split(' ')
                    .filter(Boolean)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()
                : <UserIcon size={16} />}
            </div>
            <div className="text-left hidden md:block">
              <div className="text-xs font-bold text-[#281B2A] leading-tight">
                {user?.fullName ?? ''}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                {user?.roles && user.roles.length > 0 && (
                  <span className="rounded-full bg-[#F6EAF2] px-1.5 py-0.2 text-[9px] font-extrabold uppercase text-[#70204F] border border-[#EBDDE8]">
                    {user.roles[0].replace(/_/g, ' ')}
                  </span>
                )}
                {user?.username && <span className="text-[10px] text-[#85778A]">@{user.username}</span>}
              </div>
            </div>
          </button>

          {/* Action Buttons: Password & Sign Out exactly as in reference image */}
          <div className="flex items-center gap-1.5 ml-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPasswordOpen(true)}
              className="gap-1.5 text-xs text-[#4B5563] hover:text-[#111827] hover:bg-[#F9FAFB] border-[#D1D5DB] h-8 px-2.5 rounded-lg font-medium shadow-2xs"
              title="Change Password"
            >
              <KeyRound size={13} className="text-[#6B7280]" />
              <span className="hidden sm:inline">Password</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => logout()}
              className="gap-1.5 text-xs text-[#374151] hover:bg-rose-50 hover:text-rose-700 border-[#D1D5DB] hover:border-rose-200 h-8 px-2.5 rounded-lg font-medium shadow-2xs"
              title="Sign Out"
            >
              <LogOut size={13} className="text-[#6B7280]" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>

          <UserProfileDialog
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
          />

          <ChangePasswordDialog
            isOpen={isPasswordOpen}
            onClose={() => setIsPasswordOpen(false)}
          />
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Secure System</span>
          </div>
        </div>
      )}
    </header>
  );
};
