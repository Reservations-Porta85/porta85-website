import { describe, it, expect, vi } from 'vitest';
vi.mock('../src/lib/env', () => ({ ENV: {} }));
import { nearMoveIn, search } from '../src/lib/search';

const unit = (blocks: { from: string; to: string }[], extra: any = {}): any => ({
  id: 'u', slug: 'u', title: 'Room', kind: 'room', cycle: 'fortnightly', blocks, available_from: null, min_stay_months: 1,
  rent_type: 'fixed', base_rent: 500, rent_by_month: null, extra_per_tenant: null, deposit: null, private_bathroom: false, ...extra,
});

describe('available soon', () => {
  it('a room taken before the check-out is not shown anywhere (the reported case)', () => {
    // free from 31 Dec, but someone moves in on 16 Feb: cannot do 1 Jan – 28 Feb
    const u = unit([{ from: '2026-09-01', to: '2026-12-30' }, { from: '2027-02-16', to: '2027-07-31' }]);
    expect(nearMoveIn(u, '2027-01-01', '2027-02-28')).toBe(null);
    const r = search([u], { checkIn: '2027-01-01', checkOut: '2027-02-28' });
    expect(r.exact.length + r.near.length).toBe(0);
  });
  it('a room free from the day before check-in is an exact match', () => {
    const u = unit([{ from: '2026-09-01', to: '2026-12-30' }]);
    const r = search([u], { checkIn: '2027-01-01', checkOut: '2027-02-28' });
    expect(r.exact.length).toBe(1); expect(r.near.length).toBe(0);
  });
  it('a room free from mid-January until after check-out is "available soon"', () => {
    const u = unit([{ from: '2026-09-01', to: '2027-01-15' }]);
    expect(nearMoveIn(u, '2027-01-01', '2027-03-31')).toBe('2027-01-16');
    const r = search([u], { checkIn: '2027-01-01', checkOut: '2027-03-31' });
    expect(r.exact.length).toBe(0); expect(r.near[0].moveIn).toBe('2027-01-16');
  });
  it('more than 31 days later is not shown', () => {
    const u = unit([{ from: '2026-09-01', to: '2027-02-15' }]);
    expect(nearMoveIn(u, '2027-01-01', '2027-06-30')).toBe(null);
  });
  it('respects the minimum stay', () => {
    const u = unit([{ from: '2026-09-01', to: '2027-02-15' }], { min_stay_months: 3 });
    expect(nearMoveIn(u, '2027-01-20', '2027-03-31')).toBe(null);
  });
});

describe('list price matches the room page', () => {
  it('applies discount rules when given', () => {
    const u: any = { id: 'u', slug: 'u', title: 'Room', kind: 'room', cycle: 'monthly', blocks: [], available_from: null, min_stay_months: 1, rent_type: 'fixed', base_rent: 500, rent_by_month: null, extra_per_tenant: null, deposit: null, offers: null };
    const q: any = { checkIn: '2027-02-01', checkOut: '2027-06-30' };
    expect(search([u], q).exact[0].price).toBe(500);
    q.pricing = { discounts: [{ stayType: 'flex', months: [1,2,3,4,5,6,7,8,9,10,11,12], percent: 5 }], tiers: undefined, offers: undefined };
    expect(search([u], q).exact[0].price).toBe(475);
  });
});
