import type { EmployeeResponseDto } from '@/generated/api/model';
import type { CartLineItem } from '../components/POSCart';

export function isRetailLine(line: CartLineItem): boolean {
  return line.lineKind === 'RETAIL';
}

export function isServiceLine(line: CartLineItem): boolean {
  return !isRetailLine(line);
}

/** Resolves the employee's public display name (displayName -> nameWithInitials -> fullName). */
export function getEmployeeDisplayName(emp?: {
  displayName?: string | null;
  nameWithInitials?: string | null;
  fullName?: string | null;
} | null): string {
  if (!emp) return '';
  return emp.displayName?.trim() || emp.nameWithInitials?.trim() || emp.fullName?.trim() || '';
}

/** Matches invoice issuance: active + designation.canPerformServices === true */
export function canEmployeePerformSalonServices(emp: EmployeeResponseDto): boolean {
  return Boolean(emp.isActive && emp.designation?.canPerformServices === true);
}

/** All active employees who may perform salon services (no section filter in POS). */
export function getPosPerformingStylists(allEmployees: EmployeeResponseDto[]): EmployeeResponseDto[] {
  return allEmployees
    .filter((emp) => canEmployeePerformSalonServices(emp))
    .sort((a, b) =>
      getEmployeeDisplayName(a).localeCompare(getEmployeeDisplayName(b), undefined, { sensitivity: 'base' }),
    );
}

export function getEligibleStylistsForLine(
  _line: CartLineItem,
  allEmployees: EmployeeResponseDto[],
): EmployeeResponseDto[] {
  return getPosPerformingStylists(allEmployees);
}

/** Stylists who may be assigned to every service line in the cart (same pool as per-line). */
export function getStylistsEligibleForAllServiceLines(
  lines: CartLineItem[],
  allEmployees: EmployeeResponseDto[],
): EmployeeResponseDto[] {
  if (lines.filter(isServiceLine).length === 0) return [];
  return getPosPerformingStylists(allEmployees);
}

export function serviceLinesMissingPerformer(lines: CartLineItem[]): CartLineItem[] {
  return lines.filter((l) => isServiceLine(l) && !(l.performerId && l.performerId.trim()));
}