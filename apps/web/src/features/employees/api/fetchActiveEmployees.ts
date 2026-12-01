import { customAxiosInstance } from '@/lib/axios';
import type { EmployeeResponseDto } from '@/generated/api/model';
import { parseEmployeeList } from '../utils/parseEmployeeList';

type EmployeesPage = {
  items?: EmployeeResponseDto[];
  totalPages?: number;
};

/** Loads all active employees respecting API page size (max 100 per request). */
export async function fetchAllActiveEmployees(): Promise<EmployeeResponseDto[]> {
  const all: EmployeeResponseDto[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 50) {
    const res = await customAxiosInstance<EmployeesPage>({
      url: '/api/v1/employees',
      method: 'GET',
      params: {
        limit: 100,
        page,
        isActive: true,
        includePerformanceStats: false,
      },
    });

    const items = parseEmployeeList(res);
    totalPages = res.totalPages ?? 1;
    all.push(...items);

    if (items.length === 0) break;
    page += 1;
  }

  return all;
}