import { describe, expect, it } from 'vitest';
import { canEmployeePerformSalonServices } from '@/features/pos/utils/posEmployeeAssignment';
import type { EmployeeResponseDto } from '@/generated/api/model';

describe('completed sale employee correction helpers', () => {
  it('excludes non-performing designations from correction picker', () => {
    const receptionist = {
      id: 'emp-1',
      isActive: true,
      designation: { canPerformServices: false },
    } as EmployeeResponseDto;
    const stylist = {
      id: 'emp-2',
      isActive: true,
      designation: { canPerformServices: true },
    } as EmployeeResponseDto;

    expect(canEmployeePerformSalonServices(receptionist)).toBe(false);
    expect(canEmployeePerformSalonServices(stylist)).toBe(true);
  });
});