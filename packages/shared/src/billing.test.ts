import { describe, it, expect } from 'vitest';
import { TRIAL_HOURS, PERIOD_HOURS, PRICE_KOPEKS, unusedAmount, billingDate } from './billing';
describe('offer 1.8 billing rules', () => {
  it('uses exact hours rather than calendar months', () => {
    expect(TRIAL_HOURS).toBe(168);
    expect(PERIOD_HOURS).toBe(720);
    expect(PRICE_KOPEKS).toBe(49900);
  });
  it('matches the refund example and clamps the boundaries', () => {
    const start = new Date('2026-01-01T00:00:00Z'),
      end = new Date('2026-01-31T00:00:00Z');
    expect(unusedAmount(49900, start, end, new Date('2026-01-11T00:00:00Z'))).toBe(33267);
    expect(unusedAmount(49900, start, end, start)).toBe(49900);
    expect(unusedAmount(49900, start, end, end)).toBe(0);
    expect(unusedAmount(49900, start, end, new Date('2025-01-01'))).toBe(49900);
    expect(unusedAmount(49900, start, end, new Date('2027-01-01'))).toBe(0);
  });
  it('labels Moscow time explicitly', () => {
    expect(billingDate('2026-01-01T21:30:00Z')).toContain('2 января');
    expect(billingDate('2026-01-01T21:30:00Z')).toContain('00:30');
    expect(billingDate('2026-01-01T21:30:00Z')).toContain('МСК');
  });
});
