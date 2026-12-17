import type { APIRoute } from 'astro';
import { differencesXlsx } from '../../../lib/vivinsync';
export const GET: APIRoute = async () => {
  const body = await differencesXlsx();
  const day = new Date().toISOString().slice(0, 10);
  return new Response(body as unknown as BodyInit, { headers: {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="Porta 85 - Diferencas site vs Vivin ${day}.xlsx"`,
  } });
};
