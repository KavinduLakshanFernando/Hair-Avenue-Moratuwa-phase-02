import { UnprocessableEntityException } from '@nestjs/common';
import {
  analyzeInvoiceSectionMix,
  assertInvoicePayableSectionMix,
  resolvePaymentReceivingSectionId,
} from './gents-ladies-mixed-policy.util';

describe('gents-ladies-mixed-policy.util', () => {
  const gents = { id: 'g1', code: 'GENTS', name: 'Gents' };
  const ladies = { id: 'l1', code: 'LADIES', name: 'Ladies' };
  const retail = { id: 'r1', code: 'RETAIL', name: 'Retail' };

  it('allows gents + ladies combined', () => {
    const lines = [
      { sectionId: 'g1', section: gents },
      { sectionId: 'l1', section: ladies },
    ];
    const a = assertInvoicePayableSectionMix(lines);
    expect(a.isGentsLadiesCombined).toBe(true);
    expect(a.isUnsupportedMixed).toBe(false);
  });

  it('allows gents + retail combined', () => {
    const lines = [
      { sectionId: 'g1', section: gents },
      { sectionId: 'r1', section: retail },
    ];
    const a = assertInvoicePayableSectionMix(lines);
    expect(a.isUnsupportedMixed).toBe(false);
  });

  it('allows ladies + retail combined', () => {
    const lines = [
      { sectionId: 'l1', section: ladies },
      { sectionId: 'r1', section: retail },
    ];
    expect(assertInvoicePayableSectionMix(lines).isUnsupportedMixed).toBe(false);
  });

  it('allows gents + ladies + retail combined', () => {
    const lines = [
      { sectionId: 'g1', section: gents },
      { sectionId: 'l1', section: ladies },
      { sectionId: 'r1', section: retail },
    ];
    expect(assertInvoicePayableSectionMix(lines).isUnsupportedMixed).toBe(false);
  });

  it('blocks weddings mixed with gents', () => {
    const lines = [
      { sectionId: 'g1', section: gents },
      {
        sectionId: 'w1',
        section: { id: 'w1', code: 'WEDDINGS', name: 'Weddings' },
      },
    ];
    expect(() => assertInvoicePayableSectionMix(lines)).toThrow(UnprocessableEntityException);
  });

  it('uses billing section when invoice has only retail product lines (no service lines)', () => {
    const id = resolvePaymentReceivingSectionId({
      billingSectionId: 'g1',
      lines: [],
    });
    expect(id).toBe('g1');
  });

  it('uses billing section for receiving id', () => {
    const id = resolvePaymentReceivingSectionId({
      billingSectionId: 'g1',
      lines: [
        { sectionId: 'g1', section: gents },
        { sectionId: 'l1', section: ladies },
      ],
    });
    expect(id).toBe('g1');
  });

  it('detects mixed section flag', () => {
    expect(analyzeInvoiceSectionMix([{ sectionId: 'g1', section: gents }]).isMixedSection).toBe(false);
    expect(
      analyzeInvoiceSectionMix([
        { sectionId: 'g1', section: gents },
        { sectionId: 'l1', section: ladies },
      ]).isMixedSection,
    ).toBe(true);
  });
});