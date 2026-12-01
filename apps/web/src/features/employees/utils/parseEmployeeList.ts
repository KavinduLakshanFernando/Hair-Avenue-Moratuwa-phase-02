import type { EmployeeResponseDto } from '@/generated/api/model';

/** Normalizes employee list from Orval/axios (items at root or under data). */
export function parseEmployeeList(data: unknown): EmployeeResponseDto[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as EmployeeResponseDto[];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.items)) return record.items as EmployeeResponseDto[];
  if (record.data) {
    if (Array.isArray(record.data)) return record.data as EmployeeResponseDto[];
    const inner = record.data as Record<string, unknown>;
    if (Array.isArray(inner.items)) return inner.items as EmployeeResponseDto[];
  }
  return [];
}