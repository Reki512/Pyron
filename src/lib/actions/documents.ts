'use server';
import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';
import { ALLOWED_MIME, putFile, sanitizeFileName } from '../storage';
import { DOC_CATEGORIES } from '../format';
import type { ActionResult, FormState } from './auth';

const fe = (e: z.ZodError) => ({ fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) });
const MAX = 50 * 1024 * 1024;

const metaSchema = z.object({
  title: z.string().trim().min(1, 'Zadejte název').max(300),
  category: z.enum(Object.keys(DOC_CATEGORIES) as [string, ...string[]], 'Vyberte kategorii'),
  folder: z.string().trim().max(300).transform((v) => v.split('/').map((x) => x.trim()).filter(Boolean).join('/')),
  description: z.string().trim().max(4000).transform((v) => v || null),
  tags: z.string().transform((v) => Array.from(new Set(v.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))).slice(0, 20)),
  valid_until: z.string().trim().transform((v) => v || null).refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Neplatné datum'),
  building: z.string().transform((v) => v || null).refine((v) => v === null || /^[0-9a-f-]{36}$/.test(v), 'Neplatná budova'),
  client: z.string().transform((v) => v || null).refine((v) => v === null || /^[0-9a-f-]{36}$/.test(v), 'Neplatný klient'),
});
const read = (fd: FormData) => Object.fromEntries(['title', 'category', 'folder', 'description', 'tags', 'valid_until', 'building', 'client'].map((k) => [k, String(fd.get(k) ?? '')]));

async function fileFrom(fd: FormData) {
  const f = fd.get('file');
  if (!(f instanceof File) || f.size === 0) return { err: 'Vyberte soubor' as const };
  if (f.size > MAX) return { err: 'Soubor je větší než 50 MB' as const };
  const mime = ALLOWED_MIME.has(f.type) ? f.type : (f.type === '' ? 'application/octet-stream' : null);
  if (!mime) return { err: `Typ souboru ${f.type} není povolen` as const };
  const buf = Buffer.from(await f.arrayBuffer());
  return { f, buf, mime, sha: crypto.createHash('sha256').update(buf).digest('hex') };
}

export async function uploadDocumentAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = metaSchema.safeParse(read(fd));
  if (!p.success) return fe(p.error);
  const file = await fileFrom(fd);
  if ('err' in file) return { fieldErrors: { file: file.err! } };
  const d = p.data;
  let id: string;
  try {
    id = await q(async (tx, ctx) => {
      let client = d.client;
      if (d.building) client = (await tx.query('select client_id from buildings where id=$1', [d.building])).rows[0]?.client_id ?? null;
      const doc = (await tx.query(`insert into documents(organization_id,client_id,building_id,category,folder,title,description,tags,valid_until,current_version)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,1) returning id`, [ctx.org.id, client, d.building, d.category, d.folder, d.title, d.description, d.tags, d.valid_until])).rows[0].id;
      const key = `${ctx.org.id}/${doc}/v1-${crypto.randomUUID().slice(0, 8)}-${sanitizeFileName(file.f.name)}`;
      await tx.query(`insert into document_versions(organization_id,document_id,version,storage_key,file_name,mime_type,size_bytes,sha256,note) values ($1,$2,1,$3,$4,$5,$6,$7,'První verze')`,
        [ctx.org.id, doc, key, file.f.name.slice(0, 300), file.mime, file.buf.length, file.sha]);
      await putFile(key, file.buf); // zápis až po úspěšném vložení metadat; selže-li, transakce se vrátí
      return doc as string;
    });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  await flash('Dokument byl nahrán.');
  revalidatePath('/dokumenty');
  return { redirect: `/dokumenty/${id}` };
}

export async function uploadVersionAction(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get('id') || '');
  const note = String(fd.get('note') || '').trim().slice(0, 1000) || null;
  const file = await fileFrom(fd);
  if ('err' in file) return { fieldErrors: { file: file.err! } };
  try {
    await q(async (tx, ctx) => {
      const r = await tx.query('update documents set current_version=current_version+1, status=case when status=$2 then $3 else status end where id=$1 and deleted_at is null returning current_version',
        [id, 'schvaleny', 'rozpracovany']);
      if (!r.rowCount) throw Object.assign(new Error('rls'), { code: '42501', message: 'row-level security' });
      const v = r.rows[0].current_version;
      const key = `${ctx.org.id}/${id}/v${v}-${crypto.randomUUID().slice(0, 8)}-${sanitizeFileName(file.f.name)}`;
      await tx.query(`insert into document_versions(organization_id,document_id,version,storage_key,file_name,mime_type,size_bytes,sha256,note) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [ctx.org.id, id, v, key, file.f.name.slice(0, 300), file.mime, file.buf.length, file.sha, note]);
      await putFile(key, file.buf);
    });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(`/dokumenty/${id}`);
  return { ok: 'Nová verze byla nahrána. Schválený dokument se vrátil do stavu Rozpracovaný.' };
}

export async function updateDocumentAction(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get('id') || '');
  const p = metaSchema.safeParse(read(fd));
  if (!p.success) return fe(p.error);
  const d = p.data;
  try {
    const n = await q(async (tx) => {
      let client = d.client;
      if (d.building) client = (await tx.query('select client_id from buildings where id=$1', [d.building])).rows[0]?.client_id ?? null;
      return (await tx.query('update documents set title=$2,category=$3,folder=$4,description=$5,tags=$6,valid_until=$7,building_id=$8,client_id=$9 where id=$1',
        [id, d.title, d.category, d.folder, d.description, d.tags, d.valid_until, d.building, client])).rowCount;
    }, { reason: String(fd.get('reason') || '').trim() || undefined });
    if (!n) return { error: 'K úpravě dokumentu nemáte oprávnění.' };
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(`/dokumenty/${id}`);
  return { ok: 'Údaje dokumentu byly uloženy.' };
}

const STATUSES = ['koncept', 'rozpracovany', 'ke_schvaleni', 'schvaleny'];
export async function setDocumentStatusAction(fd: FormData) {
  const id = String(fd.get('id')), status = String(fd.get('status'));
  if (!STATUSES.includes(status)) return;
  try {
    const n = await q(async (tx) => (await tx.query('update documents set status=$2 where id=$1 and deleted_at is null', [id, status])).rowCount, { reason: String(fd.get('reason') || '') || undefined });
    await flash(n ? 'Stav dokumentu byl změněn.' : 'Stav nelze změnit.');
  } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/dokumenty/${id}`);
}

export async function trashDocumentAction(fd: FormData) {
  const id = String(fd.get('id')), restore = fd.get('restore') === '1';
  try {
    const n = await q(async (tx) => (await tx.query('update documents set deleted_at = case when $2 then null else now() end where id=$1', [id, restore])).rowCount);
    await flash(n ? (restore ? 'Dokument byl obnoven z koše.' : 'Dokument byl přesunut do koše.') : 'K této akci nemáte oprávnění.');
  } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath('/dokumenty'); revalidatePath(`/dokumenty/${id}`);
}

export async function deleteDocumentAction(fd: FormData): Promise<ActionResult> {
  const id = String(fd.get('id'));
  let n = 0;
  try { n = await q(async (tx) => (await tx.query('delete from documents where id=$1 and deleted_at is not null', [id])).rowCount || 0); }
  catch (e) { await flash(dbErrorMessage(e)); revalidatePath(`/dokumenty/${id}`); return; }
  // Soubory v úložišti zůstávají kvůli auditní stopě; jejich úklid řeší politika uchovávání dat (docs/PYRON_IMPLEMENTATION.md).
  await flash(n ? 'Dokument byl trvale smazán.' : 'Trvale smazat lze jen dokument v koši a jen s oprávněním documents.delete.');
  if (n) return { redirect: '/dokumenty?kos=1' };
}
