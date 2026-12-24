import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSession } from '@/lib/auth';
import { withUser } from '@/lib/db';
import { ORG_COOKIE } from '@/lib/org';
import { sameOrigin } from '@/lib/http';

/** Přepnutí aktivní organizace (jen pokud je uživatel jejím členem – ověřuje RLS). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Neplatný původ požadavku' }, { status: 403 });
  const user = await getSession();
  if (!user) return new NextResponse(null, { status: 303, headers: { Location: '/prihlaseni' } });
  const id = String((await req.formData()).get('org') || '');
  if (/^[0-9a-f-]{36}$/.test(id)) {
    const ok = await withUser(user.id, async (tx) => (await tx.query('select 1 from organizations where id=$1', [id])).rowCount);
    if (ok) (await cookies()).set(ORG_COOKIE, id, { path: '/', sameSite: 'lax', httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  }
  return new NextResponse(null, { status: 303, headers: { Location: '/prehled' } });
}
