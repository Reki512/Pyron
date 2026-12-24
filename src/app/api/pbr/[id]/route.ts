import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { pbrDoc } from '@/lib/doc/pbr-doc';
import { docResponse } from '@/lib/doc/respond';
import { UUID } from '@/lib/entity';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) { const { id } = await params; const d = UUID.test(id) ? await q((tx, c) => pbrDoc(tx, c, id)) : null; if (!d) return NextResponse.json({ error: 'Nenalezeno' }, { status: 404 }); const f = new URL(req.url).searchParams.get('format'); return docResponse(d, f === 'docx' ? 'docx' : 'pdf', d.meta.title); }
