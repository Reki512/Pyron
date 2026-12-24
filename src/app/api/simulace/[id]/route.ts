import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { UUID } from '@/lib/entity';
/** Výsledkový soubor simulace (gzip). `?vstup` vrátí vstupní soubor FDS dané úlohy. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) { const { id } = await params; if (!UUID.test(id)) return new NextResponse('Nenalezeno', { status: 404 }); const u = new URL(req.url).searchParams;
  if (u.has('vstup')) { const j = await q(async (tx) => (await tx.query('select fds_input from simulation_jobs where id=$1', [id])).rows[0]); return j ? new NextResponse(j.fds_input, { headers: { 'content-type': 'text/plain; charset=utf-8', 'content-disposition': 'attachment; filename="pyron.fds"', 'cache-control': 'private, no-store' } }) : new NextResponse('Nenalezeno', { status: 404 }); }
  const f = await q(async (tx) => (await tx.query('select name, data from simulation_files where id=$1', [id])).rows[0] as { name: string; data: Buffer } | undefined); if (!f) return new NextResponse('Nenalezeno', { status: 404 }); return new NextResponse(new Uint8Array(f.data), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, max-age=86400', ...(u.has('stahnout') ? { 'content-disposition': `attachment; filename="${f.name.replace(/[^\w.-]/g, '_')}.gz"` } : {}) } }); }
