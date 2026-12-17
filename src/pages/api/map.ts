// Map data for the rooms page, loaded only when someone opens the map (keeps the page light).
import type { APIRoute } from 'astro';
import { runSearch, mapPoints } from '../../lib/roomsearch';

export const GET: APIRoute = async ({ url }) => {
  const lang = url.searchParams.get('lang') === 'pt' ? 'pt' : 'en';
  const { houses, qs, today } = await runSearch(url.searchParams);
  const points = mapPoints(houses, lang, qs, today).filter((p) => p.lat != null && p.lng != null);
  return new Response(JSON.stringify(points), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
};
