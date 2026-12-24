import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { SUPA, isSupabase } from './config';
import { accessToken } from './auth';

/*
 * Lokální úložiště souborů (adaptér). V produkci se nahradí Supabase Storage / S3 se stejným rozhraním:
 * put(key, data), read(key), signedUrl(versionId). Soubory nikdy neleží ve veřejné složce.
 */
const ROOT = path.resolve(process.env.STORAGE_DIR || './storage');

function safeKey(key: string) {
  const p = path.resolve(ROOT, key);
  if (!p.startsWith(ROOT + path.sep)) throw new Error('Neplatná cesta k souboru');
  return p;
}

export async function putFile(key: string, data: Buffer) {
  const p = safeKey(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, data, { flag: 'wx' });
}

export async function readFile(key: string) {
  return fs.readFile(safeKey(key));
}

export function sanitizeFileName(name: string) {
  const base = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._ -]/g, '_').replace(/\s+/g, ' ').trim();
  return (base || 'soubor').slice(0, 120);
}

function signingKey() {
  const s = process.env.FILE_SIGNING_SECRET;
  if (!s || s.length < 32) throw new Error('FILE_SIGNING_SECRET musí mít alespoň 32 znaků');
  return s;
}

/** Krátkodobý podepsaný odkaz na verzi dokumentu (vydává se až po kontrole oprávnění přes RLS). */
export function signedUrl(versionId: string, opts: { download?: boolean; ttlSec?: number } = {}) {
  const exp = Math.floor(Date.now() / 1000) + (opts.ttlSec ?? 300);
  const d = opts.download ? '1' : '0';
  const sig = crypto.createHmac('sha256', signingKey()).update(`${versionId}.${exp}.${d}`).digest('base64url');
  return `/api/files/${versionId}?exp=${exp}&d=${d}&sig=${sig}`;
}

export function verifySignature(versionId: string, exp: string, d: string, sig: string) {
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  const want = crypto.createHmac('sha256', signingKey()).update(`${versionId}.${exp}.${d}`).digest();
  const got = Buffer.from(sig, 'base64url');
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

export const ALLOWED_MIME = new Set([
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip', 'application/json', 'model/gltf-binary', 'application/octet-stream', 'application/dxf', 'image/vnd.dxf',
]);

/* ================= Adaptér úložiště (Supabase Storage / lokální disk) ================= */

const BUCKET = 'documents';
const enc = (key: string) => key.split('/').map(encodeURIComponent).join('/');
async function supaHeaders(extra: Record<string, string> = {}) {
  const t = await accessToken();
  if (!t) throw new Error('Chybí přihlášení');
  return { apikey: SUPA.anon, Authorization: `Bearer ${t}`, ...extra };
}

/** Podepsaná adresa pro přímé nahrání z prohlížeče (Supabase). Oprávnění ověří politika storage.objects. */
export async function signedUploadUrl(key: string): Promise<string> {
  const r = await fetch(`${SUPA.url}/storage/v1/object/upload/sign/${BUCKET}/${enc(key)}`, { method: 'POST', headers: await supaHeaders() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) throw Object.assign(new Error(d.message || 'Nahrání nelze připravit'), { code: '42501' });
  return `${SUPA.url}/storage/v1${d.url}`;
}

/** Ověří, že objekt v úložišti existuje, a vrátí jeho velikost (Supabase). */
export async function objectSize(key: string): Promise<number | null> {
  const r = await fetch(`${SUPA.url}/storage/v1/object/info/authenticated/${BUCKET}/${enc(key)}`, { headers: await supaHeaders() });
  if (!r.ok) return null;
  const d = await r.json().catch(() => ({}));
  const n = Number(d.size ?? d.metadata?.size);
  return Number.isFinite(n) ? n : null;
}

export async function removeObject(key: string) {
  if (isSupabase()) {
    await fetch(`${SUPA.url}/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: await supaHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes: [key] }) }).catch(() => {});
  } else {
    await fs.unlink(safeKey(key)).catch(() => {});
  }
}

/** Odkaz pro náhled / stažení verze dokumentu. Volat až po načtení záznamu přes RLS. */
export async function fileUrl(v: { id: string; storage_key: string; file_name: string }, opts: { download?: boolean } = {}) {
  if (!isSupabase()) return signedUrl(v.id, opts);
  const r = await fetch(`${SUPA.url}/storage/v1/object/sign/${BUCKET}/${enc(v.storage_key)}`, {
    method: 'POST', headers: await supaHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ expiresIn: 300 }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.signedURL) return null;
  return `${SUPA.url}/storage/v1${d.signedURL}${opts.download ? `&download=${encodeURIComponent(v.file_name)}` : ''}`;
}

export async function getObject(key: string): Promise<Buffer> {
  if (!isSupabase()) return readFile(key);
  const r = await fetch(`${SUPA.url}/storage/v1/object/authenticated/${BUCKET}/${enc(key)}`, { headers: await supaHeaders() });
  if (!r.ok) throw new Error('Soubor nelze načíst');
  return Buffer.from(await r.arrayBuffer());
}

/** Uloží vygenerovaný soubor ze serveru (Supabase pod oprávněním uživatele, nebo lokální disk). */
export async function putObject(key: string, data: Buffer, mime: string) {
  if (!isSupabase()) return putFile(key, data);
  const r = await fetch(`${SUPA.url}/storage/v1/object/${BUCKET}/${enc(key)}`, { method: 'POST', headers: await supaHeaders({ 'Content-Type': mime }), body: new Uint8Array(data) });
  if (!r.ok) throw Object.assign(new Error('Soubor se nepodařilo uložit do úložiště.'), { code: '22023' });
}
