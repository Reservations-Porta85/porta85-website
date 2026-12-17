import type { APIRoute } from 'astro';
import { db } from '../../../lib/data';

export const GET: APIRoute = async () => {
  const { data } = await db().from('leads').select('*, unit:units(code, property:properties(code))').order('created_at', { ascending: false });
  const cols = ['created_at', 'kind', 'status', 'lost_reason', 'name', 'email', 'whatsapp', 'unit', 'house', 'check_in', 'check_out', 'stay_type', 'persons', 'profile', 'organisation', 'heard_from', 'message', 'notes'];
  const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const csv = '﻿' + [cols.join(';'), ...(data ?? []).map((r: any) => cols.map((c) => cell(c === 'unit' ? r.unit?.code ?? r.unit_id : c === 'house' ? r.unit?.property?.code : r[c])).join(';'))].join('\r\n');
  return new Response(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pedidos-porta85-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
};
