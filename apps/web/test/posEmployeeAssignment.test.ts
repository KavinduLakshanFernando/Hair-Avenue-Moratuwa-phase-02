import { describe, it, expect } from 'vitest';
import {
  canEmployeePerformSalonServices,
  getEligibleStylistsForLine,
  getPosPerformingStylists,
  getStylistsEligibleForAllServiceLines,
  isRetailLine,
  serviceLinesMissingPerformer,
} from '@/features/pos/utils/posEmployeeAssignment';
import type { CartLineItem } from '@/features/pos/components/POSCart';
import type { EmployeeResponseDto } from '@/generated/api/model';

const empGents: EmployeeResponseDto = {
  id: 'emp-g',
  fullName: 'Gents Stylist',
  isActive: true,
  assignedSections: ['GENTS'],
  designation: { canPerformServices: true } as EmployeeResponseDto['designation'],
} as EmployeeResponseDto;

const empLadies: EmployeeResponseDto = {
  id: 'emp-l',
  fullName: 'Ladies Stylist',
  isActive: true,
  assignedSections: ['LADIES'],
  designation: { canPerformServices: true } as EmployeeResponseDto['designation'],
} as EmployeeResponseDto;

describe('posEmployeeAssignment', () => {
  it('detects retail lines', () => {
    expect(isRetailLine({ lineKind: 'RETAIL' } as CartLineItem)).toBe(true);
    expect(isRetailLine({ lineKind: 'SERVICE' } as CartLineItem)).toBe(false);
  });

  it('lists all performing stylists without section filtering', () => {
    const cashier = {
      id: 'y',
      isActive: true,
      assignedSections: [],
      designation: { canPerformServices: false },
    } as EmployeeResponseDto;
    const pool = getPosPerformingStylists([empGents, empLadies, cashier]);
    expect(pool.map((e) => e.id)).toEqual(['emp-g', 'emp-l']);
  });

  it('returns the same stylist pool for every service line', () => {
    const gentsLine = {
      id: '1',
      lineKind: 'SERVICE',
      sectionId: 'sec-gents',
      sectionCode: 'GENTS',
    } as CartLineItem;
  const ladiesLine = {
      id: '2',
      lineKind: 'SERVICE',
      sectionId: 'sec-ladies',
      sectionCode: 'LADIES',
    } as CartLineItem;

    const pool = [empGents, empLadies];
    expect(getEligibleStylistsForLine(gentsLine, pool).map((e) => e.id)).toEqual(['emp-g', 'emp-l']);
    expect(getEligibleStylistsForLine(ladiesLine, pool).map((e) => e.id)).toEqual(['emp-g', 'emp-l']);
  });

  it('returns all performers for bulk assign across mixed sections', () => {
    const lines: CartLineItem[] = [
      {
        id: '1',
        lineKind: 'SERVICE',
        sectionId: 'sec-gents',
        sectionCode: 'GENTS',
      } as CartLineItem,
      {
        id: '2',
        lineKind: 'SERVICE',
        sectionId: 'sec-ladies',
        sectionCode: 'LADIES',
      } as CartLineItem,
    ];
    const result = getStylistsEligibleForAllServiceLines(lines, [empGents, empLadies]);
    expect(result.map((e) => e.id)).toEqual(['emp-g', 'emp-l']);
  });

  it('rejects staff without service-performing designation', () => {
    const noDesignation = { id: 'x', isActive: true, assignedSections: ['GENTS'] } as EmployeeResponseDto;
    expect(canEmployeePerformSalonServices(noDesignation)).toBe(false);
  });

  it('does not require performers on retail lines', () => {
    const lines: CartLineItem[] = [
      { id: 'r', lineKind: 'RETAIL', performerId: '' } as CartLineItem,
      { id: 's', lineKind: 'SERVICE', performerId: 'emp-g' } as CartLineItem,
    ];
    expect(serviceLinesMissingPerformer(lines)).toHaveLength(0);
  });
});