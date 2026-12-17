// Houses (Vivin properties, or buildings when set): display names and grouping of search results.
import type { Property, Unit } from './data';
import type { Result } from './search';
import { t, type Lang } from './i18n';

/** Readable house name built from the data, e.g. "Apartamento com 6 quartos em Arroios" / "Studios in Olaias". */
export function houseName(lang: Lang, p: Property | null | undefined, units: Unit[] = []): string {
  if (!p) return 'Porta 85';
  const raw = p.neighbourhood ?? 'Lisboa';
  const nb = lang === 'pt' && raw === 'Lisbon' ? 'Lisboa' : raw;
  const studios = units.length > 0 && units.every((u) => u.kind === 'studio');
  if (studios) return lang === 'pt' ? `Estúdios em ${nb}` : `Studios in ${nb === 'Lisboa' ? 'Lisbon' : nb}`;
  const n = Number(p.rooms_count) || units.length;
  if (lang === 'pt') return n > 1 ? `Apartamento com ${n} quartos em ${nb}` : `Apartamento em ${nb}`;
  return n > 1 ? `${n}-bedroom apartment in ${nb === 'Lisboa' ? 'Lisbon' : nb}` : `Apartment in ${nb === 'Lisboa' ? 'Lisbon' : nb}`;
}

export interface HouseGroup { slug: string; property: Property; results: Result[]; units: Unit[]; minPrice: number; firstMoveIn: string | null }

/** Groups search results by house (keeps the order of the first room of each house). */
export function groupByHouse(results: Result[]): HouseGroup[] {
  const map = new Map<string, HouseGroup>();
  for (const r of results) {
    const p = r.unit.property; if (!p) continue;
    const slug = p.building_slug ?? r.unit.property_id;
    const g = map.get(slug) ?? { slug, property: p, results: [], units: [], minPrice: Infinity, firstMoveIn: null };
    g.results.push(r); g.units.push(r.unit);
    g.minPrice = Math.min(g.minPrice, r.price);
    if (r.moveIn && (!g.firstMoveIn || r.moveIn < g.firstMoveIn)) g.firstMoveIn = r.moveIn;
    map.set(slug, g);
  }
  return [...map.values()];
}

export const houseLabel = (lang: Lang) => t(lang, 'house');

/** Room number from the Vivin code: the last part after "_" (LCV2_6D_1 → 1). Null if it isn't a number. */
export function roomNumber(code: string | null | undefined): number | null {
  const m = String(code ?? '').match(/_(\d+)$/);
  return m ? Number(m[1]) : null;
}
