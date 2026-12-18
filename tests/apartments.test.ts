import { describe, it, expect, vi } from 'vitest';
vi.mock('../src/lib/data', () => ({}));
import { cleaningServices, typologyOf, billsOf } from '../src/lib/apartments';

describe('apartments', () => {
  it('counts cleaning visits within the stay', () => {
    expect(cleaningServices('2027-04-01', '2027-07-01', 'weekly')).toBe(13);
    expect(cleaningServices('2027-04-01', '2027-07-01', 'fortnightly')).toBe(6);
    expect(cleaningServices('2027-04-01', '2027-07-01', 'monthly')).toBe(3);
    expect(cleaningServices('2027-04-01', '2027-04-20', 'monthly')).toBe(1);
    expect(cleaningServices('2027-04-01', '2027-07-01', 'none')).toBe(0);
  });
  it('typology: studios T0, back office value wins, else guessed from guests', () => {
    expect(typologyOf({ kind: 'studio', capacity: 2 } as any)).toBe('T0');
    expect(typologyOf({ kind: 'apartment', capacity: 4 } as any)).toBe('T2');
    expect(typologyOf({ kind: 'apartment', capacity: 4 } as any, { typology: 'T3' })).toBe('T3');
  });
  it('bills from Vivin or the back office', () => {
    expect(billsOf({ bills_cap: null } as any)).toEqual({ kind: 'excluded' });
    expect(billsOf({ bills_cap: 0 } as any)).toEqual({ kind: 'included' });
    expect(billsOf({ bills_cap: 200 } as any)).toEqual({ kind: 'cap', cap: 200 });
    expect(billsOf({ bills_cap: 200 } as any, { bills: 'excluded' })).toEqual({ kind: 'excluded' });
  });
});
