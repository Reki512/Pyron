'use server';
import { revalidatePath } from 'next/cache';
import { dbErrorMessage } from '../db';
import { getOrgCtx, q } from '../org';
import { flash } from '../flash';
import { storedFile } from '../upload';
import { removeObject } from '../storage';
import type { FormState } from './auth';
/** Hlášení problému od klienta: zpráva správci, volitelně s fotkou. */
export async function reportProblemAction(_: FormState, fd: FormData): Promise<FormState> { const ctx = await getOrgCtx(); const cl = ctx.clientScope; if (!cl) return { error: 'Formulář je určený klientům.' }; const S = (k: string) => String(fd.get(k) || '').trim(); const body = S('body'); if (body.length < 5) return { fieldErrors: { body: 'Popište prosím, co se děje' } }; let f: Awaited<ReturnType<typeof storedFile>> | null = null; if (fd.get('file') || fd.get('upload_key')) { f = await storedFile(fd, ctx.org.id); if ('err' in f) return { fieldErrors: { file: f.err } }; } const file = f && !('err' in f) ? f : null;
  try { await q(async (tx, c) => { await tx.query("insert into comments(organization_id,entity,record_id,body,internal,created_by) values ($1,'clients',$2,$3,false,$4)", [c.org.id, cl, `HLÁŠENÍ PROBLÉMU\n${S('building')}${S('place') ? ', ' + S('place') : ''}\n\n${body}`.slice(0, 8000), c.user.id]); if (file) await tx.query("insert into attachments(organization_id,entity,record_id,kind,caption,storage_key,file_name,mime_type,size_bytes,sha256,created_by) values ($1,'clients',$2,'foto',$3,$4,$5,$6,$7,$8,$9)", [c.org.id, cl, `Hlášení: ${body.slice(0, 200)}`, file.key, file.name, file.mime, file.size, file.sha, c.user.id]); }); } catch (e) { if (file) await removeObject(file.key); return { error: dbErrorMessage(e) }; } await flash('Hlášení je odeslané správci.'); revalidatePath('/portal', 'layout'); return { redirect: '/portal/zpravy' }; }
