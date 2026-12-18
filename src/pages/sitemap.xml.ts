// Sitemap for search engines: main pages, every published room and every house, in English and Portuguese.
import type { APIRoute } from 'astro';
import { listUnits } from '../lib/data';

export const GET: APIRoute = async ({ url }) => {
  const o = url.origin;
  const units = await listUnits();
  const pages: [string, string][] = [['/', '/pt'], ['/rooms', '/pt/rooms'], ['/how-it-works', '/pt/how-it-works'], ['/contact', '/pt/contact'], ['/owners', '/pt/proprietarios']];
  const rooms = units.filter((u) => u.kind !== 'apartment');
  for (const u of rooms) pages.push([`/rooms/${u.slug}`, `/pt/rooms/${u.slug}`]);
  pages.push(['/apartments', '/pt/apartamentos']);
  for (const u of units.filter((x) => x.kind === 'apartment' || x.kind === 'studio')) pages.push([`/apartments/${u.slug}`, `/pt/apartamentos/${u.slug}`]);
  for (const slug of new Set(rooms.map((u) => u.property?.building_slug).filter(Boolean))) pages.push([`/homes/${slug}`, `/pt/homes/${slug}`]);
  const esc = (s: string) => s.replace(/&/g, '&amp;');
  const entry = (loc: string, en: string, pt: string) => `<url><loc>${esc(o + loc)}</loc><xhtml:link rel="alternate" hreflang="en" href="${esc(o + en)}"/><xhtml:link rel="alternate" hreflang="pt-PT" href="${esc(o + pt)}"/></url>`;
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.flatMap(([en, pt]) => [entry(en, en, pt), entry(pt, en, pt)]).join('\n')}\n</urlset>`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
};
