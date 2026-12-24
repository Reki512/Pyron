import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { q } from '@/lib/org';
import { ENTITIES } from '@/lib/modules';
import { fmtDate } from '@/lib/format';
import { searchManual, slugOf } from '@/lib/manual';
/** Globální vyhledávání v aktivní organizaci přes všechny moduly. Výsledky filtruje RLS podle oprávnění uživatele. */
export async function GET(req: Request) {
  if (!await getSession()) return NextResponse.json({ error: 'Nepřihlášeno' }, { status: 401 });
  const s = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 100); if (s.length < 2) return NextResponse.json({ hits: [] });
  const like = '%' + s.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
  const hits = await q(async (tx, c) => { const o = c.org.id; const h: { href: string; label: string; meta: string; group: string }[] = [];
    if (c.can('objects.read')) { h.push(...(await tx.query("select id, name, coalesce(address,'') meta from buildings where organization_id=$1 and archived_at is null and (name ilike $2 or address ilike $2) order by name limit 6", [o, like])).rows.map((r) => ({ href: `/objekty/${r.id}`, label: r.name, meta: r.meta, group: 'Objekty' }))); h.push(...(await tx.query("select r.id, coalesce(r.code||' ','')||r.name name, b.name||', '||f.name meta, b.id b from rooms r join floors f on f.id=r.floor_id join buildings b on b.id=f.building_id where r.organization_id=$1 and (r.name ilike $2 or r.code ilike $2) order by r.name limit 4", [o, like])).rows.map((r) => ({ href: `/objekty/${r.b}?tab=podlazi`, label: r.name, meta: r.meta, group: 'Místnosti' }))); }
    if (c.can('clients.read') && !c.clientScope) h.push(...(await tx.query("select id, name, coalesce(ico,'') meta from clients where organization_id=$1 and archived_at is null and (name ilike $2 or ico ilike $2) order by name limit 5", [o, like])).rows.map((r) => ({ href: `/klienti/${r.id}`, label: r.name, meta: r.meta, group: 'Klienti' })));
    if (c.can('documents.read')) h.push(...(await tx.query("select id, title name, updated_at from documents where organization_id=$1 and deleted_at is null and (search @@ plainto_tsquery('simple',$3) or title ilike $2) order by updated_at desc limit 6", [o, like, s])).rows.map((r) => ({ href: `/dokumenty/${r.id}`, label: r.name, meta: `změněno ${fmtDate(r.updated_at)}`, group: 'Dokumenty' })));
    for (const e of ENTITIES) { if (h.length > 40) break; if (!c.can(e.perm + '.read') || (c.clientScope && e.internalOnly) || !e.search?.length) continue; const w = e.search.map((k) => `t.${k} ilike $2`).join(' or '); const own = e.shared ? '(t.organization_id=$1 or t.organization_id is null)' : 't.organization_id=$1'; const r = (await tx.query(`select t.id, ${e.code ? 't.code' : "''"} code, t.${e.name} name from ${e.table} t where ${own} and (${w}) order by t.created_at desc limit 4`, [o, like])).rows; h.push(...r.map((x) => ({ href: `/${e.slug}/${x.id}`, label: x.name, meta: x.code || '', group: e.title }))); }
    h.push(...searchManual(s, !!c.clientScope).slice(0, 4).map((x) => ({ href: `/napoveda/${x.c.id}#${slugOf(x.s.h)}`, label: x.s.h, meta: x.c.title, group: 'Nápověda' })));
    return h; });
  return NextResponse.json({ hits }, { headers: { 'Cache-Control': 'no-store' } });
}
