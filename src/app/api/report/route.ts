import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { buildReport } from '@/lib/doc/build';
import { customReport } from '@/lib/doc/custom';
import { docResponse } from '@/lib/doc/respond';
import { UUID } from '@/lib/entity';
export async function GET(req: Request) { const u = new URL(req.url).searchParams, g = (k: string) => u.get(k) || undefined, id = (k: string) => UUID.test(u.get(k) || '') ? u.get(k)! : undefined, dt = (k: string) => /^\d{4}-\d\d-\d\d$/.test(u.get(k) || '') ? u.get(k)! : undefined; const f = u.get('format') || 'pdf', typ = g('typ') || '';
  const d = await q(async (tx, c) => !c.can('reports.read') ? null : typ === 'vlastni' ? customReport(tx, c, Object.fromEntries(u)) : buildReport(tx, c, typ, { building: id('building'), client: id('client'), from: dt('from'), to: dt('to'), job: id('job'), evac: id('evac') })); if (!d) return NextResponse.json({ error: 'Report nelze sestavit (chybí oprávnění nebo výběr).' }, { status: 404 });
  return docResponse(d, ['pdf', 'docx', 'xlsx', 'csv'].includes(f) ? f : 'pdf', d.meta.title); }
