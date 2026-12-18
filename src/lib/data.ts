// Data access. Uses Supabase when configured; otherwise anonymised demo data (local preview only).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV } from './env';
import demo from '../data-demo.json';
import type { Cycle, DiscountRule, AdminFeeRule, UnitPricing, StayTier, StayOffer } from './pricing';
import { DEFAULT_TIERS, DEFAULT_OFFERS } from './pricing';
import { nextFreeDate } from './pricing';

export interface Unit {
  id: string;
  code: string | null;
  admin_fee: number | null;
  property_id: string;
  kind: 'room' | 'studio' | 'apartment';
  slug: string;
  title: string;
  description: string;
  capacity: number;
  size_m2: number | null;
  private_bathroom: boolean | null;
  title_pt?: string | null;
  description_pt?: string | null;
  balcony: boolean | null;
  bed_type: string | null;
  couples_allowed?: boolean | null;
  light_view: string | null;
  cycle: Cycle;
  /** Offers this unit accepts (slugs); null = all active offers. */
  offers: string[] | null;
  /** Chosen in the back office to appear on the home page. */
  featured?: boolean;
  photos: string[];
  rent_type: 'fixed' | 'variable';
  base_rent: number;
  rent_by_month: Record<number, number> | null;
  extra_per_tenant: number | null;
  deposit: number | null;
  min_stay_months: number | null;
  /** Monthly utilities included up to this amount; 0 = included, no stated limit; null = not included / unknown. */
  bills_cap?: number | null;
  available_from: string | null;
  blocks: { from: string; to: string }[];
  property?: Property;
}
export interface Property {
  id: string;
  name: string;
  address: string | null;
  description_pt?: string | null;
  /** Map position of the building. */
  lat?: number | null;
  /** Street and door number for the website (floor / flat removed on purpose). */
  address_public?: string | null;
  lng?: number | null;
  neighbourhood: string | null;
  building_slug: string | null;
  building_name: string | null;
  rooms_count: number | null;
  bathrooms_count: number | null;
  has_living_room: boolean | null;
  has_elevator: boolean | null;
  description: string;
  photos: string[];
}

let _db: SupabaseClient | null = null;
export const hasDb = () => Boolean(ENV.SUPABASE_URL && ENV.SUPABASE_SERVICE_ROLE_KEY);
/** A fresh client for auth calls, so a user session never leaks into the shared service client. */
export function authClient(): SupabaseClient {
  if (!hasDb()) throw new Error('Supabase not configured');
  return createClient(ENV.SUPABASE_URL!, ENV.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export function db(): SupabaseClient {
  if (!hasDb()) throw new Error('Supabase not configured');
  if (!_db) _db = createClient(ENV.SUPABASE_URL!, ENV.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return _db;
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

export function slugify(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function pricingOf(u: Unit): UnitPricing {
  return {
    rentType: u.rent_type,
    baseRent: Number(u.base_rent ?? 0),
    rentByMonth: u.rent_by_month,
    extraPerTenant: u.extra_per_tenant ?? 0,
    deposit: u.deposit,
    minStayMonths: u.min_stay_months ?? 1,
  };
}

/** Next possible move-in for a unit (today or later). */
export function nextMoveIn(u: Unit, from = todayISO()): string | null {
  const start = u.available_from && u.available_from > from ? u.available_from : from;
  return nextFreeDate(u.blocks ?? [], start);
}

// ---------------- demo backend ----------------
function demoData() {
  const d = demo as any;
  const streetOf = new Map<string, string>();
  for (const b of d.buildings) for (const p of b.properties) streetOf.set(p, b.street);
  const properties: Property[] = d.properties.map((p: any) => {
    const street = streetOf.get(p.id) ?? p.address;
    return {
      id: p.id,
      name: `${street}${p.floor ? ', ' + p.floor : ''}`,
      address: p.address,
      neighbourhood: 'Lisbon',
      building_slug: slugify(street),
      building_name: street,
      rooms_count: d.units.filter((u: any) => u.property_id === p.id).length,
      bathrooms_count: null,
      has_living_room: null,
      has_elevator: null,
      description: '',
      photos: [],
      // demo only: spread houses around central Lisbon so the map can be tried without a database
      ...(() => { let h = 0; for (const c of street) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { lat: Math.round((38.705 + (h % 1000) / 1000 * 0.08) * 1000) / 1000, lng: Math.round((-9.19 + ((h >> 10) % 1000) / 1000 * 0.07) * 1000) / 1000 }; })(),
    };
  });
  const pmap = new Map(properties.map((p) => [p.id, p]));
  const units: Unit[] = d.units.map((u: any, i: number) => {
    const p = pmap.get(u.property_id)!;
    const n = u.id.split('_').pop();
    const title = u.kind === 'studio' ? `Studio ${n} · ${p.building_name}` : `Room ${n} · ${p.building_name}`;
    return {
      id: u.id, code: u.id, admin_fee: 150, property_id: u.property_id, kind: u.kind, slug: slugify(`${u.kind}-${u.id}`), title,
      description: '', capacity: u.capacity, size_m2: null, private_bathroom: u.kind === 'studio' ? true : null,
      balcony: null, bed_type: null, light_view: null, cycle: 'fortnightly', offers: null,
      photos: [], rent_type: 'fixed', base_rent: u.base_rent, rent_by_month: null, extra_per_tenant: u.capacity > 1 ? 100 : 0,
      deposit: null, min_stay_months: 1, available_from: u.available_from, blocks: u.blocks, property: p,
    } as Unit;
  });
  // demo only: three whole apartments, to preview the apartments pages without a database
  const demoApts = [
    { id: 'JII57_21F_A', street: 'Av. Dom João II', hood: 'Parque das Nações', rent: 2750, cap: 2, m2: 65, lat: 38.768, lng: -9.094, from: '2027-03-31' },
    { id: 'IGL12_A1E_A', street: 'Rua Madalena Iglésias', hood: 'Marvila', rent: 2200, cap: 2, m2: 58, lat: 38.748, lng: -9.101, from: null },
    { id: 'VIE26_4A_A', street: 'Rua Padre António Vieira', hood: 'Campolide', rent: 3500, cap: 6, m2: 120, lat: 38.733, lng: -9.163, from: null },
  ];
  for (const a of demoApts) {
    const p: Property = { id: a.id.replace(/_A$/, ''), name: a.street, address: a.street, neighbourhood: a.hood, building_slug: slugify(a.id), building_name: a.street, rooms_count: null, bathrooms_count: null, has_living_room: true, has_elevator: true, description: '', photos: [], lat: a.lat, lng: a.lng, address_public: a.street };
    units.push({ id: a.id, code: a.id, admin_fee: 0, property_id: p.id, kind: 'apartment', slug: slugify(`apartment-${a.id}`), title: `Apartment · ${a.hood}`, description: 'Bright apartment, fully furnished and equipped, ready to move in.', capacity: a.cap, size_m2: a.m2, private_bathroom: true, balcony: null, bed_type: null, light_view: null, cycle: 'daily', offers: null, photos: [], rent_type: 'fixed', base_rent: a.rent, rent_by_month: null, extra_per_tenant: 0, deposit: a.rent, min_stay_months: 1, bills_cap: 200, available_from: a.from, blocks: a.from ? [{ from: '2026-01-01', to: a.from }] : [], property: p } as Unit);
  }
  return { properties, units };
}

// ---------------- public API ----------------
// Only the columns the website uses (never vivin_raw: it is large and parsing it on every request
// costs more CPU time than Cloudflare's free plan allows).
const UNIT_COLS = 'id,code,property_id,kind,vivin_kind,slug,title_en,title_pt,vivin_title,description_en,description_pt,capacity,size_m2,private_bathroom,balcony,bed_type,light_view,cycle,stay_types,published,featured,photos,vivin_photos,rent_type,base_rent,rent_by_month,extra_per_tenant,deposit,admin_fee,min_stay_months,available_from,blocks,couples_allowed,bills_cap';
const PROP_COLS = 'id,code,name,address,neighbourhood,rooms_count,bathrooms_count,has_living_room,description_en,description_pt,vivin_description,photos,vivin_photos';

// Short in-memory cache per Worker instance: the catalogue changes at most every sync (30 min) or on a
// back-office edit, so pages reuse the same parsed list for a minute instead of rebuilding it every time.
let unitsCache: { at: number; units: Unit[] } | null = null;
const UNITS_TTL_MS = 60_000;
export function clearUnitsCache() { unitsCache = null; }

export async function listUnits(): Promise<Unit[]> {
  if (!hasDb()) return demoData().units;
  if (unitsCache && Date.now() - unitsCache.at < UNITS_TTL_MS) return unitsCache.units;
  const units = await loadUnits();
  unitsCache = { at: Date.now(), units };
  return units;
}

async function loadUnits(): Promise<Unit[]> {
  const { data, error } = await db()
    .from('units')
    .select(`${UNIT_COLS}, property:properties(${PROP_COLS}, building:buildings(*))`)
    .eq('published', true);
  if (error) throw error;
  const [geo, ov] = await Promise.all([
    getSetting<Record<string, { lat: number | null; lng: number | null }>>('geocode', {}),
    getSetting<Record<string, UnitOverride>>('unit_overrides', {}),
  ]);
  const main = (await getSetting<Record<string, string>>('main_photos', {})) ?? {};
  return (data ?? []).map((r: any) => {
    const u = mapUnitRow(r);
    applyOverride(u, ov?.[u.id]);
    u.photos = firstPhoto(u.photos, main[u.id]);
    if (u.property) u.property.photos = firstPhoto(u.property.photos, main[u.property_id]);
    const g = geo?.[u.property_id];
    if (u.property && g?.lat != null && g?.lng != null) {
      // never send the building's position to the browser: shift it up to ~120 m (stable per house)
      const f = fuzz(u.property_id);
      u.property.lat = Math.round((g.lat + f.dLat) * 10000) / 10000;
      u.property.lng = Math.round((g.lng + f.dLng) * 10000) / 10000;
    }
    if (u.property) u.property.address_public = publicStreet(u.property.address);
    return u;
  });
}

/** Units for the rooms website: rooms and studios (whole apartments have their own pages). */
export async function roomUnits(): Promise<Unit[]> {
  return (await listUnits()).filter((u) => u.kind !== 'apartment');
}
/** Units for the apartments pages: whole apartments and studios. */
export async function apartmentUnits(): Promise<Unit[]> {
  return (await listUnits()).filter((u) => u.kind === 'apartment' || u.kind === 'studio');
}

export async function getUnit(slug: string): Promise<Unit | null> {
  if (!hasDb()) return demoData().units.find((u) => u.slug === slug || u.id === slug) ?? null;
  const all = await listUnits();
  return all.find((u) => u.slug === slug || u.id === slug || u.code === slug) ?? null;
}

export async function getHome(slug: string): Promise<{ name: string; properties: Property[]; units: Unit[] } | null> {
  const all = await listUnits();
  const units = all.filter((u) => u.property?.building_slug === slug || u.property_id === slug);
  if (!units.length) return null;
  const props = [...new Map(units.map((u) => [u.property_id, u.property!])).values()];
  return { name: props[0].building_name ?? props[0].name, properties: props, units };
}

export async function pricingRules(): Promise<{ discounts: DiscountRule[]; adminFees: AdminFeeRule[] }> {
  if (!hasDb()) return { discounts: [{ stayType: 'ano-letivo', months: [7, 8], percent: 40, studentsOnly: true }], adminFees: [{ months: [9], amount: 250 }] };
  const [d, a] = await Promise.all([
    db().from('discount_rules').select('*').eq('active', true),
    db().from('admin_fee_rules').select('*'),
  ]);
  return {
    discounts: (d.data ?? []).map((r: any) => ({ stayType: ({ academic_year: 'ano-letivo', semester: 'flex' } as Record<string, string>)[r.stay_type] ?? r.stay_type, months: r.months, percent: Number(r.percent), studentsOnly: Boolean(r.students_only) })),
    adminFees: (a.data ?? []).map((r: any) => ({ months: r.months, amount: Number(r.amount) })),
  };
}

/** Address without floor or flat (e.g. "Rua X 12, 3º Esq, 1000-001 Lisboa, Portugal" → "Rua X 12, 1000-001 Lisboa"). */
export function publicAddress(a: string | null | undefined): string | null {
  if (!a) return null;
  const floor = /(\d+\s*[ºª°]|\br\/?c\b|\bcave\b|\besq|\bdt[oa]?\b|\bdireit|\bandar\b|\bpiso\b|\bfloor\b|\bapt|\bapartamento\b|\bfra[cç][aã]o\b|\bsala\b)/i;
  const parts = a.split(',').map((x) => x.replace(/\s+\d+\s*[ºª°].*$/, '').trim())
    .filter((x) => x && !floor.test(x) && !/^portugal$/i.test(x));
  return parts.join(', ') || null;
}

/** Street name and town only, no door number (e.g. "Rua Morais Soares 12, 3º Esq, 1900-341 Lisboa" → "Rua Morais Soares, Lisboa"). */
export function publicStreet(a: string | null | undefined): string | null {
  const parts = (publicAddress(a) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return null;
  const street = parts[0].replace(/\s+(n\.?º\s*)?\d+[a-z]?(\s*[-/]\s*\d+[a-z]?)?$/i, '').trim();
  const town = parts.slice(1).map((x) => x.replace(/^\d{4}-\d{3}\s*/, '').trim()).find((x) => x && !/^\d+[a-z]?$/i.test(x));
  return [street, town].filter(Boolean).join(', ') || null;
}

/** Stable offset of up to ~120 m for a house, so maps show the area but not the building. */
export function fuzz(id: string) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const ang = ((h % 3600) / 3600) * 2 * Math.PI, dist = 60 + ((h >>> 12) % 60); // 60–120 m
  return { dLat: (dist * Math.cos(ang)) / 111320, dLng: (dist * Math.sin(ang)) / (111320 * Math.cos((38.72 * Math.PI) / 180)) };
}

/** Puts the chosen main photo first (only if it is still one of the photos). */
function firstPhoto(list: string[] | null | undefined, chosen?: string): string[] {
  const l = list ?? [];
  return chosen && l.includes(chosen) ? [chosen, ...l.filter((x) => x !== chosen)] : l;
}

/** Manual values for fields the Vivin sync rewrites every 30 minutes (kept in settings.unit_overrides). */
export interface UnitOverride { private_bathroom?: boolean; size_m2?: number; couples_allowed?: boolean }
export const OVERRIDE_FIELDS = ['private_bathroom', 'size_m2', 'couples_allowed'] as const;
function applyOverride(u: Unit, o?: UnitOverride) {
  if (!o) return;
  for (const k of OVERRIDE_FIELDS) if (o[k] !== undefined && o[k] !== null) (u as any)[k] = o[k];
}
/** Main photo chosen in the back office for a unit or a house (null = Vivin's order). */
export async function setMainPhoto(id: string, url: string | null) {
  const cur = { ...((await getSetting<Record<string, string>>('main_photos', {})) ?? {}) };
  if (url) cur[id] = url; else delete cur[id];
  const { error } = await db().from('settings').upsert({ key: 'main_photos', value: cur });
  return error;
}

export async function saveOverrides(changes: Record<string, UnitOverride>) {
  const cur = await getSetting<Record<string, UnitOverride>>('unit_overrides', {});
  const next = { ...(cur ?? {}) };
  for (const [id, o] of Object.entries(changes)) next[id] = { ...(next[id] ?? {}), ...o };
  const { error } = await db().from('settings').upsert({ key: 'unit_overrides', value: next });
  return error;
}

const LEGACY = ['semester', 'academic_year', 'flex'];
/** Old values (semester/academic_year/flex) mean "accepts every offer"; new values are offer slugs. */
export function acceptedOffers(v: string[] | null | undefined): string[] | null {
  if (!v || v.every((x) => LEGACY.includes(x))) return null;
  return v.filter((x) => !LEGACY.includes(x) && x !== 'none');
}

export async function stayConfig(): Promise<{ tiers: StayTier[]; offers: StayOffer[] }> {
  const [tiers, offers] = await Promise.all([
    getSetting<StayTier[]>('stay_tiers', DEFAULT_TIERS),
    getSetting<StayOffer[]>('stay_offers', DEFAULT_OFFERS),
  ]);
  return { tiers: tiers?.length ? tiers : DEFAULT_TIERS, offers: Array.isArray(offers) ? offers : DEFAULT_OFFERS };
}

export async function getSetting<T = string>(key: string, fallback: T): Promise<T> {
  if (!hasDb()) return fallback;
  const { data } = await db().from('settings').select('value').eq('key', key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

export async function listFaqs(lang = 'en') {
  const fallback = lang === 'pt' ? DEFAULT_FAQS_PT : DEFAULT_FAQS;
  if (!hasDb()) return fallback;
  const { data } = await db().from('faqs').select('*').eq('lang', lang).order('position');
  return data?.length ? data : fallback;
}

/** "Double bedroom in Saldanha" → "Saldanha"; "… in Alameda, Lisbon" → "Alameda". */
export function neighbourhoodFrom(title?: string | null): string | null {
  if (!title) return null;
  const parts = title.split(/\s+in\s+/i);
  if (parts.length < 2) return null;
  let n = parts[parts.length - 1].split(',')[0];
  n = n.split(/\s+(close to|near|next to|perto)\s+/i)[0].trim();
  if (/^(lisbon|lisboa)$/i.test(n) || /\bapartment|bedroom|house\b/i.test(n)) return null;
  return n || null;
}

function mapUnitRow(r: any): Unit {
  const p = r.property ?? {};
  const b = p.building ?? null;
  const property: Property = {
    id: p.id,
    name: p.name,
    address: p.address,
    neighbourhood: b?.neighbourhood ?? p.neighbourhood ?? neighbourhoodFrom(r.vivin_title),
    building_slug: b?.slug ?? slugify(p.code ?? p.id),
    building_name: b?.name ?? p.name,
    rooms_count: p.rooms_count,
    bathrooms_count: p.bathrooms_count,
    has_living_room: p.has_living_room,
    has_elevator: b?.has_elevator ?? null,
    description: p.description_en ?? p.vivin_description ?? b?.description_en ?? '',
    description_pt: p.description_pt ?? b?.description_pt ?? null,
    photos: [...(b?.photos ?? []), ...((p.photos?.length ? p.photos : p.vivin_photos) ?? [])],
  };
  return {
    id: r.id, code: r.code ?? null, admin_fee: r.admin_fee == null ? null : Number(r.admin_fee), property_id: r.property_id, kind: r.kind ?? r.vivin_kind ?? 'room', slug: r.slug ?? slugify(`${r.title_en ?? r.vivin_title ?? 'room'}-${r.code ?? r.id}`),
    title: r.title_en ?? r.vivin_title ?? r.code ?? r.id, title_pt: r.title_pt ?? null, description: r.description_en ?? '', description_pt: r.description_pt ?? null, capacity: r.capacity ?? 1,
    size_m2: r.size_m2, private_bathroom: r.private_bathroom, balcony: r.balcony, bed_type: r.bed_type, couples_allowed: r.couples_allowed ?? null,
    light_view: r.light_view, cycle: r.cycle, offers: acceptedOffers(r.stay_types), featured: Boolean(r.featured),
    photos: (r.photos?.length ? r.photos : r.vivin_photos) ?? [], rent_type: r.rent_type, base_rent: Number(r.base_rent ?? 0),
    rent_by_month: r.rent_by_month, extra_per_tenant: r.extra_per_tenant, deposit: r.deposit,
    min_stay_months: Math.max(1, r.min_stay_months ?? 1), bills_cap: r.bills_cap == null ? null : Number(r.bills_cap), available_from: r.available_from, blocks: r.blocks ?? [], property,
  };
}

export const DEFAULT_FAQS = [
  { question: "What's included in the rent?", answer: 'Water, electricity and gas up to €40 per month, unlimited internet, weekly cleaning of the shared areas, building fees, and a set of bed linen and towels. Every room also has a desk and a chair. The €40 limit is there to make sure utilities are used responsibly.' },
  { question: 'What happens if bills go over €40?', answer: "If a house's water, electricity and gas go over the included amount, the extra is split equally between the rooms of the house (for studios, between the studios on the same floor). We share the bills with you so you can see exactly what was spent." },
  { question: 'Is there a deposit?', answer: "Yes, a deposit of one month's rent. It is returned at the end of your stay, after the room is checked and any outstanding amounts are settled." },
  { question: 'What is the admin fee?', answer: 'A one-off fee per booking that covers contract preparation and check-in. If you extend your contract, you will not pay it again.' },
  { question: 'Why are my contract dates different from my move-in dates?', answer: 'Contracts follow fixed periods (usually from the 1st or the 16th of the month). You can move in on any day, and you always see the exact contract dates and amounts before you send a request.' },
  { question: 'Can I visit before booking?', answer: 'Visits are possible on request. Send us a booking request or a message and we will do our best to arrange one.' },
  { question: 'What can I do in the tenant portal?', answer: 'Once your booking is confirmed, you get access to our tenant portal. There you can sign your contract, see your payment plan, pay your rent and ask for repairs or extras, all in one place.' },
  { question: 'Can I have overnight guests?', answer: 'Yes, as long as visits are occasional, stays are short and the other tenants are comfortable with it. If any of these is not met, we reserve the right to prohibit them or charge an additional fee.' },
  { question: 'Can I bring pets or children?', answer: 'No. Our homes do not accept pets or children.' },
  { question: 'Is there an age limit?', answer: 'The minimum age is 18. Most of our residents are between 18 and 35.' },
  { question: 'Does my room have a lock?', answer: 'Yes, every room has its own key.' },
  { question: 'Is the kitchen equipped?', answer: 'Yes, fully: appliances, dishes and cooking utensils.' },
  { question: 'How can I pay?', answer: 'By credit card or bank transfer.' },
  { question: 'What if I need to cancel?', answer: `The refund covers everything you have paid and depends on how long before check-in you cancel:

- More than 60 days before: full refund;
- Between 60 and 30 days before: 50% refund;
- Less than 30 days before: no refund.` },
  { question: 'Can we book as a group?', answer: 'Yes, subject to availability. Send us a message with how many of you there are and your dates, and we will look for rooms in the same home.' },
  { question: 'Can I leave earlier?', answer: 'Yes, after one third of your contract has passed, with 60 days of notice. The termination takes effect at the end of the calendar month, counted from your notice.' },
  { question: 'How do I check in?', answer: `Check-in usually takes place between 3:00 pm and 5:30 pm.

If you'd like to arrive earlier, we can allow early check-in on request, subject to the room or studio being available, at no extra cost.

For arrivals outside our working hours (weekdays, 9:30 am to 6:00 pm), we will always do our best to accommodate your request. However, if a member of our team or an external service provider needs to come over to handle check-in outside these hours, a check-in fee of €30 applies.

Please let us know your arrival day and estimated time as early as possible, so we can coordinate and organise your check-in in the best way.

Once we receive the deposit and the admin fee, you will get the instructions and information you need to check in.

### Required conditions for check-in

Check-in can only take place once all of the following conditions are met:

- All personal details and required documents have been submitted in the portal;
- The rental contract has been signed;
- All payments due up to the check-in date have been received.

### Payments and proof of payment

Bank transfers may take a few working days to show in our system.

If you make a payment close to your check-in date, we recommend using an instant bank transfer whenever possible, to avoid delays in confirming the payment.

If you choose a regular bank transfer and the payment is not yet showing in the tenant portal by the time you arrive, please send the proof of payment to reservations@porta85.com, so we can confirm it and avoid any delay to your check-in.` },
  { question: 'How do I check out?', answer: 'Leave the room clean and tidy (no need to wash the bed linen and towels), leave the keys on the desk inside the room, and take a short video showing the overall condition of the room before you leave.' },
  { question: 'Is it safe to book directly with Porta 85?', answer: 'Yes. Porta 85 is a Lisbon company (GLC85 Consulting, Unipessoal Lda). You only pay after we confirm your booking, through our tenant portal, and you sign a proper rental contract.' },
  { question: 'Is it cheaper to book here than on booking platforms?', answer: 'Yes. Here you pay no service fees: the price you see is the rent. On booking platforms, tenants usually pay an extra fee on top of the booking.' },
  { question: 'Do I need to create an account?', answer: 'No. Just send a request. Once your booking is confirmed, you get access to our tenant portal for your contract and payments.' },
];

export const DEFAULT_FAQS_PT = [
  { question: 'O que está incluído na renda?', answer: 'Água, luz e gás até €40 por mês, internet ilimitada, limpeza semanal das zonas comuns, condomínio e um conjunto de roupa de cama e toalhas. Todos os quartos têm também secretária e cadeira. O limite de €40 existe para garantir um uso responsável da água, luz e gás.' },
  { question: 'E se as despesas passarem dos €40?', answer: 'Se as despesas de água, luz e gás da casa ultrapassarem o valor incluído, o excedente é dividido por igual entre os quartos da casa (nos estúdios, entre os estúdios do mesmo piso). Partilhamos as faturas contigo para veres exatamente o que foi gasto.' },
  { question: 'Há caução?', answer: 'Sim, uma caução de um mês de renda. É devolvida no fim da estadia, depois de verificado o quarto e acertados eventuais valores em falta.' },
  { question: 'O que é a taxa administrativa?', answer: 'Um pagamento único por reserva, que cobre a preparação do contrato e o check-in. Se prolongares o contrato, não voltas a pagá-la.' },
  { question: 'Porque é que as datas do contrato são diferentes das datas de entrada?', answer: 'Os contratos seguem períodos fixos (normalmente a partir do dia 1 ou 16 do mês). Podes entrar em qualquer dia e vês sempre as datas exatas do contrato e os valores antes de enviares um pedido.' },
  { question: 'Posso visitar antes de reservar?', answer: 'As visitas são possíveis mediante pedido. Envia-nos um pedido de reserva ou uma mensagem e faremos o possível por combinar.' },
  { question: 'O que posso fazer no portal do inquilino?', answer: 'Depois de confirmada a reserva, recebes acesso ao nosso portal de inquilinos. Lá assinas o contrato, vês o teu plano de pagamentos, pagas a renda e pedes reparações ou extras, tudo no mesmo sítio.' },
  { question: 'Posso receber visitas a dormir?', answer: 'Sim, desde que as visitas sejam ocasionais, as estadias curtas e os outros inquilinos estejam confortáveis com isso. Se alguma destas condições não se verificar, reservamo-nos o direito de as proibir ou de cobrar uma taxa adicional.' },
  { question: 'Posso levar animais ou crianças?', answer: 'Não. As nossas casas não aceitam animais nem crianças.' },
  { question: 'Há limite de idade?', answer: 'A idade mínima é de 18 anos. A maioria dos nossos residentes tem entre 18 e 35 anos.' },
  { question: 'O quarto tem fechadura?', answer: 'Sim, cada quarto tem a sua própria chave.' },
  { question: 'A cozinha é equipada?', answer: 'Sim, com tudo: eletrodomésticos, loiça e utensílios de cozinha.' },
  { question: 'Como posso pagar?', answer: 'Por cartão de crédito ou transferência bancária.' },
  { question: 'E se tiver de cancelar a reserva?', answer: `O reembolso é sobre todos os valores pagos e depende de quanto tempo falta para o check-in:

- Mais de 60 dias antes: reembolso total;
- Entre 60 e 30 dias antes: reembolso de 50%;
- Menos de 30 dias antes: sem reembolso.` },
  { question: 'Podemos reservar em grupo?', answer: 'Sim, mediante a disponibilidade. Envia-nos uma mensagem com quantas pessoas são e as datas, e procuramos quartos na mesma casa.' },
  { question: 'Posso sair mais cedo?', answer: 'Sim, depois de passado um terço do contrato, com 60 dias de pré-aviso. A denúncia do contrato produz efeitos no final do mês de calendário a contar da comunicação.' },
  { question: 'Como faço o check-in?', answer: `O horário habitual de check-in é entre as 15h00 e as 17h30.

Caso pretendas chegar mais cedo, podemos, mediante pedido e sujeito à disponibilidade do quarto ou estúdio, permitir o check-in antecipado, sem qualquer custo adicional.

Para chegadas fora do nosso horário de funcionamento (dias úteis, das 9h30 às 18h00), faremos sempre o possível para acomodar o teu pedido. No entanto, caso seja necessária a deslocação de um membro da nossa equipa ou de um prestador de serviços externo para assegurar o check-in fora deste horário, será aplicada uma taxa de check-in de €30.

Pedimos que nos informes, com a maior antecedência possível, do dia e horário estimado da tua chegada, para podermos coordenar e organizar o check-in da melhor forma.

Após a receção da caução e da taxa administrativa, receberás as instruções e informações necessárias para efetuar o check-in.

### Condições obrigatórias para realizar o check-in

O check-in só poderá ser realizado quando estiverem reunidas todas as seguintes condições:

- Todos os dados pessoais e documentos obrigatórios tiverem sido submetidos no portal;
- O contrato de arrendamento estiver devidamente assinado;
- Todos os pagamentos devidos até à data do check-in tiverem sido recebidos.

### Pagamentos e comprovativos

As transferências bancárias podem demorar alguns dias úteis a ficar refletidas no nosso sistema.

Caso efetues um pagamento próximo da data de check-in, recomendamos, sempre que possível, a utilização de uma transferência bancária imediata, para evitar atrasos na confirmação do pagamento.

Se optares por uma transferência bancária normal e o pagamento ainda não estiver refletido no portal do inquilino à data da tua chegada, pedimos que envies o respetivo comprovativo para reservations@porta85.com, de forma a podermos confirmar o pagamento e evitar eventuais atrasos no check-in.` },
  { question: 'Como faço o check-out?', answer: 'Deixa o quarto limpo e arrumado (não é preciso lavar a roupa de cama nem as toalhas), deixa as chaves em cima da secretária dentro do quarto e grava um vídeo curto a mostrar o estado geral do quarto antes de saíres.' },
  { question: 'É seguro reservar diretamente com a Porta 85?', answer: 'Sim. A Porta 85 é uma empresa de Lisboa (GLC85 Consulting, Unipessoal Lda). Só pagas depois de confirmarmos a reserva, através do nosso portal de inquilinos, e assinas um contrato de arrendamento.' },
  { question: 'É mais barato reservar aqui do que nas plataformas?', answer: 'Sim. Aqui não pagas taxas de serviço: o preço que vês é o preço da renda. Nas plataformas de reservas, o inquilino costuma pagar uma taxa extra sobre a reserva.' },
  { question: 'Preciso de criar conta?', answer: 'Não. Basta enviares um pedido. Depois de confirmada a reserva, recebes acesso ao nosso portal de inquilinos para o contrato e os pagamentos.' },
];
