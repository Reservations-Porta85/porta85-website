import type { AstroCookies } from 'astro';
import { db, hasDb, authClient } from './data';

const AT = 'p85_at';
const RT = 'p85_rt';
const opts = { path: '/', httpOnly: true, secure: true, sameSite: 'lax' as const, maxAge: 60 * 60 * 24 * 30 };

export async function login(cookies: AstroCookies, email: string, password: string): Promise<string | null> {
  if (!hasDb()) return 'A base de dados ainda não está configurada.';
  const { data, error } = await authClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    console.error('[login]', error?.status, error?.code, error?.message);
    return `Email ou password incorretos.${error?.code ? ` (${error.code})` : ''}`;
  }
  const { data: admin } = await db().from('admins').select('email').eq('email', email.toLowerCase()).maybeSingle();
  if (!admin) return 'Esta conta não tem acesso ao back office.';
  cookies.set(AT, data.session.access_token, opts);
  cookies.set(RT, data.session.refresh_token, opts);
  return null;
}

export function logout(cookies: AstroCookies) {
  cookies.delete(AT, { path: '/' });
  cookies.delete(RT, { path: '/' });
}

/** Returns the admin email, or null. Refreshes the session when the access token expired. */
export async function currentAdmin(cookies: AstroCookies): Promise<string | null> {
  if (!hasDb()) return null;
  const at = cookies.get(AT)?.value;
  const rt = cookies.get(RT)?.value;
  if (!at && !rt) return null;
  let email: string | null = null;
  if (at) {
    const { data } = await authClient().auth.getUser(at);
    email = data.user?.email ?? null;
  }
  if (!email && rt) {
    const { data } = await authClient().auth.refreshSession({ refresh_token: rt });
    if (data.session) {
      cookies.set(AT, data.session.access_token, opts);
      cookies.set(RT, data.session.refresh_token, opts);
      email = data.user?.email ?? null;
    }
  }
  if (!email) return null;
  const { data: admin } = await db().from('admins').select('email').eq('email', email.toLowerCase()).maybeSingle();
  return admin ? email : null;
}
