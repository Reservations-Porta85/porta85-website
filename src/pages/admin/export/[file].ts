// Content export for review: /admin/export/units.csv and /admin/export/properties.csv
// Same columns as the import, plus the current Vivin text for reference. Edit and re-import in "Importar conteúdos".
import type { APIRoute } from 'astro';
import { db } from '../../../lib/data';

const cell = (v: unknown) => {
  const s = v == null ? '' : typeof v === 'boolean' ? (v ? 'sim' : 'não') : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (head: string[], rows: unknown[][]) => '﻿' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');

export const GET: APIRoute = async ({ params }) => {
  let body = '';
  if (params.file === 'units.csv') {
    const { data } = await db().from('units')
      .select('id,code,kind,vivin_kind,published,vivin_title,title_en,title_pt,description_en,description_pt,size_m2,private_bathroom,balcony,bed_type,light_view,capacity,couples_allowed,base_rent,property:properties(code,name)')
      .order('code');
    body = csv(
      ['id', 'house', 'kind', 'publish', 'vivin_title', 'title', 'title_pt', 'description', 'description_pt', 'size_m2', 'private_bathroom', 'balcony', 'bed', 'light_view', 'capacity', 'couples', 'rent'],
      (data ?? []).map((u: any) => [u.code ?? u.id, u.property?.code ?? u.property?.name, u.kind ?? u.vivin_kind, u.published, u.vivin_title, u.title_en, u.title_pt, u.description_en, u.description_pt, u.size_m2, u.private_bathroom, u.balcony, u.bed_type, u.light_view, u.capacity, u.couples_allowed, u.base_rent]),
    );
  } else if (params.file === 'properties.csv') {
    const { data } = await db().from('properties').select('id,code,name,address,neighbourhood,rooms_count,bathrooms_count,has_living_room,vivin_description,description_en,description_pt').order('code');
    body = csv(
      ['id', 'name', 'address', 'neighbourhood', 'rooms', 'bathrooms', 'living_room', 'vivin_description', 'description', 'description_pt'],
      (data ?? []).map((p: any) => [p.code ?? p.id, p.name, p.address, p.neighbourhood, p.rooms_count, p.bathrooms_count, p.has_living_room, p.vivin_description, p.description_en, p.description_pt]),
    );
  } else return new Response('Not found', { status: 404 });
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="porta85-${params.file}"` } });
};
