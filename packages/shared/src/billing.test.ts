import { describe, it, expect } from 'vitest';
import {
  TRIAL_HOURS,
  PERIOD_HOURS,
  PRICE_KOPEKS,
  unusedAmount,
  billingDate,
  nextAccessStart,
  AdminAccessInput,
} from './billing';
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
  it('appends administrative days after existing access and restarts a terminated account now', () => {
    const now = new Date('2026-12-05T12:00:00Z'),
      trial = new Date('2026-12-07T12:00:00Z'),
      paid = new Date('2027-01-06T12:00:00Z');
    expect(
      nextAccessStart({ trialEndsAt: trial, accessUntil: null, terminatedAt: null }, now),
    ).toEqual(trial);
    expect(
      nextAccessStart({ trialEndsAt: trial, accessUntil: paid, terminatedAt: null }, now),
    ).toEqual(paid);
    expect(
      nextAccessStart({ trialEndsAt: trial, accessUntil: paid, terminatedAt: now }, now),
    ).toEqual(now);
  });
  it('accepts only a bounded whole-day grant with an audit reason and idempotency key', () => {
    const input = {
      requestId: '11111111-1111-4111-8111-111111111111',
      days: 30,
      reason: 'Ранний доступ',
    };
    expect(AdminAccessInput.safeParse(input).success).toBe(true);
    for (const days of [0, -1, 1.5, 3651, Infinity])
      expect(AdminAccessInput.safeParse({ ...input, days }).success).toBe(false);
    expect(AdminAccessInput.safeParse({ ...input, actorId: 'forged' }).success).toBe(false);
  });
});
