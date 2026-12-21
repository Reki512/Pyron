import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cache } from 'react';
import { authPool } from './db';

/*
 * Lokální adaptér autentizace. Ukládá uživatele do auth.users (stejná tabulka jako Supabase Auth)
 * a vydává podepsanou session cookie. Při přechodu na Supabase se nahradí @supabase/ssr –
 * zbytek aplikace používá jen getSession()/requireUser().
 */
const COOKIE = 'pyron_session';
const MAX_AGE = 60 * 60 * 12; // 12 h
const DUMMY_HASH = bcrypt.hashSync('pyron-dummy-password', 10);

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET musí mít alespoň 32 znaků');
  return new TextEncoder().encode(s);
}

export type SessionUser = { id: string; email: string; name: string | null };

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'], issuer: 'pyron' });
    if (typeof payload.sub !== 'string') return null;
    // Ověř, že uživatel stále existuje (smazaný účet = neplatná relace)
    const r = await authPool().query('select u.id, u.email, p.full_name from auth.users u left join public.profiles p on p.id=u.id where u.id=$1', [payload.sub]);
    if (!r.rowCount) return null;
    return { id: r.rows[0].id, email: r.rows[0].email, name: r.rows[0].full_name };
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect('/prihlaseni');
  return u;
}

async function issue(userId: string) {
  const token = await new SignJWT({ role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuer('pyron')
    .setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production', path: '/', maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

// Jednoduchý limit pokusů o přihlášení (v paměti jedné instance; v produkci nahradit sdíleným úložištěm).
const attempts = new Map<string, { n: number; t: number }>();
async function rateLimit(key: string) {
  const now = Date.now(), w = attempts.get(key);
  if (!w || now - w.t > 15 * 60_000) { attempts.set(key, { n: 1, t: now }); return true; }
  w.n++;
  return w.n <= 10;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (!(await rateLimit(`${ip}|${email.toLowerCase()}`))) return 'Příliš mnoho pokusů. Zkuste to za 15 minut.';
  const r = await authPool().query('select id, encrypted_password from auth.users where lower(email)=lower($1)', [email.trim()]);
  const row = r.rows[0];
  // Porovnání proběhne vždy (i pro neexistující účet), aby odezva neprozrazovala existenci e-mailu.
  const ok = await bcrypt.compare(password, row?.encrypted_password || DUMMY_HASH);
  if (!row || !ok) return 'Nesprávný e-mail nebo heslo.';
  await authPool().query('update auth.users set last_sign_in_at=now() where id=$1', [row.id]);
  await issue(row.id);
  return null;
}

export async function signUp(email: string, password: string, fullName: string): Promise<string | null> {
  const hash = await bcrypt.hash(password, 12);
  const c = await authPool().connect();
  try {
    await c.query('begin');
    const ex = await c.query('select 1 from auth.users where lower(email)=lower($1)', [email.trim()]);
    if (ex.rowCount) { await c.query('rollback'); return 'Účet s tímto e-mailem už existuje.'; }
    const r = await c.query('insert into auth.users(email, encrypted_password, raw_user_meta_data) values (lower($1),$2,$3) returning id',
      [email.trim(), hash, { full_name: fullName }]);
    await c.query('insert into public.profiles(id, full_name, email) values ($1,$2,lower($3))', [r.rows[0].id, fullName, email.trim()]);
    await c.query('commit');
    await issue(r.rows[0].id);
    return null;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    console.error('[auth] signUp', (e as Error).message);
    return 'Registraci se nepodařilo dokončit.';
  } finally {
    c.release();
  }
}
