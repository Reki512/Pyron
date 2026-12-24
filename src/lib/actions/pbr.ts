'use server';
import { revalidatePath } from 'next/cache';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';
import { UUID } from '../entity';
import { CALCS, SECTIONS, validate, type CIn } from '../calc';
import type { ActionResult } from './auth';
const S = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
export async function savePbrSectionAction(id: string, k: string, v: { t?: string; na?: boolean }): Promise<{ error?: string }> { if (!UUID.test(id) || !SECTIONS.some((s) => s.k === k)) return { error: 'Neplatný oddíl' }; try { const n = await q(async (tx) => (await tx.query('update pbr_projects set inputs = inputs || jsonb_build_object($2::text, $3::jsonb) where id=$1', [id, k, JSON.stringify({ t: String(v.t || '').slice(0, 20000), na: !!v.na })])).rowCount); revalidatePath(`/pbr/${id}`); return n ? {} : { error: 'K této akci nemáte oprávnění.' }; } catch (e) { return { error: dbErrorMessage(e) }; } }
/** Výpočet se vždy provede na serveru z uložené definice; výsledek od klienta se nepřebírá. */
export async function runCalcAction(project: string, def: string, label: string, inputs: CIn): Promise<{ error?: string }> { const c = CALCS.find((x) => x.id === def); if (!c || !UUID.test(project)) return { error: 'Výpočet není k dispozici' }; const e = validate(c, inputs); if (e.length) return { error: e[0] }; try { const o = c.run(inputs); await q(async (tx, x) => tx.query('insert into calculation_results(organization_id,project_id,definition,version,label,inputs,outputs) values ($1,$2,$3,$4,$5,$6,$7)', [x.org.id, project, c.id, c.ver, label.trim().slice(0, 200) || c.title, inputs, o])); revalidatePath(`/pbr/${project}`); return {}; } catch (er) { return { error: dbErrorMessage(er) }; } }
const act = async (sql: string, a: unknown[], ok: string, p: string): Promise<ActionResult> => { try { const n = await q(async (tx) => (await tx.query(sql, a)).rowCount); await flash(n ? ok : 'K této akci nemáte oprávnění.'); } catch (e) { await flash(dbErrorMessage(e)); } revalidatePath(`/pbr/${p}`); };
export async function deleteCalcAction(fd: FormData) { return act('delete from calculation_results where id=$1', [S(fd, 'id')], 'Výpočet byl smazán.', S(fd, 'p')); }
export async function verifyCalcAction(fd: FormData) { const v = S(fd, 'v') === '1'; return act('update calculation_results set verified=$2 where id=$1', [S(fd, 'id'), v], v ? 'Výpočet je ověřený.' : 'Ověření bylo zrušeno.', S(fd, 'p')); }
