import { NextResponse } from 'next/server';
import { bearer, limited, rpc } from '@/lib/machine';
/**
 * API výpočetního workeru. Worker běží mimo web (vlastní server), sám si odebírá úlohy a posílá průběh a výsledky.
 * POST /claim · /{job}/progress · /{job}/file (gzip tělo, metadata v hlavičkách) · /{job}/finish
 */
export async function POST(req: Request, { params }: { params: Promise<{ op: string[] }> }) { const { op } = await params; const h = bearer(req); if (!h) return NextResponse.json({ error: 'Chybí token' }, { status: 401 }); const l = await limited(req, 'worker', 3000, 600); if (l) return l;
  if (op[0] === 'claim') { const b = await req.json().catch(() => ({})); const r = await rpc('select worker_claim($1,$2,$3) r', [h, String(b.engine || ''), Math.max(1, Number(b.cores) || 1)]); return r instanceof NextResponse ? r : NextResponse.json({ job: r.v }); }
  const [job, act] = op; if (!/^[0-9a-f-]{36}$/.test(job || '')) return NextResponse.json({ error: 'Neplatná úloha' }, { status: 400 });
  if (act === 'progress') { const b = await req.json(); const r = await rpc('select worker_progress($1,$2,$3,$4,$5) r', [h, job, Number(b.progress) || 0, b.time ?? null, String(b.log || '').slice(-20000)]); return r instanceof NextResponse ? r : NextResponse.json({ cancel: r.v }); }
  if (act === 'file') { const u = new URL(req.url).searchParams; const data = Buffer.from(await req.arrayBuffer()); if (data.length > 5_500_000) return NextResponse.json({ error: 'Soubor je větší než 5,5 MB' }, { status: 413 }); let meta = {}; try { meta = JSON.parse(Buffer.from(req.headers.get('x-meta') || 'e30', 'base64url').toString('utf8')); } catch { return NextResponse.json({ error: 'Neplatná metadata' }, { status: 400 }); } const r = await rpc('select worker_file($1,$2,$3,$4,$5,$6) r', [h, job, (u.get('name') || '').slice(0, 200), u.get('kind') || '', meta, data]); return r instanceof NextResponse ? r : NextResponse.json({ ok: true }); }
  if (act === 'finish') { const b = await req.json(); const r = await rpc('select worker_finish($1,$2,$3,$4,$5) r', [h, job, String(b.status), b.error ? String(b.error) : null, Number(b.cpu) || 0]); return r instanceof NextResponse ? r : NextResponse.json({ ok: true }); }
  return NextResponse.json({ error: 'Neznámá operace' }, { status: 404 }); }
