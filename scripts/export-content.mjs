// Dumps the website content of all houses and units (no prices, no tenants) to content-export.json,
// used to build the review spreadsheet.
import { createClient } from '@supabase/supabase-js';
import { writeFileSync } from 'node:fs';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));
const { data: units, error: e1 } = await db.from('units')
  .select('id,code,property_id,kind,vivin_kind,published,featured,slug,title_en,title_pt,vivin_title,description_en,description_pt,size_m2,private_bathroom,balcony,bed_type,light_view,capacity,couples_allowed,stay_types,vivin_raw').order('code');
if (e1) throw e1;
const { data: props, error: e2 } = await db.from('properties')
  .select('id,code,name,address,neighbourhood,rooms_count,bathrooms_count,has_living_room,description_en,description_pt,vivin_description').order('code');
if (e2) throw e2;
const { data: ov } = await db.from('settings').select('value').eq('key', 'unit_overrides').maybeSingle();
const out = {
  units: units.map((u) => {
    const raw = u.vivin_raw ?? {};
    const { vivin_raw, ...rest } = u;
    // keep only descriptive Vivin fields (no pricing, no tenants)
    return { ...rest, vivin: pick(raw.room ?? raw, ['name', 'description', 'type', 'area', 'ensuite', 'maxOccupants', 'couplesAllowed', 'bedType', 'beds', 'amenities', 'features', 'floor', 'balcony', 'window']) };
  }),
  properties: props,
  overrides: ov?.value ?? {},
};
writeFileSync('content-export.json', JSON.stringify(out, null, 1));
console.log(`exported ${out.units.length} units, ${out.properties.length} properties`);
console.log('vivin unit keys sample:', Object.keys((units[0]?.vivin_raw?.room ?? units[0]?.vivin_raw) ?? {}).join(', '));
