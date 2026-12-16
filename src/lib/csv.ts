/** Minimal CSV parser (comma or semicolon, quoted fields). Returns rows as objects keyed by header (lowercased). */
export function parseCsv(text: string): Record<string, string>[] {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

export const yes = (v: string | undefined) => /^(1|y|yes|s|sim|true|x)$/i.test(v ?? '');
export const yesNo = (v: string | undefined): boolean | null => (v == null || v === '' ? null : yes(v));
export const numOrNull = (v: string | undefined) => (v == null || v === '' || isNaN(Number(v.replace(',', '.'))) ? null : Number(v.replace(',', '.')));

/** Spreadsheet headers of the review template (Portuguese) → import keys. CSV keys keep working as before. */
const HEADERS: Record<string, string> = {
  'código': 'id', 'codigo': 'id', 'casa': 'house', 'publicar': 'publish', 'tipo': 'kind',
  'título en': 'title', 'titulo en': 'title', 'título pt': 'title_pt', 'titulo pt': 'title_pt',
  'descrição en': 'description', 'descricao en': 'description', 'descrição pt': 'description_pt', 'descricao pt': 'description_pt',
  'casa de banho privada': 'private_bathroom', 'área (m²)': 'size_m2', 'area (m2)': 'size_m2', 'cama': 'bed', 'janela': 'light_view',
  'varanda': 'balcony', 'aceita casais': 'couples', 'destaque': 'featured', 'bairro': 'neighbourhood',
  'casas de banho': 'bathrooms', 'sala comum': 'living_room',
};
const normKey = (h: string) => { const k = h.trim().toLowerCase().replace(/\s*\(ref\.?\)\s*$/, ''); return HEADERS[k] ?? k; };

/** Reads an uploaded .csv or .xlsx. For .xlsx, `sheet` picks the tab (falls back to the first one). */
export async function readTable(file: File, sheet?: string): Promise<Record<string, string>[]> {
  if (!/\.xlsx$/i.test(file.name)) {
    return parseCsv(await file.text()).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [normKey(k), v])));
  }
  const XLSX = await import('xlsx');
  const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
  const name = wb.SheetNames.find((n) => n.toLowerCase() === (sheet ?? '').toLowerCase()) ?? wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '', raw: false });
  return rows
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [normKey(k), String(v ?? '').trim()])))
    .filter((r) => r.id);
}

const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
/** "Quarto"/"Estúdio"/"room"… → room | studio | apartment */
export function kindCode(v: string | undefined) {
  const x = fold(v ?? '');
  if (!x) return null;
  if (/^(room|quarto)/.test(x)) return 'room';
  if (/^(studio|estudio)/.test(x)) return 'studio';
  if (/^(apartment|apartamento)/.test(x)) return 'apartment';
  return 'invalid';
}
/** Bed label in PT or EN → code (unknown text is kept as written). */
export function bedCode(v: string | undefined) {
  const x = fold(v ?? '');
  if (!x) return null;
  const map: [RegExp, string][] = [[/duas|twin|two single/, 'twin'], [/beliche|bunk/, 'bunk'], [/sofa/, 'sofa'], [/queen/, 'queen'], [/king/, 'king'], [/casal|double/, 'double'], [/solteiro|single/, 'single']];
  return map.find(([re]) => re.test(x))?.[1] ?? v!.trim();
}
/** Window label in PT or EN → code (unknown text is kept as written). */
export function windowCode(v: string | undefined) {
  const x = fold(v ?? '');
  if (!x) return null;
  const map: [RegExp, string][] = [[/sem janela|no window/, 'none'], [/claraboia|skylight/, 'skylight'], [/varanda|balcony/, 'balcony'], [/saguao|shaft/, 'interior'], [/patio|courtyard/, 'courtyard'], [/rua|street/, 'street']];
  return map.find(([re]) => re.test(x))?.[1] ?? v!.trim();
}
