import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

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
