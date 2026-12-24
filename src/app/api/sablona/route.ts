import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { getRow, UUID } from '@/lib/entity';
import { bySlug } from '@/lib/modules';
import { renderTemplate } from '@/lib/doc/build';
import { docResponse } from '@/lib/doc/respond';
export async function GET(req: Request) { const u = new URL(req.url).searchParams, id = u.get('id') || '', b = u.get('budova') || ''; if (!UUID.test(id)) return NextResponse.json({ error: 'Neplatná šablona' }, { status: 400 }); const d = await q(async (tx, c) => { const t = await getRow(tx, bySlug('sablony')!, id); return t && renderTemplate(tx, c, t, UUID.test(b) ? b : null); }); return d ? docResponse(d, u.get('format') === 'docx' ? 'docx' : 'pdf', d.meta.title) : NextResponse.json({ error: 'Šablona nebyla nalezena' }, { status: 404 }); }
