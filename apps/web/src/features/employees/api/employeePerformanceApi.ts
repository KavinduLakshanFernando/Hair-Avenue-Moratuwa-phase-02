import { useQuery } from '@tanstack/react-query';
import { customAxiosInstance } from '@/lib/axios';
import type {
  DailyEmployeePerformanceResponse,
  EmployeePerformanceDetailResponse,
} from '../types/employeePerformance';
import { fetchAllActiveEmployees } from './fetchActiveEmployees';

export function useDailyEmployeePerformance(date: string) {
  return useQuery({
    queryKey: ['employees', 'performance', 'daily', date],
    queryFn: () =>
      customAxiosInstance<DailyEmployeePerformanceResponse>({
        url: '/api/v1/employees/performance/daily',
        method: 'GET',
        params: { date },
      }),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
  });
}

export function useActiveEmployeesDirectory(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['employees', 'directory', 'active'],
    queryFn: fetchAllActiveEmployees,
    enabled: options?.enabled !== false,
  });
}

export function useMyEmployeePerformance(params: { mode: 'DAY'; date: string }) {
  return useQuery({
    queryKey: ['employees', 'performance', 'me', params],
    queryFn: () =>
      customAxiosInstance<EmployeePerformanceDetailResponse>({
        url: '/api/v1/employees/me/performance',
        method: 'GET',
        params: { mode: params.mode, date: params.date },
      }),
    enabled: params.mode === 'DAY' && /^\d{4}-\d{2}-\d{2}$/.test(params.date),
    retry: false,
  });
}

export function useEmployeePerformanceDetail(
  employeeId: string,
  params: {
    mode: 'DAY' | 'MONTH';
    date?: string;
    year?: number;
    month?: number;
  },
) {
  return useQuery({
    queryKey: ['employees', 'performance', employeeId, params],
    queryFn: () =>
      customAxiosInstance<EmployeePerformanceDetailResponse>({
        url: `/api/v1/employees/${employeeId}/performance`,
        method: 'GET',
        params,
      }),
    enabled: Boolean(employeeId),
  });
}
