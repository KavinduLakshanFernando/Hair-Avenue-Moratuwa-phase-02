import * as React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldCheck,
  Shield,
  Users,
  UserCheck,
  Scissors,
  Calendar,
  Building2,
  Banknote,
  ShoppingCart,
  Receipt,
  Landmark,
  Wallet,
  Coins,
  Ticket,
  ChevronLeft,
  ChevronRight,
  Boxes,
  Truck,
  MapPin,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePermission } from '@/features/access-control/hooks/usePermission';

interface SidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed = false, onToggleCollapse }) => {
  const canAccessUsers = usePermission('users.read');
  const canAccessRoles = usePermission('roles.read');
  const canAccessEmployees = usePermission('employees.read');
  const canAccessCustomers = usePermission('customers.read');
  const canAccessServices = usePermission('services.read');
  const canAccessAppointments = usePermission('appointments.read');
  const canAccessBanking = usePermission('bank_accounts.read');
  const canAccessCashDrawer = usePermission('cash_drawer.read');
  const canAccessPos = usePermission('pos.access') || usePermission('invoices.create');
  const canAccessInvoices = usePermission('invoices.read');
  const canAccessPayments = usePermission('payments.read');
  const canAccessExpenses = usePermission('expenses.read');
  const canAccessBankApprovals = usePermission('payments.read_bank_transfers');
  const canAccessInventory = usePermission('inventory.read');
  const canAccessVouchers = usePermission('voucher.read');
  const canAccessSuppliers = usePermission('suppliers.read') || usePermission('supplier_invoices.read');

  const navItems = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, disabled: false },
    {
      label: 'Employees',
      to: '/employees',
      icon: Users,
      disabled: !canAccessEmployees,
    },
    {
      label: 'Staff & Access',
      to: '/users',
      icon: ShieldCheck,
      disabled: !canAccessUsers,
    },
    {
      label: 'Roles & Permissions',
      to: '/roles',
      icon: Shield,
      disabled: !canAccessRoles,
    },
    {
      label: 'Customers',
      to: '/customers',
      icon: UserCheck,
      disabled: !canAccessCustomers,
    },
    {
      label: 'Sections & Services',
      to: '/services',
      icon: Scissors,
      disabled: !canAccessServices,
    },
    {
      label: 'Appointments',
      to: '/appointments',
      icon: Calendar,
      disabled: !canAccessAppointments,
    },
    {
      label: 'Banking & Routing',
      to: '/banking',
      icon: Building2,
      disabled: !canAccessBanking,
    },
    {
      label: 'Cash Drawer',
      to: '/cash-drawer',
      icon: Banknote,
      disabled: !canAccessCashDrawer,
    },
    {
      label: 'POS Billing',
      to: '/pos',
      icon: ShoppingCart,
      disabled: !canAccessPos,
    },
    {
      label: 'Sales',
      to: '/invoices',
      icon: Receipt,
      disabled: !canAccessInvoices,
    },
    {
      label: 'Payments',
      to: '/payments',
      icon: Wallet,
      disabled: !canAccessPayments,
    },
    {
      label: 'Expenses',
      to: '/expenses',
      icon: Coins,
      disabled: !canAccessExpenses,
    },
    {
      label: 'Bank Approvals',
      to: '/bank-approvals',
      icon: Landmark,
      disabled: !canAccessBankApprovals,
    },
    {
      label: 'Retail Inventory',
      to: '/inventory',
      icon: Boxes,
      disabled: !canAccessInventory,
    },
    {
      label: 'Vouchers',
      to: '/vouchers',
      icon: Ticket,
      disabled: !canAccessVouchers,
    },
    {
      label: 'Suppliers & AP',
      to: '/suppliers',
      icon: Truck,
      disabled: !canAccessSuppliers,
    },
  ];

  return (
    <aside
      className={cn(
        'border-r border-[#EBDDE8] bg-[#FFFCFE] flex flex-col justify-between relative overflow-y-auto shrink-0 select-none h-full shadow-2xs transition-all duration-200',
        isCollapsed ? 'w-16 p-2 items-center' : 'w-56 lg:w-60 p-3'
      )}
    >
      {/* Decorative Blush / Plum Scissors Accent in Bottom Left (when expanded) */}
      {!isCollapsed && (
        <div className="absolute -bottom-6 -left-6 pointer-events-none opacity-20 text-[#8A2D72]">
          <Scissors size={105} className="transform -rotate-12" />
        </div>
      )}

      <div className="space-y-1 relative z-10 w-full">
        <div className={cn('flex items-center mb-2 px-2', isCollapsed ? 'justify-center' : 'justify-between')}>
          {!isCollapsed && (
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#85778A]">
              Navigation
            </p>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="text-[#85778A] hover:text-[#70204F] hover:bg-[#F6EAF2] p-1 rounded-lg transition-colors"
              title={isCollapsed ? 'Expand' : 'Collapse'}
            >
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          )}
        </div>

        {navItems.map((item) => (
          <NavLink
            key={item.label}
            to={item.disabled ? '#' : item.to}
            title={isCollapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-xl text-xs font-medium transition-all duration-150',
                isCollapsed ? 'h-10 w-10 justify-center mx-auto' : 'px-3 py-2 w-full',
                isActive && !item.disabled
                  ? 'bg-gradient-to-r from-[#70204F] to-[#4B173C] text-white shadow-sm font-semibold'
                  : item.disabled
                    ? 'text-stone-300 cursor-not-allowed'
                    : 'text-[#281B2A] hover:bg-[#F6EAF2] hover:text-[#70204F]',
              )
            }
            onClick={(e) => {
              if (item.disabled) e.preventDefault();
            }}
          >
            <item.icon size={17} className="shrink-0" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
            {!isCollapsed && item.disabled && (
              <span className="ml-auto text-[9px] uppercase font-bold tracking-wider text-[#85778A]">
                {item.to === '/users' || item.to === '/roles' || item.to === '/employees' || item.to === '/banking'
                  ? 'Locked'
                  : 'Future'}
              </span>
            )}
          </NavLink>
        ))}
      </div>

      {/* Branch selector at Footer matching reference image 2 */}
      {!isCollapsed ? (
        <div className="rounded-xl bg-white p-2 text-xs text-[#281B2A] border border-[#EBDDE8] relative z-10 shadow-2xs mt-3 flex items-center justify-between cursor-pointer hover:border-[#ECCFE2] transition-colors">
          <div className="flex items-center gap-2 font-bold text-[#281B2A] text-[11px] min-w-0">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F6EAF2] text-[#70204F] shrink-0">
              <MapPin size={13} />
            </div>
            <div className="truncate">
              <span className="truncate block font-bold leading-tight">Main Branch</span>
              <span className="text-[10px] text-[#85778A] block font-normal leading-tight">Hair Avanue Salon</span>
            </div>
          </div>
          <ChevronDown size={14} className="text-[#85778A] shrink-0" />
        </div>
      ) : (
        <div className="flex justify-center py-2 relative z-10" title="Main Branch">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F6EAF2] text-[#70204F] border border-[#ECCFE2]">
            <MapPin size={15} />
          </div>
        </div>
      )}
    </aside>
  );
};
