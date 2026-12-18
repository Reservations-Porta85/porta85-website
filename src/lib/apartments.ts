// Whole apartments and studios: the "Apartments" pages (phase 2).
// Descriptive details that Vivin does not hold (typology, floor, parking…) are kept in settings.apt_details,
// one entry per unit id; prices and availability still come from Vivin. The same fields feed the future
// proposals generator.
import { db, getSetting, pricingOf, pricingRules, stayConfig, todayISO, type Unit } from './data';
import { buildPaymentPlan, type PaymentPlan } from './pricing';

export type Typology = 'T0' | 'T1' | 'T2' | 'T3' | 'T4' | 'T5';
export const TYPOLOGIES: Typology[] = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5'];
export type CleaningFreq = 'none' | 'monthly' | 'fortnightly' | 'weekly';
export const CLEANING_FREQS: CleaningFreq[] = ['none', 'monthly', 'fortnightly', 'weekly'];

export interface AptDetails {
  typology?: Typology;
  building?: string;          // building name, e.g. "Panoramic"
  floor?: string;             // e.g. "22"
  beds_en?: string;           // e.g. "Queen bed (160×200)"
  beds_pt?: string;
  bathrooms?: number;
  checkin?: 'self' | 'meet';
  kitchen?: boolean;
  laundry?: 'in-unit' | 'building' | 'none';
  lift?: boolean;
  parking?: 'included' | 'extra' | 'none';
  aircon?: boolean;
  balcony?: boolean;
  registration?: boolean;     // local registration possible
  highlights_en?: string;     // comma separated, e.g. "River view, 24-hour doorman"
  highlights_pt?: string;
  bills?: '' | 'included' | 'excluded';  // '' = as in Vivin
  bills_cap?: number | null;
  photos_link?: string;       // Drive folder, for proposals
  pets?: 'request' | 'no';    // default: apartments on request, studios not allowed
  hidden?: boolean;           // hide this unit from the apartments pages
}

export interface AptConfig {
  cleaning: Record<Typology, number>;
  cancel_en: string;
  cancel_pt: string;
  /** Final cleaning fee when a pet is accepted (charged in the last month); 0 = not shown on the site. */
  pet_fee: number;
}
export const DEFAULT_APT_CONFIG: AptConfig = {
  cleaning: { T0: 50, T1: 60, T2: 70, T3: 85, T4: 85, T5: 85 },
  cancel_en: 'Full refund if you cancel 30 days or more before check-in, 50% from 15 to 29 days before, no refund less than 15 days before.',
  pet_fee: 0,
  cancel_pt: 'Reembolso total se cancelares com 30 ou mais dias de antecedência, 50% entre 15 e 29 dias antes, sem reembolso com menos de 15 dias.',
};

export async function aptConfig(): Promise<AptConfig> {
  const v = await getSetting<Partial<AptConfig>>('apt_config', {});
  return { ...DEFAULT_APT_CONFIG, ...(v ?? {}), cleaning: { ...DEFAULT_APT_CONFIG.cleaning, ...(v?.cleaning ?? {}) } };
}
export async function aptDetailsAll(): Promise<Record<string, AptDetails>> {
  return (await getSetting<Record<string, AptDetails>>('apt_details', {})) ?? {};
}
export async function saveAptDetails(id: string, d: AptDetails) {
  const cur = await aptDetailsAll();
  const { error } = await db().from('settings').upsert({ key: 'apt_details', value: { ...cur, [id]: d } });
  return error;
}
export async function saveAptConfig(c: AptConfig) {
  const { error } = await db().from('settings').upsert({ key: 'apt_config', value: c });
  return error;
}

/** Typology: studios are T0; apartments use the back-office value, else a guess from the number of guests. */
export function typologyOf(u: Unit, d?: AptDetails): Typology {
  if (d?.typology) return d.typology;
  if (u.kind === 'studio') return 'T0';
  const n = Math.min(5, Math.max(1, Math.ceil((u.capacity || 2) / 2)));
  return `T${n}` as Typology;
}
export const bedroomsOf = (t: Typology) => Number(t.slice(1));

/** Bills: 'included' (cap 0 = no stated limit), 'cap' with an amount, or 'excluded'. */
export function billsOf(u: Unit, d?: AptDetails): { kind: 'included' | 'cap' | 'excluded'; cap?: number } {
  if (d?.bills === 'excluded') return { kind: 'excluded' };
  const cap = d?.bills === 'included' ? (d.bills_cap ?? 0) : u.bills_cap;
  if (cap == null) return { kind: 'excluded' };
  return cap > 0 ? { kind: 'cap', cap } : { kind: 'included' };
}

/** Number of cleaning services between check-in and check-out (at least one when cleaning is chosen). */
export function cleaningServices(checkIn: string, checkOut: string, freq: CleaningFreq): number {
  if (freq === 'none') return 0;
  const days = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000);
  if (days <= 0) return 0;
  const n = freq === 'weekly' ? Math.floor(days / 7) : freq === 'fortnightly' ? Math.floor(days / 14) : Math.round(days / 30.44);
  return Math.max(1, n);
}

export interface AptQuote {
  plan: PaymentPlan;
  cleaning: { freq: CleaningFreq; services: number; price: number; total: number };
  stayTotal: number;      // rent + cleaning
  monthlyAverage: number; // (rent + cleaning) per month
}

/** Price of a stay. Apartments: rent by the day, no discounts. Studios: the same rules as on the rooms site. */
export async function quote(u: Unit, d: AptDetails | undefined, checkIn: string, checkOut: string, freq: CleaningFreq, persons = 1): Promise<AptQuote> {
  const cfg = await aptConfig();
  let plan: PaymentPlan;
  if (u.kind === 'studio') {
    const [rules, sc] = await Promise.all([pricingRules(), stayConfig()]);
    plan = buildPaymentPlan({ pricing: pricingOf(u), cycle: u.cycle, checkIn, checkOut, today: todayISO(), persons, tiers: sc.tiers, offers: sc.offers, allowedOffers: u.offers ?? undefined, discounts: rules.discounts, adminFeeRules: rules.adminFees, defaultAdminFee: u.admin_fee ?? 150 });
  } else {
    plan = buildPaymentPlan({ pricing: pricingOf(u), cycle: u.cycle ?? 'daily', checkIn, checkOut, today: todayISO(), persons, offers: [], discounts: [], adminFeeRules: [], defaultAdminFee: u.admin_fee ?? 0 });
  }
  const price = cfg.cleaning[typologyOf(u, d)] ?? 0;
  const services = cleaningServices(checkIn, checkOut, freq);
  const total = Math.round(services * price * 100) / 100;
  const stayTotal = Math.round((plan.rentTotal + total) * 100) / 100;
  return { plan, cleaning: { freq, services, price, total }, stayTotal, monthlyAverage: Math.round((stayTotal / (plan.months || 1)) * 100) / 100 };
}

/** Number shown on a card: the rent for the next month the unit is free (apartments have a fixed rent). */
export function monthlyFrom(u: Unit): number {
  if (u.rent_type === 'variable' && u.rent_by_month) return Math.min(...Object.values(u.rent_by_month).map(Number));
  return Number(u.base_rent ?? 0);
}

export const petsOf = (u: Unit, d?: AptDetails): 'request' | 'no' => (u.kind === 'studio' ? 'no' : d?.pets ?? 'request');
