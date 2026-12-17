// Back office "Vivin · Sync": what the website changed on top of Vivin, how to put Vivin's data back,
// and the list of differences between the website and Vivin.
import { db, getSetting, type UnitOverride } from './data';
import { ENV } from './env';

type Row = Record<string, any>;
export interface Area { key: string; group: 'Quartos' | 'Casas'; label: string; note: string; vivin: boolean; count: number }
interface Backup { area: string; label: string; at: string; table: 'units' | 'properties' | 'overrides' | 'geocode' | 'main'; field?: string; values: Record<string, any> }

const UNIT_COLS = 'id,code,property_id,kind,vivin_kind,title_en,title_pt,vivin_title,description_en,description_pt,photos,vivin_photos,private_bathroom,size_m2,couples_allowed';
const PROP_COLS = 'id,code,name,neighbourhood,description_en,description_pt,vivin_description,photos,vivin_photos';

async function load() {
  const [{ data: units }, { data: props }, ov, geo] = await Promise.all([
    db().from('units').select(UNIT_COLS).order('code'),
    db().from('properties').select(PROP_COLS).order('code'),
    getSetting<Record<string, UnitOverride>>('unit_overrides', {}),
    getSetting<Record<string, any>>('geocode', {}),
  ]);
  return { units: (units ?? []) as Row[], props: (props ?? []) as Row[], ov: ov ?? {}, geo: geo ?? {} };
}

const has = (v: any) => v != null && v !== '' && !(Array.isArray(v) && v.length === 0);

/** Column-based areas: field on units/properties that overrides Vivin (or is site-only). */
const COLUMN_AREAS = [
  { key: 'u_title', group: 'Quartos', table: 'units', field: 'title_en', clear: null, vivin: true, label: 'Título (EN)', note: 'Vazio = título do Vivin.' },
  { key: 'u_title_pt', group: 'Quartos', table: 'units', field: 'title_pt', clear: null, vivin: false, label: 'Título (PT)', note: 'Só existe no site. Vazio = tradução automática do título EN.' },
  { key: 'u_desc', group: 'Quartos', table: 'units', field: 'description_en', clear: null, vivin: false, label: 'Descrição do quarto (EN)', note: 'O Vivin não envia descrição por quarto. Vazio = sem descrição.' },
  { key: 'u_desc_pt', group: 'Quartos', table: 'units', field: 'description_pt', clear: null, vivin: false, label: 'Descrição do quarto (PT)', note: 'Só existe no site.' },
  { key: 'u_kind', group: 'Quartos', table: 'units', field: 'kind', clear: null, vivin: true, label: 'Tipo (quarto / estúdio / apartamento)', note: 'Vazio = tipo calculado a partir do Vivin.' },
  { key: 'u_photos', group: 'Quartos', table: 'units', field: 'photos', clear: [], vivin: true, label: 'Fotos dos quartos', note: 'Vazio = fotos do Vivin.' },
  { key: 'p_desc', group: 'Casas', table: 'properties', field: 'description_en', clear: null, vivin: true, label: 'Descrição da casa (EN)', note: 'Vazio = descrição do Vivin.' },
  { key: 'p_desc_pt', group: 'Casas', table: 'properties', field: 'description_pt', clear: null, vivin: false, label: 'Descrição da casa (PT)', note: 'Só existe no site.' },
  { key: 'p_photos', group: 'Casas', table: 'properties', field: 'photos', clear: [], vivin: true, label: 'Fotos das zonas comuns', note: 'Vazio = fotos do Vivin.' },
  { key: 'p_nb', group: 'Casas', table: 'properties', field: 'neighbourhood', clear: null, vivin: false, label: 'Bairro', note: 'O Vivin não tem bairro. Vazio = tirado do título do Vivin.' },
] as const;
const OVERRIDE_AREAS = [
  { key: 'o_bath', field: 'private_bathroom', label: 'Casa de banho privada' },
  { key: 'o_size', field: 'size_m2', label: 'Área (m²)' },
  { key: 'o_couples', field: 'couples_allowed', label: 'Aceita casais' },
] as const;

export async function areas(): Promise<Area[]> {
  const { units, props, ov, geo } = await load();
  const out: Area[] = [];
  for (const a of COLUMN_AREAS) {
    const rows = a.table === 'units' ? units : props;
    out.push({ key: a.key, group: a.group, label: a.label, note: a.note, vivin: a.vivin, count: rows.filter((r) => has(r[a.field])).length });
  }
  for (const a of OVERRIDE_AREAS) {
    out.splice(out.findIndex((x) => x.key === 'p_desc'), 0, {
      key: a.key, group: 'Quartos', label: a.label, note: 'Valor posto no site em vez do que vem do Vivin.', vivin: true,
      count: Object.values(ov).filter((o) => o && (o as any)[a.field] !== undefined).length,
    });
  }
  const main = (await getSetting<Record<string, string>>('main_photos', {})) ?? {};
  const unitIds = new Set(units.map((u) => u.id));
  out.splice(out.findIndex((x) => x.key === 'p_desc'), 0, { key: 'm_unit', group: 'Quartos', label: 'Foto principal escolhida no site', note: 'Vazio = a 1.ª foto do Vivin.', vivin: true, count: Object.keys(main).filter((id) => unitIds.has(id)).length });
  out.push({ key: 'm_prop', group: 'Casas', label: 'Foto principal da casa escolhida no site', note: 'Vazio = a 1.ª foto do Vivin.', vivin: true, count: Object.keys(main).filter((id) => !unitIds.has(id)).length });
  out.push({ key: 'g_manual', group: 'Casas', label: 'Posição no mapa (definida à mão)', note: 'Ao repor, volta a ser calculada pela morada do Vivin na próxima sincronização.', vivin: true,
    count: Object.values(geo).filter((g: any) => g?.manual).length });
  return out;
}

/** Puts Vivin's data back for one area, keeping a backup so it can be undone once. */
export async function restore(key: string): Promise<{ count: number; error?: string }> {
  const { units, props, ov, geo } = await load();
  let backup: Backup | null = null;
  const col = COLUMN_AREAS.find((a) => a.key === key);
  const oa = OVERRIDE_AREAS.find((a) => a.key === key);
  if (col) {
    const rows = (col.table === 'units' ? units : props).filter((r) => has(r[col.field]));
    if (!rows.length) return { count: 0 };
    backup = { area: key, label: col.label, at: new Date().toISOString(), table: col.table, field: col.field, values: Object.fromEntries(rows.map((r) => [r.id, r[col.field]])) };
    const { error } = await db().from(col.table).update({ [col.field]: col.clear }).in('id', rows.map((r) => r.id));
    if (error) return { count: 0, error: error.message };
  } else if (oa) {
    const ids = Object.keys(ov).filter((id) => (ov as any)[id]?.[oa.field] !== undefined);
    if (!ids.length) return { count: 0 };
    backup = { area: key, label: oa.label, at: new Date().toISOString(), table: 'overrides', field: oa.field, values: Object.fromEntries(ids.map((id) => [id, (ov as any)[id][oa.field]])) };
    const next: any = { ...ov };
    for (const id of ids) { next[id] = { ...next[id] }; delete next[id][oa.field]; }
    const { error } = await db().from('settings').upsert({ key: 'unit_overrides', value: next });
    if (error) return { count: 0, error: error.message };
  } else if (key === 'm_unit' || key === 'm_prop') {
    const main = { ...((await getSetting<Record<string, string>>('main_photos', {})) ?? {}) };
    const unitIds = new Set(units.map((u) => u.id));
    const ids = Object.keys(main).filter((id) => (key === 'm_unit') === unitIds.has(id));
    if (!ids.length) return { count: 0 };
    backup = { area: key, label: key === 'm_unit' ? 'Foto principal (quartos)' : 'Foto principal (casas)', at: new Date().toISOString(), table: 'main', values: Object.fromEntries(ids.map((id) => [id, main[id]])) };
    for (const id of ids) delete main[id];
    const { error } = await db().from('settings').upsert({ key: 'main_photos', value: main });
    if (error) return { count: 0, error: error.message };
  } else if (key === 'g_manual') {
    const ids = Object.keys(geo).filter((id) => geo[id]?.manual);
    if (!ids.length) return { count: 0 };
    backup = { area: key, label: 'Posição no mapa', at: new Date().toISOString(), table: 'geocode', values: Object.fromEntries(ids.map((id) => [id, geo[id]])) };
    const next = { ...geo }; for (const id of ids) delete next[id];
    const { error } = await db().from('settings').upsert({ key: 'geocode', value: next });
    if (error) return { count: 0, error: error.message };
  } else return { count: 0, error: 'Área desconhecida' };
  await db().from('settings').upsert({ key: 'vivin_restore_backup', value: backup });
  return { count: Object.keys(backup!.values).length };
}

export async function lastBackup() { return getSetting<Backup | null>('vivin_restore_backup', null); }

/** Undoes the last restore (puts the website's values back). */
export async function undoRestore(): Promise<{ count: number; error?: string }> {
  const b = await lastBackup();
  if (!b) return { count: 0 };
  const ids = Object.keys(b.values);
  if (b.table === 'units' || b.table === 'properties') {
    for (const id of ids) {
      const { error } = await db().from(b.table).update({ [b.field!]: b.values[id] }).eq('id', id);
      if (error) return { count: 0, error: error.message };
    }
  } else if (b.table === 'overrides') {
    const ov: any = { ...((await getSetting<Record<string, UnitOverride>>('unit_overrides', {})) ?? {}) };
    for (const id of ids) ov[id] = { ...(ov[id] ?? {}), [b.field!]: b.values[id] };
    await db().from('settings').upsert({ key: 'unit_overrides', value: ov });
  } else if (b.table === 'main') {
    const main: any = { ...((await getSetting<Record<string, string>>('main_photos', {})) ?? {}), ...b.values };
    await db().from('settings').upsert({ key: 'main_photos', value: main });
  } else {
    const geo: any = { ...((await getSetting<Record<string, any>>('geocode', {})) ?? {}), ...b.values };
    await db().from('settings').upsert({ key: 'geocode', value: geo });
  }
  await db().from('settings').delete().eq('key', 'vivin_restore_backup');
  return { count: ids.length };
}

export interface DiffRow { code: string; house: string; field: string; site: string; vivin: string }
const show = (v: any) => (v === true ? 'Sim' : v === false ? 'Não' : v == null || v === '' ? '—' : String(v));
const KIND: Record<string, string> = { room: 'Quarto', studio: 'Estúdio', apartment: 'Apartamento' };

/** Everything where the website shows something different from Vivin (to fix in Vivin). */
export async function differences(): Promise<DiffRow[]> {
  const { units, props, ov } = await load();
  const house = new Map(props.map((p) => [p.id, p.code ?? p.name]));
  const rows: DiffRow[] = [];
  for (const u of units) {
    const base = { code: u.code ?? u.id, house: house.get(u.property_id) ?? '' };
    if (has(u.title_en) && u.title_en !== u.vivin_title) rows.push({ ...base, field: 'Título', site: u.title_en, vivin: show(u.vivin_title) });
    if (has(u.kind) && u.kind !== u.vivin_kind) rows.push({ ...base, field: 'Tipo', site: KIND[u.kind] ?? u.kind, vivin: KIND[u.vivin_kind] ?? show(u.vivin_kind) });
    const o: any = (ov as any)[u.id] ?? {};
    if (o.private_bathroom !== undefined && o.private_bathroom !== u.private_bathroom) rows.push({ ...base, field: 'Casa de banho privada', site: show(o.private_bathroom), vivin: show(u.private_bathroom) });
    if (o.size_m2 !== undefined && Number(o.size_m2) !== Number(u.size_m2)) rows.push({ ...base, field: 'Área (m²)', site: show(o.size_m2), vivin: show(u.size_m2) });
    if (o.couples_allowed !== undefined && o.couples_allowed !== u.couples_allowed) rows.push({ ...base, field: 'Aceita casais', site: show(o.couples_allowed), vivin: show(u.couples_allowed) });
    if (has(u.photos)) rows.push({ ...base, field: 'Fotos', site: `${u.photos.length} fotos próprias do site`, vivin: `${(u.vivin_photos ?? []).length} fotos` });
  }
  for (const p of props) {
    const base = { code: p.code ?? p.id, house: p.code ?? p.name };
    if (has(p.description_en) && p.description_en.trim() !== (p.vivin_description ?? '').trim()) rows.push({ ...base, field: 'Descrição da casa', site: p.description_en, vivin: show(p.vivin_description) });
    if (has(p.photos)) rows.push({ ...base, field: 'Fotos da casa', site: `${p.photos.length} fotos próprias do site`, vivin: `${(p.vivin_photos ?? []).length} fotos` });
  }
  return rows;
}

export async function differencesXlsx(): Promise<Uint8Array> {
  const XLSX = await import('xlsx');
  const rows = await differences();
  const aoa = [['Código', 'Casa', 'Campo', 'No site (correto)', 'No Vivin (a corrigir)', 'Feito no Vivin?'], ...rows.map((r) => [r.code, r.house, r.field, r.site, r.vivin, ''])];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 14 }, { wch: 12 }, { wch: 22 }, { wch: 60 }, { wch: 60 }, { wch: 14 }];
  ws['!autofilter'] = { ref: `A1:F${aoa.length}` };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Diferenças');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}

export const REPO = 'Reservations-Porta85/porta85-website';
/** Starts the "Sync Vivin" GitHub workflow now (needs GITHUB_DISPATCH_TOKEN in the Worker's secrets). */
export async function syncNow(): Promise<{ ok: boolean; error?: string }> {
  const token = ENV.GITHUB_DISPATCH_TOKEN;
  if (!token) return { ok: false, error: 'not_configured' };
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/sync-vivin.yml/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'porta85-backoffice', 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({ ref: 'main' }),
  });
  return res.status === 204 ? { ok: true } : { ok: false, error: `${res.status} ${await res.text()}` };
}
