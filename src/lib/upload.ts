import 'server-only';
import crypto from 'node:crypto';
import { ALLOWED_MIME, objectSize, putFile, sanitizeFileName } from './storage';
import { isSupabase } from './config';

export const MAX_FILE = 50 * 1024 * 1024;
export type StoredFile = { key: string; name: string; mime: string; size: number; sha: string };
const EXT_MIME: Record<string, string> = { ifc: 'application/x-step', glb: 'model/gltf-binary', gltf: 'model/gltf+json', obj: 'model/obj', stl: 'model/stl', fbx: 'application/octet-stream', dxf: 'image/vnd.dxf', ply: 'application/octet-stream', xyz: 'text/plain' };

export function checkMeta(name: string, size: number, type: string): { err: string } | { mime: string } {
  if (!name || !(size > 0)) return { err: 'Vyberte soubor' };
  if (size > MAX_FILE) return { err: 'Soubor je větší než 50 MB' };
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (EXT_MIME[ext]) return { mime: EXT_MIME[ext] };
  if (type === '') return { mime: 'application/octet-stream' };
  return ALLOWED_MIME.has(type) ? { mime: type } : { err: `Typ souboru ${type} není povolen` };
}

/** Získá nahraný soubor (Supabase: prohlížeč ho nahrál přímo, ověří se existence a velikost; lokálně: uloží na disk). */
export async function storedFile(fd: FormData, org: string): Promise<StoredFile | { err: string }> {
  if (isSupabase()) {
    const key = String(fd.get('upload_key') || ''), name = String(fd.get('upload_name') || '').slice(0, 300);
    const size = Number(fd.get('upload_size')), sha = String(fd.get('upload_sha') || '');
    const m = checkMeta(name, size, String(fd.get('upload_type') || ''));
    if ('err' in m) return m;
    if (!key.startsWith(org + '/') || key.includes('..') || !/^[0-9a-f]{64}$/.test(sha)) return { err: 'Neplatný soubor' };
    const real = await objectSize(key);
    if (real === null || real !== size) return { err: 'Soubor se do úložiště nenahrál celý. Zkuste to znovu.' };
    return { key, name, mime: m.mime, size, sha };
  }
  const f = fd.get('file');
  if (!(f instanceof File)) return { err: 'Vyberte soubor' };
  const m = checkMeta(f.name, f.size, f.type);
  if ('err' in m) return m;
  const buf = Buffer.from(await f.arrayBuffer());
  const key = `${org}/${crypto.randomUUID()}/${sanitizeFileName(f.name)}`;
  await putFile(key, buf);
  return { key, name: f.name.slice(0, 300), mime: m.mime, size: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex') };
}
