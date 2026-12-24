'use server';
import { revalidatePath } from 'next/cache';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';
import type { ActionResult, FormState } from './auth';
export async function saveReportAction(_: FormState, fd: FormData): Promise<FormState> { const name = String(fd.get('name') || '').trim().slice(0, 200), type = String(fd.get('type')); if (!name) return { fieldErrors: { name: 'Zadejte název' } }; const p = Object.fromEntries([...fd.entries()].filter(([k, v]) => k.startsWith('p_') && v).map(([k, v]) => [k.slice(2), String(v).slice(0, 2000)])); try { await q((tx, c) => tx.query('insert into report_definitions(organization_id,name,type,params) values ($1,$2,$3,$4)', [c.org.id, name, type, p])); } catch (e) { return { error: dbErrorMessage(e) }; } revalidatePath('/reporty'); return { ok: 'Report byl uložen mezi uložené.' }; }
export async function deleteReportAction(fd: FormData): Promise<ActionResult> { try { const n = await q(async (tx) => (await tx.query('delete from report_definitions where id=$1', [String(fd.get('id'))])).rowCount); await flash(n ? 'Uložený report byl smazán.' : 'K této akci nemáte oprávnění.'); } catch (e) { await flash(dbErrorMessage(e)); } revalidatePath('/reporty'); }
