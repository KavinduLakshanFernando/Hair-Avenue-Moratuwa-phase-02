import { useQuery } from '@tanstack/react-query';
import { employeesControllerFindAll } from '@/generated/api/employees/employees';
import type { EmployeeResponseDto } from '@/generated/api/model';

const PAGE_SIZE = 100;

async function fetchAllEmployees(): Promise<EmployeeResponseDto[]> {
  const collected: EmployeeResponseDto[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const pageResult = await employeesControllerFindAll({
      page,
      limit: PAGE_SIZE,
      includePerformanceStats: false,
    });
    collected.push(...pageResult.items);
    totalPages = pageResult.totalPages || 1;
    page += 1;
  }

  return collected;
}

/** Full employee master list (all pages) — for correction / picker modals. */
export function useAllEmployeesList(enabled: boolean) {
  return useQuery({
    queryKey: ['employees', 'all-pages', PAGE_SIZE],
    queryFn: fetchAllEmployees,
    enabled,
    staleTime: 60_000,
  });
}