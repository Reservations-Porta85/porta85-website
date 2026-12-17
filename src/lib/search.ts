import type { Unit } from './data';
import { nextMoveIn, pricingOf, todayISO } from './data';
import { buildPaymentPlan, contractDates, isFree, monthRent, type DiscountRule, type StayTier, type StayOffer } from './pricing';

export interface SearchQuery {
  checkIn?: string;
  checkOut?: string;
  maxBudget?: number;
  minBudget?: number;
  kind?: string; // room | studio
  bathroom?: boolean;
  /** Discount rules and stay tiers/offers, so list prices match the room page. */
  pricing?: { discounts: DiscountRule[]; tiers: StayTier[]; offers: StayOffer[] };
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
// next move-in and "from" price only change once a day: remember them per room (the room list is cached)
const memo = new WeakMap<Unit, { day: string; mi: string | null; from: number }>();
function daily(u: Unit, today: string) {
  let m = memo.get(u);
  if (!m || m.day !== today) { m = { day: today, mi: nextMoveIn(u, today), from: computeFrom(u, today) }; memo.set(u, m); }
  return m;
}
export function fromPrice(u: Unit, today = todayISO()): number { return daily(u, today).from; }

function computeFrom(u: Unit, today: string): number {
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

/**
 * "Available soon": the earliest move-in within 31 days after the requested check-in from which the room
 * is free (with the contract rounding of its cycle) all the way to the requested check-out, for at least
 * the minimum stay. Rooms that are taken at some point before the check-out never qualify.
 */
export function nearMoveIn(u: Unit, checkIn: string, checkOut: string): string | null {
  const minMonths = Math.max(1, u.min_stay_months ?? 1);
  for (let i = 1; i <= 31; i++) {
    const s = addDays(checkIn, i);
    if (s >= checkOut) return null;
    if (u.available_from && u.available_from > s) continue;
    const c = contractDates(s, checkOut, u.cycle);
    const months = (Date.parse(c.end) - Date.parse(c.start)) / 86400000 / 30.44;
    if (months + 0.05 < minMonths) return null;
    if (isFree(u.blocks ?? [], c.start, c.end)) return s;
  }
  return null;
}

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
        const plan = buildPaymentPlan({ pricing: pricingOf(u), cycle: u.cycle, checkIn: q.checkIn, checkOut: q.checkOut, today, discounts: q.pricing?.discounts, tiers: q.pricing?.tiers, offers: q.pricing?.offers, allowedOffers: u.offers ?? undefined });
        if (outOfBudget(q, plan.averageMonthly)) continue;
        exact.push({ unit: u, moveIn: q.checkIn, near: false, price: plan.averageMonthly, priceIsFrom: false });
      } else {
        const mi = nearMoveIn(u, q.checkIn, q.checkOut);
        if (mi) {
          const price = fromPrice(u, today);
          if (outOfBudget(q, price)) continue;
          near.push({ unit: u, moveIn: mi, near: true, price, priceIsFrom: true });
        }
      }
    } else {
      const { mi, from: price } = daily(u, today);
      if (!mi) continue;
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
/** Money: "€1,234.50" in English, "1234,50 €" / "510 €" in Portuguese. */
export const eur = (n: number, lang: 'en' | 'pt' = 'en') => {
  const r = Math.round(n * 100) / 100;
  const opts = { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 };
  return lang === 'pt' ? `${r.toLocaleString('pt-PT', opts)} €` : '€' + r.toLocaleString('en-GB', opts);
};
export const isNow = (iso: string | null) => !!iso && iso <= todayISO();
