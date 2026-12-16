import type { Unit } from './data';
import { nextMoveIn, pricingOf, todayISO } from './data';
import { buildPaymentPlan, contractDates, isFree, monthRent } from './pricing';

export interface SearchQuery {
  checkIn?: string;
  checkOut?: string;
  maxBudget?: number;
  minBudget?: number;
  kind?: string; // room | studio
  bathroom?: boolean;
}

export interface Result {
  unit: Unit;
  moveIn: string | null; // next possible move-in
  near: boolean; // available within 31 days after requested check-in
  price: number; // average monthly for the dates, or reference "from" price
  priceIsFrom: boolean;
}

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

/** Reference price without dates: lowest month in the next 12 months that the unit can actually be booked from. */
export function fromPrice(u: Unit, today = todayISO()): number {
  const p = pricingOf(u);
  const start = nextMoveIn(u, today) ?? today;
  const [y, m] = start.split('-').map(Number);
  // average of the next 5 months from the first possible move-in (a typical stay), not a one-off low month
  let sum = 0;
  for (let i = 0; i < 5; i++) {
    const mm = ((m - 1 + i) % 12) + 1;
    const yy = y + Math.floor((m - 1 + i) / 12);
    sum += monthRent(p, yy, mm, today);
  }
  return Math.round(sum / 5);
}

const outOfBudget = (q: SearchQuery, price: number) =>
  (q.maxBudget != null && price > q.maxBudget) || (q.minBudget != null && price < q.minBudget);

export function search(units: Unit[], q: SearchQuery): { exact: Result[]; near: Result[] } {
  const today = todayISO();
  const filtered = units.filter((u) => {
    if (q.kind && u.kind !== q.kind) return false;
    if (q.bathroom && !u.private_bathroom) return false;
    return true;
  });

  const exact: Result[] = [];
  const near: Result[] = [];

  for (const u of filtered) {
    if (q.checkIn && q.checkOut && q.checkOut > q.checkIn) {
      const c = contractDates(q.checkIn, q.checkOut, u.cycle);
      if (isFree(u.blocks ?? [], c.start, c.end) && (!u.available_from || u.available_from <= q.checkIn)) {
        const plan = buildPaymentPlan({ pricing: pricingOf(u), cycle: u.cycle, checkIn: q.checkIn, checkOut: q.checkOut, today });
        if (outOfBudget(q, plan.averageMonthly)) continue;
        exact.push({ unit: u, moveIn: q.checkIn, near: false, price: plan.averageMonthly, priceIsFrom: false });
      } else {
        const mi = nextMoveIn(u, q.checkIn);
        if (mi && mi <= addDays(q.checkIn, 31)) {
          const price = fromPrice(u, today);
          if (outOfBudget(q, price)) continue;
          near.push({ unit: u, moveIn: mi, near: true, price, priceIsFrom: true });
        }
      }
    } else {
      const mi = nextMoveIn(u, today);
      if (!mi) continue;
      const price = fromPrice(u, today);
      if (outOfBudget(q, price)) continue;
      exact.push({ unit: u, moveIn: mi, near: false, price, priceIsFrom: true });
    }
  }
  const byDateThenPrice = (a: Result, b: Result) => (a.moveIn ?? '9') < (b.moveIn ?? '9') ? -1 : (a.moveIn ?? '9') > (b.moveIn ?? '9') ? 1 : a.price - b.price;
  exact.sort(q.checkIn ? (a, b) => a.price - b.price : byDateThenPrice);
  near.sort(byDateThenPrice);
  return { exact, near };
}

export const fmtDate = (iso: string | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }, loc = 'en-GB') =>
  iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(loc, { ...opts, timeZone: 'UTC' }) : '';
export const eur = (n: number) => '€' + (Math.round(n * 100) / 100).toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const isNow = (iso: string | null) => !!iso && iso <= todayISO();
