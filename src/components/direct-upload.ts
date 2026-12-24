'use client';
import { prepareUploadAction } from '@/lib/actions/documents';

/** Nahraje soubor přímo z prohlížeče do úložiště (Supabase Storage) a do formuláře vloží jen jeho údaje. */
export async function directUpload(fd: FormData): Promise<FormData> {
  const f = fd.get('file');
  if (!(f instanceof File) || f.size === 0) return fd; // chybějící soubor ohlásí server
  const prep = await prepareUploadAction({ name: f.name, size: f.size, type: f.type });
  if (prep.error || !prep.url || !prep.key) throw new Error(prep.error || 'Nahrání se nepodařilo připravit.');
  const r = await fetch(prep.url, { method: 'PUT', headers: { 'Content-Type': f.type || 'application/octet-stream', 'x-upsert': 'false' }, body: f });
  if (!r.ok) throw new Error('Soubor se nepodařilo nahrát do úložiště.');
  const hash = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
  const sha = Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
  fd.delete('file');
  fd.set('upload_key', prep.key); fd.set('upload_name', f.name); fd.set('upload_size', String(f.size)); fd.set('upload_type', f.type); fd.set('upload_sha', sha);
  return fd;
}
