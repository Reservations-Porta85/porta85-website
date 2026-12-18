import { describe, it, expect } from 'vitest';
import { contractDates, monthRent, buildPaymentPlan, isFree, nextFreeDate, tierFor, offersMatching, nextOffer, DEFAULT_OFFERS } from '../src/lib/pricing';

const TODAY = '2026-12-16';

describe('contractDates', () => {
  it('fortnightly rounds outwards (spec example)', () => {
    expect(contractDates('2027-01-10', '2027-06-11', 'fortnightly')).toEqual({ start: '2027-01-01', end: '2027-06-15' });
  });
  it('fortnightly second halves', () => {
    expect(contractDates('2027-01-20', '2027-06-20', 'fortnightly')).toEqual({ start: '2027-01-16', end: '2027-06-30' });
  });
  it('monthly', () => {
    expect(contractDates('2027-02-10', '2027-04-03', 'monthly')).toEqual({ start: '2027-02-01', end: '2027-04-30' });
  });
  it('daily keeps dates', () => {
    expect(contractDates('2027-02-10', '2027-04-03', 'daily')).toEqual({ start: '2027-02-10', end: '2027-04-03' });
  });
});

describe('monthRent', () => {
  const variable = { rentType: 'variable' as const, baseRent: 700, rentByMonth: { 1: 350, 2: 600, 3: 650, 4: 650, 5: 650, 6: 650, 7: 600, 8: 600, 9: 700, 10: 700, 11: 700, 12: 650 } };
  it('uses month price inside the 12-month window', () => {
    expect(monthRent(variable, 2027, 1, TODAY)).toBe(350);
    expect(monthRent(variable, 2027, 11, TODAY)).toBe(700);
  });
  it('uses the highest price beyond 12 months (discount never repeats)', () => {
    expect(monthRent(variable, 2028, 1, TODAY)).toBe(700);
  });
  it('fixed rent', () => {
    expect(monthRent({ rentType: 'fixed', baseRent: 630 }, 2029, 5, TODAY)).toBe(630);
  });
});

describe('buildPaymentPlan', () => {
  const fixed = { rentType: 'fixed' as const, baseRent: 600 };
  it('fortnightly with half months', () => {
    const p = buildPaymentPlan({ pricing: fixed, cycle: 'fortnightly', checkIn: '2027-01-10', checkOut: '2027-03-20', today: TODAY });
    // Jan full, Feb full, Mar full (16-31 included) => 3 months
    expect(p.contractStart).toBe('2027-01-01');
    expect(p.contractEnd).toBe('2027-03-31');
    expect(p.rentTotal).toBe(1800);
    const q = buildPaymentPlan({ pricing: fixed, cycle: 'fortnightly', checkIn: '2027-01-20', checkOut: '2027-03-10', today: TODAY });
    // 16-31 Jan (0.5) + Feb (1) + 1-15 Mar (0.5) = 2 months
    expect(q.lines.map((l) => l.fraction)).toEqual([0.5, 1, 0.5]);
    expect(q.rentTotal).toBe(1200);
  });
  it('daily cycle prorates by days in month', () => {
    const p = buildPaymentPlan({ pricing: fixed, cycle: 'daily', checkIn: '2027-02-15', checkOut: '2027-02-28', today: TODAY });
    expect(p.rentTotal).toBe(300); // 14/28 of 600
  });
  it('deposit and admin fee rules', () => {
    const p = buildPaymentPlan({
      pricing: fixed, cycle: 'monthly', checkIn: '2027-09-03', checkOut: '2028-01-31', today: TODAY,
      adminFeeRules: [{ months: [9], amount: 250 }],
    });
    expect(p.deposit).toBe(600);
    expect(p.adminFee).toBe(250);
    expect(p.dueBeforeCheckIn).toBe(850);
  });
  it('academic year summer discount', () => {
    const p = buildPaymentPlan({
      pricing: fixed, cycle: 'monthly', checkIn: '2027-09-01', checkOut: '2028-08-31', today: TODAY,
      discounts: [{ stayType: 'ano-letivo', months: [7, 8], percent: 50 }],
    });
    expect(p.lines).toHaveLength(12);
    expect(p.rentTotal).toBe(600 * 10 + 300 * 2);
  });
  it('extra person', () => {
    const p = buildPaymentPlan({ pricing: { ...fixed, extraPerTenant: 100 }, cycle: 'monthly', checkIn: '2027-02-01', checkOut: '2027-02-28', today: TODAY, persons: 2 });
    expect(p.rentTotal).toBe(700);
  });
});

describe('availability', () => {
  const blocks = [{ from: '2026-09-01', to: '2027-01-31' }, { from: '2027-03-01', to: '2027-06-30' }];
  it('isFree', () => {
    expect(isFree(blocks, '2027-02-01', '2027-02-28')).toBe(true);
    expect(isFree(blocks, '2027-02-01', '2027-03-15')).toBe(false);
  });
  it('nextFreeDate', () => {
    expect(nextFreeDate(blocks, '2026-12-16')).toBe('2027-02-01');
    expect(nextFreeDate(blocks, '2027-03-10')).toBe('2027-07-01');
  });
  it('tiers by duration', () => {
    expect(tierFor(1).slug).toBe('flex');
    expect(tierFor(7).slug).toBe('flex');
    expect(tierFor(7.5).slug).toBe('medio');
    expect(tierFor(11).slug).toBe('medio');
    expect(tierFor(11.5).slug).toBe('longo');
  });
  it('offers match only from their start date', () => {
    expect(offersMatching('2027-09-01', '2028-08-31', DEFAULT_OFFERS).map((o) => o.slug)).toEqual(['ano-letivo']);
    expect(offersMatching('2027-02-01', '2028-01-31', DEFAULT_OFFERS).map((o) => o.slug)).toEqual(['semestre-2']);
    expect(offersMatching('2027-09-01', '2028-08-31', DEFAULT_OFFERS, ['semestre-1']).map((o) => o.slug)).toEqual(['semestre-1']);
    expect(offersMatching('2027-09-01', '2028-01-31', DEFAULT_OFFERS).map((o) => o.slug)).toEqual(['semestre-1']);
    expect(nextOffer(DEFAULT_OFFERS[0], '2026-12-16')).toEqual({ start: '2027-09-01', end: '2028-08-31' });
    expect(nextOffer(DEFAULT_OFFERS[2], '2026-12-16')).toEqual({ start: '2027-02-01', end: '2027-07-31' });
  });
  it('summer discount not given to a year starting in February', () => {
    const p = buildPaymentPlan({
      pricing: { rentType: 'fixed', baseRent: 600 }, cycle: 'monthly', checkIn: '2027-02-01', checkOut: '2028-01-31', today: '2026-12-16',
      discounts: [{ stayType: 'ano-letivo', months: [7, 8], percent: 50 }, { stayType: 'longo', months: [1,2,3,4,5,6,7,8,9,10,11,12], percent: 5 }],
    });
    expect(p.tier).toBe('longo');
    expect(p.rentTotal).toBe(600 * 12 * 0.95);
  });
});

describe('student-only summer discount', () => {
  const base = { pricing: { rentType: 'fixed' as const, baseRent: 600 }, cycle: 'monthly' as const, today: '2026-12-18',
    discounts: [{ stayType: 'ano-letivo', months: [7, 8], percent: 40, studentsOnly: true }] };
  it('academic year, not a student: no summer discount', () => {
    const p = buildPaymentPlan({ ...base, checkIn: '2027-09-01', checkOut: '2028-08-31' });
    expect(p.rentTotal).toBe(7200); expect(p.studentDiscount).toBe(false);
  });
  it('academic year, student: July and August at 40% off', () => {
    const p = buildPaymentPlan({ ...base, checkIn: '2027-09-01', checkOut: '2028-08-31', student: true });
    expect(p.rentTotal).toBe(7200 - 2 * 240); expect(p.studentDiscount).toBe(true);
  });
  it('a student with a year from February gets nothing (not the academic year offer)', () => {
    const p = buildPaymentPlan({ ...base, checkIn: '2027-02-01', checkOut: '2028-01-31', student: true });
    expect(p.rentTotal).toBe(7200); expect(p.studentDiscount).toBe(false);
  });
});
