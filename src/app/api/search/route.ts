import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { withUser } from '@/lib/db';
import { cookies } from 'next/headers';
import { ORG_COOKIE } from '@/lib/org';

/** Globální vyhledávání v aktivní organizaci. Výsledky filtruje RLS podle oprávnění uživatele. */
export async function GET(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Nepřihlášeno' }, { status: 401 });
  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ hits: [] });
  const org = (await cookies()).get(ORG_COOKIE)?.value || null;
  const like = '%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
  const hits = await withUser(user.id, async (tx) => {
    const orgId = org ?? (await tx.query('select organization_id from organization_members where user_id=auth.uid() limit 1')).rows[0]?.organization_id;
    if (!orgId) return [];
    const b = await tx.query(`select id, name, coalesce(address,'') meta from buildings where organization_id=$1 and archived_at is null and (name ilike $2 or address ilike $2) order by name limit 8`, [orgId, like]);
    const c = await tx.query(`select id, name, coalesce(ico,'') meta from clients where organization_id=$1 and archived_at is null and (name ilike $2 or ico ilike $2) order by name limit 6`, [orgId, like]);
    const d = await tx.query(`select id, title name, category meta from documents where organization_id=$1 and deleted_at is null and (search @@ plainto_tsquery('simple',$3) or title ilike $2) order by updated_at desc limit 8`, [orgId, like, q]);
    return [
      ...b.rows.map((r) => ({ href: `/objekty/${r.id}`, label: r.name, meta: r.meta, group: 'Objekty' })),
      ...c.rows.map((r) => ({ href: `/klienti/${r.id}`, label: r.name, meta: r.meta, group: 'Klienti' })),
      ...d.rows.map((r) => ({ href: `/dokumenty/${r.id}`, label: r.name, meta: r.meta, group: 'Dokumenty' })),
    ];
  });
  return NextResponse.json({ hits }, { headers: { 'Cache-Control': 'no-store' } });
}
