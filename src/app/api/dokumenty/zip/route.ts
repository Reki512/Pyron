import { NextResponse } from 'next/server';
import { getOrgCtx } from '@/lib/org';
import { withUser } from '@/lib/db';
import { getObject } from '@/lib/storage';
import { makeZip } from '@/lib/zip';

/** Hromadné stažení aktuálních verzí vybraných dokumentů (documents.export; přístup přes RLS). */
export async function GET(req: Request) {
  const ctx = await getOrgCtx();
  if (!ctx.can('documents.export')) return NextResponse.json({ error: 'Chybí oprávnění documents.export' }, { status: 403 });
  const ids = new URL(req.url).searchParams.getAll('id').filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 200);
  if (!ids.length) return new NextResponse(null, { status: 303, headers: { Location: '/dokumenty' } });
  const rows = await withUser(ctx.user.id, async (tx) => (await tx.query(
    `select d.title, v.storage_key, v.file_name from documents d join document_versions v on v.document_id=d.id and v.version=d.current_version
     where d.id = any($1::uuid[]) and d.deleted_at is null`, [ids])).rows);
  const used = new Set<string>(), files: { name: string; data: Buffer }[] = [];
  let total = 0;
  for (const r of rows) {
    let n = r.file_name.replace(/[\\/:*?"<>|]/g, '_'), k = 1;
    while (used.has(n)) n = r.file_name.replace(/(\.[^.]*)?$/, ` (${++k})$1`);
    used.add(n);
    try { const data = await getObject(r.storage_key); total += data.length; if (total > 500 * 1024 * 1024) break; files.push({ name: n, data }); } catch { /* chybějící soubor přeskočit */ }
  }
  const zip = makeZip(files);
  return new NextResponse(new Uint8Array(zip), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="pyron-dokumenty-${new Date().toISOString().slice(0, 10)}.zip"` } });
}
