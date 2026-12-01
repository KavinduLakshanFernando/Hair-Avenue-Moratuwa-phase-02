import { resolvePaymentDateRange } from './payment-date-range.util';

describe('resolvePaymentDateRange (Asia/Colombo)', () => {
  it('should produce a full-day range for TODAY preset', () => {
    const { start, end, preset } = resolvePaymentDateRange({ preset: 'TODAY' });
    expect(preset).toBe('TODAY');
    expect(start).toBeDefined();
    expect(end).toBeDefined();
    expect(end!.getTime() - start!.getTime()).toBeGreaterThan(23 * 60 * 60 * 1000);
  });

  it('should default to THIS_MONTH when no preset or custom dates', () => {
    const { preset } = resolvePaymentDateRange({});
    expect(preset).toBe('THIS_MONTH');
  });

  it('should honour CUSTOM ISO boundaries', () => {
    const { start, end, preset } = resolvePaymentDateRange({
      preset: 'CUSTOM',
      startDate: '2026-11-01T00:00:00.000Z',
      endDate: '2026-11-30T23:59:59.999Z',
    });
    expect(preset).toBe('CUSTOM');
    expect(start?.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(end?.toISOString()).toBe('2026-11-30T23:59:59.999Z');
  });
});