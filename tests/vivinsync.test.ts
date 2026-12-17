import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('../src/lib/env', () => ({ ENV: {} }));
// tiny in-memory stand-in for the Supabase client
const store: Record<string, any[]> = {};
const settings: Record<string, any> = {};
function table(name: string) {
  const rows = () => (name === 'settings' ? Object.entries(settings).map(([key, value]) => ({ key, value })) : store[name]);
  const q: any = {
    _f: (r: any) => true,
    select() { return q; }, order() { return Promise.resolve({ data: rows().filter(q._f) }); },
    eq(k: string, v: any) { const f = q._f; q._f = (r: any) => f(r) && r[k] === v; return q._upd ? q._run() : q; },
    in(k: string, v: any[]) { const f = q._f; q._f = (r: any) => f(r) && v.includes(r[k]); return q._run(); },
    update(p: any) { q._upd = p; return q; },
    _run() { if (q._upd) rows().filter(q._f).forEach((r: any) => Object.assign(r, q._upd)); if (q._del) rows().filter(q._f).forEach((r: any) => delete settings[r.key]); return Promise.resolve({ error: null }); },
    upsert(v: any) { [].concat(v).forEach((x: any) => (settings[x.key] = x.value)); return Promise.resolve({ error: null }); },
    delete() { q._del = true; return q; },
  };
  return q;
}
vi.mock('../src/lib/data', () => ({
  db: () => ({ from: table }),
  getSetting: async (k: string, fb: any) => settings[k] ?? fb,
}));
import { areas, restore, undoRestore, differences, differencesXlsx } from '../src/lib/vivinsync';

beforeEach(() => {
  store.units = [
    { id: 'u1', code: 'A_1', property_id: 'p1', kind: null, vivin_kind: 'studio', title_en: 'Studio in Olaias', vivin_title: 'Luminous studio', title_pt: null, description_en: null, description_pt: null, photos: [], vivin_photos: ['x'], private_bathroom: false, size_m2: 20, couples_allowed: false },
    { id: 'u2', code: 'A_2', property_id: 'p1', kind: 'room', vivin_kind: 'room', title_en: null, vivin_title: 'Room', title_pt: 'Quarto', description_en: null, description_pt: null, photos: [], vivin_photos: [], private_bathroom: null, size_m2: 12, couples_allowed: null },
  ];
  store.properties = [{ id: 'p1', code: 'A', name: 'House', neighbourhood: 'Olaias', description_en: 'New text', description_pt: null, vivin_description: 'Old text', photos: [], vivin_photos: [] }];
  for (const k of Object.keys(settings)) delete settings[k];
  settings.unit_overrides = { u1: { private_bathroom: true, size_m2: 20 } };
});

describe('vivin sync', () => {
  it('counts site values per area', async () => {
    const a = Object.fromEntries((await areas()).map((x) => [x.key, x.count]));
    expect(a.u_title).toBe(1); expect(a.u_title_pt).toBe(1); expect(a.u_kind).toBe(1); expect(a.o_bath).toBe(1); expect(a.o_size).toBe(1); expect(a.p_desc).toBe(1); expect(a.p_nb).toBe(1);
  });
  it('lists only real differences', async () => {
    const d = await differences();
    expect(d.map((r) => r.field).sort()).toEqual(['Casa de banho privada', 'Descrição da casa', 'Título']); // same kind and same size are not differences
  });
  it('restores and undoes', async () => {
    expect((await restore('u_title')).count).toBe(1);
    expect(store.units[0].title_en).toBe(null);
    expect((await restore('o_bath')).count).toBe(1); // replaces the backup
    expect(settings.unit_overrides.u1.private_bathroom).toBeUndefined();
    expect(settings.unit_overrides.u1.size_m2).toBe(20);
    expect((await undoRestore()).count).toBe(1);
    expect(settings.unit_overrides.u1.private_bathroom).toBe(true);
  });
  it('main photos: counted per rooms/houses, restored and undone', async () => {
    settings.main_photos = { u1: 'x', p1: 'y' };
    const a = Object.fromEntries((await areas()).map((x) => [x.key, x.count]));
    expect(a.m_unit).toBe(1); expect(a.m_prop).toBe(1);
    expect((await restore('m_unit')).count).toBe(1);
    expect(settings.main_photos).toEqual({ p1: 'y' });
    await undoRestore();
    expect(settings.main_photos).toEqual({ p1: 'y', u1: 'x' });
  });
  it('builds the Excel', async () => {
    const b = await differencesXlsx();
    expect(b.byteLength).toBeGreaterThan(1000);
  });
});
