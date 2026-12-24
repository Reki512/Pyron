import { NextResponse } from 'next/server';
import { bySlug } from '@/lib/modules';
import { sheetResponse } from '@/lib/doc/respond';
export async function GET(_: Request, { params }: { params: Promise<{ modul: string }> }) { const d = bySlug((await params).modul); if (!d?.importable) return NextResponse.json({ error: 'Neznámý modul' }, { status: 404 }); return sheetResponse({ name: d.title, heads: d.fields.filter((f) => !f.noForm && !['items', 'tplitems', 'checks', 'body', 'scale', 'levels'].includes(f.t)).map((f) => f.l), rows: [] }, 'csv', `vzor-${d.slug}`); }
