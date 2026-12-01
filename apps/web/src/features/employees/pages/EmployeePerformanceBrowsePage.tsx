import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, UserCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { StaffManagementNav } from '@/components/layout/StaffManagementNav';
import { EmployeePerformanceNav } from '../components/EmployeePerformanceNav';
import { useActiveEmployeesDirectory } from '../api/employeePerformanceApi';
import { parseEmployeeList } from '../utils/parseEmployeeList';

export const EmployeePerformanceBrowsePage: React.FC = () => {
  const navigate = useNavigate();
  const { data, isLoading, refetch, isFetching } = useActiveEmployeesDirectory();

  const performers = parseEmployeeList(data).filter((e) => e.designation?.canPerformServices);

  return (
    <div className="space-y-4 pb-8">
      <StaffManagementNav />
      <PageHeader
        title="Employee performance"
        description="Choose a stylist to view day or month breakdown."
      >
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? 'animate-spin mr-1.5' : 'mr-1.5'} />
          Refresh
        </Button>
      </PageHeader>

      <EmployeePerformanceNav />

      {isLoading ? (
        <p className="text-sm text-slate-500 py-12 text-center">Loading employees…</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {performers.map((emp) => (
            <button
              key={emp.id}
              type="button"
              onClick={() => navigate(`/employees/performance/${emp.id}`)}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs hover:border-[#EBDDE8] hover:bg-[#FFFCFE] transition-colors"
            >
              <UserCircle2 size={36} className="text-slate-300 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 leading-snug">
                {emp.displayName || emp.fullName}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};