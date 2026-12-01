import * as React from 'react';
import { cn } from '@/lib/utils';

export type CashierEmployeeSalesTab = 'daily' | 'employees' | 'mine';

interface CashierEmployeeSalesTabsProps {
  value: CashierEmployeeSalesTab;
  onChange: (tab: CashierEmployeeSalesTab) => void;
  showTeamTabs: boolean;
  showMineTab: boolean;
}

export const CashierEmployeeSalesTabs: React.FC<CashierEmployeeSalesTabsProps> = ({
  value,
  onChange,
  showTeamTabs,
  showMineTab,
}) => {
  if (!showTeamTabs && !showMineTab) return null;

  const tabBtn = (id: CashierEmployeeSalesTab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={value === id}
      onClick={() => onChange(id)}
      className={cn(
        'relative px-4 py-2.5 text-sm font-bold transition-colors',
        value === id
          ? 'text-[#70204F] dark:text-[#DCB0CC]'
          : 'text-[#85778A] hover:text-[#281B2A] dark:text-[#A895A5] dark:hover:text-[#FAF0F5]',
      )}
    >
      {label}
      {value === id ? (
        <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#70204F] dark:bg-[#9C2C6E]" />
      ) : null}
    </button>
  );

  return (
    <div
      className="flex gap-1 border-b border-[#F3E8EE] dark:border-[#3D2444]"
      role="tablist"
      aria-label="Employee sales views"
    >
      {showTeamTabs ? tabBtn('daily', 'Daily statistics') : null}
      {showTeamTabs ? tabBtn('employees', 'Employees') : null}
      {showMineTab ? tabBtn('mine', 'My sales') : null}
    </div>
  );
};