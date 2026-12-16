// Porta 85 — pricing and payment plan engine.
// Pure functions, no I/O. Rules from the product spec, section 7.

export type Cycle = 'fortnightly' | 'monthly' | 'daily';
export type StayType = 'semester' | 'academic_year' | 'flex';

export interface UnitPricing {
  rentType: 'fixed' | 'variable';
  baseRent: number; // fixed rent, or fallback
  rentByMonth?: Record<number, number> | null; // 1 = January
  extraPerTenant?: number; // monthly, per person after the first
  deposit?: number | null; // if Vivin gives a fixed deposit
  minStayMonths?: number;
}

export interface DiscountRule {
  stayType: StayType | 'any';
  months: number[]; // calendar months 1-12 where the discount applies
  percent: number; // 0-100
}

export interface AdminFeeRule {
  months: number[]; // calendar month of entry
  amount: number;
}

export interface PlanLine {
  label: string; // e.g. "Sep 2027" or "1–15 Jan 2027"
  from: string; // ISO date
  to: string; // ISO date (inclusive)
  fraction: number; // share of the month charged
  monthlyRent: number; // full-month rent used
  discountPercent: number;
  amount: number;
}

export interface PaymentPlan {
  contractStart: string;
  contractEnd: string;
  lines: PlanLine[];
  rentTotal: number;
  averageMonthly: number;
  deposit: number;
  adminFee: number;
  dueBeforeCheckIn: number; // deposit + admin fee
}

// ---------- date helpers (UTC, date-only) ----------
const d = (iso: string) => {
  const [y, m, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
};
const iso = (dt: Date) => dt.toISOString().slice(0, 10);
const daysInMonth = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
const round2 = (n: number) => Math.round(n * 100) / 100;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Contract dates: check-in can be any day; the contract rounds outwards to the unit's cycle. */
export function contractDates(checkIn: string, checkOut: string, cycle: Cycle) {
  const a = d(checkIn), b = d(checkOut);
  if (b < a) throw new Error('checkOut before checkIn');
  if (cycle === 'daily') return { start: checkIn, end: checkOut };
  const y1 = a.getUTCFullYear(), m1 = a.getUTCMonth();
  const y2 = b.getUTCFullYear(), m2 = b.getUTCMonth();
  if (cycle === 'monthly') {
    return {
      start: iso(new Date(Date.UTC(y1, m1, 1))),
      end: iso(new Date(Date.UTC(y2, m2, daysInMonth(y2, m2)))),
    };
  }
  // fortnightly
  const start = new Date(Date.UTC(y1, m1, a.getUTCDate() <= 15 ? 1 : 16));
  const end = new Date(Date.UTC(y2, m2, b.getUTCDate() <= 15 ? 15 : daysInMonth(y2, m2)));
  return { start: iso(start), end: iso(end) };
}

/**
 * Full-month rent for a given calendar month.
 * Variable rent is defined for the 12 months starting at `today`'s month.
 * Beyond that window, the highest defined monthly rent applies (a one-off discount never repeats).
 */
export function monthRent(p: UnitPricing, year: number, month1: number, today: string): number {
  if (p.rentType !== 'variable' || !p.rentByMonth || Object.keys(p.rentByMonth).length === 0) {
    return p.baseRent;
  }
  const t = d(today);
  const idx = (year - t.getUTCFullYear()) * 12 + (month1 - 1 - t.getUTCMonth());
  const values = Object.values(p.rentByMonth).filter((v) => typeof v === 'number' && v > 0);
  const max = values.length ? Math.max(...values) : p.baseRent;
  if (idx < 0 || idx > 11) return max;
  return p.rentByMonth[month1] ?? max;
}

export function adminFeeFor(checkIn: string, rules: AdminFeeRule[], fallback = 150): number {
  const m = d(checkIn).getUTCMonth() + 1;
  const r = rules.find((x) => x.months.includes(m));
  return r ? r.amount : fallback;
}

/** Stay types offered for a given period (simple rules; academic year = Sep 1 → Aug 31). */
export function availableStayTypes(checkIn: string, checkOut: string, allowed: StayType[]): StayType[] {
  const a = d(checkIn), b = d(checkOut);
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + 1;
  const out: StayType[] = [];
  const isAcademic = a.getUTCMonth() === 8 && b.getUTCMonth() === 7 && b.getUTCFullYear() === a.getUTCFullYear() + 1;
  if (allowed.includes('academic_year') && isAcademic) out.push('academic_year');
  if (allowed.includes('semester') && months <= 6) out.push('semester');
  if (allowed.includes('flex') || out.length === 0) out.push('flex');
  return out;
}

export function buildPaymentPlan(opts: {
  pricing: UnitPricing;
  cycle: Cycle;
  checkIn: string;
  checkOut: string;
  today: string;
  persons?: number;
  stayType?: StayType;
  discounts?: DiscountRule[];
  adminFeeRules?: AdminFeeRule[];
  defaultAdminFee?: number;
}): PaymentPlan {
  const { pricing, cycle, checkIn, checkOut, today } = opts;
  const persons = Math.max(1, opts.persons ?? 1);
  const extra = (pricing.extraPerTenant ?? 0) * (persons - 1);
  const discounts = (opts.discounts ?? []).filter(
    (r) => r.stayType === 'any' || r.stayType === (opts.stayType ?? 'flex'),
  );
  const { start, end } = contractDates(checkIn, checkOut, cycle);
  const s = d(start), e = d(end);
  const lines: PlanLine[] = [];

  let y = s.getUTCFullYear(), m0 = s.getUTCMonth();
  while (y < e.getUTCFullYear() || (y === e.getUTCFullYear() && m0 <= e.getUTCMonth())) {
    const dim = daysInMonth(y, m0);
    const segStart = y === s.getUTCFullYear() && m0 === s.getUTCMonth() ? s.getUTCDate() : 1;
    const segEnd = y === e.getUTCFullYear() && m0 === e.getUTCMonth() ? e.getUTCDate() : dim;
    let fraction: number;
    if (cycle === 'daily') fraction = (segEnd - segStart + 1) / dim;
    else if (cycle === 'monthly') fraction = 1;
    else {
      // fortnightly: halves 1-15 and 16-end
      // contract dates are aligned to halves, so segStart is 1 or 16 and segEnd is 15 or the last day
      const firstHalf = segStart <= 15 ? 1 : 0;
      const secondHalf = segEnd >= 16 ? 1 : 0;
      fraction = (firstHalf + secondHalf) * 0.5;
    }
    const month1 = m0 + 1;
    const full = monthRent(pricing, y, month1, today) + extra;
    const disc = discounts.filter((r) => r.months.includes(month1)).reduce((acc, r) => Math.max(acc, r.percent), 0);
    const amount = round2(full * fraction * (1 - disc / 100));
    const from = iso(new Date(Date.UTC(y, m0, segStart)));
    const to = iso(new Date(Date.UTC(y, m0, segEnd)));
    const label =
      fraction === 1 ? `${MONTHS[m0]} ${y}` : `${segStart}–${segEnd} ${MONTHS[m0]} ${y}`;
    lines.push({ label, from, to, fraction: round2(fraction), monthlyRent: full, discountPercent: disc, amount });
    m0++;
    if (m0 > 11) { m0 = 0; y++; }
  }

  const rentTotal = round2(lines.reduce((a, l) => a + l.amount, 0));
  const monthsCharged = lines.reduce((a, l) => a + l.fraction, 0) || 1;
  const firstFull = lines[0]?.monthlyRent ?? pricing.baseRent;
  const deposit = round2(pricing.deposit ?? firstFull); // open question: base of the deposit
  const adminFee = adminFeeFor(checkIn, opts.adminFeeRules ?? [], opts.defaultAdminFee ?? 150);
  return {
    contractStart: start,
    contractEnd: end,
    lines,
    rentTotal,
    averageMonthly: round2(rentTotal / monthsCharged),
    deposit,
    adminFee,
    dueBeforeCheckIn: round2(deposit + adminFee),
  };
}

/** True if no blocked range overlaps [start, end] (inclusive dates). Block `to` = last blocked night. */
export function isFree(blocks: { from: string; to: string }[], start: string, end: string): boolean {
  const s = d(start), e = d(end);
  return !blocks.some((b) => d(b.from) <= e && d(b.to) >= s);
}

/** First date >= `from` when the unit is free for at least `minDays`. Null if not found within `horizonDays`. */
export function nextFreeDate(blocks: { from: string; to: string }[], from: string, horizonDays = 400): string | null {
  const sorted = [...blocks].sort((a, b) => (a.from < b.from ? -1 : 1));
  let cur = d(from);
  const limit = new Date(cur.getTime() + horizonDays * 86400000);
  for (const b of sorted) {
    if (d(b.to) < cur) continue;
    if (d(b.from) > cur) break;
    cur = new Date(d(b.to).getTime() + 86400000);
  }
  return cur <= limit ? iso(cur) : null;
}
