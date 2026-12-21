import { NextResponse } from 'next/server';
import { getOrgCtx } from '@/lib/org';
import { withUser } from '@/lib/db';

const COLS = ['name', 'client', 'site', 'address', 'gps_lat', 'gps_lng', 'building_type', 'purpose', 'year_built', 'floors_above', 'floors_below', 'floor_area_m2', 'capacity_persons', 'owner_name', 'manager_name', 'responsible_persons', 'archived_at', 'updated_at'];

/** Export budov (CSV / JSON). Vyžaduje objects.export; data filtruje RLS. */
export async function GET(req: Request) {
  const ctx = await getOrgCtx();
  if (!ctx.can('objects.export')) return NextResponse.json({ error: 'Chybí oprávnění objects.export' }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const rows = await withUser(ctx.user.id, async (tx) => (await tx.query(
    `select b.*, c.name client, s.name site from buildings b join sites s on s.id=b.site_id join clients c on c.id=b.client_id
     where b.organization_id=$1 and (b.archived_at is not null)=$2 and ($3='' or b.name ilike '%'||$3||'%' or b.address ilike '%'||$3||'%')
       and ($4='' or b.client_id::text=$4) and ($5='' or b.building_type=$5) order by c.name, b.name`,
    [ctx.org.id, sp.get('archiv') === '1', (sp.get('q') || '').slice(0, 100), sp.get('klient') || '', sp.get('typ') || ''])).rows);
  const stamp = new Date().toISOString().slice(0, 10);
  if (sp.get('format') === 'json') {
    return new NextResponse(JSON.stringify(rows.map((r) => Object.fromEntries(COLS.map((k) => [k, r[k]]))), null, 2), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="pyron-objekty-${stamp}.json"` } });
  }
  // CSV se středníkem (Excel CZ), ochrana proti vzorcům (CSV injection)
  const esc = (v: unknown) => { if (v == null) return ''; let s = v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '\uFEFF' + [COLS.join(';'), ...rows.map((r) => COLS.map((k) => esc(r[k])).join(';'))].join('\r\n');
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pyron-objekty-${stamp}.csv"` } });
}
