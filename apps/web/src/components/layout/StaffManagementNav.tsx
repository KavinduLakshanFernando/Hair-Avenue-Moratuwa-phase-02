import * as React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Users, ShieldCheck, Shield, BarChart3 } from 'lucide-react';
import { usePermission } from '@/features/access-control/hooks/usePermission';

export const StaffManagementNav: React.FC = () => {
  const location = useLocation();
  const canAccessEmployees = usePermission('employees.read');
  const canAccessUsers = usePermission('users.read');
  const canAccessRoles = usePermission('roles.read');

  const tabs = [
    {
      label: 'Employee Profiles',
      path: '/employees',
      icon: Users,
      allowed: canAccessEmployees,
    },
    {
      label: 'Performance',
      path: '/employees/performance',
      icon: BarChart3,
      allowed: canAccessEmployees,
    },
    {
      label: 'User Accounts & Logins',
      path: '/users',
      icon: ShieldCheck,
      allowed: canAccessUsers,
    },
    {
      label: 'Roles & Permissions',
      path: '/roles',
      icon: Shield,
      allowed: canAccessRoles,
    },
  ];

  const visibleTabs = tabs.filter((t) => t.allowed);

  if (visibleTabs.length <= 1) return null;

  return (
    <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-4 pt-2 rounded-t-xl mb-4 shadow-2xs">
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-3 py-2">
        Staff Management:
      </span>
      {visibleTabs.map((tab) => {
        const isActive =
          tab.path === '/employees/performance'
            ? location.pathname.startsWith('/employees/performance')
            : location.pathname === tab.path;
        return (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold border-b-2 transition-all ${
              isActive
                ? 'border-[#70204F] text-[#70204F] bg-[#F6EAF2]/30'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <tab.icon size={15} />
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </div>
  );
};

