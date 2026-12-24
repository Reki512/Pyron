import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { UUID } from '@/lib/entity';
import { planSvg, type PlanData } from '@/lib/plan';
import { orgMeta } from '@/lib/doc/build';
import { docResponse, fileResponse } from '@/lib/doc/respond';
import { planDxf } from '@/lib/dxf';
/** Export půdorysu podlaží: SVG, PDF, DXF nebo JSON. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) { const { id } = await params; if (!UUID.test(id)) return NextResponse.json({ error: 'Neplatné podlaží' }, { status: 400 }); const f = new URL(req.url).searchParams.get('format') || 'svg'; const d = await q(async (tx, c) => { const p = (await tx.query('select p.data, p.revision, f.name, b.name b from floor_plans p join floors f on f.id=p.floor_id join buildings b on b.id=p.building_id where p.floor_id=$1', [id])).rows[0] as { data: PlanData; revision: number; name: string; b: string } | undefined; return p && { p, org: await orgMeta(tx, c) }; }); if (!d) return NextResponse.json({ error: 'Půdorys nebyl nalezen' }, { status: 404 }); const n = `${d.p.b} ${d.p.name}`; const hid = new Set(Object.entries(d.p.data.layers || {}).filter(([, v]) => v?.hidden).map(([k]) => k));
  if (f === 'pdf') return docResponse({ meta: { title: d.p.b, subtitle: `${d.p.name}, verze ${d.p.revision}`, org: d.org, landscape: true }, blocks: [{ t: 'plan', title: d.p.name, els: d.p.data.elements.filter((e) => !hid.has(e.layer)) }] }, 'pdf', n); if (f === 'dxf') return fileResponse(planDxf(d.p.data.elements), 'application/dxf', n + '.dxf'); if (f === 'json') return fileResponse(JSON.stringify(d.p.data, null, 1), 'application/json', n + '.json'); return fileResponse(planSvg(d.p.data.elements, { hidden: hid, width: 1600 }), 'image/svg+xml', n + '.svg'); }
