import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { sheetResponse } from '@/lib/doc/respond';
export async function GET(req: Request) { const u = new URL(req.url).searchParams, m = u.get('mesic') || ''; if (!/^\d{4}-\d\d$/.test(m)) return NextResponse.json({ error: 'Neplatný měsíc' }, { status: 400 });
  const r = await q(async (tx, c) => c.can('crm.read') ? (await tx.query("select t.worked_on, coalesce(p.full_name,p.email) who, j.code, j.title, cl.name client, t.description, t.hours from time_entries t join jobs j on j.id=t.job_id left join clients cl on cl.id=j.client_id left join profiles p on p.id=t.user_id where t.organization_id=$1 and t.worked_on >= $2::date and t.worked_on < $2::date + interval '1 month' order by t.worked_on", [c.org.id, m + '-01'])).rows : null); if (!r) return NextResponse.json({ error: 'Chybí oprávnění' }, { status: 403 });
  return sheetResponse({ name: 'Výkaz ' + m, heads: ['Datum', 'Pracovník', 'Zakázka', 'Název', 'Klient', 'Popis', 'Hodiny'], rows: r.map((x) => [x.worked_on, x.who, x.code, x.title, x.client, x.description, x.hours]) }, u.get('format') === 'xlsx' ? 'xlsx' : 'csv', `pyron-vykaz-${m}`); }
