import * as React from 'react';
import {
  useEmployeesControllerFindAll,
  useEmployeesControllerFindHairdressers,
} from '@/generated/api/employees/employees';
import type { EmployeeResponseDto } from '@/generated/api/model';
import { canEmployeePerformSalonServices } from '../utils/posEmployeeAssignment';

function parseEmployeeList(data: unknown): EmployeeResponseDto[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.items)) return record.items as EmployeeResponseDto[];
  if (record.data) {
    if (Array.isArray(record.data)) return record.data as EmployeeResponseDto[];
    const inner = record.data as Record<string, unknown>;
    if (Array.isArray(inner.items)) return inner.items as EmployeeResponseDto[];
  }
  return [];
}

/** Stylists for POS performer dropdowns (hairdressers API with find-all fallback). */
export function usePosStylists(): EmployeeResponseDto[] {
  const hairdressersQuery = useEmployeesControllerFindHairdressers({
    query: { staleTime: 60_000, retry: 1 },
  });

  const hairdresserList = React.useMemo(
    () => parseEmployeeList(hairdressersQuery.data).filter(canEmployeePerformSalonServices),
    [hairdressersQuery.data],
  );

  const useFallback = hairdressersQuery.isError || (hairdressersQuery.isSuccess && hairdresserList.length === 0);

  const fallbackQuery = useEmployeesControllerFindAll(
    { limit: 100, isActive: true },
    { query: { enabled: useFallback, staleTime: 60_000, retry: 1 } },
  );

  return React.useMemo(() => {
    if (hairdresserList.length > 0) return hairdresserList;
    return parseEmployeeList(fallbackQuery.data).filter(canEmployeePerformSalonServices);
  }, [hairdresserList, fallbackQuery.data]);
}