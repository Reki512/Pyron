import { NextResponse } from 'next/server';
import { authPool } from '@/lib/db';
import { readFile, verifySignature } from '@/lib/storage';

/**
 * Stažení / náhled souboru přes krátkodobý podepsaný odkaz (vydaný až po kontrole přístupu přes RLS).
 * Odpověď má restriktivní hlavičky; aktivní obsah (SVG, HTML) se nikdy nevykreslí v kontextu aplikace.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sp = new URL(req.url).searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id) || !verifySignature(id, sp.get('exp') || '', sp.get('d') || '0', sp.get('sig') || '')) {
    return NextResponse.json({ error: 'Odkaz je neplatný nebo vypršel.' }, { status: 403 });
  }
  const r = await authPool().query('select storage_key, file_name, mime_type from public.document_versions where id=$1 union all select storage_key, file_name, mime_type from public.attachments where id=$1', [id]);
  if (!r.rowCount) return NextResponse.json({ error: 'Soubor neexistuje.' }, { status: 404 });
  const v = r.rows[0];
  let data: Buffer;
  try { data = await readFile(v.storage_key); } catch { return NextResponse.json({ error: 'Soubor v úložišti chybí.' }, { status: 410 }); }
  const inline = sp.get('d') !== '1' && /^(application\/pdf|image\/(png|jpeg|webp))$/.test(v.mime_type);
  const name = encodeURIComponent(v.file_name);
  return new NextResponse(new Uint8Array(data), { headers: {
    'Content-Type': v.mime_type, 'Content-Length': String(data.length),
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${name}`,
    'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff',
    ...(inline ? {} : { 'Content-Security-Policy': "sandbox; default-src 'none'" }),
  } });
}
