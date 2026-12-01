import * as React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
    isActive
      ? 'border-[#70204F] text-[#70204F]'
      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-200',
  );

export const EmployeePerformanceNav: React.FC = () => {
  return (
    <div className="mb-4 flex gap-1 border-b border-slate-200">
      <NavLink to="/employees/performance" end className={tabClass}>
        Daily statistics
      </NavLink>
      <NavLink to="/employees/performance/browse" className={tabClass}>
        Employees
      </NavLink>
    </div>
  );
};