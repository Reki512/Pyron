'use server';
import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';
import { getRow, UUID } from '../entity';
import { bySlug } from '../modules';
import { buildReport, renderTemplate, type RParams } from '../doc/build';
import { renderPdf } from '../doc/pdf';
import { renderDocx } from '../doc/office';
import { putObject, removeObject, sanitizeFileName } from '../storage';
import { DOC_CATEGORIES } from '../format';
import type { FormState } from './auth';
/** Vygeneruje dokument (šablona, report, PBŘ) a uloží ho jako koncept do Dokumentového centra. */
export async function saveGeneratedAction(_: FormState, fd: FormData): Promise<FormState> {
  const kind = String(fd.get('kind')), title = String(fd.get('title') || '').trim().slice(0, 300), fmt = fd.get('format') === 'docx' ? 'docx' : 'pdf'; const p = Object.fromEntries([...fd.entries()].filter(([k, v]) => k.startsWith('p_') && typeof v === 'string' && v).map(([k, v]) => [k.slice(2), String(v)])); if (!title) return { fieldErrors: { title: 'Zadejte název' } }; let key = '', id = '';
  const cat = String(fd.get('category') || 'ostatni'); const category = cat in DOC_CATEGORIES || /^x_[a-z0-9_]{1,40}$/.test(cat) ? cat : 'ostatni';
  try { id = await q(async (tx, c) => {
      let doc = null; if (kind === 'sablona' && UUID.test(p.id || '')) { const t = await getRow(tx, bySlug('sablony')!, p.id); if (t) doc = await renderTemplate(tx, c, t, UUID.test(p.budova || '') ? p.budova : null, { title }); }
      if (kind === 'report') { doc = await buildReport(tx, c, p.type, { building: p.building, client: p.client, from: p.from, to: p.to, job: p.job, evac: p.evac } as RParams); if (doc) doc.meta.title = title; }
      if (kind === 'pbr' && UUID.test(p.id || '')) { const { pbrDoc } = await import('../doc/pbr-doc'); doc = await pbrDoc(tx, c, p.id); }
      if (!doc) throw Object.assign(new Error(), { code: '22023', message: 'Dokument se nepodařilo sestavit.' });
      const buf = fmt === 'docx' ? renderDocx(doc) : await renderPdf(doc); const name = sanitizeFileName(title) + '.' + fmt; key = `${c.org.id}/${crypto.randomUUID()}/${name}`; const mime = fmt === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf'; await putObject(key, buf, mime);
      const bid = UUID.test(p.budova || p.building || '') ? p.budova || p.building : null; const cl = bid ? (await tx.query('select client_id from buildings where id=$1', [bid])).rows[0]?.client_id : UUID.test(p.client || '') ? p.client : null;
      const d = (await tx.query("insert into documents(organization_id,client_id,building_id,category,folder,title,description,current_version) values ($1,$2,$3,$4,$5,$6,'Vygenerováno v PYRON',1) returning id", [c.org.id, cl, bid, category, kind === 'report' ? 'Reporty' : '', title])).rows[0].id;
      await tx.query("insert into document_versions(organization_id,document_id,version,storage_key,file_name,mime_type,size_bytes,sha256,note) values ($1,$2,1,$3,$4,$5,$6,$7,'Vygenerovaná verze')", [c.org.id, d, key, name, mime, buf.length, crypto.createHash('sha256').update(buf).digest('hex')]); return d as string; });
  } catch (e) { if (key) await removeObject(key); return { error: dbErrorMessage(e) }; }
  await flash('Dokument byl uložen jako koncept.'); revalidatePath('/dokumenty'); return { redirect: `/dokumenty/${id}` };
}
