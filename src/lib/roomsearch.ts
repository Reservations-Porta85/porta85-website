// Search of the rooms page, shared by the page and by the map data endpoint (/api/map).
import { roomUnits, listUnits, stayConfig, todayISO, pricingRules } from './data';
import { nextOffer } from './pricing';
import { search, fmtDate, eur } from './search';
import { groupByHouse, houseName, roomNumber, type HouseGroup } from './houses';
import { t, lp, locale, ptTitle, type Lang } from './i18n';

export async function runSearch(sp: URLSearchParams) {
  const [cfg, rules] = await Promise.all([stayConfig(), pricingRules()]);
  const today = todayISO();
  const asked = cfg.offers.find((o) => o.active && o.slug === sp.get('offer'));
  const od = asked ? nextOffer(asked, today) : null;
  // the offer stays selected only while the dates are the offer's dates
  const offer = asked && (!sp.get('in') || (sp.get('in') === od!.start && sp.get('out') === od!.end)) ? asked : undefined;
  const q = {
    checkIn: sp.get('in') || od?.start || undefined,
    checkOut: sp.get('out') || od?.end || undefined,
    maxBudget: sp.get('max') ? Number(sp.get('max')) : undefined,
    minBudget: sp.get('min') ? Number(sp.get('min')) : undefined,
    kind: sp.get('kind') || undefined,
    bathroom: sp.get('bath') === '1',
    pricing: { discounts: rules.discounts, tiers: cfg.tiers, offers: cfg.offers },
  };
  const nbs = sp.getAll('nb').filter(Boolean);
  const sort = ['price_asc', 'price_desc'].includes(sp.get('sort') ?? '') ? sp.get('sort')! : '';
  const view = sp.get('view') === 'houses' ? 'houses' : 'rooms';
  // show results in pages (less to render and download); "Mostrar mais" adds the next page
  const PAGE = view === 'houses' ? 12 : 24;
  const shown = Math.min(400, Math.max(PAGE, Number(sp.get('n')) || PAGE));
  const validDates = q.checkIn && q.checkOut && q.checkOut > q.checkIn;
  const allUnits = await roomUnits();
  // neighbourhoods that have published rooms, for the filter
  const nbCount = new Map<string, number>();
  for (const u of allUnits) { const n = u.property?.neighbourhood; if (n) nbCount.set(n, (nbCount.get(n) ?? 0) + 1); }
  const nbOptions = [...nbCount.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([n, c]) => ({ value: n, label: n === 'Lisbon' ? 'Lisboa' : n, count: c }));
  const units = allUnits
    .filter((u) => !offer || !u.offers || u.offers.includes(offer.slug))
    .filter((u) => !nbs.length || nbs.includes(u.property?.neighbourhood ?? ''));
  const found = search(units, q);
  // sorting applies to each section on its own
  const order = (rs: typeof found.exact) => (sort === 'price_asc' ? [...rs].sort((a, b) => a.price - b.price) : sort === 'price_desc' ? [...rs].sort((a, b) => b.price - a.price) : rs);
  const exact = order(found.exact), near = order(found.near);
  const houses = groupByHouse(exact);
  const housesNear = groupByHouse(near);
  const keep = new URLSearchParams();
  if (validDates) { keep.set('in', q.checkIn!); keep.set('out', q.checkOut!); }
  const qs = keep.toString() ? `?${keep}` : '';
  return { cfg, today, offer, q, nbs, sort, view, PAGE, shown, validDates, allUnits, nbOptions, exact, near, houses, housesNear, qs };
}

export interface MapPoint { lat: number; lng: number; label?: string; title?: string; html?: string }

/** One pin per house: lowest price as label; popup card with the house, first move-in, price from and its rooms. */
export function mapPoints(houses: HouseGroup[], lang: Lang, qs: string, today: string): MapPoint[] {
  const loc = locale(lang);
  const money = (n: number) => eur(n, lang);
  // one pin per house: lowest price as label; popup with the house, first move-in, price from and its rooms
  const esc = (x: unknown) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
  const dfmt = (d: string | null) => (d && d > today ? fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' }, loc) : null);
  return houses.filter((g) => g.property.lat != null && g.property.lng != null).map((g) => {
    const p = g.property;
    const name = houseName(lang, p, g.units);
    const href = lp(lang, `/homes/${g.slug}`) + qs;
    const photo = p.photos?.[0] ?? g.units.find((u) => u.photos?.length)?.photos[0];
    const studios = g.units.every((u) => u.kind === 'studio');
    const first = dfmt(g.firstMoveIn);
    const rooms = [...g.results].sort((a, b) => (roomNumber(a.unit.code) ?? 999) - (roomNumber(b.unit.code) ?? 999)).map((r) => {
      const n = roomNumber(r.unit.code);
      const label = n != null ? `<strong>${esc(t(lang, r.unit.kind === 'studio' ? 'studio_n' : 'room_n', { n }))}</strong> · ` : '';
      const d = dfmt(r.moveIn);
      const rq = r.near && r.moveIn ? qs.replace(/in=[^&]*/, `in=${r.moveIn}`) : qs;
      return `<li><a href="${lp(lang, '/rooms/' + r.unit.slug)}${rq}">${label}${esc(lang === 'pt' ? (r.unit.title_pt || ptTitle(r.unit.title)) : r.unit.title)}</a><span>${esc(d ? t(lang, 'avail_from_long', { d }) : t(lang, 'avail_now'))} · ${esc(t(lang, r.priceIsFrom ? 'price_from_short' : 'price_avg_short', { p: money(r.price) }))}</span></li>`;
    }).join('');
    const html = `<div class="mc">
      <a class="mc-img" href="${href}"${photo ? ` style="background-image:url('${esc(photo)}')"` : ''}><span>${esc(t(lang, studios ? 'house_studios_n' : 'house_rooms_n', { n: g.results.length }))}</span></a>
      <div class="mc-body">
        <a class="mc-title" href="${href}">${esc(name)}</a>
        <div class="mc-nb">${esc(p.neighbourhood ?? 'Lisboa')}</div>
        <div class="mc-sum">${esc(first ? t(lang, 'house_avail_from', { d: first }) : t(lang, 'avail_now'))}<br>${esc(t(lang, 'house_price_from', { p: money(g.minPrice) }))}</div>
        <details class="mc-rooms"><summary>${esc(t(lang, studios ? 'house_see_studios' : 'house_see_rooms', { n: g.results.length }))}<svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><ul>${rooms}</ul></details>
        <a class="mc-btn" href="${href}">${esc(t(lang, 'house_see'))} →</a>
      </div></div>`;
    return { lat: p.lat!, lng: p.lng!, label: money(g.minPrice), title: name, html };
  });
}
