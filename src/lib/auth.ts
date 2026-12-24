import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cache } from 'react';
import { appPoolForHealth, authPool } from './db';
import { SUPA, isSupabase } from './config';

/*
 * Autentizace se dvěma adaptéry:
 *  - Supabase (produkce): Supabase Auth (GoTrue). Access token (JWT projektu) a refresh token
 *    jsou v httpOnly cookies; middleware token obnovuje. Ověření podpisu přes JWKS projektu.
 *  - Lokální (vývoj): auth.users v lokální DB, bcrypt, vlastní podepsaná session cookie.
 * Zbytek aplikace používá jen getSession()/requireUser(); ID uživatele = auth.uid() v RLS.
 */
export const COOKIE = 'pyron_session';
export const REFRESH_COOKIE = 'pyron_refresh';
const LOCAL_MAX_AGE = 60 * 60 * 12;
const DUMMY_HASH = bcrypt.hashSync('pyron-dummy-password', 10);

const secure = () => (process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production');
function localSecret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET musí mít alespoň 32 znaků');
  return new TextEncoder().encode(s);
}

export type SessionUser = { id: string; email: string; name: string | null };

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
async function verifySupabaseToken(token: string): Promise<SessionUser | null> {
  const alg = decodeProtectedHeader(token).alg || '';
  if (alg !== 'HS256') {
    jwks ||= createRemoteJWKSet(new URL(`${SUPA.url}/auth/v1/.well-known/jwks.json`));
    const { payload } = await jwtVerify(token, jwks, { issuer: `${SUPA.url}/auth/v1` });
    if (typeof payload.sub !== 'string' || payload.role !== 'authenticated') return null;
    const meta = (payload.user_metadata || {}) as { full_name?: string };
    return { id: payload.sub, email: String(payload.email || ''), name: meta.full_name || null };
  }
  // Starší projekty s HS256: ověření přímo u Supabase Auth
  const r = await fetch(`${SUPA.url}/auth/v1/user`, { headers: { apikey: SUPA.anon, Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!r.ok) return null;
  const u = await r.json();
  return { id: u.id, email: u.email, name: u.user_metadata?.full_name || null };
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    if (isSupabase()) return await verifySupabaseToken(token);
    const { payload } = await jwtVerify(token, localSecret(), { algorithms: ['HS256'], issuer: 'pyron' });
    if (typeof payload.sub !== 'string') return null;
    const r = await authPool().query('select u.id, u.email, p.full_name from auth.users u left join public.profiles p on p.id=u.id where u.id=$1', [payload.sub]);
    if (!r.rowCount) return null;
    return { id: r.rows[0].id, email: r.rows[0].email, name: r.rows[0].full_name };
  } catch {
    return null;
  }
});

/** Access token uživatele (Supabase) – pro volání Storage pod jeho oprávněními. */
export async function accessToken(): Promise<string | null> {
  return (await cookies()).get(COOKIE)?.value || null;
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect('/prihlaseni');
  return u;
}

async function setTokens(access: string, refresh: string | null, maxAge: number) {
  const jar = await cookies();
  jar.set(COOKIE, access, { httpOnly: true, sameSite: 'lax', secure: secure(), path: '/', maxAge });
  if (refresh) jar.set(REFRESH_COOKIE, refresh, { httpOnly: true, sameSite: 'lax', secure: secure(), path: '/', maxAge: 60 * 60 * 24 * 30 });
}

async function issueLocal(userId: string) {
  const token = await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuer('pyron')
    .setIssuedAt().setExpirationTime(`${LOCAL_MAX_AGE}s`).sign(localSecret());
  await setTokens(token, null, LOCAL_MAX_AGE);
}

export async function clearSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (isSupabase() && t) await fetch(`${SUPA.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: SUPA.anon, Authorization: `Bearer ${t}` } }).catch(() => {});
  jar.delete(COOKIE); jar.delete(REFRESH_COOKIE);
}

// Limit pokusů sdílený přes databázi (funguje i pro více instancí serveru); Supabase Auth má navíc vlastní limity.
const attempts = new Map<string, { n: number; t: number }>();
async function rateLimit(key: string) {
  try { return (await appPoolForHealth().query('select rate_hit($1,10,900) ok', [key])).rows[0].ok as boolean; } catch { /* záloha: počítadlo v paměti */ }
  const now = Date.now(), w = attempts.get(key);
  if (!w || now - w.t > 15 * 60_000) { attempts.set(key, { n: 1, t: now }); return true; }
  w.n++;
  return w.n <= 10;
}

function authError(msg: string | undefined): string {
  const m = (msg || '').toLowerCase();
  if (m.includes('email not confirmed')) return 'E-mail zatím není potvrzený. Klikněte na odkaz v e-mailu od Supabase.';
  if (m.includes('invalid login')) return 'Nesprávný e-mail nebo heslo.';
  if (m.includes('already registered') || m.includes('already exists')) return 'Účet s tímto e-mailem už existuje.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Příliš mnoho pokusů. Zkuste to později.';
  if (m.includes('password')) return 'Heslo nesplňuje požadavky.';
  return 'Operaci se nepodařilo dokončit.';
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (!(await rateLimit(`${ip}|${email.toLowerCase()}`))) return 'Příliš mnoho pokusů. Zkuste to za 15 minut.';
  if (isSupabase()) {
    const r = await fetch(`${SUPA.url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: SUPA.anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.access_token) return authError(d.error_description || d.msg || d.message);
    await setTokens(d.access_token, d.refresh_token, 60 * 60 * 24 * 30);
    return null;
  }
  const r = await authPool().query('select id, encrypted_password from auth.users where lower(email)=lower($1)', [email.trim()]);
  const row = r.rows[0];
  const ok = await bcrypt.compare(password, row?.encrypted_password || DUMMY_HASH); // stejná odezva i pro neexistující účet
  if (!row || !ok) return 'Nesprávný e-mail nebo heslo.';
  await authPool().query('update auth.users set last_sign_in_at=now() where id=$1', [row.id]);
  await issueLocal(row.id);
  return null;
}

export async function signUp(email: string, password: string, fullName: string, redirectTo?: string): Promise<{ error?: string; confirm?: boolean }> {
  if (isSupabase()) {
    const url = new URL(`${SUPA.url}/auth/v1/signup`);
    if (redirectTo) url.searchParams.set('redirect_to', redirectTo);
    const r = await fetch(url, { method: 'POST', headers: { apikey: SUPA.anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password, data: { full_name: fullName } }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { error: authError(d.error_description || d.msg || d.message) };
    if (d.access_token) { await setTokens(d.access_token, d.refresh_token, 60 * 60 * 24 * 30); return {}; }
    return { confirm: true }; // vyžadováno potvrzení e-mailu
  }
  const hash = await bcrypt.hash(password, 12);
  const c = await authPool().connect();
  try {
    await c.query('begin');
    const ex = await c.query('select 1 from auth.users where lower(email)=lower($1)', [email.trim()]);
    if (ex.rowCount) { await c.query('rollback'); return { error: 'Účet s tímto e-mailem už existuje.' }; }
    const r = await c.query('insert into auth.users(email, encrypted_password, raw_user_meta_data) values (lower($1),$2,$3) returning id', [email.trim(), hash, { full_name: fullName }]);
    await c.query('insert into public.profiles(id, full_name, email) values ($1,$2,lower($3)) on conflict (id) do nothing', [r.rows[0].id, fullName, email.trim()]);
    await c.query('commit');
    await issueLocal(r.rows[0].id);
    return {};
  } catch (e) {
    await c.query('rollback').catch(() => {});
    console.error('[auth] signUp', (e as Error).message);
    return { error: 'Registraci se nepodařilo dokončit.' };
  } finally {
    c.release();
  }
}

/** Změna hesla přihlášeného uživatele. Vyžaduje současné heslo. */
export async function changePassword(current: string, next: string): Promise<string | null> {
  const u = await requireUser();
  if (!(await rateLimit(`pwd|${u.id}`))) return 'Příliš mnoho pokusů. Zkuste to za 15 minut.';
  if (isSupabase()) {
    const c = await fetch(`${SUPA.url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: SUPA.anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u.email, password: current }) });
    if (!c.ok) return 'Současné heslo není správné.';
    const t = await c.json(); const r = await fetch(`${SUPA.url}/auth/v1/user`, { method: 'PUT', headers: { apikey: SUPA.anon, Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: next }) });
    if (!r.ok) return authError((await r.json().catch(() => ({}))).msg); await setTokens(t.access_token, t.refresh_token, 60 * 60 * 24 * 30); return null;
  }
  const r = await authPool().query('select encrypted_password from auth.users where id=$1', [u.id]);
  if (!(await bcrypt.compare(current, r.rows[0]?.encrypted_password || DUMMY_HASH))) return 'Současné heslo není správné.';
  await authPool().query('update auth.users set encrypted_password=$2 where id=$1', [u.id, await bcrypt.hash(next, 12)]); return null;
}
/** Odhlásí ostatní zařízení (Supabase Auth). Lokální vývojový režim seznam relací nevede. */
export async function signOutOthers(): Promise<string | null> {
  if (!isSupabase()) return 'V místním vývojovém režimu není k dispozici.';
  const r = await fetch(`${SUPA.url}/auth/v1/logout?scope=others`, { method: 'POST', headers: { apikey: SUPA.anon, Authorization: `Bearer ${await accessToken()}` } }); return r.ok ? null : 'Odhlášení se nezdařilo.';
}
/** Žádost o obnovu hesla. Odpověď je vždy stejná, aby neprozradila existenci účtu. */
export async function requestReset(email: string, redirectTo: string): Promise<string | null> {
  if (!isSupabase()) return 'Obnova hesla e-mailem je dostupná jen v nasazené aplikaci.';
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'; if (!(await rateLimit(`reset|${ip}`))) return 'Příliš mnoho pokusů. Zkuste to za 15 minut.';
  const url = new URL(`${SUPA.url}/auth/v1/recover`); url.searchParams.set('redirect_to', redirectTo);
  await fetch(url, { method: 'POST', headers: { apikey: SUPA.anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) }).catch(() => {}); return null;
}
/** Nastaví nové heslo pomocí tokenu z e-mailu a uživatele přihlásí. */
export async function finishReset(access: string, refresh: string, password: string): Promise<string | null> {
  if (!isSupabase()) return 'Není k dispozici.'; const v = await verifySupabaseToken(access).catch(() => null); if (!v) return 'Odkaz vypršel. Požádejte o nový.';
  const r = await fetch(`${SUPA.url}/auth/v1/user`, { method: 'PUT', headers: { apikey: SUPA.anon, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }); if (!r.ok) return authError((await r.json().catch(() => ({}))).msg); await setTokens(access, refresh, 60 * 60 * 24 * 30); return null;
}
