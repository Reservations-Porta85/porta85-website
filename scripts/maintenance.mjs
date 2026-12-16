// One-off data fixes, run by the "Maintenance" workflow. Idempotent.
import { createClient } from '@supabase/supabase-js';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
// 1) Before migration 002 every unit got kind='room' by default; clear it so the Vivin kind (room/studio/apartment) applies.
const { data: units } = await db.from('units').select('id,kind,vivin_kind,published');
const wrong = units.filter((u) => u.kind === 'room' && u.vivin_kind && u.vivin_kind !== 'room');
const reset = units.filter((u) => u.kind === 'room').map((u) => u.id);
if (reset.length) await db.from('units').update({ kind: null }).in('id', reset);
// 2) Apartments stay hidden in phase 1.
const apts = units.filter((u) => u.vivin_kind === 'apartment' && u.published).map((u) => u.id);
if (apts.length) await db.from('units').update({ published: false }).in('id', apts);
console.log(`kind reset: ${reset.length} (of which non-room in Vivin: ${wrong.length}); apartments hidden: ${apts.length}`);
const { data: after } = await db.from('units').select('kind,vivin_kind,published');
const c = {}; for (const u of after) { const k = `${u.kind ?? u.vivin_kind}|${u.published ? 'pub' : 'hidden'}`; c[k] = (c[k] || 0) + 1; }
console.log(JSON.stringify(c));
